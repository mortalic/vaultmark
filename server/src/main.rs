use axum::{
    extract::State,
    http::StatusCode,
    response::Json,
    routing::{get, post},
    Router,
};
use serde::{Deserialize, Serialize};
use sqlx::sqlite::SqliteConnectOptions;
use sqlx::SqlitePool;
use std::net::SocketAddr;
use std::str::FromStr;
use tracing_subscriber;

#[derive(Serialize, Deserialize)]
struct Bookmark {
    id: String,
    url: String,
    title: Option<String>,
    tags: Option<Vec<String>>,
    created_at: String,
    updated_at: String,
    is_private: bool,
    encrypted_data: Option<String>,
}

#[derive(Serialize, Deserialize)]
struct SyncRequest {
    bookmarks: Vec<Bookmark>,
    device_id: String,
}

#[derive(Serialize, Deserialize)]
struct SyncResponse {
    status: String,
    version: u64,
}

#[tokio::main]
async fn main() {
    // Initialize logging
    tracing_subscriber::fmt::init();

    // Create database pool
    // DATABASE_URL (sqlite://...) wins, then DATABASE_PATH (plain file path), then a default:
    // /app/server/data/database.sqlite for Docker, ./data/database.sqlite for local development
    let connect_options = match std::env::var("DATABASE_URL") {
        Ok(url) => SqliteConnectOptions::from_str(&url).expect("Invalid DATABASE_URL"),
        Err(_) => {
            let path = std::env::var("DATABASE_PATH").unwrap_or_else(|_| {
                if std::path::Path::new("/app/server/data").exists() {
                    "/app/server/data/database.sqlite".to_string()
                } else {
                    "./data/database.sqlite".to_string()
                }
            });
            SqliteConnectOptions::new().filename(path)
        }
    }
    // Create the database file on first start instead of failing with "unable to open database file"
    .create_if_missing(true);

    tracing::info!("Opening database at {}", connect_options.clone().get_filename().display());

    let pool = SqlitePool::connect_with(connect_options)
        .await
        .expect("Failed to open database (is the data directory mounted and writable?)");
    
    // Initialize database schema
    initialize_database(&pool).await;

    // Create app with authentication middleware
    let app = Router::new()
        .route("/healthz", get(health_check))
        .route("/api/sync", post(sync_post).get(sync_get))
        .with_state(pool);

    // Bind to address
    let port = std::env::var("PORT").unwrap_or_else(|_| "3000".to_string());
    let addr: SocketAddr = format!("0.0.0.0:{}", port)
        .parse()
        .expect("Failed to parse address");
    
    tracing::info!("Server starting on http://{}", addr);
    
    // Start server - axum 0.7 syntax
    let listener = tokio::net::TcpListener::bind(&addr).await.unwrap();
    axum::serve(listener, app.into_make_service())
        .await
        .unwrap();
}

async fn health_check() -> &'static str {
    "OK"
}

async fn sync_post(
    State(pool): State<SqlitePool>,
    Json(request): Json<SyncRequest>,
) -> Result<Json<SyncResponse>, (StatusCode, String)> {
    // Process the sync request
    tracing::info!("Processing sync request for {} bookmarks", request.bookmarks.len());
    
    let mut transaction = pool.begin().await.map_err(|e| {
        tracing::error!("Failed to begin transaction: {}", e);
        (StatusCode::INTERNAL_SERVER_ERROR, "Database error".to_string())
    })?;

    // Insert or update bookmarks in a single transaction
    for bookmark in &request.bookmarks {
        let tags_json = match &bookmark.tags {
            Some(tags) => serde_json::to_string(tags).map_err(|e| {
                tracing::error!("Failed to serialize tags: {}", e);
                (StatusCode::INTERNAL_SERVER_ERROR, "Serialization error".to_string())
            })?,
            None => String::new(),
        };

        let is_private = if bookmark.is_private { 1 } else { 0 };

        // Insert or update bookmark
        sqlx::query(
            r#"
            INSERT INTO bookmarks (id, url, title, tags, created_at, updated_at, is_private, encrypted_data)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
                url = excluded.url,
                title = excluded.title,
                tags = excluded.tags,
                updated_at = excluded.updated_at,
                is_private = excluded.is_private,
                encrypted_data = excluded.encrypted_data
            "#,
        )
        .bind(&bookmark.id)
        .bind(&bookmark.url)
        .bind(&bookmark.title)
        .bind(&tags_json)
        .bind(&bookmark.created_at)
        .bind(&bookmark.updated_at)
        .bind(is_private)
        .bind(&bookmark.encrypted_data)
        .execute(&mut transaction)
        .await.map_err(|e| {
            tracing::error!("Failed to insert/update bookmark: {}", e);
            (StatusCode::INTERNAL_SERVER_ERROR, "Database error".to_string())
        })?;
    }

    // Update or insert device metadata with version increment
    let current_version = sqlx::query_scalar(
        r#"SELECT COALESCE(version, 0) as version FROM sync_metadata WHERE device_id = ?"#,
    )
    .bind(&request.device_id)
    .fetch_one(&mut transaction)
    .await
    .map_err(|e| {
        tracing::error!("Failed to fetch device version: {}", e);
        (StatusCode::INTERNAL_SERVER_ERROR, "Database error".to_string())
    })?
    .version;

    let new_version = current_version + 1;

    sqlx::query(
        r#"
        INSERT INTO sync_metadata (device_id, version, updated_at)
        VALUES (?, ?, ?)
        ON CONFLICT(device_id) DO UPDATE SET
            version = excluded.version,
            updated_at = excluded.updated_at
        "#,
    )
    .bind(&request.device_id)
    .bind(new_version)
    .bind(chrono::Utc::now().to_rfc3339())
    .execute(&mut transaction)
    .await.map_err(|e| {
        tracing::error!("Failed to update device metadata: {}", e);
        (StatusCode::INTERNAL_SERVER_ERROR, "Database error".to_string())
    })?;

    // Commit the transaction
    transaction.commit().await.map_err(|e| {
        tracing::error!("Failed to commit transaction: {}", e);
        (StatusCode::INTERNAL_SERVER_ERROR, "Database error".to_string())
    })?;

    Ok(Json(SyncResponse {
        status: "synced".to_string(),
        version: new_version,
    }))
}

async fn sync_get(
    State(pool): State<SqlitePool>,
) -> Result<Json<Vec<Bookmark>>, (StatusCode, String)> {
    // Return all stored bookmarks
    let rows = sqlx::query(
        r#"
        SELECT id, url, title, tags, created_at, updated_at, is_private, encrypted_data 
        FROM bookmarks
        ORDER BY created_at
        "#
    )
    .fetch_all(&pool)
    .await
    .map_err(|e| {
        tracing::error!("Failed to fetch bookmarks: {}", e);
        (StatusCode::INTERNAL_SERVER_ERROR, "Database error".to_string())
    })?;

    let mut bookmarks = Vec::new();
    
    for row in rows {
        let tags = match row.get::<Option<String>, _>("tags") {
            Some(tags_str) if !tags_str.is_empty() => {
                serde_json::from_str(&tags_str).map_err(|e| {
                    tracing::error!("Failed to deserialize tags: {}", e);
                    (StatusCode::INTERNAL_SERVER_ERROR, "Deserialization error".to_string())
                })?
            },
            _ => None,
        };

        let is_private = row.get::<i32, _>("is_private") != 0;

        bookmarks.push(Bookmark {
            id: row.get("id"),
            url: row.get("url"),
            title: row.get("title"),
            tags,
            created_at: row.get("created_at"),
            updated_at: row.get("updated_at"),
            is_private,
            encrypted_data: row.get("encrypted_data"),
        });
    }

    Ok(Json(bookmarks))
}

async fn initialize_database(pool: &SqlitePool) {
    let query = r#"
        CREATE TABLE IF NOT EXISTS bookmarks (
            id TEXT PRIMARY KEY,
            url TEXT NOT NULL,
            title TEXT,
            tags TEXT,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            is_private INTEGER NOT NULL DEFAULT 0,
            encrypted_data TEXT
        );
        
        CREATE TABLE IF NOT EXISTS sync_metadata (
            device_id TEXT PRIMARY KEY,
            version INTEGER NOT NULL,
            updated_at TEXT NOT NULL
        );
        
        CREATE TABLE IF NOT EXISTS encryption_keys (
            id TEXT PRIMARY KEY,
            device_id TEXT NOT NULL,
            key_data TEXT NOT NULL,
            created_at TEXT NOT NULL
        );
    "#;
    
    sqlx::query(query)
        .execute(pool)
        .await
        .expect("Failed to initialize database");
}

// Test functions (for testing purposes only)
#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[tokio::test]
    async fn test_sync_post_and_get_bookmarks() {
        // Create a test database in memory
        let pool = SqlitePool::connect("sqlite::memory:").await.unwrap();
        initialize_database(&pool).await;
        
        // Create a sync request with two bookmarks
        let sync_request = json!({
            "bookmarks": [
                {
                    "id": "bookmark1",
                    "url": "https://example.com/1",
                    "title": "Example 1",
                    "tags": ["tag1", "tag2"],
                    "created_at": "2023-01-01T00:00:00Z",
                    "updated_at": "2023-01-01T00:00:00Z",
                    "is_private": true,
                    "encrypted_data": null
                },
                {
                    "id": "bookmark2",
                    "url": "https://example.com/2",
                    "title": "Example 2",
                    "tags": null,
                    "created_at": "2023-01-02T00:00:00Z",
                    "updated_at": "2023-01-02T00:00:00Z",
                    "is_private": false,
                    "encrypted_data": null
                }
            ],
            "device_id": "test-device"
        });

        // Test sync_post
        let request = serde_json::from_value(sync_request.clone()).unwrap();
        
        // Mock the state and call the handler directly 
        let result = sync_post(
            axum::extract::State(pool.clone()),
            axum::extract::Json(request)
        ).await.unwrap();
        
        assert_eq!(result.0.status, "synced");
        assert_eq!(result.0.version, 1);
        
        // Test sync_get
        let result = sync_get(axum::extract::State(pool.clone())).await.unwrap();
        
        let bookmarks = result.0;
        assert_eq!(bookmarks.len(), 2);
        
        // Check first bookmark
        let bookmark1 = &bookmarks[0];
        assert_eq!(bookmark1.id, "bookmark1");
        assert_eq!(bookmark1.url, "https://example.com/1");
        assert_eq!(bookmark1.title, Some("Example 1".to_string()));
        assert_eq!(bookmark1.tags, Some(vec!["tag1".to_string(), "tag2".to_string()]));
        assert_eq!(bookmark1.is_private, true);
        
        // Check second bookmark
        let bookmark2 = &bookmarks[1];
        assert_eq!(bookmark2.id, "bookmark2");
        assert_eq!(bookmark2.url, "https://example.com/2");
        assert_eq!(bookmark2.tags, None);
        assert_eq!(bookmark2.is_private, false);
    }
}
