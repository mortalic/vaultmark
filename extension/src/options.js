// Settings page script for vaultmark Firefox extension

document.addEventListener('DOMContentLoaded', async () => {
  const form = document.getElementById('settingsForm');
  const serverUrlInput = document.getElementById('serverUrl');
  const encryptionPasswordInput = document.getElementById('encryptionPassword');

  try {
    const result = await browser.storage.local.get(['server_url', 'encryption_password']);
    serverUrlInput.value = result.server_url || '';
    encryptionPasswordInput.value = result.encryption_password || '';
  } catch (error) {
    console.error('Error loading settings:', error);
    showStatus('Could not load saved settings', true);
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    await saveSettings(serverUrlInput, encryptionPasswordInput);
  });
});

async function saveSettings(serverUrlInput, encryptionPasswordInput) {
  // Trim, and drop trailing slashes so "/api/sync" can be appended directly
  const serverUrl = serverUrlInput.value.trim().replace(/\/+$/, '');
  const encryptionPassword = encryptionPasswordInput.value;

  try {
    if (serverUrl === '') {
      // Empty means "use the default"
      await browser.storage.local.remove('server_url');
      serverUrlInput.value = '';
      showStatus('Saved. Using the default, http://localhost:3000');
    } else {
      if (!isValidServerUrl(serverUrl)) {
        showStatus('Enter an address that starts with http:// or https://, for example http://192.168.1.100:3000', true);
        return;
      }

      await browser.storage.local.set({ server_url: serverUrl });
      serverUrlInput.value = serverUrl;
    }

    // Save encryption password
    if (encryptionPassword) {
      await browser.storage.local.set({ encryption_password: encryptionPassword });
      showStatus('Saved. Encryption password set.');
    } else {
      showStatus('Saved. No encryption password set.');
    }
    
    // Verify connection to server if URL is provided
    if (serverUrl !== '') {
      showStatus('Saved. Checking the server...');
      if (await isVaultmarkServer(serverUrl)) {
        showStatus('Saved. Connected to the vaultmark server.');
      } else {
        showStatus(`Saved, but no vaultmark server answered at ${serverUrl}/healthz. Check the address and port (the server listens on http, port 3000 by default).`, true);
      }
    } else {
      showStatus('Saved. Using the default server URL.');
    }
  } catch (error) {
    console.error('Error saving settings:', error);
    showStatus('Could not save settings', true);
  }
}

function isValidServerUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch (error) {
    return false;
  }
}

// A vaultmark server answers GET /healthz with the plain text "OK"
async function isVaultmarkServer(serverUrl) {
  try {
    const response = await fetch(`${serverUrl}/healthz`, {
      redirect: 'error',
      signal: AbortSignal.timeout(5000)
    });
    return response.ok && (await response.text()).trim() === 'OK';
  } catch (error) {
    console.error('Server check failed:', error);
    return false;
  }
}

function showStatus(message, isError = false) {
  const statusElement = document.getElementById('status');
  statusElement.textContent = message;
  statusElement.classList.toggle('error', isError);
}
