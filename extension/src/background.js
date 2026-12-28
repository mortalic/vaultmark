// Background service worker for vaultmark Firefox extension
import { encryptBookmark, decryptBookmark, generateKeyFromPassword, generateSalt } from './encryption.js';
import { syncBookmarks, getDeviceId, setSyncStatus } from './sync.js';

console.log('vaultmark background script loaded');

// Initialize the extension on startup
browser.runtime.onInstalled.addListener(async () => {
  console.log('vaultmark extension installed');
  
  // Set default password if none exists
  try {
    const result = await browser.storage.local.get(['encryption_password']);
    if (!result.encryption_password) {
      // Generate a default password (in production, this would be set by user)
      await browser.storage.local.set({
        'encryption_password': 'vaultmark-default-password'
      });
    }
    console.log('Extension initialized with encryption settings');
  } catch (error) {
    console.error('Error initializing extension:', error);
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
      
    case 'setEncryptionPassword':
      browser.storage.local.set({ 'encryption_password': message.password }).then(() => {
        sendResponse({ success: true });
      });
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
    // For now we'll always encrypt all bookmarks as private
    const encryptedData = await encryptBookmark(bookmarkInfo);
    
    // Store encrypted data locally
    await browser.storage.local.set({
      [`encrypted_${bookmarkInfo.id}`]: encryptedData
    });
    
    console.log('Bookmark encrypted and stored:', bookmarkInfo.id);
    
    // Sync to server (this will include the encrypted data)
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