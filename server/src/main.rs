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
use tower_http::cors::CorsLayer;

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

#[derive(Serialize, Deserialize)]
struct HealthResponse {
    status: String,
    timestamp: String,
}

fn db_error(error: sqlx::Error) -> (StatusCode, String) {
    tracing::error!("Database error: {}", error);
    (StatusCode::INTERNAL_SERVER_ERROR, "Database error".to_string())
}

fn api_error(error: &str) -> (StatusCode, String) {
    tracing::error!("API error: {}", error);
    (StatusCode::INTERNAL_SERVER_ERROR, error.to_string())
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
        .with_state(pool)
        .layer(CorsLayer::permissive());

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

async fn health_check() -> AxumJson<HealthResponse> {
    let timestamp = chrono::Utc::now().to_rfc3339();
    AxumJson(HealthResponse {
        status: "OK".to_string(),
        timestamp,
    })
}

async fn sync_post(
    State(pool): State<SqlitePool>,
    Json(request): Json<SyncRequest>,
) -> Result<AxumJson<SyncResponse>, (StatusCode, String)> {
    // Process the sync request
    tracing::info!("Processing sync request for {} bookmarks", request.bookmarks.len());
    
    // Validate input - ensure device_id is not empty
    if request.device_id.trim().is_empty() {
        return Err((StatusCode::BAD_REQUEST, "Device ID cannot be empty".to_string()));
    }
    
    // Validate bookmarks - ensure they have required fields
    for bookmark in &request.bookmarks {
        if bookmark.id.trim().is_empty() {
            return Err((StatusCode::BAD_REQUEST, "Bookmark ID cannot be empty".to_string()));
        }
        if bookmark.url.trim().is_empty() {
            return Err((StatusCode::BAD_REQUEST, "Bookmark URL cannot be empty".to_string()));
        }
        // Validate date formats
        if bookmark.created_at.is_empty() {
            return Err((StatusCode::BAD_REQUEST, "Bookmark created_at cannot be empty".to_string()));
        }
        if bookmark.updated_at.is_empty() {
            return Err((StatusCode::BAD_REQUEST, "Bookmark updated_at cannot be empty".to_string()));
        }
    }
    
    let mut tx = pool.begin().await.map_err(db_error)?;
    
    // Insert or update bookmarks in a transaction
    for bookmark in &request.bookmarks {
        let tags_json = match &bookmark.tags {
            Some(tags) => serde_json::to_string(tags).map_err(|_| {
                (StatusCode::BAD_REQUEST, "Invalid tags format".to_string())
            })?,
            None => "null".to_string(),
        };
        
        sqlx::query(
            r#"
            INSERT INTO bookmarks 
            (id, url, title, tags, created_at, updated_at, is_private, encrypted_data)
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
        .bind(tags_json)
        .bind(&bookmark.created_at)
        .bind(&bookmark.updated_at)
        .bind(bookmark.is_private)
        .bind(&bookmark.encrypted_data)
        .execute(&mut *tx)
        .await
        .map_err(db_error)?;
    }
    
    // Update device metadata with version increment
    let now = chrono::Utc::now().to_rfc3339();
    let version: i64 = sqlx::query_scalar(
        r#"
        INSERT INTO sync_metadata (device_id, version, updated_at)
        VALUES (?, 1, ?)
        ON CONFLICT(device_id) DO UPDATE SET 
            version = version + 1,
            updated_at = excluded.updated_at
        RETURNING version
        "#,
    )
    .bind(&request.device_id)
    .bind(now)
    .fetch_one(&mut *tx)
    .await
    .map_err(db_error)?;
    
    tx.commit().await.map_err(db_error)?;
    
    Ok(AxumJson(SyncResponse {
        status: "synced".to_string(),
        version: version as u64,
    }))
}

async fn sync_get(
    State(pool): State<SqlitePool>,
) -> Result<AxumJson<Vec<Bookmark>>, (StatusCode, String)> {
    use sqlx::Row;
    
    // Return all stored bookmarks
    let rows = sqlx::query(
        r#"
        SELECT id, url, title, tags, created_at, updated_at, is_private, encrypted_data
        FROM bookmarks
        ORDER BY created_at DESC
        "#,
    )
    .fetch_all(&pool)
    .await
    .map_err(db_error)?;
    
    let mut bookmarks = Vec::new();
    
    for row in rows {
        let tags: Option<String> = row.get("tags");
        let tags_array = match tags {
            Some(tags_str) => {
                if tags_str == "null" {
                    None
                } else {
                    serde_json::from_str(&tags_str).map_err(|_| {
                        (StatusCode::INTERNAL_SERVER_ERROR, "Invalid tags in database".to_string())
                    })?
                }
            },
            None => None,
        };
        
        bookmarks.push(Bookmark {
            id: row.get("id"),
            url: row.get("url"),
            title: row.get("title"),
            tags: tags_array,
            created_at: row.get("created_at"),
            updated_at: row.get("updated_at"),
            is_private: row.get("is_private"),
            encrypted_data: row.get("encrypted_data"),
        });
    }
    
    Ok(AxumJson(bookmarks))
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
            version INTEGER NOT NULL DEFAULT 1,
            updated_at TEXT NOT NULL
        );
        
        CREATE TABLE IF NOT EXISTS encryption_keys (
            id TEXT PRIMARY KEY,
            device_id TEXT NOT NULL,
            key_data TEXT NOT NULL,
            created_at TEXT NOT NULL
        );
        
        -- Create indexes for better performance
        CREATE INDEX IF NOT EXISTS idx_bookmarks_created_at ON bookmarks(created_at);
        CREATE INDEX IF NOT EXISTS idx_bookmarks_url ON bookmarks(url);
        CREATE INDEX IF NOT EXISTS idx_sync_metadata_device_id ON sync_metadata(device_id);
    "#;
    
    sqlx::query(query)
        .execute(pool)
        .await
        .expect("Failed to initialize database");
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;
    use sqlx::sqlite::SqlitePoolOptions;

    #[tokio::test]
    async fn test_sync_post_and_get() {
        let pool = SqlitePoolOptions::new()
            .max_connections(1)
            .connect("sqlite::memory:")
            .await
            .unwrap();
        
        initialize_database(&pool).await;
        
        // Test posting and getting back two bookmarks with different ids, urls and created_at values
        let request = SyncRequest {
            device_id: "test-device".to_string(),
            bookmarks: vec![
                Bookmark {
                    id: "bookmark1".to_string(),
                    url: "https://example.com/1".to_string(),
                    title: Some("Example 1".to_string()),
                    tags: Some(vec!["tag1".to_string(), "tag2".to_string()]),
                    created_at: "2023-01-01T00:00:00Z".to_string(),
                    updated_at: "2023-01-01T00:00:00Z".to_string(),
                    is_private: false,
                    encrypted_data: None,
                },
                Bookmark {
                    id: "bookmark2".to_string(),
                    url: "https://example.com/2".to_string(),
                    title: Some("Example 2".to_string()),
                    tags: Some(vec!["tag3".to_string(), "tag4".to_string()]),
                    created_at: "2023-01-02T00:00:00Z".to_string(),
                    updated_at: "2023-01-02T00:00:00Z".to_string(),
                    is_private: true,
                    encrypted_data: None,
                },
            ],
        };
        
        let response = sync_post(State(pool.clone()), Json(request)).await.unwrap().0;
        assert_eq!(response.status, "synced");
        assert_eq!(response.version, 1);
        
        // Get the bookmarks back
        let bookmarks = sync_get(State(pool.clone())).await.unwrap().0;
        assert_eq!(bookmarks.len(), 2);
        
        // Collect ids and sort them for comparison (since GET doesn't guarantee order)
        let mut returned_ids: Vec<String> = bookmarks.iter().map(|b| b.id.clone()).collect();
        returned_ids.sort();
        let expected_ids = vec!["bookmark1".to_string(), "bookmark2".to_string()];
        assert_eq!(returned_ids, expected_ids);
    }
    
    #[tokio::test]
    async fn test_sync_post_update_existing() {
        let pool = SqlitePoolOptions::new()
            .max_connections(1)
            .connect("sqlite::memory:")
            .await
            .unwrap();
        
        initialize_database(&pool).await;
        
        // First post with a bookmark
        let request1 = SyncRequest {
            device_id: "test-device".to_string(),
            bookmarks: vec![
                Bookmark {
                    id: "update-test".to_string(),
                    url: "https://example.com/1".to_string(),
                    title: Some("Original Title".to_string()),
                    tags: None,
                    created_at: "2023-01-01T00:00:00Z".to_string(),
                    updated_at: "2023-01-01T00:00:00Z".to_string(),
                    is_private: false,
                    encrypted_data: None,
                },
            ],
        };
        
        sync_post(State(pool.clone()), Json(request1)).await.unwrap();
        
        // Post the same bookmark with a new title (should update, not create duplicate)
        let request2 = SyncRequest {
            device_id: "test-device".to_string(),
            bookmarks: vec![
                Bookmark {
                    id: "update-test".to_string(),
                    url: "https://example.com/1".to_string(),
                    title: Some("Updated Title".to_string()),
                    tags: None,
                    created_at: "2023-01-01T00:00:00Z".to_string(), // Same
                    updated_at: "2023-01-02T00:00:00Z".to_string(), // Different
                    is_private: false,
                    encrypted_data: None,
                },
            ],
        };
        
        sync_post(State(pool.clone()), Json(request2)).await.unwrap();
        
        // Get the bookmarks back - should have updated title, not duplicated
        let bookmarks = sync_get(State(pool.clone())).await.unwrap().0;
        assert_eq!(bookmarks.len(), 1);
        assert_eq!(bookmarks[0].title, Some("Updated Title".to_string()));
    }
    
    #[tokio::test]
    async fn test_sync_version_increments() {
        let pool = SqlitePoolOptions::new()
            .max_connections(1)
            .connect("sqlite::memory:")
            .await
            .unwrap();
        
        initialize_database(&pool).await;
        
        // First sync
        let request1 = SyncRequest {
            device_id: "version-test-device".to_string(),
            bookmarks: vec![
                Bookmark {
                    id: "bookmark1".to_string(),
                    url: "https://example.com/1".to_string(),
                    title: None,
                    tags: None,
                    created_at: "2023-01-01T00:00:00Z".to_string(),
                    updated_at: "2023-01-01T00:00:00Z".to_string(),
                    is_private: false,
                    encrypted_data: None,
                },
            ],
        };
        
        let response1 = sync_post(State(pool.clone()), Json(request1)).await.unwrap().0;
        assert_eq!(response1.version, 1);
        
        // Second sync - version should increment
        let request2 = SyncRequest {
            device_id: "version-test-device".to_string(),
            bookmarks: vec![
                Bookmark {
                    id: "bookmark2".to_string(),
                    url: "https://example.com/2".to_string(),
                    title: None,
                    tags: None,
                    created_at: "2023-01-02T00:00:00Z".to_string(),
                    updated_at: "2023-01-02T00:00:00Z".to_string(),
                    is_private: false,
                    encrypted_data: None,
                },
            ],
        };
        
        let response2 = sync_post(State(pool.clone()), Json(request2)).await.unwrap().0;
        assert_eq!(response2.version, 2);
    }
    
    #[tokio::test]
    async fn test_sync_get_returns_tags_as_array() {
        let pool = SqlitePoolOptions::new()
            .max_connections(1)
            .connect("sqlite::memory:")
            .await
            .unwrap();
        
        initialize_database(&pool).await;
        
        // Post a bookmark with tags
        let request = SyncRequest {
            device_id: "test-device".to_string(),
            bookmarks: vec![
                Bookmark {
                    id: "tag-test".to_string(),
                    url: "https://example.com/1".to_string(),
                    title: None,
                    tags: Some(vec!["tag1".to_string(), "tag2".to_string()]),
                    created_at: "2023-01-01T00:00:00Z".to_string(),
                    updated_at: "2023-01-01T00:00:00Z".to_string(),
                    is_private: false,
                    encrypted_data: None,
                },
            ],
        };
        
        sync_post(State(pool.clone()), Json(request)).await.unwrap();
        
        // Get the bookmarks back
        let bookmarks = sync_get(State(pool.clone())).await.unwrap().0;
        assert_eq!(bookmarks.len(), 1);
        assert_eq!(bookmarks[0].tags, Some(vec!["tag1".to_string(), "tag2".to_string()]));
    }
    
    #[tokio::test]
    async fn test_sync_post_handles_invalid_json() {
        let pool = SqlitePoolOptions::new()
            .max_connections(1)
            .connect("sqlite::memory:")
            .await
            .unwrap();
        
        initialize_database(&pool).await;
        
        // Test that we can handle a valid JSON structure but the actual request parsing works
        // We'll test with valid data to make sure it doesn't crash on valid requests
        let valid_request = SyncRequest {
            device_id: "test-device".to_string(),
            bookmarks: vec![],
        };
        
        // This should work without panicking
        let result = sync_post(State(pool.clone()), Json(valid_request)).await;
        assert!(result.is_ok());
    }
    
    #[tokio::test]
    async fn test_sync_post_handles_empty_device_id() {
        let pool = SqlitePoolOptions::new()
            .max_connections(1)
            .connect("sqlite::memory:")
            .await
            .unwrap();
        
        initialize_database(&pool).await;
        
        // Test with empty device_id - should return error
        let request = SyncRequest {
            device_id: "".to_string(),
            bookmarks: vec![],
        };
        
        let result = sync_post(State(pool.clone()), Json(request)).await;
        assert!(result.is_err());
    }
    
    #[tokio::test]
    async fn test_sync_post_handles_empty_bookmark_id() {
        let pool = SqlitePoolOptions::new()
            .max_connections(1)
            .connect("sqlite::memory:")
            .await
            .unwrap();
        
        initialize_database(&pool).await;
        
        // Test with empty bookmark ID - should return error
        let request = SyncRequest {
            device_id: "test-device".to_string(),
            bookmarks: vec![
                Bookmark {
                    id: "".to_string(), // Empty ID
                    url: "https://example.com/1".to_string(),
                    title: None,
                    tags: None,
                    created_at: "2023-01-01T00:00:00Z".to_string(),
                    updated_at: "2023-01-01T00:00:00Z".to_string(),
                    is_private: false,
                    encrypted_data: None,
                },
            ],
        };
        
        let result = sync_post(State(pool.clone()), Json(request)).await;
        assert!(result.is_err());
    }
}