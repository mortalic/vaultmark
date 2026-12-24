// Settings page script for vaultmark Firefox extension

document.addEventListener('DOMContentLoaded', async () => {
  const form = document.getElementById('settingsForm');
  const serverUrlInput = document.getElementById('serverUrl');

  try {
    const result = await browser.storage.local.get(['server_url']);
    serverUrlInput.value = result.server_url || '';
  } catch (error) {
    console.error('Error loading settings:', error);
    showStatus('Could not load saved settings', true);
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    await saveSettings(serverUrlInput);
  });
});

async function saveSettings(serverUrlInput) {
  // Trim, and drop trailing slashes so "/api/sync" can be appended directly
  const serverUrl = serverUrlInput.value.trim().replace(/\/+$/, '');

  try {
    if (serverUrl === '') {
      // Empty means "use the default"
      await browser.storage.local.remove('server_url');
      serverUrlInput.value = '';
      showStatus('Saved. Using the default, http://localhost:3000');
      return;
    }

    if (!isValidServerUrl(serverUrl)) {
      showStatus('Enter an address that starts with http:// or https://, for example http://192.168.1.100:3000', true);
      return;
    }

    await browser.storage.local.set({ server_url: serverUrl });
    serverUrlInput.value = serverUrl;
    showStatus('Saved');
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

function showStatus(message, isError = false) {
  const statusElement = document.getElementById('status');
  statusElement.textContent = message;
  statusElement.classList.toggle('error', isError);
}
