"use strict";

const fs = require("node:fs");
const path = require("node:path");

const PARTITION = "persist:hadex-chatgpt";
const GOOGLE_START_URL = "https://accounts.google.com/";
const GOOGLE_ACCOUNT_URL = "https://myaccount.google.com/";
const LOGIN_TIMEOUT_MS = 10 * 60 * 1000;

function installGoogleAuth({ app, ipcMain, session, dialog, onAuthenticated, onLoggedOut }) {
  const browserStore = app.isPackaged
    ? path.join(process.resourcesPath, "playwright-browsers")
    : path.join(__dirname, "resources", "playwright-browsers");

  if (fs.existsSync(browserStore)) {
    process.env.PLAYWRIGHT_BROWSERS_PATH = browserStore;
  }

  let loginInProgress = false;
  let promptShown = false;

  function getChatSession() {
    return session.fromPartition(PARTITION);
  }

  async function hasGoogleLogin() {
    try {
      const cookies = await getChatSession().cookies.get({ url: "https://accounts.google.com/" });
      const identityNames = new Set(["SID", "__Secure-1PSID", "__Secure-3PSID"]);
      return cookies.some((cookie) => identityNames.has(cookie.name) && cookie.value);
    } catch (_) {
      return false;
    }
  }

  function isGoogleDomain(domain) {
    const value = String(domain || "").replace(/^\./, "").toLowerCase();
    return value === "google.com" || value.endsWith(".google.com") || value === "googleusercontent.com" || value.endsWith(".googleusercontent.com");
  }

  function toElectronCookie(cookie) {
    const domain = String(cookie.domain || "").replace(/^\./, "").toLowerCase();
    const details = {
      url: "https://" + domain + (cookie.path || "/"),
      name: cookie.name,
      value: cookie.value,
      domain: cookie.domain,
      path: cookie.path || "/",
      secure: !!cookie.secure,
      httpOnly: !!cookie.httpOnly
    };

    if (typeof cookie.expires === "number" && cookie.expires > 0) {
      details.expirationDate = cookie.expires;
    }

    const sameSite = {
      Strict: "strict",
      Lax: "lax",
      None: "no_restriction"
    }[cookie.sameSite];

    if (sameSite) details.sameSite = sameSite;
    return details;
  }

  async function transferGoogleCookies(playwrightCookies) {
    const target = getChatSession();
    let transferred = 0;

    for (const cookie of playwrightCookies) {
      if (!isGoogleDomain(cookie.domain)) continue;
      try {
        await target.cookies.set(toElectronCookie(cookie));
        transferred += 1;
      } catch (_) {}
    }

    try { await target.cookies.flushStore(); } catch (_) {}

    const stored = await target.cookies.get({ url: "https://accounts.google.com/" });
    const identityNames = new Set(["SID", "__Secure-1PSID", "__Secure-3PSID"]);
    const authenticated = stored.some((cookie) => identityNames.has(cookie.name) && cookie.value);

    if (!authenticated) {
      throw new Error("ورود گوگل انجام شد، اما کوکی‌های احراز هویت به نشست Hadex منتقل نشدند.");
    }

    return transferred;
  }

  async function launchLoginBrowser(chromium) {
    const options = {
      headless: false,
      args: ["--disable-blink-features=AutomationControlled"]
    };

    try {
      return await chromium.launch({ ...options, channel: "msedge" });
    } catch (_) {}

    try {
      return await chromium.launch({ ...options, channel: "chrome" });
    } catch (error) {
      throw new Error(
        "مرورگر Microsoft Edge در ویندوز پیدا نشد و Chrome نیز در دسترس نیست. " +
        (error && error.message ? error.message : "")
      );
    }
  }

  async function loginGoogle() {
    if (loginInProgress) throw new Error("ورود گوگل در حال انجام است.");

    loginInProgress = true;
    let browser = null;
    let context = null;

    try {
      const { chromium } = require("playwright");
      browser = await launchLoginBrowser(chromium);
      context = await browser.newContext({ viewport: null, locale: "en-US" });

      await context.addInitScript(() => {
        try {
          Object.defineProperty(navigator, "webdriver", { get: () => undefined });
        } catch (_) {}
      });

      const page = await context.newPage();
      await page.goto(GOOGLE_START_URL, { waitUntil: "domcontentloaded", timeout: 60000 });

      const deadline = Date.now() + LOGIN_TIMEOUT_MS;
      const identityNames = new Set(["SID", "__Secure-1PSID", "__Secure-3PSID"]);
      let signedIn = false;

      while (Date.now() < deadline) {
        if (page.isClosed()) {
          throw new Error("پنجره ورود گوگل پیش از تکمیل ورود بسته شد.");
        }

        const cookies = await context.cookies([
          "https://accounts.google.com/",
          "https://google.com/"
        ]);

        signedIn = cookies.some((cookie) =>
          identityNames.has(cookie.name) && cookie.value && isGoogleDomain(cookie.domain)
        );

        if (signedIn) break;
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }

      if (!signedIn) throw new Error("ورود گوگل طی ۱۰ دقیقه تکمیل نشد.");

      await page.goto(GOOGLE_ACCOUNT_URL, { waitUntil: "domcontentloaded", timeout: 60000 });
      await new Promise((resolve) => setTimeout(resolve, 1500));

      const hostname = page.isClosed() ? "" : new URL(page.url()).hostname;
      if (hostname !== "myaccount.google.com" && !hostname.endsWith(".myaccount.google.com")) {
        throw new Error("صفحه حساب گوگل ورود موفق را تأیید نکرد.");
      }

      const transferred = await transferGoogleCookies(await context.cookies());

      try {
        if (typeof onAuthenticated === "function") await onAuthenticated();
      } catch (_) {}

      return { success: true, transferred };
    } finally {
      try { if (context) await context.close(); } catch (_) {}
      try { if (browser) await browser.close(); } catch (_) {}
      loginInProgress = false;
    }
  }

  async function logoutGoogle() {
    const target = getChatSession();
    let removed = 0;

    let all = [];
    try { all = await target.cookies.get({}); } catch (_) { all = []; }

    for (const cookie of all) {
      if (!isGoogleDomain(cookie.domain)) continue;
      try {
        const host = String(cookie.domain || "").replace(/^\./, "");
        const url = "https://" + host + (cookie.path || "/");
        await target.cookies.remove(url, cookie.name);
        removed += 1;
      } catch (_) {}
    }

    try { await target.cookies.flushStore(); } catch (_) {}

    // Also clear cached site data for Google origins in this session.
    try {
      await target.clearStorageData({
        origin: "https://accounts.google.com",
        storages: ["cookies", "localstorage", "indexdb", "serviceworkers", "cachestorage", "shadercache"]
      });
    } catch (_) {}

    try {
      if (typeof onLoggedOut === "function") await onLoggedOut();
    } catch (_) {}

    return { success: true, removed };
  }

  async function promptIfNeeded(parentWindow) {
    if (promptShown || await hasGoogleLogin()) return;
    promptShown = true;

    const parent = parentWindow && !parentWindow.isDestroyed() ? parentWindow : undefined;
    const answer = await dialog.showMessageBox(parent, {
      type: "info",
      title: "اتصال حساب گوگل | Hadex GPT",
      message: "برای استفاده از ورود گوگل، حساب خود را متصل کنید.",
      detail: "با انتخاب «اتصال حساب گوگل»، پنجره مرورگر مستقلی باز می‌شود. پس از ورود موفق، نشست به‌صورت خودکار در Hadex ذخیره خواهد شد.",
      buttons: ["اتصال حساب گوگل", "بعداً"],
      defaultId: 0,
      cancelId: 1,
      noLink: true
    });

    if (answer.response !== 0) return;

    try {
      const result = await loginGoogle();
      await dialog.showMessageBox(parent, {
        type: "info",
        title: "اتصال گوگل انجام شد",
        message: "حساب گوگل با موفقیت به Hadex متصل شد.",
        detail: result.transferred + " کوکی مرتبط با گوگل به نشست برنامه منتقل شد.",
        buttons: ["باشه"],
        noLink: true
      });
    } catch (error) {
      await dialog.showMessageBox(parent, {
        type: "warning",
        title: "ورود گوگل کامل نشد",
        message: "اتصال حساب گوگل انجام نشد.",
        detail: error && error.message ? error.message : String(error),
        buttons: ["باشه"],
        noLink: true
      });
    }
  }

  ipcMain.handle("hadex:google-auth-status", async () => ({
    authenticated: await hasGoogleLogin(),
    inProgress: loginInProgress
  }));

  ipcMain.handle("hadex:google-login", async () => {
    try {
      return await loginGoogle();
    } catch (error) {
      return { success: false, error: error && error.message ? error.message : String(error) };
    }
  });

  ipcMain.handle("hadex:google-logout", async () => {
    try {
      return await logoutGoogle();
    } catch (error) {
      return { success: false, error: error && error.message ? error.message : String(error) };
    }
  });

  return { promptIfNeeded, hasGoogleLogin, loginGoogle, logoutGoogle };
}

module.exports = installGoogleAuth;