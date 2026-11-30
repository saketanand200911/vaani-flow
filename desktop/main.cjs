const path = require('node:path');
const { app, BrowserWindow, shell, session } = require('electron');

const APP_URL =
  process.env.VAANI_DESKTOP_LOCAL === '1'
    ? 'http://localhost:5173'
    : 'https://vaani-flow-theta.vercel.app';

function createWindow() {
  const iconPath = path.join(__dirname, '..', 'public', 'vaani-flow-logo.png');

  const win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 390,
    minHeight: 680,
    title: 'VaaniFlow — Voice-First Business OS',
    backgroundColor: '#F5F1EA',
    icon: iconPath,
    autoHideMenuBar: true,
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    trafficLightPosition: process.platform === 'darwin' ? { x: 14, y: 14 } : undefined,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  if (process.platform === 'darwin' && app.dock) {
    app.dock.setIcon(iconPath);
  }

  // Allow microphone & geolocation inside VaaniFlow desktop window
  session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
    if (permission === 'media' || permission === 'geolocation' || permission === 'notifications') {
      callback(true);
      return;
    }
    callback(false);
  });

  // Allow Google OAuth popups; open external links (like Google Maps) in OS browser
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://accounts.google.com') || url.startsWith(APP_URL)) {
      return { action: 'allow' };
    }
    shell.openExternal(url);
    return { action: 'deny' };
  });

  win.loadURL(APP_URL);
}

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
