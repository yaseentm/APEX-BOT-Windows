const { app, BrowserWindow, ipcMain, safeStorage, shell } = require('electron');
const fs = require('fs');
const path = require('path');

let mainWindow;
const settingsPath = () => path.join(app.getPath('userData'), 'settings.json');

function readSettings() {
  try { return JSON.parse(fs.readFileSync(settingsPath(), 'utf8')); }
  catch { return {}; }
}
function writeSettings(data) {
  fs.mkdirSync(path.dirname(settingsPath()), { recursive: true });
  fs.writeFileSync(settingsPath(), JSON.stringify(data, null, 2), { mode: 0o600 });
}
function getApiKey() {
  const encrypted = readSettings().apiKey;
  if (!encrypted || !safeStorage.isEncryptionAvailable()) return '';
  try { return safeStorage.decryptString(Buffer.from(encrypted, 'base64')); }
  catch { return ''; }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1180, height: 820, minWidth: 720, minHeight: 600,
    title: 'APEX BOT',
    backgroundColor: '#070b18',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  mainWindow.loadFile(path.join(__dirname, 'index.html'));
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) shell.openExternal(url);
    return { action: 'deny' };
  });
}
app.whenReady().then(() => {
  const { session } = require('electron');
  session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => callback(permission === 'media'));

  ipcMain.handle('apex:save-key', (_event, key) => {
    if (typeof key !== 'string' || !key.trim()) throw new Error('Invalid API key');
    if (!safeStorage.isEncryptionAvailable()) throw new Error('Secure storage unavailable');
    const encrypted = safeStorage.encryptString(key.trim()).toString('base64');
    writeSettings({ ...readSettings(), apiKey: encrypted });
    return true;
  });
  ipcMain.handle('apex:has-key', () => Boolean(getApiKey()));
  ipcMain.handle('apex:ask-ai', async (_event, payload) => {
    const key = getApiKey();
    if (!key) throw new Error('API_KEY_MISSING');
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(key)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data?.error?.message || `Gemini request failed (${response.status})`);
    return { text: data?.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('\\n') || '' };
  });
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });