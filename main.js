const { app, BrowserWindow, Menu, shell, nativeImage } = require('electron');
const path = require('path');
const { fork } = require('child_process');
const http = require('http');

let mainWindow = null;
let serverProcess = null;
const PORT = 3210;
const SERVER_URL = `http://127.0.0.1:${PORT}`;
const ICON_PATH = path.join(__dirname, 'assets', process.platform === 'win32' ? 'icon.ico' : 'icon.png');

function waitForServer(url, timeoutMs = 10000) {
  const started = Date.now();
  return new Promise((resolve, reject) => {
    const tryOnce = () => {
      const req = http.get(url + '/health', res => {
        if (res.statusCode >= 200 && res.statusCode < 500) {
          res.resume();
          resolve();
        } else {
          res.resume();
          if (Date.now() - started > timeoutMs) reject(new Error('Local server timeout'));
          else setTimeout(tryOnce, 250);
        }
      });
      req.on('error', () => {
        if (Date.now() - started > timeoutMs) reject(new Error('Local server timeout'));
        else setTimeout(tryOnce, 250);
      });
      req.setTimeout(1500, () => req.destroy());
    };
    tryOnce();
  });
}

function startLocalServer() {
  if (serverProcess) return;
  serverProcess = fork(path.join(__dirname, 'server.js'), {
    env: {
      ...process.env,
      PORT: String(PORT),
      HOST: '127.0.0.1'
    },
    stdio: 'inherit'
  });
}

function createWindow() {
  const icon = nativeImage.createFromPath(ICON_PATH);
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1180,
    minHeight: 760,
    backgroundColor: '#071b32',
    title: 'Penalty World Cup 2026',
    icon,
    autoHideMenuBar: false,
    webPreferences: {
      contextIsolation: true,
      sandbox: false,
      nodeIntegration: false,
      preload: path.join(__dirname, 'preload.js')
    }
  });

  mainWindow.loadURL(SERVER_URL);
  mainWindow.on('closed', () => { mainWindow = null; });
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });
}

function createAppMenu() {
  const template = [
    {
      label: 'Oyun',
      submenu: [
        { label: 'Ana Menü', click: () => mainWindow && mainWindow.loadURL(SERVER_URL) },
        { label: 'Online Sayfa', click: () => mainWindow && mainWindow.loadURL(SERVER_URL + '/online.html') },
        { type: 'separator' },
        { role: 'reload', label: 'Yenile' },
        { role: 'togglefullscreen', label: 'Tam Ekran' },
        { type: 'separator' },
        { role: 'quit', label: 'Çıkış' }
      ]
    },
    {
      label: 'Görünüm',
      submenu: [
        { role: 'zoomin', label: 'Yakınlaştır' },
        { role: 'zoomout', label: 'Uzaklaştır' },
        { role: 'resetzoom', label: 'Zoom Sıfırla' }
      ]
    },
    {
      label: 'Yardım',
      submenu: [
        {
          label: 'Hesap Sunucusunu Kontrol Et',
              click: () => shell.openExternal('https://pwc26-armansivri-account-0726.onrender.com/health')
        }
      ]
    }
  ];
  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}

app.whenReady().then(async () => {
  startLocalServer();
  await waitForServer(SERVER_URL);
  createAppMenu();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
}).catch(err => {
  console.error(err);
  app.quit();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('before-quit', () => {
  if (serverProcess && !serverProcess.killed) {
    try { serverProcess.kill(); } catch {}
  }
});
