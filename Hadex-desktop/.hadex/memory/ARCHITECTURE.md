# Architecture

## Main files
- `main.cjs`: Electron main process, BrowserWindow/WebContentsView lifecycle, tab state, IPC, Windows DWM caption color.
- `preload.cjs`: isolated preload bridges for local UI and ChatGPT pages; observes ChatGPT theme and reports it over IPC.
- `index.html`: local tab-strip document.
- `renderer.js`: renders tabs and applies theme events to the local document root.
- `styles.css`: tab-strip layout and light/dark CSS variables.
- `package.json`: Electron scripts and electron-builder packaging configuration.

## Theme flow
1. ChatGPT page preload detects the current theme.
2. Preload sends `chatgpt:theme` to the main process.
3. Main process updates Windows caption via DWM and dispatches `hadex-theme-change` to the local UI.
4. Renderer sets `document.documentElement.dataset.theme`.
5. CSS variables update the tab strip.

## Window/tab layout
- Tab strip height: 36px.
- Main process positions ChatGPT WebContentsViews at y=36 and subtracts 36px from available content height.
- Preserve this geometry during theme work.
