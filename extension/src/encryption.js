// Encryption utilities for vaultmark Firefox extension

// Generate a key from password using WebCrypto
export async function generateKeyFromPassword(password, salt) {
  const encoder = new TextEncoder();
  const data = encoder.encode(password);
  
  // Import the password as a raw key
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    data,
    { name: 'PBKDF2' },
    false,
    ['deriveBits', 'deriveKey']
  );
  
  // Convert salt from base64 to bytes
  const saltBytes = new Uint8Array(atob(salt).split('').map(c => c.charCodeAt(0)));
  
  // Derive a key using PBKDF2
  const key = await crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations: 100000,
      hash: 'SHA-256'
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
  
  return key;
}

// Generate a random salt
export function generateSalt() {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  return salt;
}

// Generate a random salt
export function generateSalt() {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  return salt;
}

// Encrypt bookmark data
export async function encryptBookmark(bookmark) {
  try {
    // Get user password from storage (this would be set in options page)
    const result = await browser.storage.local.get(['encryption_password']);
    const password = result.encryption_password || 'default-vaultmark-password';
    
    // Generate salt for this bookmark
    const salt = generateSalt();
    
    // Derive key from password and salt
    const key = await generateKeyFromPassword(password, btoa(String.fromCharCode(...salt)));
    
    // Prepare data for encryption
    const encoder = new TextEncoder();
    const data = JSON.stringify(bookmark);
    const encodedData = encoder.encode(data);
    
    // Generate IV
    const iv = new Uint8Array(12);
    crypto.getRandomValues(iv);
    
    // Encrypt the data
    const encrypted = await crypto.subtle.encrypt(
      {
        name: 'AES-GCM',
        iv: iv
      },
      key,
      encodedData
    );
    
    // Convert to base64 for storage
    const encryptedArray = new Uint8Array(encrypted);
    const encryptedBase64 = btoa(String.fromCharCode(...encryptedArray));
    const ivBase64 = btoa(String.fromCharCode(...iv));
    const saltBase64 = btoa(String.fromCharCode(...salt));
    
    return {
      encryptedData: encryptedBase64,
      iv: ivBase64,
      salt: saltBase64,
      algorithm: 'AES-GCM',
      version: '1.0'
    };
  } catch (error) {
    console.error('Encryption error:', error);
    throw new Error('Failed to encrypt bookmark');
  }
}

// Decrypt bookmark data
export async function decryptBookmark(encryptedData) {
  try {
    // Get user password from storage (this would be set in options page)
    const result = await browser.storage.local.get(['encryption_password']);
    const password = result.encryption_password || 'default-vaultmark-password';
    
    // Convert base64 back to bytes
    const encryptedArray = new Uint8Array(atob(encryptedData.encryptedData).split('').map(c => c.charCodeAt(0)));
    const ivArray = new Uint8Array(atob(encryptedData.iv).split('').map(c => c.charCodeAt(0)));
    const saltArray = new Uint8Array(atob(encryptedData.salt).split('').map(c => c.charCodeAt(0)));
    
    // Derive key from password and salt
    const key = await generateKeyFromPassword(password, btoa(String.fromCharCode(...saltArray)));
    
    // Decrypt the data
    const decrypted = await crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: ivArray
      },
      key,
      encryptedArray
    );
    
    // Convert back to string and parse JSON
    const decoder = new TextDecoder();
    const decryptedString = decoder.decode(decrypted);
    return JSON.parse(decryptedString);
  } catch (error) {
    console.error('Decryption error:', error);
    throw new Error('Failed to decrypt bookmark');
  }
}

// Generate encryption key for device (this is a placeholder - in real implementation
// the key would be derived from user credentials)
export async function generateDeviceKey() {
  // In a real implementation, this would derive keys from user credentials
  // For demonstration, we'll create a non-extractable key but note that 
  // for actual use, the same password/salt must be used across all devices
  const key = await crypto.subtle.generateKey(
    {
      name: 'AES-GCM',
      length: 256
    },
    true, // extractable (this is a placeholder - real implementation would be different)
    ['encrypt', 'decrypt']
  );
  
  return key;
}

// Store encryption key in browser storage (non-extractable)
export async function storeEncryptionKey(key) {
  try {
    // In a real implementation, we would store the key in a secure way
    // This is a simplified version for demonstration
    const encoder = new TextEncoder();
    const keyData = await crypto.subtle.exportKey('raw', key);
    const keyString = btoa(String.fromCharCode(...new Uint8Array(keyData)));
    
    await browser.storage.local.set({
      'encryption_key': keyString
    });
  } catch (error) {
    console.error('Error storing encryption key:', error);
  }
}

// Retrieve encryption key from browser storage
export async function retrieveEncryptionKey() {
  try {
    const result = await browser.storage.local.get(['encryption_key']);
    if (!result.encryption_key) return null;
    
    const keyData = new Uint8Array(atob(result.encryption_key).split('').map(c => c.charCodeAt(0)));
    const key = await crypto.subtle.importKey(
      'raw',
      keyData,
      { name: 'AES-GCM', length: 256 },
      false, // non-extractable
      ['encrypt', 'decrypt']
    );
    
    return key;
  } catch (error) {
    console.error('Error retrieving encryption key:', error);
    return null;
  }
}

console.log('vaultmark encryption utilities loaded');