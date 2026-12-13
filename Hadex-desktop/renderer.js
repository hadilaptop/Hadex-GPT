const tabsElement = document.getElementById("tabs");
const newTabButton = document.getElementById("new-tab");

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

    item.append(selectButton, closeButton);
    tabsElement.append(item);
  }
}

newTabButton.addEventListener("click", () => window.hadexTabs.create());
window.hadexTabs.onState(renderTabs);
window.hadexTabs.getState().then(renderTabs).catch((error) => {
  console.error("Could not load browser tabs:", error);
});
