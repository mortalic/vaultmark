use serde_json::json;
use sqlx::{SqlitePool, Row};
use std::time::Duration;

// Test helper to create a test pool with in-memory database
async fn create_test_pool() -> SqlitePool {
    let pool = SqlitePool::connect("sqlite::memory:").await.unwrap();
    
    // Initialize database schema for tests
    super::initialize_database(&pool).await;
    
    pool
}

#[tokio::test]
async fn test_sync_post_and_get_bookmarks() {
    let pool = create_test_pool().await;
    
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
    let result = super::sync_post(
        axum::extract::State(pool.clone()),
        axum::extract::Json(request)
    ).await.unwrap();
    
    assert_eq!(result.0.status, "synced");
    assert_eq!(result.0.version, 1);
    
    // Test sync_get
    let result = super::sync_get(axum::extract::State(pool.clone())).await.unwrap();
    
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

#[tokio::test]
async fn test_sync_post_update_existing_bookmark() {
    let pool = create_test_pool().await;
    
    // First sync with one bookmark
    let first_request = json!({
        "bookmarks": [
            {
                "id": "bookmark1",
                "url": "https://example.com/1",
                "title": "Example 1",
                "tags": ["tag1"],
                "created_at": "2023-01-01T00:00:00Z",
                "updated_at": "2023-01-01T00:00:00Z",
                "is_private": false,
                "encrypted_data": null
            }
        ],
        "device_id": "test-device"
    });
    
    let first_request = serde_json::from_value(first_request).unwrap();
    super::sync_post(axum::extract::State(pool.clone()), axum::extract::Json(first_request)).await.unwrap();
    
    // Second sync with the same bookmark but updated title
    let second_request = json!({
        "bookmarks": [
            {
                "id": "bookmark1",
                "url": "https://example.com/1",
                "title": "Updated Title",
                "tags": ["tag1", "tag2"],
                "created_at": "2023-01-01T00:00:00Z",
                "updated_at": "2023-01-02T00:00:00Z",
                "is_private": true,
                "encrypted_data": null
            }
        ],
        "device_id": "test-device"
    });
    
    let second_request = serde_json::from_value(second_request).unwrap();
    super::sync_post(axum::extract::State(pool.clone()), axum::extract::Json(second_request)).await.unwrap();
    
    // Test sync_get to verify update
    let result = super::sync_get(axum::extract::State(pool.clone())).await.unwrap();
    
    let bookmarks = result.0;
    assert_eq!(bookmarks.len(), 1);
    
    let bookmark = &bookmarks[0];
    assert_eq!(bookmark.id, "bookmark1");
    assert_eq!(bookmark.title, Some("Updated Title".to_string()));
    assert_eq!(bookmark.tags, Some(vec!["tag1".to_string(), "tag2".to_string()]));
    assert_eq!(bookmark.is_private, true);
}

#[tokio::test]
async fn test_device_versioning() {
    let pool = create_test_pool().await;
    
    // First sync
    let request1 = json!({
        "bookmarks": [
            {
                "id": "bookmark1",
                "url": "https://example.com/1",
                "title": "Example 1",
                "tags": null,
                "created_at": "2023-01-01T00:00:00Z",
                "updated_at": "2023-01-01T00:00:00Z",
                "is_private": false,
                "encrypted_data": null
            }
        ],
        "device_id": "test-device"
    });
    
    let request1 = serde_json::from_value(request1).unwrap();
    let result1 = super::sync_post(axum::extract::State(pool.clone()), axum::extract::Json(request1)).await.unwrap();
    assert_eq!(result1.0.version, 1);
    
    // Second sync
    let request2 = json!({
        "bookmarks": [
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
    
    let request2 = serde_json::from_value(request2).unwrap();
    let result2 = super::sync_post(axum::extract::State(pool.clone()), axum::extract::Json(request2)).await.unwrap();
    assert_eq!(result2.0.version, 2);
}

#[tokio::test]
async fn test_sync_get_empty() {
    let pool = create_test_pool().await;
    
    // Test sync_get when no bookmarks exist
    let result = super::sync_get(axum::extract::State(pool)).await.unwrap();
    
    assert_eq!(result.0.len(), 0);
}