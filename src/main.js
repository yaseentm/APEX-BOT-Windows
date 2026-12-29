const { app, BrowserWindow, ipcMain, safeStorage, shell } = require('electron');
const fs = require('fs');
const path = require('path');

let mainWindow;
const settingsPath = () => path.join(app.getPath('userData'), 'settings.json');
function readSettings() {
  try { return JSON.parse(fs.readFileSync(settingsPath(), 'utf8')); } catch { return {}; }
}
function writeSettings(data) {
  fs.mkdirSync(path.dirname(settingsPath()), { recursive: true });
  fs.writeFileSync(settingsPath(), JSON.stringify(data, null, 2), { mode: 0o600 });
}
function getApiKey() {
  const encrypted = readSettings().apiKey;
  if (!encrypted || !safeStorage.isEncryptionAvailable()) return '';
  try { return safeStorage.decryptString(Buffer.from(encrypted, 'base64')); } catch { return ''; }
}
async function geminiRequest(model, key, payload) {
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = data?.error?.message || `Gemini request failed (${response.status})`;
    throw new Error(detail);
  }
  return data;
}
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1180, height: 820, minWidth: 720, minHeight: 600,
    title: 'APEX BOT', backgroundColor: '#070b18', autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true }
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
    writeSettings({ ...readSettings(), apiKey: safeStorage.encryptString(key.trim()).toString('base64') });
    return true;
  });
  ipcMain.handle('apex:has-key', () => Boolean(getApiKey()));
  ipcMain.handle('apex:ask-ai', async (_event, payload) => {
    const key = getApiKey();
    if (!key) throw new Error('API_KEY_MISSING');
    const data = await geminiRequest('gemini-2.5-flash', key, payload);
    const text = data?.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('\\n') || '';
    if (!text) throw new Error('لم يصل نص من Gemini. تحقق من المفتاح أو محتوى الطلب.');
    return { text };
  });
  ipcMain.handle('apex:speak', async (_event, text) => {
    const key = getApiKey();
    if (!key) throw new Error('API_KEY_MISSING');
    if (typeof text !== 'string' || !text.trim()) throw new Error('لا يوجد نص لتحويله إلى صوت.');
    const data = await geminiRequest('gemini-2.5-flash-preview-tts', key, {
      contents: [{ role: 'user', parts: [{ text: 'اقرأ النص التالي بصوت عربي طبيعي ودافئ وواضح، بإيقاع محادثة سلس، دون إضافة أو حذف أو شرح: ' + text }] }],
      generationConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } }
      }
    });
    const audio = data?.candidates?.[0]?.content?.parts?.find(p => p.inlineData?.data || p.inline_data?.data);
    const inline = audio?.inlineData || audio?.inline_data;
    if (!inline?.data) throw new Error('Gemini لم يُرجع بيانات صوتية.');
    return { data: inline.data, mimeType: inline.mimeType || inline.mime_type || 'audio/pcm;rate=24000' };
  });
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
