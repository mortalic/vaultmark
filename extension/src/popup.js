// Popup script for vaultmark Firefox extension

document.addEventListener('DOMContentLoaded', async () => {
    console.log('vaultmark popup loaded');
    
    // Initialize UI elements
    const syncBtn = document.getElementById('syncBtn');
    const bookmarksList = document.getElementById('bookmarksList');
    const statusElement = document.getElementById('status');
    
    // Set up event listeners
    syncBtn.addEventListener('click', handleSyncClick);
    
    // Load bookmarks on popup open
    await loadBookmarks();
    
    // Load device info
    loadDeviceInfo();
});

async function loadBookmarks() {
    try {
        const statusElement = document.getElementById('status');
        statusElement.textContent = 'Loading bookmarks...';
        
        // Get bookmarks from browser storage
        const bookmarks = await browser.bookmarks.search({});
        
        const bookmarksList = document.getElementById('bookmarksList');
        bookmarksList.innerHTML = '';
        
        if (bookmarks.length === 0) {
            bookmarksList.innerHTML = '<div class="bookmark-item">No bookmarks found</div>';
            return;
        }
        
        // Display recent bookmarks
        const recentBookmarks = bookmarks.slice(0, 10);
        
        recentBookmarks.forEach(bookmark => {
            if (bookmark.url) {
                const bookmarkElement = document.createElement('div');
                bookmarkElement.className = 'bookmark-item';
                bookmarkElement.innerHTML = `
                    <div class="bookmark-title">${escapeHtml(bookmark.title || bookmark.url)}</div>
                    <div class="bookmark-url">${bookmark.url}</div>
                `;
                
                bookmarkElement.addEventListener('click', () => {
                    // Open the bookmark in a new tab
                    browser.tabs.create({ url: bookmark.url });
                });
                
                bookmarksList.appendChild(bookmarkElement);
            }
        });
        
        statusElement.textContent = `Found ${bookmarks.length} bookmarks`;
    } catch (error) {
        console.error('Error loading bookmarks:', error);
        document.getElementById('bookmarksList').innerHTML = '<div class="bookmark-item">Error loading bookmarks</div>';
        document.getElementById('status').textContent = 'Error';
    }
}

async function handleSyncClick() {
    try {
        const statusElement = document.getElementById('status');
        statusElement.textContent = 'Syncing...';
        
        // Send message to background script to sync
        const response = await browser.runtime.sendMessage({
            action: 'syncBookmarks'
        });
        
        if (response) {
            statusElement.textContent = 'Sync complete';
            // Reload bookmarks after sync
            await loadBookmarks();
        } else {
            statusElement.textContent = 'Sync failed';
        }
    } catch (error) {
        console.error('Error syncing:', error);
        document.getElementById('status').textContent = 'Sync error';
    }
}

async function loadDeviceInfo() {
    try {
        const deviceId = await browser.runtime.sendMessage({
            action: 'getDeviceId'
        });
        
        // Update device info display
        console.log('Device ID:', deviceId);
    } catch (error) {
        console.error('Error getting device info:', error);
    }
}

// Helper function to escape HTML
function escapeHtml(unsafe) {
    return unsafe
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}