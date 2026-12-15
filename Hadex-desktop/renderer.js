const tabsElement = document.getElementById("tabs");
const newTabButton = document.getElementById("new-tab");
const connectionReloadButton = document.getElementById("connection-reload");

window.addEventListener("hadex-theme-change", (event) => {
  const theme = event.detail;
  if (theme === "light" || theme === "dark") {
    document.documentElement.dataset.theme = theme;
  }
});

function renderTabs(tabs) {
  tabsElement.replaceChildren();

  for (const tab of tabs) {
    const item = document.createElement("div");
    item.className = "tab" + (tab.isActive ? " active" : "") + (tab.isLoading ? " loading" : "");
    item.setAttribute("role", "presentation");
    item.dataset.tabId = tab.id;

    const selectButton = document.createElement("button");
    selectButton.className = "tab-select";
    selectButton.type = "button";
    selectButton.setAttribute("role", "tab");
    selectButton.setAttribute("aria-selected", String(tab.isActive));
    selectButton.title = tab.url || tab.title;
    selectButton.addEventListener("click", () => window.hadexTabs.select(tab.id));

    const indicator = document.createElement("span");
    indicator.className = "tab-indicator";
    indicator.setAttribute("aria-hidden", "true");

    const title = document.createElement("span");
    title.className = "tab-title";
    title.textContent = tab.title || "ChatGPT";

    selectButton.append(indicator, title);

    const reloadButton = document.createElement("button");
    reloadButton.className = "tab-reload";
    reloadButton.type = "button";
    const reloadIcon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    reloadIcon.setAttribute("viewBox", "0 0 52.22 46.37");
    reloadIcon.setAttribute("width", "16");
    reloadIcon.setAttribute("height", "16");
    reloadIcon.setAttribute("fill", "none");
    reloadIcon.setAttribute("stroke", "currentColor");
    reloadIcon.setAttribute("stroke-width", "4.8");
    reloadIcon.setAttribute("stroke-linecap", "round");
    reloadIcon.setAttribute("stroke-linejoin", "round");
    reloadIcon.setAttribute("aria-hidden", "true");
    reloadIcon.setAttribute("focusable", "false");

    const reloadPath1 = document.createElementNS("http://www.w3.org/2000/svg", "path");
    reloadPath1.setAttribute("d", "M49.82,10.73c-1.77,3.68-3.53,7.36-5.3,11.04-3.91-1.71-7.83-3.43-11.74-5.14");

    const reloadPath2 = document.createElementNS("http://www.w3.org/2000/svg", "path");
    reloadPath2.setAttribute("d", "M40.04,36.74C27.63,51.15,2.83,42.57,2.41,23.7,2.21,15.2,7.47,7.24,15.44,3.94c10.29-4.26,20.13,1.29,23.58,4.98,2.32,2.48,3.58,5.42,3.58,5.42,1,2.34,1.31,2.09,1.4,5.83");

    reloadIcon.append(reloadPath1, reloadPath2);
    reloadButton.append(reloadIcon);

    reloadButton.title = "Reload tab";
    reloadButton.setAttribute("aria-label", "Reload " + (tab.title || "tab"));
    reloadButton.addEventListener("click", (event) => {
      event.stopPropagation();
      window.hadexTabs.reload(tab.id);
    });

    const closeButton = document.createElement("button");
    closeButton.className = "tab-close";
    closeButton.type = "button";
    closeButton.textContent = "×";
    closeButton.title = "Close tab";
    closeButton.setAttribute("aria-label", "Close " + (tab.title || "tab"));
    closeButton.addEventListener("click", (event) => {
      event.stopPropagation();
      window.hadexTabs.close(tab.id);
    });

    item.append(selectButton, reloadButton, closeButton);
    tabsElement.append(item);
  }
}

function renderConnectionState(status) {
  const state = status && status.state ? status.state : "disconnected";
  connectionReloadButton.dataset.state = state;
  connectionReloadButton.disabled = state === "restarting" || state === "starting";
  const labels = {
    connected: "Hadex",
    disconnected: "Hadex",
    checking: "Checking",
    restarting: "Restarting",
    starting: "Starting"
  };
  connectionReloadButton.querySelector(".connection-label").textContent = labels[state] || "Hadex";
  connectionReloadButton.title = state === "connected"
    ? "Hadex connection is active. Click to restart."
    : state === "restarting" || state === "starting"
      ? "Hadex connection is restarting."
      : "Hadex connection is disconnected. Click to start.";
  connectionReloadButton.setAttribute("aria-label", connectionReloadButton.title);
}

connectionReloadButton.addEventListener("click", async () => {
  renderConnectionState({ state: "restarting", connected: false });
  try {
    const status = await window.hadexConnection.restart();
    renderConnectionState(status);
  } catch (error) {
    renderConnectionState({ state: "disconnected", connected: false });
    console.error("Could not restart Hadex connection:", error);
  }
});

window.hadexConnection.onStatus(renderConnectionState);
window.hadexConnection.getStatus().then(renderConnectionState).catch((error) => {
  console.error("Could not read Hadex connection status:", error);
  renderConnectionState({ state: "disconnected", connected: false });
});

newTabButton.addEventListener("click", () => window.hadexTabs.create());
function renderConnectionState(status) {
  const state = status && status.state ? status.state : "disconnected";
  connectionReloadButton.dataset.state = state;
  connectionReloadButton.disabled = state === "restarting" || state === "starting";
  const labels = {
    connected: "Hadex",
    disconnected: "Hadex",
    checking: "Checking",
    restarting: "Restarting",
    starting: "Starting"
  };
  connectionReloadButton.querySelector(".connection-label").textContent = labels[state] || "Hadex";
  connectionReloadButton.title = state === "connected"
    ? "Hadex connection is active. Click to restart."
    : state === "restarting" || state === "starting"
      ? "Hadex connection is restarting."
      : "Hadex connection is disconnected. Click to start.";
  connectionReloadButton.setAttribute("aria-label", connectionReloadButton.title);
}

connectionReloadButton.addEventListener("click", async () => {
  renderConnectionState({ state: "restarting", connected: false });
  try {
    const status = await window.hadexConnection.restart();
    renderConnectionState(status);
  } catch (error) {
    renderConnectionState({ state: "disconnected", connected: false });
    console.error("Could not restart Hadex connection:", error);
  }
});

window.hadexConnection.onStatus(renderConnectionState);
window.hadexConnection.getStatus().then(renderConnectionState).catch((error) => {
  console.error("Could not read Hadex connection status:", error);
  renderConnectionState({ state: "disconnected", connected: false });
});

window.hadexTabs.onState(renderTabs);
window.hadexTabs.getState().then(renderTabs).catch((error) => {
  console.error("Could not load browser tabs:", error);
});