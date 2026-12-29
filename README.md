# APEX BOT for Windows

Arabic voice-enabled AI desktop assistant with a Liquid Glass interface.

## Requirements
- Windows 10/11 x64
- Node.js 22+
- Internet connection
- Gemini API key: https://aistudio.google.com/apikey

## Run
```powershell
npm install
npm start
```
Open Settings in the app and save your Gemini API key. It is stored locally using Electron safe storage and is not included in this repository.

## Build installer
```powershell
npm run dist
```
The NSIS installer is generated under `dist/`.

## Voice activation
Enable permanent listening, then say **يا أبيكس** or **Apex**. Speech recognition uses Chromium Web Speech API and may depend on internet access and microphone permissions.

## Automated build
Pushing to `main` triggers GitHub Actions to build a Windows x64 installer. Download it from the workflow run's Artifacts section.

> Voice wake-word recognition must be tested on the target Windows device; Chromium speech recognition support and permissions can vary by system.