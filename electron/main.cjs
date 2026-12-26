const { app, BrowserWindow, shell } = require('electron');
const http = require('http');
const fs = require('fs');
const path = require('path');

const DIST_DIR = app.isPackaged
  ? path.join(process.resourcesPath, 'web-dist')
  : path.resolve(__dirname, '..', 'myApp', 'dist');

const STATIC_EXT_RE = /\.(js|css|json|png|jpg|jpeg|svg|ico|ttf|woff|woff2|webp|avif|map)$/i;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.ttf': 'font/ttf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
};

let server = null;
let mainWindow = null;

function resolveDistFile(urlPath) {
  const cleanPath = decodeURIComponent((urlPath || '/').split('?')[0]);
  const safeRel = path.normalize(cleanPath).replace(/^(\.\.[/\\])+/, '');
  const candidate = path.join(DIST_DIR, safeRel);

  if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
    return candidate;
  }

  // Expo static route HTML fallback (e.g. /SurveyNameAge -> SurveyNameAge.html)
  const htmlCandidate = path.join(DIST_DIR, `${safeRel}.html`);
  if (fs.existsSync(htmlCandidate) && fs.statSync(htmlCandidate).isFile()) {
    return htmlCandidate;
  }

  const indexCandidate = path.join(candidate, 'index.html');
  if (fs.existsSync(indexCandidate) && fs.statSync(indexCandidate).isFile()) {
    return indexCandidate;
  }

  // Never serve index.html for a missing binary/font/image/script asset
  if (STATIC_EXT_RE.test(safeRel)) {
    return null;
  }

  return path.join(DIST_DIR, 'index.html');
}

function startStaticServer() {
  return new Promise((resolve, reject) => {
    server = http.createServer((req, res) => {
      const filePath = resolveDistFile(req.url);
      if (!filePath) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not found');
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
        'Cache-Control': 'no-cache',
      });
      fs.createReadStream(filePath).pipe(res);
    });

    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve(`http://127.0.0.1:${addr.port}`);
    });
  });
}

async function createWindow() {
  if (!fs.existsSync(DIST_DIR)) {
    throw new Error(`Missing production build at ${DIST_DIR}. Run "npm run build" first.`);
  }

  const baseUrl = await startStaticServer();

  mainWindow = new BrowserWindow({
    width: 1240,
    height: 820,
    minWidth: 340,
    minHeight: 620,
    backgroundColor: '#0F0E0D',
    title: 'Hairmaxxing — Care Atelier',
    autoHideMenuBar: true,
    icon: path.resolve(__dirname, '..', 'myApp', 'assets', 'images', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (
      url.startsWith('http://127.0.0.1:') ||
      url.startsWith('https://accounts.google.com') ||
      url.includes('firebaseapp.com')
    ) {
      return { action: 'allow' };
    }
    shell.openExternal(url);
    return { action: 'deny' };
  });

  await mainWindow.loadURL(baseUrl);

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function stopServer() {
  if (server) {
    try {
      server.close();
    } catch {
      // ignore
    }
    server = null;
  }
}

app.whenReady().then(createWindow).catch((err) => {
  console.error('Electron startup failed:', err);
  stopServer();
  app.quit();
});

app.on('window-all-closed', () => {
  stopServer();
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  stopServer();
});
