# Hadex Desktop — Project Tracker

## 1. Project assessment
- Project: Hadex Desktop (Electron wrapper for the official ChatGPT website).
- Root: `E:\\hadex-gpt\\Hadex\\Hadex-gpt\\Hadex-desktop`.
- Assessment date: 2026-12-12.
- Scope: theme synchronization between ChatGPT, the Electron tab strip, and the Windows native caption.
- Status: focused assessment complete; approved theme-stability code changes applied; static checks passed; Windows runtime verification pending.
- Inspected: root source/configuration files `main.cjs`, `preload.cjs`, `renderer.js`, `styles.css`, `index.html`, `package.json`, `README.md`, `start.bat`.
- Excluded from source review: `node_modules` (installed dependencies), `dist` and `dist-1.1.0` (generated build output), `image` (visual assets not needed to trace theme event flow), and `build-tabs.log` (build log). No tests directory or test script is declared in `package.json`.
- Dependencies: Electron and electron-builder are declared as development dependencies; package lock is present. Exact installed versions not yet independently checked.

## 2. Issue register

### BUG-001 — Windows caption theme changes are not serialized
- Severity: Medium. Priority: High.
- Status: Implemented; static syntax check passed; Windows runtime verification pending.
- Affected file: `main.cjs`, function `applyWindowsCaptionTheme`.
- Observed behavior: Windows native title-bar color can alternate or appear inconsistent.
- Expected behavior: the latest accepted ChatGPT theme is the only theme ultimately applied; older asynchronous caption updates must not overtake newer ones.
- Evidence: each call launches a separate asynchronous `powershell.exe` process via `execFile`; no queue, cancellation, or stale-request guard exists.
- Root-cause confidence: Confirmed for overlapping asynchronous requests; whether it is the sole cause of the user's visual symptom remains to be verified at runtime.
- Proposed fix: serialize caption updates and coalesce pending requests so only the newest desired theme is applied after an in-flight operation completes.
- Verification: syntax check and targeted source review; runtime check on Windows remains required.

### BUG-002 — ChatGPT theme detection is overly sensitive to DOM mutations
- Severity: Medium. Priority: High.
- Status: Implemented; static syntax check passed; Windows runtime verification pending.
- Affected file: `preload.cjs`, ChatGPT theme observer.
- Observed behavior: theme detection can be triggered by unrelated descendant attribute changes and can evaluate transient style states.
- Expected behavior: theme changes are detected from stable, relevant theme signals and reported only when the effective theme changes.
- Evidence: MutationObserver watches class/style/data-theme attributes with `subtree: true`; detection also inspects broad class strings and transient computed backgrounds.
- Root-cause confidence: Confirmed that observation scope is broader than necessary; its contribution to observed alternating colors is probable.
- Proposed fix: observe only relevant root/body theme attributes, debounce/coalesce mutation bursts, prioritize explicit theme signals, and avoid reporting when no reliable theme can be determined.
- Verification: syntax check and source review; runtime check on Windows remains required.

### BUG-003 — Initial local UI theme is hard-coded dark
- Severity: Low. Priority: Medium.
- Status: Confirmed; assess during approved fix.
- Affected files: `main.cjs`, `styles.css`.
- Evidence: BrowserWindow background is hard-coded to `#202124`; CSS root defaults to dark and the light theme is applied only after a ChatGPT theme event.
- Impact: possible brief startup mismatch before ChatGPT's theme is detected.
- Root-cause confidence: Confirmed for startup default; runtime visibility not verified.
- Proposed fix: keep a consistent dark fallback but avoid repeated theme reinitialization; only change initial behavior if needed to support stable theme handoff without altering layout.
- Verification: inspect startup event ordering and preserve current tab dimensions/styles.

### BUG-004 — Native caption theme is not reapplied when the window regains focus
- Severity: Medium. Priority: High.
- Status: Implemented in `main.cjs`; syntax check passed; Windows runtime verification pending.
- Affected file: `main.cjs`, `createWindow()` window lifecycle handlers.
- User-reported behavior: the native Windows title bar is initially dark, becomes light after switching to another application and returning to Hadex, while ChatGPT content and the tab strip remain dark.
- Screenshot evidence: `E:\\hadex-gpt\\Hadex\\Hadex-gpt\\image\\Screenshot 2026-12-12 175135.png` shows the light native title bar above a dark tab strip and dark ChatGPT page.
- Source evidence: `applyWindowsCaptionTheme()` is called only from the `chatgpt:theme` IPC handler. No `focus` or `restore` handler reapplies `currentChatGPTTheme` to the native caption.
- Root-cause confidence: Probable. The missing focus/restore reapplication matches the reported sequence; Windows runtime behavior has not yet been reproduced by GPT.
- Proposed fix: reapply the last known `currentChatGPTTheme` on BrowserWindow focus and restore, using the existing serialized caption-update queue. Do not change theme detection, tab CSS, dimensions, or tab behavior.
- Verification: run the development app on Windows, switch to another application and return repeatedly, and confirm the native title bar remains dark when ChatGPT is dark and light when ChatGPT is light.

### BUG-005 — Native caption is corrected only after asynchronous PowerShell startup
- Severity: Low-to-Medium. Priority: High.
- Status: Implemented in `main.cjs`; Node syntax checks passed; Windows runtime verification pending.
- Affected file: `main.cjs`, `applyWindowsCaptionTheme()`, and BrowserWindow `focus` / `restore` handlers.
- User-reported behavior: after returning to Hadex from another application, the native title bar is briefly white and becomes dark roughly one second later. The previous change fixed the persistent-white symptom but not the visible delay.
- Verified source evidence: every caption update starts a new `powershell.exe` process through `execFile`; the process runs an inline script that loads the DWM P/Invoke declaration with `Add-Type` and calls `DwmSetWindowAttribute`. The focus/restore handler invokes this same asynchronous path.
- Environment evidence: installed Electron is 45.6.0; top-level dependencies are only Electron and electron-builder. No native FFI dependency is declared.
- Root-cause confidence: Probable. PowerShell process startup and script initialization explain the delay, but exact timing and the initial white paint have not been instrumented on the user's Windows runtime.
- Options assessed:
  1. Keep the native title bar and investigate a persistent PowerShell worker or a small native-call bridge to avoid starting PowerShell on each focus. This is the least disruptive direction for existing layout, but needs careful lifecycle/error handling and runtime measurement.
  2. Use Electron's `titleBarStyle: "hidden"` with `titleBarOverlay` and its title-bar overlay color API. Electron 45 supports this, but it changes native title-bar/content integration and may affect the current tab-strip geometry and draggable area; not preferred without explicit layout approval.
  3. Set `DWMWA_USE_IMMERSIVE_DARK_MODE` (attribute 20) as an additional Windows 11 hint. Microsoft documents support from Windows 11 build 22000, but this follows the Windows system dark-mode setting and is not by itself a reliable replacement for ChatGPT-selected theme colors.
- Implemented: keep one PowerShell worker alive for the application lifetime; initialize the DWM interop once; send each caption update as a JSON line over stdin; acknowledge completion and retain latest-theme coalescing. The worker is started during window creation and receives EOF during app shutdown.
- Verification: Node syntax checks passed and a separate PowerShell stdin/stdout persistence handshake passed. The actual DWM call and visible title-bar timing still require Windows runtime testing in the Hadex app.

### BUG-006 — Native caption color is owned by Windows DWM instead of the Electron theme surface
- Severity: Medium. Priority: High.
- Status: Reverted at the user's request. Native Windows caption and persistent PowerShell/DWM worker restored in source; syntax checks passed; Windows runtime verification pending.
- Affected files: `main.cjs` (BrowserWindow title-bar configuration and theme update path), `styles.css` (tab-strip alignment with the title-bar overlay).
- Observed behavior: the native Windows caption can briefly show its default/system color before the asynchronous DWM update applies the ChatGPT theme.
- Expected behavior: the title-bar overlay uses the same confirmed ChatGPT theme color as the tab strip, with the existing 36px top-row geometry and native window controls retained.
- Evidence: the prior implementation used a persistent PowerShell worker to call DWM attributes 35/36; the BrowserWindow still used the default native title bar.
- Root-cause confidence: Confirmed architectural mismatch; runtime contribution to the visible flash remains to be verified.
- Reverted: removed Electron `titleBarStyle: "hidden"` / `titleBarOverlay`; restored the native Windows title bar and the persistent PowerShell/DWM worker (attributes 35/36) with latest-theme coalescing and focus/restore reapplication. Restored the tab strip to its normal full content width; 36px tab height and WebContentsView offset remain unchanged.
- Unchanged: tab strip height remains 36px; WebContentsView y-offset remains 36px; login, tabs, zoom, and tab interactions are untouched.
- Verification: `node --check main.cjs && node --check preload.cjs && node --check renderer.js` — PASS (exit code 0, 586 ms). Windows visual behavior and drag/control hit-testing remain pending runtime verification.

### BUG-007 — Inactive native caption returns to Windows default color
- Severity: Medium. Priority: High.
- Status: Implemented; JavaScript syntax check passed; Windows runtime verification pending.
- Affected file: `main.cjs`, BrowserWindow activation lifecycle handlers.
- User-reported behavior: opening or activating an unrelated window (for example, This PC) causes Hadex's top native title bar to turn white while Hadex is inactive.
- Expected behavior: the native caption remains black (`#000000`) with white text (`#FFFFFF`) in both active and inactive states, regardless of which unrelated application is opened.
- Source evidence: the persistent DWM worker sets caption/text colors (attributes 35/36), but the BrowserWindow lifecycle only reapplies the colors on `focus` and `restore`; there was no `blur` handler for the inactive transition.
- Root-cause confidence: Probable. The missing inactive-state reapplication matches the trigger; actual Windows DWM behavior still requires runtime verification.
- Implemented fix: added a `blur` listener that invokes the same fixed-color DWM update used for focus and restore. No theme-dependent color path was added.
- Verification: `node --check main.cjs` — PASS (exit code 0, 172 ms). Windows switching test remains pending.

## 3. Root-cause confidence
- BUG-001: Confirmed asynchronous caption commands can overlap.
- BUG-002: Confirmed broad observer scope; probable contribution to flicker.
- BUG-003: Confirmed dark initial defaults; possible startup-only flash.
- BUG-004: Probable missing native caption reapplication on window focus/restore; runtime confirmation pending.
- BUG-005: Probable startup overhead from creating a new PowerShell process for each DWM update; persistent worker implemented, runtime latency improvement pending verification.

## 4. Investigation and change history
- 2026-12-12: Read main, preload, renderer, styles, index, package manifest, README, and start script.
- 2026-12-12: User approved the focused theme-stability correction. Scope: main/preload and CSS/renderer only if required by verified event flow.
- 2026-12-12: Updated `main.cjs` to serialize DWM caption updates and coalesce pending requests; updated `preload.cjs` to prioritize explicit theme signals, limit observation to root/body attributes, and debounce/confirm theme reports.
- 2026-12-12: Following the user's approval, updated `main.cjs` to reapply the last confirmed caption theme on BrowserWindow `focus` and `restore`, reusing the existing serialized DWM update queue. No theme detection, CSS, layout, tab, login, or zoom code was changed.
- 2026-12-12: Following the user's approval of the persistent-worker approach for BUG-005, replaced per-update PowerShell process creation with one long-lived PowerShell worker. The worker initializes the DWM interop once, accepts serialized JSON color requests over stdin, acknowledges each request, and preserves latest-theme coalescing. It is prewarmed when the BrowserWindow is created and receives EOF on app shutdown. Added worker startup/error/exit handling. Only `main.cjs` was changed.
- 2026-12-12: `styles.css` and `renderer.js` left unchanged because the existing tab-strip event application and CSS theme variables already support both themes; no layout or tab behavior changes were needed.
- 2026-12-12: Following the user's approval of method 2, replaced the Windows native caption/DWM worker approach with Electron's `titleBarStyle: "hidden"` + `titleBarOverlay` in `main.cjs`; theme changes now call `setTitleBarOverlay()` directly. Updated `.tab-strip` in `styles.css` to respect the overlay's available titlebar area. Removed the PowerShell worker and its shutdown handling. Preserved native window controls and the 36px tab/content offset.

## 5. Test record
- 2026-12-12: `node --check main.cjs && node --check preload.cjs && node --check renderer.js` — PASS (exit code 0; 489 ms).
- 2026-12-12: After BUG-004 focus/restore change, `node --check main.cjs && node --check preload.cjs && node --check renderer.js` — PASS (exit code 0; 462 ms).
- 2026-12-12: After all BUG-005 edits, `node --check main.cjs && node --check preload.cjs && node --check renderer.js` — PASS (exit code 0; 480 ms).
- 2026-12-12: Persistent PowerShell stdin/stdout handshake smoke test — PASS (exit code 0; READY and ACK received; worker exited cleanly on stdin EOF). This validates the long-lived process communication pattern, not the actual DWM call or visible title-bar behavior.
- 2026-12-12: After BUG-006 overlay migration, `node --check main.cjs && node --check preload.cjs && node --check renderer.js` — PASS (exit code 0; 586 ms).
- `package.json` declares start/build scripts but no automated test script.
- Windows runtime verification is still required: launch the app and switch ChatGPT between light and dark themes; confirm caption and tab strip remain stable.

## 6. Regressions and discoveries
- No regression observed during static review; runtime regression checks remain pending.
- Only `main.cjs` and `preload.cjs` were modified. `styles.css`, `renderer.js`, `index.html`, tab geometry, login, tab management, and zoom remain unchanged.
- Existing tab strip height is 36px and Electron content bounds use the same 36px offset. Preserve both.
- Existing browser-tab, login, and zoom behavior are outside the approved change scope.

## 7. User test results
- Pending.

## 8. Risks and open items
- Electron's native Windows caption color update is performed through DWM and PowerShell; runtime behavior must be checked on the user's Windows environment.
- ChatGPT may change its DOM/theme implementation; explicit selectors/signals should fail safely rather than guessing.
- Startup may briefly use the fallback theme before the first reliable ChatGPT theme signal.

## 9. Prioritized roadmap
1. BUG-002: implemented; await Windows runtime verification.
2. BUG-001: implemented; await Windows runtime verification.
3. BUG-003: leave unchanged unless a separate startup flash is observed.
4. BUG-006: title-bar overlay migration reverted at the user's request; retain the native Windows caption and persistent DWM worker.
5. BUG-005: persistent PowerShell worker is restored in source; verify native caption colors and focus/restore behavior on Windows.
5. Ask user to verify actual Windows caption and tab-strip behavior.

## 10. Milestones and replanning
- M1: assessment complete and fix approved.
- M2: focused code changes and static syntax checks complete.
- M3: Windows runtime verification pending.

## 2026-12-13 — Per-tab reload icon SVG replacement
- User supplied a custom two-path Illustrator SVG and explicitly approved replacing the existing reload icon in `renderer.js`.
- Replaced only the old single-path 24×24 reload SVG block with the supplied 52.22×46.37 viewBox, two path elements, 4.8 stroke width, round caps/joins, and theme-aware `currentColor` stroke. Retained the existing reload button and click handler.
- Verification: read-back confirmed the new SVG block is present; `node --check renderer.js` — PASS (exit code 0). Visual Windows runtime verification remains pending.
