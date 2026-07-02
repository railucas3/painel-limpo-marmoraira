const { app, BrowserWindow, ipcMain, Menu, dialog, utilityProcess } = require('electron');
const path = require('path');
const fs = require('fs');
const http = require('http');
const net = require('net');
const crypto = require('crypto');

const isDev = !app.isPackaged;
let BACKEND_PORT = Number(process.env.PORT) || 3001;

// Encontra uma porta utilizável: tenta a preferida (3001) e, se estiver ocupada
// (outro programa, ou um backend anterior que ficou pendurado após fechar o app
// pelo Gerenciador de Tarefas), pede uma porta livre ao sistema. Evita o erro
// EADDRINUSE que impede o servidor interno de subir e gera "Falha ao iniciar".
function findUsablePort(preferred) {
  const tryListen = (port) => new Promise((resolve) => {
    const srv = net.createServer();
    srv.once('error', () => resolve(null));
    srv.listen(port, '127.0.0.1', () => {
      const p = srv.address().port;
      srv.close(() => resolve(p));
    });
  });
  return tryListen(preferred).then((p) => p || tryListen(0)).then((p) => p || preferred);
}

let mainWindow;
let backendProcess = null;

// ── Segredo JWT persistente (gerado uma vez, guardado em userData) ────────────
function getOrCreateJwtSecret() {
  const secretPath = path.join(app.getPath('userData'), 'jwt-secret.key');
  try {
    if (fs.existsSync(secretPath)) return fs.readFileSync(secretPath, 'utf8').trim();
  } catch (_) { /* ignora */ }
  const secret = crypto.randomBytes(48).toString('hex');
  try { fs.writeFileSync(secretPath, secret, { mode: 0o600 }); } catch (_) { /* ignora */ }
  return secret;
}

// ── Arranque do backend Express no app empacotado ─────────────────────────────
// Em produção corremos o backend como utilityProcess (Node), apontando o SQLite
// para userData (gravável) e mandando-o servir o frontend na mesma origem.
function startBackend() {
  const userData = app.getPath('userData');

  // Log de arranque em ARQUIVO — essencial para diagnosticar falhas na máquina do
  // cliente (lá não há console). Fica em <userData>/backend.log.
  const logPath = path.join(userData, 'backend.log');
  let logStream = null;
  try { logStream = fs.createWriteStream(logPath, { flags: 'a' }); } catch (_) { /* ignora */ }
  const log = (line) => {
    const msg = `[${new Date().toISOString()}] ${line}`;
    console.log(msg);
    try { if (logStream) logStream.write(msg + '\n'); } catch (_) { /* ignora */ }
  };

  // Empacotado: backend e frontend ficam FORA do asar, em resources/ (extraResources),
  // para os módulos nativos (sqlite3/bcrypt) carregarem do filesystem real e o backend
  // servir o frontend sem o overhead do asar virtual. Em dev usam o caminho do projeto.
  const backendEntry = isDev
    ? path.join(__dirname, '..', 'backend', 'src', 'server.js')
    : path.join(process.resourcesPath, 'backend', 'src', 'server.js');
  const frontendDist = isDev
    ? path.join(__dirname, '..', 'frontend', 'dist')
    : path.join(process.resourcesPath, 'frontend', 'dist');

  log('--- arranque do backend ---');
  log(`resourcesPath=${process.resourcesPath}`);
  log(`backendEntry=${backendEntry} (existe=${fs.existsSync(backendEntry)})`);
  log(`frontendDist=${frontendDist} (existe=${fs.existsSync(frontendDist)})`);
  log(`BACKEND_PORT=${BACKEND_PORT}`);

  const env = {
    ...process.env,
    NODE_ENV: 'production',
    PORT: String(BACKEND_PORT),
    DATABASE_PATH: path.join(userData, 'canto_da_pedra.sqlite'),
    RUN_MIGRATIONS_ON_BOOT: 'true',
    SERVE_FRONTEND: 'true',
    FRONTEND_DIST: frontendDist,
    JWT_SECRET: getOrCreateJwtSecret(),
    JWT_ACCESS_TOKEN_EXPIRATION: process.env.JWT_ACCESS_TOKEN_EXPIRATION || '15m',
    JWT_REFRESH_TOKEN_EXPIRATION: process.env.JWT_REFRESH_TOKEN_EXPIRATION || '7d',
    FRONTEND_URL: `http://127.0.0.1:${BACKEND_PORT}`,
    ADMIN_FRONTEND_URL: `http://127.0.0.1:${BACKEND_PORT}`,
  };

  try {
    backendProcess = utilityProcess.fork(backendEntry, [], { env, stdio: 'pipe' });
  } catch (err) {
    log(`FALHA ao iniciar o processo do backend: ${err && err.message}`);
    throw err;
  }
  backendProcess.stdout?.on('data', (d) => log('[out] ' + d.toString().trim()));
  backendProcess.stderr?.on('data', (d) => log('[err] ' + d.toString().trim()));
  backendProcess.on('exit', (code) => log(`backend terminou (código ${code})`));
  return backendProcess;
}

// Aguarda o /health responder OK, com timeout. Resolve true/false.
function waitForBackend(timeoutMs = 60000) {
  const started = Date.now();
  return new Promise((resolve) => {
    const tryOnce = () => {
      const req = http.get({ host: '127.0.0.1', port: BACKEND_PORT, path: '/health', timeout: 1500 }, (res) => {
        res.resume();
        if (res.statusCode === 200) return resolve(true);
        retry();
      });
      req.on('error', retry);
      req.on('timeout', () => { req.destroy(); retry(); });
    };
    const retry = () => {
      if (Date.now() - started > timeoutMs) return resolve(false);
      setTimeout(tryOnce, 400);
    };
    tryOnce();
  });
}

function showBackendError(detail) {
  const logPath = path.join(app.getPath('userData'), 'backend.log');
  dialog.showErrorBox(
    'Falha ao iniciar o servidor',
    'O motor interno do aplicativo não iniciou corretamente.\n\n' +
    'Tente reabrir o programa. Se o problema persistir, contacte o suporte.\n\n' +
    `Detalhe técnico: ${detail || 'tempo limite ao aguardar o servidor.'}\n\n` +
    `Log técnico (envie ao suporte): ${logPath}`,
  );
}

async function getDevUrl() {
  const ports = [5173, 5174, 5175, 5176];
  for (const port of ports) {
    try {
      const response = await fetch(`http://localhost:${port}`);
      if (response.ok) return `http://localhost:${port}`;
    } catch (e) { continue; }
  }
  return 'http://localhost:5173';
}

async function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    show: false,
    frame: false,
    transparent: false,
    backgroundColor: '#faf8f4', // evita flash branco/preto antes do React montar (tema claro)
    icon: path.join(__dirname, '../assets/logo.png'),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
    },
  });

  let startURL;
  if (isDev) {
    startURL = await getDevUrl();
  } else {
    // Produção: sobe o backend e só carrega a UI quando o servidor responde.
    let backendOk = false;
    try {
      BACKEND_PORT = await findUsablePort(BACKEND_PORT);
      startBackend();
      backendProcess.on('exit', (code) => {
        if (code !== 0 && mainWindow && !mainWindow.isDestroyed()) {
          showBackendError(`o servidor terminou inesperadamente (código ${code}).`);
        }
      });
      backendOk = await waitForBackend();
    } catch (err) {
      showBackendError(err.message);
      app.quit();
      return;
    }
    if (!backendOk) {
      showBackendError();
      app.quit();
      return;
    }
    startURL = `http://127.0.0.1:${BACKEND_PORT}`;
  }

  mainWindow.loadURL(startURL);

  mainWindow.webContents.on('did-fail-load', (_e, errorCode, errorDesc) => {
    if (!isDev) showBackendError(`não foi possível carregar a interface (${errorDesc}).`);
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    mainWindow.maximize();
  });

  mainWindow.on('closed', () => { mainWindow = null; });
  Menu.setApplicationMenu(null);
}

app.whenReady().then(() => {
  createWindow();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// Encerra o backend junto com o app.
app.on('before-quit', () => {
  if (backendProcess) {
    try { backendProcess.kill(); } catch (_) { /* ignora */ }
    backendProcess = null;
  }
});

app.on('activate', () => {
  if (mainWindow === null) createWindow();
});

// ── IPC para a barra de título personalizada ──────────────────────────────────
ipcMain.handle('get-app-version', () => app.getVersion());
ipcMain.handle('is-window-maximized', () => (mainWindow ? mainWindow.isMaximized() : false));
ipcMain.on('minimize-window', () => mainWindow && mainWindow.minimize());
ipcMain.on('toggle-maximize-window', () => {
  if (!mainWindow) return;
  if (mainWindow.isMaximized()) mainWindow.unmaximize();
  else mainWindow.maximize();
});
ipcMain.on('close-window', () => mainWindow && mainWindow.close());
