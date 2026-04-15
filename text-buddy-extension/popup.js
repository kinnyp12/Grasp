// ── TextBuddy Popup Script ──

const keyInput  = document.getElementById('api-key');
const saveBtn   = document.getElementById('save-btn');
const statusMsg = document.getElementById('status-msg');
const eyeBtn    = document.getElementById('eye-btn');
const dotEl     = document.getElementById('status-dot');
const statusTxt = document.getElementById('status-text');

// Load existing key
chrome.storage.sync.get('apiKey', ({ apiKey }) => {
  if (apiKey) {
    keyInput.value = apiKey;
    setKeyStatus(true);
  } else {
    setKeyStatus(false);
  }
});

// Toggle show/hide password
eyeBtn.addEventListener('click', () => {
  keyInput.type = keyInput.type === 'password' ? 'text' : 'password';
  eyeBtn.textContent = keyInput.type === 'password' ? '👁' : '🙈';
});

// Save
saveBtn.addEventListener('click', () => {
  const key = keyInput.value.trim();

  if (!key) {
    showStatus('Please enter your API key.', 'err');
    return;
  }

  if (!key.startsWith('sk-ant-')) {
    showStatus('Key should start with sk-ant-…', 'err');
    return;
  }

  chrome.storage.sync.set({ apiKey: key }, () => {
    showStatus('✓ Key saved!', 'ok');
    setKeyStatus(true);
  });
});

// Enter key → save
keyInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') saveBtn.click();
});

function showStatus(msg, type) {
  statusMsg.textContent = msg;
  statusMsg.className = `status ${type}`;
  setTimeout(() => {
    statusMsg.textContent = '';
    statusMsg.className = 'status';
  }, 3000);
}

function setKeyStatus(hasKey) {
  dotEl.className   = hasKey ? 'dot green' : 'dot red';
  statusTxt.textContent = hasKey ? 'API key saved ✓' : 'No API key saved';
}
