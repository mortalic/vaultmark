// Content script for vaultmark Firefox extension

console.log('vaultmark content script loaded');

// Listen for messages from background script
browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
  switch (message.action) {
    case 'captureBookmark':
      captureCurrentPageBookmark();
      break;
      
    case 'getBookmarks':
      getBookmarksFromPage();
      break;
      
    default:
      console.log('Unknown content script message:', message.action);
  }
});

// Capture current page as a bookmark
function captureCurrentPageBookmark() {
  const bookmark = {
    url: window.location.href,
    title: document.title,
    timestamp: Date.now(),
    tags: []
  };
  
  // Send to background script for processing
  browser.runtime.sendMessage({
    action: 'processBookmark',
    bookmark: bookmark
  });
}

// Get bookmarks from the current page (if any)
function getBookmarksFromPage() {
  const bookmarks = [];
  
  // Look for bookmark-related elements on the page
  const bookmarkLinks = document.querySelectorAll('a[href*="bookmark"], a[href*="save"]');
  
  bookmarkLinks.forEach(link => {
    bookmarks.push({
      url: link.href,
      title: link.textContent.trim(),
      timestamp: Date.now()
    });
  });
  
  // Send back to background script
  browser.runtime.sendMessage({
    action: 'foundBookmarks',
    bookmarks: bookmarks
  });
}

// Inject bookmark capture button into page
function injectBookmarkButton() {
  const button = document.createElement('button');
  button.textContent = 'Save with vaultmark';
  button.style.position = 'fixed';
  button.style.top = '10px';
  button.style.right = '10px';
  button.style.zIndex = '9999';
  button.style.padding = '8px 12px';
  button.style.backgroundColor = '#4a90e2';
  button.style.color = 'white';
  button.style.border = 'none';
  button.style.borderRadius = '4px';
  button.style.cursor = 'pointer';
  
  button.addEventListener('click', () => {
    captureCurrentPageBookmark();
  });
  
  document.body.appendChild(button);
}

// Initialize content script
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', injectBookmarkButton);
} else {
  injectBookmarkButton();
}

console.log('vaultmark content script initialized');