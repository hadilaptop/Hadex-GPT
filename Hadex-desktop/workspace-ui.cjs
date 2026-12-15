"use strict";

// In-page Workspace and Login controls adapted from the established Hadex GPT2 implementation.
// This function is serialized into the trusted ChatGPT tab by Electron main.
function workspaceUI() {
  if (window.__hadexUIInstalled) return;
  window.__hadexUIInstalled = true;

  // ---- Safe zone: never let the pill go above this Y (px). ----
  // ChatGPT has an invisible sticky header at the top of the page that
  // swallows clicks on anything rendered underneath it. To avoid the
  // "invisible curtain" entirely, we simply keep the pill below that zone.
  var MIN_PILL_Y = 5;
  var MIN_PILL_TOP_PADDING = 8;

  var state = { workspace: "", root: "", error: "" };
  var media = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;

  function isDarkTheme() {
    try {
      var html = document.documentElement;
      var body = document.body;
      if (html && html.classList.contains("dark")) return true;
      if (html && html.getAttribute("data-theme") === "dark") return true;
      if (body && body.classList.contains("dark")) return true;
      var bg = String(getComputedStyle(body || html).backgroundColor || "");
      var m = bg.match(/[0-9]+/g);
      if (!m || (m.length >= 4 && Number(m[3]) === 0)) {
        bg = String(getComputedStyle(html).backgroundColor || "");
        m = bg.match(/[0-9]+/g);
      }
      if (m && m.length >= 3 && !(m.length >= 4 && Number(m[3]) === 0)) {
        var lum = 0.2126 * Number(m[0]) + 0.7152 * Number(m[1]) + 0.0722 * Number(m[2]);
        return lum < 128;
      }
    } catch (e) {}
    return !!(media && media.matches);
  }

  function notifyTheme(isDark) {
    try {
      if (window.hadexTheme && window.hadexTheme.setDark) window.hadexTheme.setDark(!!isDark);
    } catch (e) {}
  }

  var lastDarkMode = null;

  function palette() {
    if (isDarkTheme()) {
      return {
        barBorder: "#3a3a3a", text: "#ececec", muted: "#b4b4b4",
        pillBg: "#303030", pillBorder: "#6d6d6d", hover: "#3a3a3a", menuBg: "#2b2b2b", workspaceBg: "#3b4149", workspaceHover: "#454c55", workspaceBorder: "#5c5c5c", loginBg: "#3b4149", loginHover: "#454c55", loginBorder: "#5c5c5c"
      };
    }
    return {
      barBorder: "#e5e5e5", text: "#202123", muted: "#555555",
      pillBg: "#ffffff", pillBorder: "#909090", hover: "#f0f0f2", menuBg: "#ffffff", workspaceBg: "#e4e4e4", workspaceHover: "#c0c4cb", workspaceBorder: "#909090", loginBg: "#e4e4e4", loginHover: "#c0c4cb", loginBorder: "#909090"
    };
  }

  var pill = document.createElement("div");
  pill.id = "hadex-ws-pill";
  pill.title = "Hadex controls (drag the outer bar to move)";

  function createPillAction(label, iconText, title, onClick) {
    var button = document.createElement("button");
    button.type = "button";
    button.className = "hadex-pill-action";
    button.dataset.hadexAction = label === "Workspace" ? "workspace" : (label === "Login" ? "login" : "file");
    button.title = title;
    button.setAttribute("aria-label", title);
    button.style.display = "inline-flex";
    button.style.flex = "0 0 auto";
    button.style.minWidth = "0";
    button.style.height = "22px";
    button.style.alignItems = "center";
    button.style.justifyContent = "center";
    button.style.gap = "6px";
    button.style.padding = label === "Login" ? "0 15px 0 8px" : "0 15px 0 8px";
    button.style.border = "1px solid " + palette()[button.dataset.hadexAction + "Border"];
    button.style.borderRadius = "8px";
    button.style.background = button.dataset.hadexAction ? palette()[button.dataset.hadexAction + "Bg"] : "transparent";
    button.style.color = "inherit";
    button.style.font = "inherit";
    button.style.whiteSpace = "nowrap";
    button.style.cursor = "pointer";
    button.style.boxSizing = "border-box";
    button.style.userSelect = "none";

    var icon = document.createElement("span");
    icon.textContent = iconText;
    icon.style.fontSize = "13px";
    icon.style.lineHeight = "1";
    icon.style.flex = "0 0 auto";

    var text = document.createElement("span");
    text.textContent = label;
    text.style.flex = "0 1 auto";
    text.style.minWidth = "0";
    text.style.maxWidth = "calc(100vw - 150px)";
    text.style.overflow = "hidden";
    text.style.textOverflow = "ellipsis";
    text.style.whiteSpace = "nowrap";

    button.appendChild(icon);
    button.appendChild(text);
    button.addEventListener("mouseenter", function () {
      var p = palette(); button.style.background = p[button.dataset.hadexAction + "Hover"];
    });
    button.addEventListener("mouseleave", function () {
      button.style.background = button.dataset.hadexAction ? palette()[button.dataset.hadexAction + "Bg"] : "transparent";
    });
    button.addEventListener("click", function (event) {
      event.preventDefault();
      event.stopPropagation();
      onClick();
    });
    pill.appendChild(button);
    return button;
  }

  var workspaceAction = createPillAction("Workspace", "\uD83D\uDCC1", "Choose workspace", chooseFolder);
  var workspacePathLabel = workspaceAction.children[1];
  workspaceAction.style.flex = "0 1 auto";

  // A dedicated grab area gives the user room to drag the bar from its left edge.
  var dragHandle = document.createElement("span");
  dragHandle.textContent = "\u283F";
  dragHandle.title = "Drag to move the Hadex bar";
  dragHandle.setAttribute("aria-label", "Drag to move the Hadex bar");
  dragHandle.style.display = "inline-flex";
  dragHandle.style.flex = "0 0 26px";
  dragHandle.style.height = "22px";
  dragHandle.style.alignItems = "center";
  dragHandle.style.justifyContent = "center";
  dragHandle.style.fontSize = "15px";
  dragHandle.style.letterSpacing = "0";
  dragHandle.style.cursor = "grab";
  dragHandle.style.opacity = "0.65";
  dragHandle.style.userSelect = "none";
  pill.insertBefore(dragHandle, workspaceAction);

  var loginAction = createPillAction("Login", "\uD83D\uDC64", "Hadex and Google login options", function () {
    if (menu.style.display === "none") openMenu();
    else closeMenu();
  });

  var menu = document.createElement("div");
  menu.id = "hadex-ws-menu";
  menu.style.display = "none";
  menu.style.position = "fixed";
  menu.style.zIndex = "2147483647";
  menu.style.minWidth = "260px";
  menu.style.maxWidth = "420px";
  menu.style.borderRadius = "12px";
  menu.style.boxShadow = "0 8px 28px rgba(0,0,0,0.28)";
  menu.style.padding = "6px";
  menu.style.boxSizing = "border-box";
  menu.style.font = "13px/1.35 -apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif";

  var isDragging = false;
  var hasDragged = false;
  var startX, startY, initialX, initialY;

  function styleAll() {
    var p = palette();

    pill.style.position = "fixed";
    pill.style.display = "inline-flex";
    pill.style.alignItems = "center";
    pill.style.gap = "8px";
    pill.style.width = "max-content";
    pill.style.maxWidth = "calc(100vw - 16px)";
    pill.style.minWidth = "0";
    pill.style.height = "32px";
    pill.style.padding = "4px";
    pill.style.borderRadius = "12px";
    pill.style.cursor = "grab";
    pill.style.boxSizing = "border-box";
    pill.style.font = "13px/1 -apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif";
    pill.style.background = p.pillBg;
    pill.style.border = "1px solid " + p.pillBorder;
    pill.style.color = p.text;
    pill.style.zIndex = "2147483600";
    pill.style.boxShadow = "0 2px 8px rgba(0,0,0,0.12)";
    pill.style.userSelect = "none";
    pill.style.webkitUserSelect = "none";
    pill.style.setProperty("pointer-events", "auto", "important");

    [workspaceAction, loginAction].forEach(function (button) {
      button.style.color = p.text;
      button.style.background = p[button.dataset.hadexAction + "Bg"];
      button.style.border = "1px solid " + p[button.dataset.hadexAction + "Border"];
      button.style.borderRadius = "8px";
    });

    menu.style.background = p.menuBg;
    menu.style.border = "1px solid " + p.pillBorder;
    menu.style.color = p.text;
    menu.style.setProperty("pointer-events", "auto", "important");
  }

  function syncTheme() {
    var d = isDarkTheme();
    if (d === lastDarkMode) return;
    lastDarkMode = d;
    styleAll();
    notifyTheme(d);
    if (menu.style.display !== "none") { renderMenu(); positionMenu(); }
  }

  function applySavedPosition() {
    var savedX = localStorage.getItem("hadex-pill-x");
    var savedY = localStorage.getItem("hadex-pill-y");
    var savedYNumber = savedY === null ? NaN : Number(savedY);
    var savedPositionIsInHeader = savedX !== null && savedY !== null &&
      Number.isFinite(savedYNumber) && savedYNumber < 180;

    // One-time migration: move an old position out of ChatGPT's header.
    if (savedPositionIsInHeader) {
      localStorage.removeItem("hadex-pill-x");
      localStorage.removeItem("hadex-pill-y");
      savedX = null;
      savedY = null;
    }

    if (savedX !== null && savedY !== null) {
      pill.style.left = savedX + "px";
      pill.style.top = savedY + "px";
      pill.style.right = "auto";
      pill.style.bottom = "auto";
    } else {
      pill.style.right = "24px";
      pill.style.bottom = "24px";
      pill.style.left = "auto";
      pill.style.top = "auto";
    }
    constrainPill();
  }

  function constrainPill() {
    if (!pill.isConnected) return;
    var rect = pill.getBoundingClientRect();
    var clampedX = Math.max(0, Math.min(rect.left, window.innerWidth - rect.width));
    // Safe zone: never above MIN_PILL_Y.
    var clampedY = Math.max(MIN_PILL_Y, Math.min(rect.top, window.innerHeight - rect.height));
    if (rect.left !== clampedX || rect.top !== clampedY) {
      pill.style.left = clampedX + "px";
      pill.style.top = clampedY + "px";
      pill.style.right = "auto";
      pill.style.bottom = "auto";
      localStorage.setItem("hadex-pill-x", clampedX);
      localStorage.setItem("hadex-pill-y", clampedY);
    }
  }

  function positionMenu() {
    if (menu.style.display === "none") return;
    var r = pill.getBoundingClientRect();
    var menuW = menu.offsetWidth || 260;
    var menuH = menu.offsetHeight || 150;

    var left = r.left;
    var top = r.top - menuH - 8;

    if (top < MIN_PILL_Y) {
      top = r.bottom + 8;
    }

    if (left + menuW > window.innerWidth - MIN_PILL_TOP_PADDING) {
      left = window.innerWidth - menuW - MIN_PILL_TOP_PADDING;
    }

    if (left < MIN_PILL_TOP_PADDING) {
      left = MIN_PILL_TOP_PADDING;
    }

    menu.style.left = left + "px";
    menu.style.top = top + "px";
    menu.style.right = "auto";
    menu.style.bottom = "auto";
  }

  function menuRow(text, onClick, options) {
    var opts = options || {};
    var p = palette();
    var row = document.createElement("button");
    row.type = "button";
    row.style.display = "flex";
    row.style.alignItems = "center";
    row.style.gap = "8px";
    row.style.width = "100%";
    row.style.padding = "8px 10px";
    row.style.margin = "0";
    row.style.border = "0";
    row.style.borderRadius = "8px";
    row.style.background = "transparent";
    row.style.color = p.text;
    row.style.font = "inherit";
    row.style.textAlign = "left";
    row.style.cursor = "pointer";

    var icon = document.createElement("span");
    icon.textContent = opts.icon || "";
    icon.style.width = "16px";
    icon.style.flex = "0 0 auto";
    icon.style.textAlign = "center";

    var label = document.createElement("span");
    label.textContent = text;
    label.style.flex = "1 1 auto";
    label.style.minWidth = "0";
    label.style.overflow = "hidden";
    label.style.textOverflow = "ellipsis";
    label.style.whiteSpace = "nowrap";

    row.appendChild(icon);
    row.appendChild(label);

    row.addEventListener("mouseenter", function () { row.style.background = p.hover; });
    row.addEventListener("mouseleave", function () { row.style.background = "transparent"; });
    row.addEventListener("click", function (event) {
      event.preventDefault();
      event.stopPropagation();
      onClick();
    });

    return row;
  }


  var hadexAccountState = { authenticated: false, inProgress: false, loaded: false, email: "" };

  function hadexAccountLabel() {
    if (!hadexAccountState.loaded) return "Hadex Account";
    if (hadexAccountState.inProgress) return "Hadex: working...";
    return hadexAccountState.authenticated
      ? "Hadex Account: " + (hadexAccountState.email || "signed in")
      : "Sign in to Hadex";
  }

  function refreshHadexAccountLabel() {
    var row = document.getElementById("hadex-account-row");
    if (!row) return;
    var label = row.children && row.children[1];
    if (label) label.textContent = hadexAccountLabel();
  }

  function refreshHadexAccountStatus() {
    if (!window.hadexAccount || !window.hadexAccount.status) return;
    window.hadexAccount.status().then(function (s) {
      hadexAccountState.loaded = true;
      hadexAccountState.authenticated = !!(s && s.authenticated);
      hadexAccountState.inProgress = !!(s && s.inProgress);
      hadexAccountState.email = s && s.account && s.account.email ? s.account.email : "";
      refreshHadexAccountLabel();
    }).catch(function () {});
  }

  function hadexAccountToggle() {
    if (!window.hadexAccount) return;
    closeMenu();
    var action = hadexAccountState.authenticated ? window.hadexAccount.logout : window.hadexAccount.login;
    hadexAccountState.inProgress = true;
    refreshHadexAccountLabel();
    action().then(function (result) {
      hadexAccountState.inProgress = false;
      if (result && result.success === false) alert(result.error || "Hadex account operation failed.");
      refreshHadexAccountStatus();
    }).catch(function (error) {
      hadexAccountState.inProgress = false;
      alert(error && error.message ? error.message : String(error));
      refreshHadexAccountLabel();
    });
  }

  var googleState = { authenticated: false, inProgress: false, loaded: false };

  function googleLabelText() {
    if (!googleState.loaded) return "Google Account";
    if (googleState.inProgress) return "Google: working...";
    return googleState.authenticated ? "Sign out of Google" : "Sign in with Google";
  }

  function refreshGoogleLabel() {
    var row = document.getElementById("hadex-google-row");
    if (!row) return;
    var label = row.children && row.children[1];
    if (label) label.textContent = googleLabelText();
  }

  function refreshGoogleStatus() {
    if (!window.hadexGoogle || !window.hadexGoogle.status) return;
    window.hadexGoogle.status().then(function (s) {
      googleState.loaded = true;
      googleState.authenticated = !!(s && s.authenticated);
      googleState.inProgress = !!(s && s.inProgress);
      refreshGoogleLabel();
    }).catch(function () {});
  }

  function googleToggle() {
    if (!window.hadexGoogle) return;
    closeMenu();
    if (googleState.authenticated) {
      var ok = true;
      try { ok = window.confirm("Sign out of Google?"); } catch (_) { ok = true; }
      if (!ok) return;
      googleState.inProgress = true;
      window.hadexGoogle.logout().then(function () {
        googleState.inProgress = false;
        googleState.authenticated = false;
        refreshGoogleStatus();
      }).catch(function () { googleState.inProgress = false; });
    } else {
      googleState.inProgress = true;
      window.hadexGoogle.login().then(function () {
        googleState.inProgress = false;
        refreshGoogleStatus();
      }).catch(function () { googleState.inProgress = false; });
    }
  }

  function renderMenu() {
    var p = palette();
    menu.textContent = "";
    menu.style.width = "min(300px, calc(100vw - 16px))";
    menu.style.minWidth = "260px";
    menu.style.maxWidth = "300px";
    menu.style.padding = "6px";

    var title = document.createElement("div");
    title.textContent = "LOGIN OPTIONS";
    title.style.fontSize = "12px";
    title.style.fontWeight = "700";
    title.style.letterSpacing = "0.12em";
    title.style.color = p.muted;
    title.style.padding = "8px 10px 6px";
    menu.appendChild(title);

    var titleLine = document.createElement("div");
    titleLine.style.height = "2px";
    titleLine.style.margin = "0 8px 6px";
    titleLine.style.borderRadius = "2px";
    titleLine.style.background = "linear-gradient(90deg, #10a37f 0%, rgba(16,163,127,0.28) 45%, rgba(16,163,127,0) 100%)";
    menu.appendChild(titleLine);

    var accountRow = menuRow(hadexAccountLabel(), function () {
      hadexAccountToggle();
    }, { icon: "\uD83D\uDC64" });
    accountRow.id = "hadex-account-row";
    menu.appendChild(accountRow);

    var googleRow = menuRow(googleLabelText(), function () {
      googleToggle();
    }, { icon: "\uD83D\uDD11" });
    googleRow.id = "hadex-google-row";
    menu.appendChild(googleRow);

    refreshHadexAccountStatus();
    refreshGoogleStatus();
  }

  function openMenu() {
    renderMenu();
    menu.style.display = "block";
    positionMenu();
  }

  function closeMenu() {
    menu.style.display = "none";
  }

  function toggleMenu() {
    if (menu.style.display === "none") openMenu();
    else closeMenu();
  }

  async function chooseFolder() {
    closeMenu();

    if (!window.hadexWorkspace || !window.hadexWorkspace.pick) {
      alert("Workspace picker bridge is not available.");
      return;
    }

    try {
      var data = await window.hadexWorkspace.pick();
      if (data) window.__hadexApplyWorkspace(data);
    } catch (error) {
      alert("Could not select workspace: " + (error && error.message ? error.message : error));
    }
  }

  window.__hadexApplyWorkspace = function (data) {
    state = data || { workspace: "", root: "", error: "" };

    var workspacePath = state.root || state.workspace || "No workspace configured";
    workspacePathLabel.textContent = workspacePath;

    workspaceAction.title = state.error
      ? "Workspace error: " + state.error
      : workspacePath;
    workspaceAction.setAttribute("aria-label", "Workspace: " + workspacePath);
    pill.title = state.root || workspacePath;

    if (menu.style.display !== "none") renderMenu();
  };

  function mount() {
    var host = document.body || document.documentElement;
    if (!host) {
      setTimeout(mount, 200);
      return;
    }

    styleAll();

    if (!pill.isConnected) {
      host.appendChild(pill);
      applySavedPosition();
    }
    if (!menu.isConnected) host.appendChild(menu);

    constrainPill();
    if (menu.style.display !== "none") positionMenu();

    notifyTheme(isDarkTheme());
    lastDarkMode = isDarkTheme();
  }

  window.addEventListener("mousemove", function (event) {
    if (!isDragging) return;
    var dx = event.clientX - startX;
    var dy = event.clientY - startY;
    if (Math.abs(dx) > 8 || Math.abs(dy) > 8) {
      hasDragged = true;
      pill.style.cursor = "grabbing";
    }
    var newX = initialX + dx;
    var newY = initialY + dy;
    newX = Math.max(0, Math.min(newX, window.innerWidth - pill.offsetWidth));
    // Enforce safe zone during drag: cannot go above MIN_PILL_Y.
    newY = Math.max(MIN_PILL_Y, Math.min(newY, window.innerHeight - pill.offsetHeight));

    pill.style.left = newX + "px";
    pill.style.top = newY + "px";
    pill.style.right = "auto";
    pill.style.bottom = "auto";

    if (menu.style.display !== "none") positionMenu();
  }, true);

  window.addEventListener("mouseup", function (event) {
    if (!isDragging) return;
    isDragging = false;
    pill.style.cursor = "grab";
    if (hasDragged) {
      var rect = pill.getBoundingClientRect();
      localStorage.setItem("hadex-pill-x", rect.left);
      localStorage.setItem("hadex-pill-y", rect.top);
      event.preventDefault();
      event.stopPropagation();
    }
  }, true);

  pill.addEventListener("pointerdown", function (event) {
    if (event.button !== 0) return;
    event.stopPropagation();
    isDragging = true;
    hasDragged = false;
    startX = event.clientX;
    startY = event.clientY;
    var rect = pill.getBoundingClientRect();
    initialX = rect.left;
    initialY = rect.top;
  }, true);

  document.addEventListener("click", function (event) {
    if (menu.style.display === "none") return;
    if (menu.contains(event.target) || pill.contains(event.target)) return;
    closeMenu();
  }, true);

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") closeMenu();
  }, true);

  window.addEventListener("resize", constrainPill);

  if (media && media.addEventListener) {
    media.addEventListener("change", function () {
      styleAll();
      notifyTheme(isDarkTheme());
      if (menu.style.display !== "none") positionMenu();
    });
  }

  if (window.MutationObserver) {
    var mo = new MutationObserver(function () {
      if (!pill.isConnected || !menu.isConnected) mount();
      else constrainPill();
    });
    mo.observe(document.documentElement, { childList: true, subtree: true });
  }

  setInterval(function () {
    if (!pill.isConnected || !menu.isConnected) {
      mount();
    } else {
      constrainPill();
      syncTheme();
      if (menu.style.display !== "none") positionMenu();
    }
  }, 500);

  mount();
}

module.exports = workspaceUI;
