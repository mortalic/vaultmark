// Sync utilities for vaultmark Firefox extension

const DEFAULT_SERVER_URL = 'http://localhost:3000';

// Get the server URL from the extension settings (set on the options page)
export async function getServerUrl() {
  try {
    const result = await browser.storage.local.get(['server_url']);
    return result.server_url || DEFAULT_SERVER_URL;
  } catch (error) {
    console.error('Error getting server URL:', error);
    return DEFAULT_SERVER_URL;
  }
}

// Convert a browser bookmark into the shape the server's /api/sync expects.
// The server answers HTTP 422 if any of these fields is missing.
function toServerBookmark(bookmark) {
  const createdAt = new Date(bookmark.dateAdded || Date.now()).toISOString();

  return {
    id: bookmark.id,
    url: bookmark.url,
    title: bookmark.title || null,
    tags: null,
    created_at: createdAt,
    updated_at: createdAt,
    is_private: true, // For now, we'll treat all bookmarks as private for encryption
    encrypted_data: null
  };
}

// Sync bookmarks with server
export async function syncBookmarks() {
  try {
    console.log('Starting bookmark sync...');
    
    // Get all bookmarks from the browser; folders and separators have no url
    const bookmarks = await browser.bookmarks.search({});
    const serverBookmarks = bookmarks
      .filter(bookmark => bookmark.url)
      .map(toServerBookmark);
    
    // Prepare sync data
    const syncData = {
      bookmarks: serverBookmarks,
      device_id: await getDeviceId()
    };
    
    const serverUrl = await getServerUrl();
    const response = await fetch(`${serverUrl}/api/sync`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(syncData)
    });
    
    if (!response.ok) {
      const responseText = await response.text().catch(() => '');
      throw new Error(`Sync failed with status ${response.status}: ${responseText}`);
    }
    
    const result = await response.json();
    console.log(`Sync completed successfully (${serverBookmarks.length} bookmarks):`, result);
    
    // Update sync status
    await setSyncStatus('success');
    
    return result;
  } catch (error) {
    console.error('Sync error:', error);
    await setSyncStatus('error');
    throw new Error('Failed to sync bookmarks');
  }
}

// Encrypt and prepare a bookmark for sync
export async function encryptAndPrepareBookmark(bookmark) {
  try {
    // For now we'll always encrypt private bookmarks
    const encryptedData = await browser.runtime.sendMessage({
      action: 'encryptBookmark',
      bookmark: bookmark
    });
    
    // Update the bookmark with encrypted data
    const serverBookmark = toServerBookmark(bookmark);
    serverBookmark.encrypted_data = JSON.stringify(encryptedData);
    serverBookmark.is_private = true;
    
    return serverBookmark;
  } catch (error) {
    console.error('Error encrypting bookmark:', error);
    // Return the unencrypted version as fallback
    return toServerBookmark(bookmark);
  }
}

// Get or create device ID
export async function getDeviceId() {
  try {
    const result = await browser.storage.local.get(['device_id']);
    
    if (result.device_id) {
      return result.device_id;
    }
    
    // Generate new device ID
    const deviceId = generateDeviceId();
    await browser.storage.local.set({ device_id: deviceId });
    
    return deviceId;
  } catch (error) {
    console.error('Error getting device ID:', error);
    // Fallback to a generated ID if storage fails
    return generateDeviceId();
  }
}

// Generate a unique device ID
function generateDeviceId() {
  // Use UUID-like approach for better uniqueness
  return 'device_' + Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
}

// Get sync status
export async function getSyncStatus() {
  try {
    const result = await browser.storage.local.get(['last_sync', 'sync_status']);
    return result;
  } catch (error) {
    console.error('Error getting sync status:', error);
    return { last_sync: null, sync_status: 'unknown' };
  }
}

// Set sync status
export async function setSyncStatus(status) {
  try {
    await browser.storage.local.set({
      last_sync: Date.now(),
      sync_status: status
    });
    
    // Update UI if available
    if (typeof window !== 'undefined' && window.syncStatusElement) {
      window.syncStatusElement.textContent = `Status: ${status}`;
    }
  } catch (error) {
    console.error('Error setting sync status:', error);
  }
}

// Handle conflict resolution using Last Write Wins strategy
export async function resolveConflicts(localBookmarks, serverBookmarks) {
  try {
    // In a real implementation, this would:
    // 1. Compare timestamps
    // 2. Implement LWW (Last Write Wins) or other conflict resolution strategy
    // 3. Return merged bookmarks
    
    console.log('Resolving conflicts between local and server bookmarks');
    
    // For now, we'll implement a basic merge strategy
    const mergedBookmarks = [...localBookmarks];
    
    // Add any bookmarks from server that don't exist locally
    serverBookmarks.forEach(serverBookmark => {
      const existsLocally = mergedBookmarks.some(local => local.id === serverBookmark.id);
      if (!existsLocally) {
        mergedBookmarks.push(serverBookmark);
      }
    });
    
    return mergedBookmarks;
  } catch (error) {
    console.error('Error resolving conflicts:', error);
    // Return local bookmarks as fallback
    return localBookmarks;
  }
}

// Initialize sync system
export async function initSync() {
  try {
    console.log('Initializing sync system...');
    
    // Set up periodic sync
    setInterval(async () => {
      try {
        await setSyncStatus('syncing');
        await syncBookmarks();
      } catch (error) {
        console.error('Periodic sync failed:', error);
        await setSyncStatus('error');
      }
    }, 60000); // Sync every minute
    
    // Initial sync on extension startup
    await syncBookmarks();
    
    console.log('Sync system initialized');
  } catch (error) {
    console.error('Error initializing sync:', error);
  }
}

// Get bookmark statistics
export async function getBookmarkStats() {
  try {
    const bookmarks = await browser.bookmarks.search({});
    const privateCount = bookmarks.filter(b => b.url && b.title?.includes('private')).length;
    const publicCount = bookmarks.filter(b => b.url && !b.title?.includes('private')).length;
    
    return {
      total: bookmarks.length,
      private: privateCount,
      public: publicCount
    };
  } catch (error) {
    console.error('Error getting bookmark stats:', error);
    return { total: 0, private: 0, public: 0 };
  }
}

console.log('vaultmark sync utilities loaded');