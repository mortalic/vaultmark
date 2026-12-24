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
    State(_pool): State<SqlitePool>,
    Json(request): Json<SyncRequest>,
) -> Result<Json<SyncResponse>, (StatusCode, String)> {
    // Process the sync request
    tracing::info!("Processing sync request for {} bookmarks", request.bookmarks.len());
    
    // For now, just log that we're handling the request - real implementation will come later
    // In a real implementation:
    // 1. Insert or update each bookmark in the database
    // 2. Update device metadata with version increment
    
    Ok(Json(SyncResponse {
        status: "synced".to_string(),
        version: 1,
    }))
}

async fn sync_get(
    State(_pool): State<SqlitePool>,
) -> Result<Json<Vec<Bookmark>>, (StatusCode, String)> {
    // Return empty list for now - real implementation will come later
    tracing::info!("Processing sync GET request");
    
    Ok(Json(vec![]))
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
