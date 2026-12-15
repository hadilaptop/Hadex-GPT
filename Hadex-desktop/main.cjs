const { app, BrowserWindow, WebContentsView, ipcMain, shell, dialog, session } = require("electron");
const path = require("node:path");
const fs = require("node:fs");
const { execFile } = require("node:child_process");
const installGoogleAuth = require("./google-auth.cjs");
const installHadexAccountAuth = require("./hadex-account-auth.cjs");
const workspaceUI = require("./workspace-ui.cjs");

const CHATGPT_URL = "https://chatgpt.com/";
const PARTITION = "persist:hadex-chatgpt";
const WORKSPACE_CONFIG = path.join(app.getPath("appData"), "Hadex GPT", "config.json");
const TAB_BAR_HEIGHT = 36;
const MIN_CONTENT_HEIGHT = 200;

let mainWindow = null;
let currentChatGPTTheme = null;
let activeTabId = null;
let nextTabNumber = 1;
let workspaceConfig = { workspace: "", root: "", error: "" };
const tabs = new Map();
const HADEX_START_DIR = path.resolve(__dirname, "..", "start");
const HADEX_START_BAT = path.join(HADEX_START_DIR, "start-Hadex-GPT.bat");
let hadexConnectionState = { state: "checking", connected: false };
let connectionStartDeadline = 0;
let connectionPollTimer = null;

function powershellQuote(value) {
  return "'" + String(value).replace(/'/g, "''") + "'";
}

function runPowerShell(script) {
  const encoded = Buffer.from(script, "utf16le").toString("base64");
  return new Promise((resolve, reject) => {
    execFile("powershell.exe", ["-NoLogo", "-NoProfile", "-NonInteractive", "-EncodedCommand", encoded], {
      windowsHide: true,
      timeout: 20000,
      maxBuffer: 1024 * 1024
    }, (error, stdout, stderr) => {
      if (error) {
        reject(new Error((stderr || error.message || "PowerShell command failed").trim()));
        return;
      }
      resolve(String(stdout || "").trim());
    });
  });
}

function setHadexConnectionState(state, connected) {
  if (hadexConnectionState.state === state && hadexConnectionState.connected === connected) return;
  hadexConnectionState = { state, connected };
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("connection:state", hadexConnectionState);
  }
}

async function findHadexConnection() {
  if (process.platform !== "win32") return false;
  const target = powershellQuote(path.join(HADEX_START_DIR, "Hadex-GPT.exe"));
  const script = `$target = ${target}
$matches = @(Get-CimInstance -ClassName Win32_Process -Filter "Name='Hadex-GPT.exe'" | Where-Object {
  $_.ExecutablePath -and $_.ExecutablePath -ieq $target -and $_.CommandLine -match '(?i)\\brun\\s+--profile\\s+Hadex-GPT\\b'
})
if ($matches.Count -gt 0) { 'connected' } else { 'disconnected' }`;
  return (await runPowerShell(script)) === "connected";
}

async function refreshHadexConnectionState() {
  try {
    const connected = await findHadexConnection();
    if (connected) {
      connectionStartDeadline = 0;
      setHadexConnectionState("connected", true);
    } else if (connectionStartDeadline && Date.now() < connectionStartDeadline) {
      setHadexConnectionState("starting", false);
    } else {
      connectionStartDeadline = 0;
      setHadexConnectionState("disconnected", false);
    }
  } catch (error) {
    console.warn("Could not check Hadex connection:", error.message);
    if (!connectionStartDeadline || Date.now() >= connectionStartDeadline) {
      connectionStartDeadline = 0;
      setHadexConnectionState("disconnected", false);
    }
  }
  return hadexConnectionState;
}

async function restartHadexConnection() {
  if (process.platform !== "win32") throw new Error("Hadex connection restart is supported on Windows only.");
  if (!fs.existsSync(HADEX_START_BAT)) throw new Error("Start file not found: " + HADEX_START_BAT);

  setHadexConnectionState("restarting", false);
  connectionStartDeadline = Date.now() + 45000;

  const target = powershellQuote(path.join(HADEX_START_DIR, "Hadex-GPT.exe"));
  const stopScript = `$target = ${target}
$matches = @(Get-CimInstance -ClassName Win32_Process -Filter "Name='Hadex-GPT.exe'" | Where-Object {
  $_.ExecutablePath -and $_.ExecutablePath -ieq $target -and $_.CommandLine -match '(?i)\\brun\\s+--profile\\s+Hadex-GPT\\b'
})
foreach ($item in $matches) { Stop-Process -Id $item.ProcessId -Force -ErrorAction Stop }
Start-Sleep -Milliseconds 500
'stopped'`;
  await runPowerShell(stopScript);

  await new Promise((resolve, reject) => {
    const command = `start "" /D "${HADEX_START_DIR}" "${HADEX_START_BAT}"`;
    execFile("cmd.exe", ["/d", "/s", "/c", command], { windowsHide: false, timeout: 15000 }, (error, _stdout, stderr) => {
      if (error) reject(new Error((stderr || error.message || "Could not launch start file").trim()));
      else resolve();
    });
  });

  setHadexConnectionState("starting", false);
  void refreshHadexConnectionState();
  return hadexConnectionState;
}

app.setName("Hadex Desktop");
if (process.platform === "win32") app.setAppUserModelId("com.hadex.desktop");

function isSafeWebUrl(value) {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

function assertTrustedUi(event) {
  if (!mainWindow || event.sender !== mainWindow.webContents) {
    throw new Error("Untrusted IPC sender");
  }
}

function assertTrustedChatGPTTab(event) {
  const tab = [...tabs.values()].find((item) => item.view.webContents === event.sender);
  if (!tab) throw new Error("Untrusted ChatGPT tab IPC sender");
  let url;
  try { url = new URL(event.sender.getURL()); } catch (_) {
    throw new Error("Workspace controls are available only in ChatGPT tabs");
  }
  if (url.protocol !== "https:" || !(url.hostname === "chatgpt.com" || url.hostname.endsWith(".chatgpt.com"))) {
    throw new Error("Workspace controls are available only in ChatGPT tabs");
  }
}

function readWorkspaceConfig() {
  if (!fs.existsSync(WORKSPACE_CONFIG)) {
    const defaultRoot = path.join(app.getPath("documents"), "Hadex Workspace");
    try { fs.mkdirSync(defaultRoot, { recursive: true }); } catch (_) {}
    try {
      fs.mkdirSync(path.dirname(WORKSPACE_CONFIG), { recursive: true });
      fs.writeFileSync(WORKSPACE_CONFIG, JSON.stringify({
        root: defaultRoot,
        workspace: path.basename(defaultRoot) || defaultRoot
      }, null, 2), "utf8");
    } catch (error) {
      workspaceConfig = { workspace: "", root: "", error: "Could not create workspace config: " + error.message };
      updateWorkspaceBar();
      return workspaceConfig;
    }
  }

  try {
    const parsed = JSON.parse(fs.readFileSync(WORKSPACE_CONFIG, "utf8"));
    const root = typeof parsed.root === "string" ? parsed.root : "";
    const workspace = typeof parsed.workspace === "string" && parsed.workspace.trim()
      ? parsed.workspace
      : (root ? path.basename(root) : "");
    workspaceConfig = { workspace, root, error: "" };
  } catch (error) {
    workspaceConfig = { workspace: "", root: "", error: "Invalid workspace config: " + error.message };
  }
  updateWorkspaceBar();
  return workspaceConfig;
}

function writeWorkspaceRoot(root) {
  const selectedRoot = path.resolve(String(root || ""));
  let stat;
  try { stat = fs.statSync(selectedRoot); } catch (_) {
    return { ...workspaceConfig, error: "The selected workspace folder is unavailable." };
  }
  if (!stat.isDirectory()) return { ...workspaceConfig, error: "The selected workspace path is not a folder." };

  let parsed = {};
  try {
    parsed = JSON.parse(fs.readFileSync(WORKSPACE_CONFIG, "utf8"));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) parsed = {};
  } catch (_) {}
  parsed.root = selectedRoot;
  parsed.workspace = path.basename(selectedRoot) || selectedRoot;

  try {
    fs.mkdirSync(path.dirname(WORKSPACE_CONFIG), { recursive: true });
    const temporaryPath = WORKSPACE_CONFIG + ".tmp";
    fs.writeFileSync(temporaryPath, JSON.stringify(parsed, null, 2), "utf8");
    fs.renameSync(temporaryPath, WORKSPACE_CONFIG);
  } catch (error) {
    workspaceConfig = { workspace: "", root: "", error: "Failed to save workspace: " + error.message };
    updateWorkspaceBar();
    return workspaceConfig;
  }
  return readWorkspaceConfig();
}

function installWorkspaceIpc() {
  ipcMain.handle("hadex:get-workspace", (event) => {
    assertTrustedChatGPTTab(event);
    return workspaceConfig;
  });
  ipcMain.handle("hadex:pick-workspace", async (event) => {
    assertTrustedChatGPTTab(event);
    const parent = mainWindow && !mainWindow.isDestroyed() ? mainWindow : undefined;
    const result = await dialog.showOpenDialog(parent, {
      title: "Select Hadex workspace folder",
      defaultPath: workspaceConfig.root || app.getPath("documents"),
      properties: ["openDirectory", "createDirectory"]
    });
    if (result.canceled || !result.filePaths || !result.filePaths.length) return workspaceConfig;
    return writeWorkspaceRoot(result.filePaths[0]);
  });
}

function updateWorkspaceBarForWebContents(wc) {
  if (!wc || wc.isDestroyed()) return;
  const data = JSON.stringify(workspaceConfig);
  const script = "try { if (window.__hadexApplyWorkspace) window.__hadexApplyWorkspace(" + data + "); } catch (_) {}";
  wc.executeJavaScript(script).catch(() => {});
}

function updateWorkspaceBar() {
  for (const tab of tabs.values()) updateWorkspaceBarForWebContents(tab.view.webContents);
}

function installWorkspaceUI(wc) {
  if (!wc || wc.isDestroyed()) return;
  let url;
  try { url = new URL(wc.getURL()); } catch (_) { return; }
  if (url.protocol !== "https:" || !(url.hostname === "chatgpt.com" || url.hostname.endsWith(".chatgpt.com"))) return;
  const script = "(" + workspaceUI.toString() + ")();";
  wc.executeJavaScript(script)
    .then(() => setTimeout(() => updateWorkspaceBarForWebContents(wc), 150))
    .catch(() => {});
}

function applyWindowsCaptionColor() {
  if (process.platform !== "win32" || !mainWindow || mainWindow.isDestroyed()) return;

  // Keep one PowerShell process alive; the native caption is always black.
  const state = applyWindowsCaptionColor;
  state.pending = true;

  if (!state.worker || state.worker.killed) {
    const { spawn } = require("node:child_process");
    const script = String.raw`
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class HadexDwm {
  [DllImport("dwmapi.dll")]
  public static extern int DwmSetWindowAttribute(IntPtr hwnd, int attribute, ref int value, int size);
}
'@
[Console]::Out.WriteLine('READY')
while (($line = [Console]::In.ReadLine()) -ne $null) {
  try {
    $request = ConvertFrom-Json -InputObject $line
    $hwnd = [IntPtr]([Int64]$request.hwnd)
    $caption = [int]$request.caption
    $text = [int]$request.text
    $captionResult = [HadexDwm]::DwmSetWindowAttribute($hwnd, 35, [ref]$caption, 4)
    $textResult = [HadexDwm]::DwmSetWindowAttribute($hwnd, 36, [ref]$text, 4)
    $response = @{ ok = ($captionResult -eq 0 -and $textResult -eq 0); captionResult = $captionResult; textResult = $textResult }
    [Console]::Out.WriteLine((ConvertTo-Json -InputObject $response -Compress))
  } catch {
    [Console]::Out.WriteLine((ConvertTo-Json -InputObject @{ ok = $false; error = $_.Exception.Message } -Compress))
  }
}`;
    const worker = spawn("powershell.exe", ["-NoLogo", "-NoProfile", "-NonInteractive", "-Command", script], {
      windowsHide: true,
      stdio: ["pipe", "pipe", "pipe"]
    });
    state.worker = worker;
    state.ready = false;
    state.busy = false;
    state.output = "";
    worker.stdout.setEncoding("utf8");
    worker.stdout.on("data", (chunk) => {
      state.output += chunk;
      const lines = state.output.split(/\r?\n/);
      state.output = lines.pop() || "";
      for (const line of lines) {
        if (line === "READY") {
          state.ready = true;
          flushCaptionColor();
          continue;
        }
        if (!line.trim()) continue;
        try {
          const result = JSON.parse(line);
          state.busy = false;
          if (!result.ok) console.warn("Windows caption color update failed:", result.error || result);
          flushCaptionColor();
        } catch (error) {
          console.warn("Could not read Windows caption color response:", error.message);
        }
      }
    });
    worker.stderr.setEncoding("utf8");
    worker.stderr.on("data", (chunk) => console.warn("Caption color worker:", chunk.trim()));
    worker.on("error", (error) => {
      state.worker = null;
      state.ready = false;
      state.busy = false;
      console.warn("Could not start caption color worker:", error.message);
    });
    worker.on("exit", (code) => {
      if (state.worker === worker) state.worker = null;
      state.ready = false;
      state.busy = false;
      if (code !== 0 && code !== null) console.warn("Caption color worker exited:", code);
    });
    if (!state.shutdownHookAdded) {
      state.shutdownHookAdded = true;
      app.once("before-quit", () => {
        if (state.worker && !state.worker.killed) state.worker.stdin.end();
      });
    }
  }

  flushCaptionColor();

  function flushCaptionColor() {
    if (!state.worker || !state.ready || state.busy || !state.pending) return;
    if (!mainWindow || mainWindow.isDestroyed()) return;
    const nativeHandle = mainWindow.getNativeWindowHandle();
    const hwnd = nativeHandle.length >= 8
      ? nativeHandle.readBigUInt64LE(0).toString()
      : String(nativeHandle.readUInt32LE(0));
    state.pending = false;
    state.busy = true;
    try {
      state.worker.stdin.write(JSON.stringify({
        hwnd,
        caption: 0x000000,
        text: 0xFFFFFF
      }) + "\n");
    } catch (error) {
      state.busy = false;
      state.pending = true;
      console.warn("Could not send Windows caption color update:", error.message);
    }
  }
}

function publishChatGPTTheme() {
  if (!mainWindow || mainWindow.isDestroyed() || !currentChatGPTTheme) return;
  const theme = currentChatGPTTheme;
  void mainWindow.webContents.executeJavaScript(
    `window.dispatchEvent(new CustomEvent("hadex-theme-change", { detail: "${theme}" }));`
  ).catch((error) => {
    console.warn("Could not update the tab-strip theme:", error.message);
  });
}

function getTabState() {
  return [...tabs.values()].map((tab) => ({
    id: tab.id,
    title: tab.title,
    url: tab.url,
    isLoading: tab.isLoading,
    isActive: tab.id === activeTabId
  }));
}

function publishTabState() {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("tabs:state", getTabState());
  }
}

function updateTabBounds() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const [width, height] = mainWindow.getContentSize();
  const bounds = {
    x: 0,
    y: TAB_BAR_HEIGHT,
    width,
    height: Math.max(MIN_CONTENT_HEIGHT, height - TAB_BAR_HEIGHT)
  };
  for (const tab of tabs.values()) {
    tab.view.setBounds(bounds);
    tab.view.setVisible(tab.id === activeTabId);
  }
}

function activateTab(tabId) {
  if (!tabs.has(tabId)) return;
  activeTabId = tabId;
  updateTabBounds();
  publishTabState();
}

function cycleTab(direction) {
  const ids = [...tabs.keys()];
  if (ids.length < 2) return;
  const currentIndex = ids.indexOf(activeTabId);
  const nextIndex = (currentIndex + direction + ids.length) % ids.length;
  activateTab(ids[nextIndex]);
}

function handleShortcuts(webContents, tabId = null) {
  webContents.on("before-input-event", (event, input) => {
    if (input.type !== "keyDown" || !(input.control || input.meta)) return;
    const key = input.key.toLowerCase();
    if (key === "t") {
      event.preventDefault();
      createTab(CHATGPT_URL);
    } else if (key === "w") {
      event.preventDefault();
      closeTab(tabId || activeTabId);
    } else if (key === "r") {
      event.preventDefault();
      const tab = tabs.get(tabId || activeTabId);
      if (tab) tab.view.webContents.reload();
    } else if (key === "tab") {
      event.preventDefault();
      cycleTab(input.shift ? -1 : 1);
    } else if (key === "0") {
      event.preventDefault();
      const tab = tabs.get(tabId || activeTabId);
      if (tab) tab.view.webContents.setZoomLevel(0);
    }
  });
}

function createTab(url = CHATGPT_URL) {
  if (!mainWindow || mainWindow.isDestroyed()) return null;

  const id = "tab-" + nextTabNumber++;
  const view = new WebContentsView({
    webPreferences: {
      partition: PARTITION,
      preload: path.join(__dirname, "preload.cjs"),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      webviewTag: false
    }
  });

  // Keep Chromium's native Ctrl+mouse-wheel zoom independent for each tab.
  view.webContents.setZoomMode("isolated");

  const tab = { id, title: "ChatGPT", url, isLoading: true, view };
  tabs.set(id, tab);
  mainWindow.contentView.addChildView(view);
  view.setBounds({ x: 0, y: TAB_BAR_HEIGHT, width: 1, height: MIN_CONTENT_HEIGHT });
  view.setVisible(false);

  view.webContents.setWindowOpenHandler(({ url: targetUrl }) => {
    if (isSafeWebUrl(targetUrl)) createTab(targetUrl);
    else if (targetUrl.startsWith("mailto:")) void shell.openExternal(targetUrl);
    return { action: "deny" };
  });

  view.webContents.on("will-navigate", (event, targetUrl) => {
    if (!isSafeWebUrl(targetUrl)) event.preventDefault();
  });
  view.webContents.on("will-redirect", (event, targetUrl) => {
    if (!isSafeWebUrl(targetUrl)) event.preventDefault();
  });
  view.webContents.on("page-title-updated", (_event, title) => {
    tab.title = title || "ChatGPT";
    publishTabState();
  });

  const updateUrl = (_event, currentUrl) => {
    tab.url = currentUrl;
    publishTabState();
  };
  view.webContents.on("did-navigate", updateUrl);
  view.webContents.on("did-navigate-in-page", updateUrl);
  view.webContents.on("did-start-loading", () => {
    tab.isLoading = true;
    publishTabState();
  });
  view.webContents.on("did-stop-loading", () => {
    tab.isLoading = false;
    publishTabState();
  });
  view.webContents.on("render-process-gone", () => {
    tab.title = "Tab crashed";
    tab.isLoading = false;
    publishTabState();
  });
  view.webContents.on("destroyed", () => {
    if (!tabs.has(id)) return;
    tabs.delete(id);
    if (activeTabId === id) {
      const nextId = tabs.keys().next().value;
      if (nextId) activateTab(nextId);
      else {
        activeTabId = null;
        createTab(CHATGPT_URL);
      }
    } else {
      publishTabState();
    }
  });

  handleShortcuts(view.webContents, id);
  view.webContents.on("did-finish-load", () => installWorkspaceUI(view.webContents));
  activateTab(id);
  void view.webContents.loadURL(url).catch((error) => {
    tab.title = "Unable to load page";
    tab.isLoading = false;
    publishTabState();
    console.error("Tab navigation failed:", error.message);
  });
  return id;
}

function closeTab(tabId) {
  const tab = tabs.get(tabId);
  if (!tab || !mainWindow) return;

  const ids = [...tabs.keys()];
  const closingIndex = ids.indexOf(tabId);
  const wasActive = activeTabId === tabId;
  mainWindow.contentView.removeChildView(tab.view);
  tabs.delete(tabId);

  if (wasActive) {
    const remainingIds = [...tabs.keys()];
    activeTabId = remainingIds.length
      ? remainingIds[Math.min(closingIndex, remainingIds.length - 1)]
      : null;
  }

  tab.view.webContents.close();
  if (tabs.size === 0) createTab(CHATGPT_URL);
  else {
    updateTabBounds();
    publishTabState();
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 900,
    minWidth: 760,
    minHeight: 520,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: "#202124",
    title: "Hadex GPT Desktop",
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true
    }
  });

  // Apply the fixed black native caption as soon as the window is created.
  applyWindowsCaptionColor();

  handleShortcuts(mainWindow.webContents);
  mainWindow.webContents.on("did-finish-load", publishChatGPTTheme);

  ipcMain.handle("tabs:get-state", (event) => {
    assertTrustedUi(event);
    return getTabState();
  });
  ipcMain.handle("tabs:create", (event) => {
    assertTrustedUi(event);
    return createTab(CHATGPT_URL);
  });
  ipcMain.handle("tabs:select", (event, tabId) => {
    assertTrustedUi(event);
    activateTab(tabId);
  });
  ipcMain.handle("tabs:reload", (event, tabId) => {
    assertTrustedUi(event);
    const tab = tabs.get(tabId);
    if (!tab || tab.view.webContents.isDestroyed()) return false;
    tab.view.webContents.reload();
    return true;
  });
  ipcMain.handle("tabs:close", (event, tabId) => {
    assertTrustedUi(event);
    closeTab(tabId);
  });
  ipcMain.handle("connection:get-status", async (event) => {
    assertTrustedUi(event);
    return await refreshHadexConnectionState();
  });
  ipcMain.handle("connection:restart", async (event) => {
    assertTrustedUi(event);
    return await restartHadexConnection();
  });

  ipcMain.on("chatgpt:theme", (event, theme) => {
    const isChatGPTTab = [...tabs.values()].some((tab) => tab.view.webContents === event.sender);
    if (!isChatGPTTab || (theme !== "light" && theme !== "dark")) return;
    currentChatGPTTheme = theme;
    publishChatGPTTheme();
  });

  ipcMain.on("chatgpt:zoom", (event, direction) => {
    if (direction !== -1 && direction !== 1) return;
    const tab = [...tabs.values()].find((item) => item.view.webContents === event.sender);
    if (!tab || tab.view.webContents.isDestroyed()) return;

    const currentLevel = tab.view.webContents.getZoomLevel();
    const nextLevel = Math.max(-7, Math.min(9, currentLevel + direction));
    if (nextLevel !== currentLevel) tab.view.webContents.setZoomLevel(nextLevel);
  });

  mainWindow.on("resize", updateTabBounds);

  // Keep the native caption black in both active and inactive window states.
  const restoreCaptionColor = () => applyWindowsCaptionColor();
  mainWindow.on("focus", restoreCaptionColor);
  mainWindow.on("blur", restoreCaptionColor);
  mainWindow.on("restore", restoreCaptionColor);

  mainWindow.once("ready-to-show", () => {
  mainWindow.maximize();
  mainWindow.show();
});
  mainWindow.on("closed", () => {
    mainWindow = null;
    activeTabId = null;
    tabs.clear();
  });

  void mainWindow.loadFile(path.join(__dirname, "index.html"));
  createTab(CHATGPT_URL);
}

const hasSingleInstanceLock = app.requestSingleInstanceLock();
if (!hasSingleInstanceLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
  app.whenReady().then(() => {
    installWorkspaceIpc();
    installHadexAccountAuth({
      app,
      ipcMain,
      BrowserWindow,
      googleSession: session.fromPartition(PARTITION),
      getMainWindow: () => mainWindow
    });
    installGoogleAuth({
      app,
      ipcMain,
      session,
      dialog,
      onAuthenticated: async () => {
        for (const tab of tabs.values()) {
          if (tab.view && !tab.view.webContents.isDestroyed()) tab.view.webContents.reload();
        }
      },
      onLoggedOut: async () => {
        for (const tab of tabs.values()) {
          if (tab.view && !tab.view.webContents.isDestroyed()) tab.view.webContents.reload();
        }
      }
    });
    readWorkspaceConfig();
    fs.watchFile(WORKSPACE_CONFIG, { interval: 700 }, readWorkspaceConfig);
    createWindow();
    void refreshHadexConnectionState();
    connectionPollTimer = setInterval(() => { void refreshHadexConnectionState(); }, 2500);
    if (connectionPollTimer.unref) connectionPollTimer.unref();
    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });
}

app.on("will-quit", () => {
  fs.unwatchFile(WORKSPACE_CONFIG);
  if (connectionPollTimer) clearInterval(connectionPollTimer);
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});