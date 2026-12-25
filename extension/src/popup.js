// Popup script for vaultmark Firefox extension

document.addEventListener('DOMContentLoaded', async () => {
    console.log('vaultmark popup loaded');
    
    // Initialize UI elements
    const syncBtn = document.getElementById('syncBtn');
    const refreshBtn = document.getElementById('refreshBtn');
    const savePageBtn = document.getElementById('savePageBtn');
    const settingsBtn = document.getElementById('settingsBtn');
    const bookmarksList = document.getElementById('bookmarksList');
    const statusElement = document.getElementById('status');
    
    // Set up event listeners
    syncBtn.addEventListener('click', handleSyncClick);
    refreshBtn.addEventListener('click', loadBookmarks);
    savePageBtn.addEventListener('click', saveCurrentPage);
    settingsBtn.addEventListener('click', openSettings);
    
    // Load bookmarks on popup open
    await loadBookmarks();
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
            statusElement.textContent = 'No bookmarks';
            return;
        }
        
        // Display recent bookmarks
        const recentBookmarks = bookmarks.slice(0, 15);
        
        recentBookmarks.forEach(bookmark => {
            if (bookmark.url) {
                const bookmarkElement = document.createElement('div');
                bookmarkElement.className = 'bookmark-item';
                
                // Determine if bookmark is private (for demo purposes)
                const isPrivate = bookmark.title?.includes('private') || false;
                
                bookmarkElement.innerHTML = `
                    <div class="bookmark-title">${escapeHtml(bookmark.title || bookmark.url)}</div>
                    <div class="bookmark-url">${bookmark.url}</div>
                    <div class="bookmark-meta">
                        <span>${formatDate(bookmark.dateAdded || Date.now())}</span>
                        ${isPrivate ? '<span class="private-badge">Private</span>' : ''}
                    </div>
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
        document.getElementById('status').textContent = 'Error loading bookmarks';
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

async function saveCurrentPage() {
    try {
        const statusElement = document.getElementById('status');
        statusElement.textContent = 'Saving...';
        
        // Get the current tab
        const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
        
        // Check if the tab has a valid URL
        if (!tab || !tab.url || (!tab.url.startsWith('http://') && !tab.url.startsWith('https://'))) {
            statusElement.textContent = 'This page cannot be saved';
            return;
        }
        
        // Check if bookmark already exists
        const existingBookmarks = await browser.bookmarks.search({ url: tab.url });
        
        if (existingBookmarks.length > 0) {
            statusElement.textContent = 'Already saved';
            return;
        }
        
        // Create the new bookmark
        await browser.bookmarks.create({
            title: tab.title,
            url: tab.url
        });
        
        statusElement.textContent = 'Saved';
        
        // Reload the bookmarks list to show the new bookmark
        await loadBookmarks();
    } catch (error) {
        console.error('Error saving page:', error);
        document.getElementById('status').textContent = 'Error saving page';
    }
}

function openSettings() {
    // Open extension settings page
    browser.runtime.openOptionsPage();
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

// Helper function to format date
function formatDate(timestamp) {
    const date = new Date(timestamp);
    return date.toLocaleDateString() + ' ' + date.toLocaleTimeString();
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