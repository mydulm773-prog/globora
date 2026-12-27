const { app, BrowserWindow, Menu, shell, utilityProcess, dialog } = require("electron");
const net = require("node:net");
const path = require("node:path");
const fs = require("node:fs");

let serverProcess = null;
let serverPort = 0;
let quitting = false;

function reservePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      const port = typeof address === "object" && address ? address.port : 0;
      server.close(error => error ? reject(error) : resolve(port));
    });
  });
}

async function waitForServer(url) {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(1200) });
      if (response.ok || response.status < 500) return;
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  throw new Error("GLOBORA Office local service did not become ready.");
}

async function startLocalOfficeServer() {
  const standaloneDir = path.join(app.getAppPath(), ".next", "standalone");
  const serverFile = path.join(standaloneDir, "server.js");
  if (!fs.existsSync(serverFile)) throw new Error("The packaged GLOBORA Office server is missing.");
  serverPort = await reservePort();
  serverProcess = utilityProcess.fork(serverFile, [], {
    cwd: standaloneDir,
    env: { ...process.env, PORT: String(serverPort), HOSTNAME: "127.0.0.1" },
    stdio: "pipe",
  });
  serverProcess.on("exit", code => {
    if (!quitting && code !== 0) dialog.showErrorBox("GLOBORA Office", "The local office service stopped unexpectedly.");
  });
  await waitForServer(`http://127.0.0.1:${serverPort}/office`);
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 940,
    minWidth: 980,
    minHeight: 680,
    show: false,
    title: "GLOBORA Office",
    backgroundColor: "#f5f7fc",
    autoHideMenuBar: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  const localOrigin = `http://127.0.0.1:${serverPort}`;
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("https://") || url.startsWith("mailto:")) shell.openExternal(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (event, url) => {
    if (!url.startsWith(localOrigin)) {
      event.preventDefault();
      if (url.startsWith("https://") || url.startsWith("mailto:")) shell.openExternal(url);
    }
  });
  win.once("ready-to-show", () => win.show());
  win.loadURL(`${localOrigin}/office`);
  return win;
}

function installMenu() {
  const template = [
    { label: "File", submenu: [
      { label: "New Window", accelerator: "Ctrl+N", click: () => createWindow() },
      { type: "separator" },
      { role: "quit", label: "Exit GLOBORA Office" },
    ] },
    { label: "View", submenu: [
      { role: "reload", label: "Reload workspace" },
      { role: "togglefullscreen", label: "Full Screen", accelerator: "F11" },
      { role: "zoomIn" },
      { role: "zoomOut" },
      { role: "resetZoom" },
    ] },
    { label: "Window", submenu: [
      { role: "minimize" },
      { role: "close" },
    ] },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

app.whenReady().then(async () => {
  try {
    await startLocalOfficeServer();
    installMenu();
    createWindow();
    app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
  } catch (error) {
    dialog.showErrorBox("GLOBORA Office could not start", error instanceof Error ? error.message : String(error));
    app.quit();
  }
});

app.on("before-quit", () => {
  quitting = true;
  if (serverProcess) serverProcess.kill();
});
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
