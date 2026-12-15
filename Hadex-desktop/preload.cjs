const { contextBridge, ipcRenderer } = require("electron");

if (location.protocol === "file:") {
  contextBridge.exposeInMainWorld("hadexTabs", {
    getState: () => ipcRenderer.invoke("tabs:get-state"),
    create: () => ipcRenderer.invoke("tabs:create"),
    select: (tabId) => ipcRenderer.invoke("tabs:select", tabId),
    reload: (tabId) => ipcRenderer.invoke("tabs:reload", tabId),
    close: (tabId) => ipcRenderer.invoke("tabs:close", tabId),
    onState: (callback) => {
      const listener = (_event, state) => callback(state);
      ipcRenderer.on("tabs:state", listener);
      return () => ipcRenderer.removeListener("tabs:state", listener);
    }
  });
  contextBridge.exposeInMainWorld("hadexConnection", {
    getStatus: () => ipcRenderer.invoke("connection:get-status"),
    restart: () => ipcRenderer.invoke("connection:restart"),
    onStatus: (callback) => {
      const listener = (_event, state) => callback(state);
      ipcRenderer.on("connection:state", listener);
      return () => ipcRenderer.removeListener("connection:state", listener);
    }
  });
} else if (location.hostname === "chatgpt.com" || location.hostname.endsWith(".chatgpt.com")) {
  contextBridge.exposeInMainWorld("hadexWorkspace", {
    pick: () => ipcRenderer.invoke("hadex:pick-workspace"),
    get: () => ipcRenderer.invoke("hadex:get-workspace")
  });

  contextBridge.exposeInMainWorld("hadexAccount", {
    status: () => ipcRenderer.invoke("hadex-account:status"),
    login: () => ipcRenderer.invoke("hadex-account:login"),
    logout: () => ipcRenderer.invoke("hadex-account:logout")
  });

  contextBridge.exposeInMainWorld("hadexGoogle", {
    status: () => ipcRenderer.invoke("hadex:google-auth-status"),
    login: () => ipcRenderer.invoke("hadex:google-login"),
    logout: () => ipcRenderer.invoke("hadex:google-logout")
  });

  let lastReportedTheme = null;
  let themeReportTimer = null;
  let zoomWheelDelta = 0;

  // Handle Ctrl+mouse-wheel zoom in the ChatGPT page without changing the
  // local Hadex tab strip or the normal page-scrolling behavior.
  document.addEventListener("wheel", (event) => {
    if (!event.ctrlKey) {
      zoomWheelDelta = 0;
      return;
    }

    event.preventDefault();
    const scale = event.deltaMode === WheelEvent.DOM_DELTA_LINE
      ? 16
      : event.deltaMode === WheelEvent.DOM_DELTA_PAGE
        ? Math.max(1, window.innerHeight)
        : 1;
    zoomWheelDelta += event.deltaY * scale;

    while (Math.abs(zoomWheelDelta) >= 100) {
      const direction = zoomWheelDelta < 0 ? 1 : -1;
      ipcRenderer.send("chatgpt:zoom", direction);
      zoomWheelDelta += direction > 0 ? 100 : -100;
    }
  }, { capture: true, passive: false });

  function readExplicitTheme(value) {
    const normalized = String(value || "").trim().toLowerCase();
    if (normalized === "dark") return "dark";
    if (normalized === "light") return "light";
    return null;
  }

  function detectChatGPTTheme() {
    const root = document.documentElement;
    const body = document.body;
    if (!root || !body) return null;

    // Prefer explicit theme state over visual inference.
    const explicitValues = [
      root.getAttribute("data-theme"),
      body.getAttribute("data-theme"),
      root.getAttribute("data-color-scheme"),
      body.getAttribute("data-color-scheme")
    ];

    for (const value of explicitValues) {
      const theme = readExplicitTheme(value);
      if (theme) return theme;
    }

    if (root.classList.contains("dark") || body.classList.contains("dark")) return "dark";
    if (root.classList.contains("light") || body.classList.contains("light")) return "light";

    for (const element of [root, body]) {
      const colorScheme = getComputedStyle(element).colorScheme;
      const theme = readExplicitTheme(colorScheme);
      if (theme) return theme;
    }

    // Fall back to an opaque page background only when explicit signals are absent.
    const candidates = [
      document.querySelector("main"),
      body,
      root
    ].filter(Boolean);

    for (const element of candidates) {
      const background = getComputedStyle(element).backgroundColor;
      const match = background.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?/i);
      if (!match || (match[4] !== undefined && Number(match[4]) < 0.95)) continue;
      const [red, green, blue] = match.slice(1, 4).map(Number);
      const luminance = (0.2126 * red + 0.7152 * green + 0.0722 * blue) / 255;
      if (luminance < 0.35) return "dark";
      if (luminance > 0.72) return "light";
    }

    return null;
  }

  function scheduleThemeReport() {
    if (themeReportTimer !== null) clearTimeout(themeReportTimer);
    themeReportTimer = setTimeout(() => {
      themeReportTimer = null;
      const candidate = detectChatGPTTheme();
      if (!candidate || candidate === lastReportedTheme) return;

      // Confirm the candidate after the DOM/style update burst has settled.
      themeReportTimer = setTimeout(() => {
        themeReportTimer = null;
        const confirmed = detectChatGPTTheme();
        if (!confirmed || confirmed !== candidate || confirmed === lastReportedTheme) return;
        lastReportedTheme = confirmed;
        ipcRenderer.send("chatgpt:theme", confirmed);
      }, 180);
    }, 120);
  }

  function observeTheme() {
    scheduleThemeReport();

    const observer = new MutationObserver(scheduleThemeReport);
    const options = {
      attributes: true,
      attributeFilter: ["class", "style", "data-theme", "data-color-scheme"]
    };

    // Theme state is exposed on the document root/body; ignore unrelated
    // descendant mutations that can occur continuously during ChatGPT rendering.
    observer.observe(document.documentElement, options);
    if (document.body) observer.observe(document.body, options);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", observeTheme, { once: true });
  } else {
    observeTheme();
  }
}