"use strict";

const { safeStorage } = require("electron");

const crypto = require("node:crypto");
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const API_BASE = "https://hadex-security-api.aimanhadi10011.workers.dev";
const CALLBACK_HOST = "127.0.0.1";
const LOGIN_TIMEOUT_MS = 10 * 60 * 1000;
const DIAGNOSTIC_FILE = path.join(__dirname, "hadex-auth-diagnostic.log");

function authDiagnostic(event, details) {
  try {
    fs.appendFileSync(DIAGNOSTIC_FILE, JSON.stringify({
      time: new Date().toISOString(),
      event,
      ...(details || {})
    }) + require("node:os").EOL, "utf8");
  } catch (_) {}
}

function b64url(value) {
  return Buffer.from(value).toString("base64url");
}

function installHadexAccountAuth({ app, ipcMain, BrowserWindow, googleSession, getMainWindow }) {
  let loginInProgress = false;
  let accessToken = null;
  let account = null;
  let currentStage = "آماده‌سازی ورود";

  const tokenFile = path.join(app.getPath("userData"), "hadex-account-session.bin");

  function readStoredRefreshToken() {
    try {
      if (!app.isPackaged && !fs.existsSync(tokenFile)) return null;
      if (!fs.existsSync(tokenFile)) return null;
      if (!safeStorage || !safeStorage.isEncryptionAvailable()) return null;
      const encrypted = fs.readFileSync(tokenFile);
      return safeStorage.decryptString(encrypted);
    } catch (_) {
      return null;
    }
  }

  function storeRefreshToken(token) {
    if (!safeStorage || !safeStorage.isEncryptionAvailable()) {
      throw new Error("ذخیره امن نشست در این ویندوز در دسترس نیست؛ ورود پایدار انجام نشد.");
    }
    const encrypted = safeStorage.encryptString(token);
    fs.mkdirSync(path.dirname(tokenFile), { recursive: true });
    fs.writeFileSync(tokenFile, encrypted, { mode: 0o600 });
  }

  function clearStoredSession() {
    accessToken = null;
    account = null;
    try { if (fs.existsSync(tokenFile)) fs.unlinkSync(tokenFile); } catch (_) {}
  }

  async function api(pathname, body, token) {
    const response = await fetch(API_BASE + pathname, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        ...(body === undefined ? {} : { "content-type": "application/json" }),
        ...(token ? { authorization: "Bearer " + token } : {})
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      signal: AbortSignal.timeout(20000)
    });
    let data = {};
    try { data = await response.json(); } catch (_) {}
    if (!response.ok) {
      const error = new Error((data.title || data.code || "درخواست حساب Hadex ناموفق بود.") + " (HTTP " + response.status + "، " + pathname + ")");
      error.status = response.status;
      error.code = data.code || "";
      throw error;
    }
    return data;
  }

  async function refreshSession() {
    const refreshToken = readStoredRefreshToken();
    if (!refreshToken) return false;
    try {
      const tokens = await api("/v1/token/refresh", { refresh_token: refreshToken });
      if (!tokens.refresh_token || !tokens.access_token) throw new Error("پاسخ تمدید نشست ناقص است.");
      currentStage = "ذخیره امن نشست";
      storeRefreshToken(tokens.refresh_token);
      accessToken = tokens.access_token;
      currentStage = "تأیید حساب در سرور";
      const profile = await api("/v1/account/me", undefined, accessToken);
      account = profile.account || null;
      return !!account;
    } catch (_) {
      clearStoredSession();
      return false;
    }
  }

  async function status() {
    if (!accessToken && !loginInProgress) await refreshSession();
    return {
      authenticated: !!(accessToken && account),
      inProgress: loginInProgress,
      account: account ? { email: account.email || "", id: account.id || "" } : null
    };
  }

  function waitForCallback(server, expectedState) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error("مهلت ورود Google به پایان رسید."));
        try { server.close(); } catch (_) {}
      }, LOGIN_TIMEOUT_MS);

      server.on("request", (request, response) => {
        const url = new URL(request.url || "/", "http://" + CALLBACK_HOST);
        if (url.pathname !== "/oauth/callback") {
          response.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
          response.end("Not found");
          return;
        }

        const code = url.searchParams.get("code");
        const state = url.searchParams.get("state");
        const oauthError = url.searchParams.get("error");
        if (oauthError) {
          response.writeHead(400, { "content-type": "text/html; charset=utf-8" });
          response.end("<h3>Hadex sign-in was cancelled. You can close this tab.</h3>");
          clearTimeout(timer);
          try { server.close(); } catch (_) {}
          reject(new Error("Google sign-in was cancelled: " + oauthError));
          return;
        }
        if (!code || !state || state !== expectedState) {
          response.writeHead(400, { "content-type": "text/html; charset=utf-8" });
          response.end("<h3>Invalid sign-in response. You can close this tab.</h3>");
          return;
        }

        response.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
        response.end("<!doctype html><meta charset=utf-8><title>Hadex</title><h3>ورود به Hadex انجام شد. می‌توانید این صفحه را ببندید.</h3>");
        clearTimeout(timer);
        try { server.close(); } catch (_) {}
        resolve({ code, state });
      });
      server.on("error", error => {
        clearTimeout(timer);
        reject(error);
      });
    });
  }

  async function login() {
    authDiagnostic("hadex_login_invoked", { inProgress: loginInProgress });
    if (loginInProgress) throw new Error("ورود حساب Hadex در حال انجام است.");
    loginInProgress = true;
    let server;
    let authWindow;
    try {
      if (!BrowserWindow || !googleSession) {
        throw new Error("نشست مشترک Google برای ورود Hadex آماده نیست.");
      }
      if (!safeStorage || !safeStorage.isEncryptionAvailable()) {
        throw new Error("رمزگذاری امن ویندوز در دسترس نیست؛ برای جلوگیری از ذخیره ناامن توکن، ورود متوقف شد.");
      }

      server = http.createServer();
      await new Promise((resolve, reject) => {
        server.once("error", reject);
        server.listen(0, CALLBACK_HOST, resolve);
      });

      const address = server.address();
      if (!address || typeof address === "string") throw new Error("ایجاد نشانی بازگشت OAuth ناموفق بود.");
      const redirectUri = "http://" + CALLBACK_HOST + ":" + address.port + "/oauth/callback";

      const verifier = b64url(crypto.randomBytes(48));
      const challenge = b64url(crypto.createHash("sha256").update(verifier).digest());
      currentStage = "شروع ورود در سرور Hadex";
      const start = await api("/v1/auth/google/start", {
        redirect_uri: redirectUri,
        code_challenge: challenge
      });
      authDiagnostic("hadex_oauth_start_succeeded", {
        hasAuthorizationUrl: !!start.authorization_url,
        hasState: !!start.state
      });

      if (!start.authorization_url || !start.state) throw new Error("پاسخ شروع ورود از سرور ناقص است.");
      const callbackPromise = waitForCallback(server, start.state);
      const parentWindow = typeof getMainWindow === "function" ? getMainWindow() : null;
      authWindow = new BrowserWindow({
        ...(parentWindow && !parentWindow.isDestroyed() ? { parent: parentWindow } : {}),
        width: 520,
        height: 720,
        minWidth: 460,
        minHeight: 600,
        show: true,
        autoHideMenuBar: true,
        title: "Sign in to Hadex",
        webPreferences: {
          session: googleSession,
          nodeIntegration: false,
          contextIsolation: true,
          sandbox: true,
          webSecurity: true
        }
      });
      authWindow.setMenuBarVisibility(false);
      authDiagnostic("hadex_auth_window_created", {
        id: authWindow.id,
        parentId: parentWindow && !parentWindow.isDestroyed() ? parentWindow.id : null,
        parentDestroyed: !!(parentWindow && parentWindow.isDestroyed())
      });
      authWindow.on("close", function (event) {
        authDiagnostic("hadex_auth_window_close_event", {
          id: authWindow && authWindow.id,
          defaultPrevented: !!(event && event.defaultPrevented)
        });
      });
      authWindow.once("closed", function () {
        authDiagnostic("hadex_auth_window_closed", {
          id: authWindow && authWindow.id
        });
      });
      authWindow.webContents.on("did-fail-load", function (_event, code, description, validatedURL, isMainFrame) {
        authDiagnostic("hadex_auth_window_did_fail_load", {
          code,
          description: String(description || ""),
          isMainFrame: !!isMainFrame
        });
      });
      authWindow.webContents.on("render-process-gone", function (_event, details) {
        authDiagnostic("hadex_auth_window_render_process_gone", details || {});
      });
      const windowClosedPromise = new Promise((resolve) => {
        authWindow.once("closed", () => resolve(null));
      });
      const authResultPromise = Promise.race([callbackPromise, windowClosedPromise]);
      authResultPromise.catch(() => {});
      await authWindow.loadURL(start.authorization_url);
      authDiagnostic("hadex_auth_url_loaded");
      currentStage = "دریافت پاسخ از حساب Google";
      const callback = await authResultPromise;
      authDiagnostic("hadex_oauth_callback_result", {
        received: !!callback,
        hasCode: !!(callback && callback.code),
        hasState: !!(callback && callback.state)
      });
      if (!callback) throw new Error("پنجره ورود Hadex پیش از تکمیل ورود بسته شد.");
      currentStage = "تبادل کد Google با سرور Hadex";

      const tokens = await api("/v1/auth/google/exchange", {
        code: callback.code,
        state: callback.state,
        code_verifier: verifier,
        redirect_uri: redirectUri
      });
      if (!tokens.access_token || !tokens.refresh_token) throw new Error("سرور توکن‌های نشست را برنگرداند.");

      currentStage = "ذخیره امن نشست";
      storeRefreshToken(tokens.refresh_token);
      accessToken = tokens.access_token;
      currentStage = "تأیید حساب در سرور";
      const profile = await api("/v1/account/me", undefined, accessToken);
      account = profile.account || null;
      if (!account) throw new Error("سرور حساب کاربری را تأیید نکرد.");

      return { success: true, account: { email: account.email || "" } };
    } catch (error) {
      authDiagnostic("hadex_login_error", {
        stage: currentStage,
        message: String(error && error.message || error || ""),
        stack: String(error && error.stack || "").slice(0, 5000)
      });
      console.error("[Hadex Auth] " + currentStage + ":", error && error.stack ? error.stack : error);
      if (server) { try { server.close(); } catch (_) {} }
      throw error;
    } finally {
      authDiagnostic("hadex_login_finally", {
        authWindowExists: !!authWindow,
        authWindowDestroyed: !!(authWindow && authWindow.isDestroyed()),
        parentExists: !!(typeof getMainWindow === "function" && getMainWindow()),
        parentDestroyed: !!(typeof getMainWindow === "function" && getMainWindow() && getMainWindow().isDestroyed())
      });
      try { if (authWindow && !authWindow.isDestroyed()) authWindow.close(); } catch (_) {}
      try {
        const parentWindow = typeof getMainWindow === "function" ? getMainWindow() : null;
        if (parentWindow && !parentWindow.isDestroyed()) {
          if (!parentWindow.isVisible()) parentWindow.show();
          parentWindow.focus();
        }
      } catch (_) {}
      loginInProgress = false;
    }
  }

  async function logout() {
    try {
      if (!accessToken) await refreshSession();
      if (accessToken) {
        try { await api("/v1/auth/logout", {}, accessToken); } catch (_) {}
      }
    } finally {
      clearStoredSession();
    }
    return { success: true };
  }

  ipcMain.handle("hadex-account:status", async () => status());
  ipcMain.handle("hadex-account:login", async () => {
    try { return await login(); }
    catch (error) { return { success: false, error: error.message || String(error) }; }
  });
  ipcMain.handle("hadex-account:logout", async () => {
    try { return await logout(); }
    catch (error) { return { success: false, error: error.message || String(error) }; }
  });

  return { status, login, logout };
}

module.exports = installHadexAccountAuth;