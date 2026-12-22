// Sync utilities for vaultmark Firefox extension

// Sync bookmarks with server
export async function syncBookmarks() {
  try {
    console.log('Starting bookmark sync...');
    
    // Get all bookmarks from browser storage
    const bookmarks = await browser.bookmarks.search({});
    
    // Filter for private bookmarks (this would be implemented based on user settings)
    const privateBookmarks = bookmarks.filter(bookmark => 
      bookmark.url && !bookmark.title?.includes('Public')
    );
    
    // Prepare sync data
    const syncData = {
      bookmarks: privateBookmarks,
      device_id: await getDeviceId(),
      timestamp: Date.now()
    };
    
    // Send to server (in a real implementation, this would be an actual API call)
    const response = await fetch('http://localhost:3000/api/sync', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(syncData)
    });
    
    if (!response.ok) {
      throw new Error(`Sync failed with status ${response.status}`);
    }
    
    const result = await response.json();
    console.log('Sync completed successfully:', result);
    
    return result;
  } catch (error) {
    console.error('Sync error:', error);
    throw new Error('Failed to sync bookmarks');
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
  return 'device_' + Math.random().toString(36).substr(2, 9);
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
  } catch (error) {
    console.error('Error setting sync status:', error);
  }
}

// Handle conflict resolution
export function resolveConflicts(localBookmarks, serverBookmarks) {
  // In a real implementation, this would:
  // 1. Compare timestamps
  // 2. Implement LWW (Last Write Wins) or other conflict resolution strategy
  // 3. Return merged bookmarks
  console.log('Conflict resolution not implemented yet');
  return localBookmarks;
}

// Initialize sync system
export async function initSync() {
  try {
    console.log('Initializing sync system...');
    
    // Set up periodic sync
    setInterval(syncBookmarks, 60000); // Sync every minute
    
    // Initial sync on extension startup
    await syncBookmarks();
    
    console.log('Sync system initialized');
  } catch (error) {
    console.error('Error initializing sync:', error);
  }
}

console.log('vaultmark sync utilities loaded');