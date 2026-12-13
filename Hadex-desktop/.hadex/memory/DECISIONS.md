# Decisions

## 2026-12-12 — Use Electron title-bar overlay for ChatGPT theme synchronization
- **Status:** Accepted and implemented; Windows runtime verification pending.
- **Decision:** On Windows, replace the native DWM/PowerShell caption-color path with Electron `titleBarStyle: "hidden"` and `titleBarOverlay`. Drive overlay color and symbol color directly from the confirmed ChatGPT theme.
- **Rationale:** Keep the titlebar color within Electron's window lifecycle instead of correcting the OS-painted native caption asynchronously through a separate process.
- **Constraints:** Preserve native window controls, 36px tab strip height, 36px WebContentsView offset, login, tab management, and zoom.

## 2026-12-12 — Preserve existing desktop layout during theme fix
- **Status:** Accepted; user approved focused theme-stability changes.
- **Decision:** Fix the theme event/detection and native caption update flow without changing tab-strip height, tab layout, login, tab management, or zoom.
- **Rationale:** The reported defect concerns unstable colors, not layout or browser behavior.
