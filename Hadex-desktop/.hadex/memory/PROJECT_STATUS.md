# Project Status

- **Date:** 2026-12-12
- **Current task:** Stabilize ChatGPT light/dark theme synchronization in Hadex Desktop.
- **Assessment:** Relevant source files inspected. Confirmed overlapping asynchronous DWM caption commands and overly broad DOM theme observation.
- **Code changes:** Reverted the title-bar overlay migration in `main.cjs`; restored the native Windows title bar, persistent PowerShell/DWM worker (attributes 35/36), latest-theme coalescing, and focus/restore reapplication. Restored `styles.css` tab strip to full content width. Kept the earlier approved `preload.cjs` theme-detection improvements (explicit theme signals, narrowed observer, debounce and confirmation).
- **Unchanged:** `renderer.js`, `index.html`, 36px tab strip height and WebContentsView y-offset, login, tab management, and zoom.
- **Tests:** `node --check main.cjs && node --check preload.cjs && node --check renderer.js` passed after rollback (exit code 0; 3574 ms). Windows app runtime verification of native caption color and focus/restore behavior remains pending.
- **Approval:** User approved the focused fix.
- **Next:** User should launch the updated Windows app and switch ChatGPT between light and dark themes, then minimize/restore and switch applications to verify no caption flash, correct overlay colors, and intact window controls/dragging.
- **Canonical issue record:** `.hadex/PROJECT_TRACKER.md`.
- **Additional feature (2026-12-12):** Added Ctrl+mouse-wheel page zoom for ChatGPT tabs using a preload wheel listener and validated IPC to the Electron main process. Zoom is isolated per tab and bounded to Chromium zoom levels -7 through +9; Ctrl+0 resets to level 0. `node --check main.cjs && node --check preload.cjs` passed (exit code 0). Windows runtime interaction test remains pending.
- **Native caption color (2026-12-12):** Replaced theme-driven caption coloring with a fixed black Windows native title bar (`#000000`) and white caption text (`#FFFFFF`). Removed the ChatGPT-theme call path for the native caption; ChatGPT theme reporting remains active only to synchronize the tab strip. Focus/restore reapplies the same fixed color. `node --check main.cjs` passed (exit code 0); Windows visual/runtime verification remains pending.
- **Per-tab reload icon (2026-12-13):** Replaced the previous reload glyph path in `renderer.js` with the user's custom two-path Illustrator SVG embedded directly in JavaScript (no external SVG file). Preserved reload button behavior and click handler. Read-back verified; `node --check renderer.js` passed (exit code 0). Visual appearance in the running Windows app remains to be checked.
