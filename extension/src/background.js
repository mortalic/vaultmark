// Background service worker for vaultmark Firefox extension
import { encryptBookmark, decryptBookmark, generateDeviceKey, storeEncryptionKey } from './encryption.js';
import { syncBookmarks, getDeviceId, setSyncStatus } from './sync.js';

console.log('vaultmark background script loaded');

// Initialize the extension on startup
browser.runtime.onInstalled.addListener(async () => {
  console.log('vaultmark extension installed');
  
  // Generate and store encryption key for this device
  try {
    const key = await generateDeviceKey();
    await storeEncryptionKey(key);
    console.log('Device encryption key generated and stored');
  } catch (error) {
    console.error('Error generating device key:', error);
  }
});

// Listen for bookmark changes
browser.bookmarks.onCreated.addListener(handleBookmarkCreated);
browser.bookmarks.onChanged.addListener(handleBookmarkChanged);
browser.bookmarks.onRemoved.addListener(handleBookmarkRemoved);

// Handle messages from popup/content scripts
browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
  switch (message.action) {
    case 'syncBookmarks':
      // Answer null on failure so the popup can show "Sync failed" instead of waiting forever
      syncBookmarks().then(sendResponse, () => sendResponse(null));
      return true; // Keep message open for async response
    
    case 'encryptBookmark':
      encryptBookmark(message.bookmark).then(sendResponse);
      return true;
      
    case 'decryptBookmark':
      decryptBookmark(message.encryptedData).then(sendResponse);
      return true;
      
    case 'getDeviceId':
      getDeviceId().then(sendResponse);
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
    // For demonstration purposes, we'll always encrypt bookmarks
    const encryptedData = await encryptBookmark(bookmarkInfo);
    
    // Store encrypted data locally
    await browser.storage.local.set({
      [`encrypted_${bookmarkInfo.id}`]: encryptedData
    });
    
    console.log('Bookmark encrypted and stored:', bookmarkInfo.id);
    
    // Sync to server
    await syncBookmarks();
  } catch (error) {
    console.error('Error encrypting and syncing bookmark:', error);
  }
}

// Periodic sync
setInterval(async () => {
  try {
    await setSyncStatus('syncing');
    await syncBookmarks();
    await setSyncStatus('success');
  } catch (error) {
    console.error('Periodic sync failed:', error);
    await setSyncStatus('error');
  }
}, 60000); // Sync every minute

console.log('vaultmark background script initialized');