// Background service worker for vaultmark Firefox extension
import { encryptBookmark, decryptBookmark } from './encryption.js';
import { syncBookmarks } from './sync.js';

console.log('vaultmark background script loaded');

// Listen for bookmark changes
browser.bookmarks.onCreated.addListener(handleBookmarkCreated);
browser.bookmarks.onChanged.addListener(handleBookmarkChanged);
browser.bookmarks.onRemoved.addListener(handleBookmarkRemoved);

// Handle extension installation
browser.runtime.onInstalled.addListener(() => {
  console.log('vaultmark extension installed');
});

// Handle messages from popup/content scripts
browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
  switch (message.action) {
    case 'syncBookmarks':
      syncBookmarks().then(sendResponse);
      return true; // Keep message open for async response
    
    case 'encryptBookmark':
      encryptBookmark(message.bookmark).then(sendResponse);
      return true;
      
    case 'decryptBookmark':
      decryptBookmark(message.encryptedData).then(sendResponse);
      return true;
      
    default:
      console.log('Unknown message action:', message.action);
  }
});

// Handle new bookmark creation
function handleBookmarkCreated(id, bookmarkInfo) {
  console.log('Bookmark created:', bookmarkInfo);
  
  // Only process bookmarks that are not in the special "trash" folder
  if (bookmarkInfo.parentId === 'trash' || !bookmarkInfo.url) {
    return;
  }
  
  // Encrypt and sync private bookmarks
  encryptAndSyncBookmark(bookmarkInfo);
}

// Handle bookmark modification
function handleBookmarkChanged(id, changeInfo) {
  console.log('Bookmark changed:', id, changeInfo);
  
  // Sync changes to server
  syncBookmarks();
}

// Handle bookmark removal
function handleBookmarkRemoved(id, removeInfo) {
  console.log('Bookmark removed:', id, removeInfo);
  
  // Remove from sync server
  syncBookmarks();
}

// Encrypt and sync a single bookmark
async function encryptAndSyncBookmark(bookmarkInfo) {
  try {
    const isPrivate = await browser.storage.local.get(['privateBookmarks']);
    
    if (isPrivate && isPrivate.privateBookmarks.includes(bookmarkInfo.id)) {
      // This bookmark should be encrypted
      const encryptedData = await encryptBookmark(bookmarkInfo);
      
      // Store encrypted data locally
      await browser.storage.local.set({
        [`encrypted_${bookmarkInfo.id}`]: encryptedData
      });
    }
    
    // Sync to server
    await syncBookmarks();
  } catch (error) {
    console.error('Error encrypting and syncing bookmark:', error);
  }
}

// Periodic sync
setInterval(() => {
  syncBookmarks();
}, 30000); // Sync every 30 seconds

console.log('vaultmark background script initialized');