# Project Status

## Hadex Desktop tab reload control styling — 2026-12-13
- **User-confirmed request:** Make the per-tab reload control visually closer to Chrome, removing the persistent gray square and using a compact icon with subtle hover feedback.
- **Changed source:** `Hadex-desktop/styles.css` and `Hadex-desktop/renderer.js`.
- **Implementation:** Added `.tab-reload` to the shared transparent, borderless circular button reset; set a 23×23 hit area and 16×16 SVG sizing; replaced the text reload glyph with an inline SVG using currentColor. The existing per-tab IPC call, accessible title/label, and click propagation behavior remain intact.
- **Preserved:** Main-process reload behavior, preload bridge, tab selection/closing, Workspace/Login, theme synchronization, zoom, tab sizing, ChatGPT session, package metadata, and existing build outputs.
- **Verification:** Both changed source files were read back. `node --check renderer.js` passed (exit code 0). Live GUI appearance and per-tab reload interaction have not yet been verified; launch the Windows desktop app for visual confirmation.



## Workspace and Login controls added to Hadex Desktop — 2026-12-13
- **User-confirmed request:** Add the established Workspace selector and Login menu from Hadex-gpt2 to the newer Hadex-gpt desktop wrapper, without copying the whole project or disturbing its existing tab experience.
- **Changed source:** `Hadex-desktop/main.cjs`, `Hadex-desktop/preload.cjs`, `Hadex-desktop/package.json`, and `Hadex-desktop/package-lock.json`.
- **Added modules:** `workspace-ui.cjs`, `hadex-account-auth.cjs`, and `google-auth.cjs`. The in-page Workspace/Login control is reused as a focused module; the existing target tab-strip, theme, zoom, and ChatGPT session implementation remains in place.
- **Workspace persistence:** The desktop selector reads and writes `%APPDATA%\Hadex GPT\config.json`, matching the exact config path consumed by `core/workspace.js`; therefore the selected root is shared with the Hadex server instead of being stored in an unrelated app-specific config.
- **Login:** The menu exposes Hadex Account sign-in/sign-out and Google sign-in/sign-out. Playwright was added for the existing Google login workflow; browser download was skipped, so Google sign-in uses an installed Microsoft Edge or Chrome.
- **Backup:** Original `main.cjs`, `preload.cjs`, `package.json`, and `package-lock.json` were copied to `Hadex-desktop/.hadex-backup-workspace-login-20261213/`.
- **Verification:** `node --check` passed for all five runtime source modules. Windows unpacked packaging and NSIS installer packaging completed; the new installer is in `Hadex-desktop/dist-workspace-login-release/`. `npm audit --omit=dev` reported 0 vulnerabilities. npm reported 12 vulnerabilities in the full dependency tree (11 moderate, 1 high); no automatic audit fixes were applied.
- **Still pending:** Visual testing of the floating controls inside a live ChatGPT tab, folder selection persistence through an app restart, and actual Hadex/Google OAuth sign-in. These require running the built desktop app and completing interactive flows.


## Hadex Desktop per-tab page zoom — 2026-12-03
- **User-confirmed behavior:** Match Chrome's page zoom behavior: Ctrl + mouse-wheel zooms the active page content, without resizing the Hadex tab strip or window chrome.
- **Changed source:** `Hadex-desktop/main.cjs` only.
- **Implementation:** Each ChatGPT WebContentsView now uses Electron's `setZoomMode("isolated")`, so Chromium handles Ctrl+wheel natively with a separate zoom level per tab. Ctrl+0 resets the active tab to 100%.
- **Preserved:** Existing tab layout, title-bar theme synchronization, tab/session behavior, and all other shortcuts.
- **Verification:** Read-back confirmed the implementation. Installed Electron version is 45.6.0, which supports isolated zoom mode. `node --check main.cjs` passed (exit code 0). Live GUI interaction has not yet been tested.


## Hadex Desktop title-bar theme synchronization — 2026-12-03
- **User-confirmed request:** Keep the standard Windows title bar and synchronize its light/dark appearance with the theme selected inside ChatGPT.
- **Changed source files:** `Hadex-desktop/main.cjs` and `Hadex-desktop/preload.cjs`.
- **Implementation:** The ChatGPT tab preload observes theme-related DOM attributes and computed surface colors, then sends only a validated `light` / `dark` state through IPC. The main process accepts reports only from registered ChatGPT tab WebContents and applies Windows DWM caption/text colors to the existing native window handle using the Windows PowerShell/.NET interop available on Windows; no new npm dependency or custom title bar was introduced.
- **Preserved:** Native Windows title bar and window controls, existing tab strip, tab sizing/position, maximize-on-start behavior, ChatGPT session partition, login flow, `index.html`, `styles.css`, `renderer.js`, package manifests, installer outputs, and Hadex core.
- **Verification:** `node --check main.cjs && node --check preload.cjs && node --check renderer.js` passed (exit code 0). Both changed source files were read back. Live GUI behavior and Windows-version compatibility have not yet been verified.
- **Platform limitation:** DWM caption color attributes are supported on Windows 11; on unsupported Windows versions the update may be ignored or logged, while the app continues using the normal native title bar.


## Hadex Desktop title-bar change reverted — 2026-12-02
- **User correction:** The user explicitly requested that every change from the title-bar integration attempt be reverted exactly.
- **Restored:** The first Hadex Desktop source files were returned to their pre-change state for this task: Hadex-desktop/main.cjs, Hadex-desktop/index.html, and Hadex-desktop/styles.css.
- **Verification:** Read-back confirmed no nativeTheme/title-bar-overlay integration in main.cjs, no added app-title element in index.html, and the original dark-only tab-strip CSS in styles.css. node --check main.cjs, node --check preload.cjs, node --check renderer.js, and npm ls --depth=0 passed.
- **Scope preserved:** The second Hadex Desktop copy, Hadex core, login/session behavior, existing installer outputs, and other project files were not changed during rollback. The installed 1.1.0 build was not modified.
- **Decision:** D-015 is superseded; retain the original separate Windows title bar and dark tab strip.


## Current revalidation — 2026-12-02
- The live root contains `tests/` with six test files. The live `start/` directory contains only `Hadex-GPT.exe`, `start-Hadex-GPT.bat`, and `start.bat`; `start/Hadex-Tunnel-Client/` is absent. Earlier memory/tracker notes claiming no root tests or a current nested Tunnel Client source tree were inaccurate for this live checkout and are superseded by this revalidation.
- `npm test` and `node --test tests/*.test.js` both completed with 18 tests: 17 passed, 0 failed, 1 skipped because directory symlink creation is unavailable in this Windows environment. `npm ls --depth=0` passed. `node --check` passed for `server.js` and all `core/*.js` files in the prior check.
- Focused `read_file` investigation: UTF-8 Unicode and empty files were read correctly; a 32 MiB text file was fully read into memory without a size limit; invalid UTF-8 binary bytes were returned with replacement characters; GIF was rejected by the core reader; directory and missing-file inputs returned `EISDIR` and `ENOENT`. A real MCP read request to `C:\\Windows\\win.ini` was correctly rejected with `PROJECT_PATH_OUTSIDE_WORKSPACE`.
- The focused investigation and full existing tests made no application-code changes. `.hadex/PROJECT_TRACKER.md` contains the evidence and proposed next fix; application changes await explicit approval.
- `git status --short` is unavailable at the project root because it is not a Git repository.

## Current state

### Workspace-wide debug_project access — 2026-12-02
- **User-confirmed requirement:** All Hadex tools, including debug_project, must work anywhere inside the active Workspace; the selected project is only the relative-path anchor/default cwd. Paths outside the active Workspace remain denied.
- **Verified root cause:** The prior server handler used getProjectPath(p, context.projectRoot), which treated the selected project as its own boundary. The handler now uses getPath(p, context.projectRoot), which validates against the configured Workspace root.
- **Implementation state:** server.js now resolves debug_project working directories with getPath(p, context.projectRoot), enforcing the active Workspace boundary rather than a selected-project boundary. The MCP integration regression test successfully ran debug_project from project A in sibling project B. Isolation documentation and decision memory were updated.
- **Verification:** Focused integration/context tests passed (8 passed, 0 failed, 1 skipped); the full Hadex-owned suite passed (17 passed, 0 failed, 1 skipped). The skipped test requires Windows directory symlink capability.
- **Activation:** The running MCP server/connector must restart or reconnect before the updated behavior and tool description become active.

## Current state
- **Assessment (2026-12-02):** Broad review of the Hadex Node MCP bridge, launch integration, and selected Tunnel Client runtime areas identified 16 tracked issues/gaps in `.hadex/PROJECT_TRACKER.md` (BUG-010 through BUG-025). No application code was changed.
- **Debug documentation location (user-confirmed and verified, 2026-12-02):** `DEBUG.md` and `ROADMAP.md` now reside at `.hadex/debuge/DEBUG.md` and `.hadex/debuge/ROADMAP.md`; neither remains in the project root. `.hadex/PROJECT_TRACKER.md` remains the canonical issue/evidence/test tracker. Both destination files were read back successfully; the seven static path/instruction checks passed (exit code 0). No application source or runtime configuration changed.
- **Latest tests:** `node --test tests/*.test.js` passed 17, failed 0, skipped 1. Root `npm test` failed because Node test discovery includes vendored Tunnel Client tests/examples. Selected Tunnel Client Go tests also exposed Windows `/tmp` test failures and an unresolved AWS token-cache test failure.
- **Launcher finding:** The bundled `Hadex-GPT4.exe` reports version `0.0.15+a390c168ff1b2d14e73a95991c186c6aba3ff5a0`; the source launcher runs Tunnel Client source VERSION `0.1.0-dev` using the same `Hadex-GPT4` profile. Existing nested Git modifications were preserved.
- **Last assessment date:** 2026-12-02
- **Requested feature (2026-11-29):** Add a native Windows file picker to the Hadex Desktop Workspace menu. Selected files should be copied into a stable inbox inside the active workspace, inspected by GPT through the existing Hadex file-reading tools, and deleted only after successful inspection. Design inspected; application changes are awaiting explicit user approval.
- **Project:** Hadex GPT
- **Memory system:** Project-scoped memory documentation and Global Skill integration are implemented.
- **Current task:** Workspace-root file-access boundary is implemented and verified in the Hadex-owned source/tests. Production Hadex still needs a restart/reconnect to load the updated path resolver and tool descriptions. The existing development monitor's separate pending restart for Iran-local timestamp formatting remains unchanged.
- **Assessment status:** Hadex server-side concurrency is verified for ten logical contexts in automated tests and five concurrent contexts through the live tunnel. The actual multi-window ChatGPT host behavior and tunnel-client recovery remain to be verified.
- **Last updated:** 2026-12-02

## Completed
- [x] Verified the active workspace as E:\.
- [x] Located the project at E:\hadex-gpt\Hadex\Hadex-gpt.
- [x] Confirmed the existing skills/GLOBAL.md entry point.
- [x] Created and verified the project memory reference files and entry point.
- [x] Added mandatory project-memory discovery, reading, update, conflict-resolution, and verification rules to the Global Skill.
- [x] Inspected the MCP server, tool wrapper, policy, workspace/path resolution, file reader/writer/lister/deleter, document reader, global-skill reader, command runner, launch scripts, monitor implementation/configuration, existing issue record and installed MCP SDK callback declarations.
- [x] Confirmed the SDK exposes per-request JSON-RPC ID and optional session ID through the tool callback context.
- [x] Replaced the shared Global Skill boolean with chat/project-scoped one-use permits.
- [x] Added begin_chat_context and required chatContextId, projectContextId, and projectId on project tools.
- [x] Added project-root path validation, lexical traversal rejection, and symlink escape checks for file operations.
- [x] Added request correlation propagation through AsyncLocalStorage.
- [x] Added privacy-safe diagnostic sanitization and distinct error-result events.
- [x] Updated the private monitor to preserve original error causes and group issues by project.
- [x] Updated Global Skill instructions and added CHAT-PROJECT-ISOLATION.md.
- [x] Added the automated Node test suite and npm test script.
- [x] Added live MCP stdio integration coverage using one server process and ten concurrent chat contexts across two projects.
- [x] Updated the historical DEBUG.md, ROADMAP.md, and ARCHITECTURE.md with the original implementation and test evidence (the two operational documents were subsequently relocated to `.hadex/debuge/`).
- [x] Created and read-back-verified `start/Start-Hadex-GPT.bat`, a separate double-click launcher that runs the approved Go source command with profile `Hadex-GPT2` and `GOTOOLCHAIN=local`. Existing `start/start.bat`, profiles, and old executable were left unchanged. The new launcher has not yet been executed on the user's machine.

- [x] Replaced three independently supplied chat/project identifiers with the single authoritative projectContextId in MCP tool schemas and server-side context resolution; updated the Global Skill and chat/project isolation instructions. Added regression coverage for stale/mismatched legacy identifiers. All 17 Hadex-owned tests passed.
- [x] Changed file-access containment from selected project root to canonical active workspace root while preserving project-relative path anchoring and project-scoped debug_project working directories. Added sibling-project, absolute in-workspace, and outside-workspace path tests.

## Latest verification — Context resolution change (2026-11-28)
- **Focused command:** node --test tests/request-context.test.js tests/mcp-server.integration.test.js
- **Focused result:** 8 tests passed, 0 failed.
- **Full Hadex-owned command:** node --test tests/*.test.js
- **Full result:** 17 tests passed, 0 failed, exit code 0.
- **Coverage:** Ten concurrent contexts in one MCP process; valid projectContextId accepted despite mismatched legacy chatContextId/projectId fields; cross-project permit rejection; project path traversal rejection; session mismatch rejection.
- **Activation:** Source and tests are updated, but the live MCP server/connector schema must be restarted or reconnected before the new single-key schema is active.

## Latest verification
- **Command:** npm test
- **Working directory:** E:\hadex-gpt\Hadex\Hadex-gpt
- **Result:** 10 tests passed, 0 failed, exit code 0.
- **Live MCP coverage:** Ten contexts created concurrently in one MCP server process; ten concurrent Global Skill reads and ten matching file reads; correct project content returned; cross-context permit rejected without consuming the rightful permit; project traversal rejected.
- **Live tunnel coverage (2026-11-27):** Five distinct Hadex chat contexts were created concurrently through the active OpenAI tunnel-client. Five Global Skill reads and five matching package.json reads were performed concurrently across the E: site project, E: native app project, and Hadex project. All five context registrations, permits, and file reads succeeded.
- **Monitor coverage:** Same-project repeated errors retained separate request/chat samples; identical failures in different projects produced separate issue records.
- **Privacy coverage:** Diagnostic records contained correlation metadata but did not contain successful file marker contents, prompts, Base64 payloads, or command text.
- **Syntax validation:** Node syntax checks passed for the changed core modules and test files included in the recorded syntax-check command.

## Tunnel Client findings — 2026-11-27
- The active local tunnel-client process uses profile Hadex-GPT2 and launches the Node stdio MCP server through start/start.bat.
- Installed tunnel-client version: 0.0.15+a390c16. The official OpenAI tunnel-client releases page showed v0.0.21 as latest on the assessment date.
- The Hadex-GPT2 and Hadex-GPT3 profile files share the same tunnel ID while targeting different stdio server roots (E: and D:). Official tunnel-client documentation says only one active stdio tunnel-client instance may use a given tunnel ID; if multiple instances share it, initialize and later tools/call requests can be routed to different child processes.
- Only one active Hadex-gpt.exe process using Hadex-GPT2 was observed in the local Windows process list at the time of inspection. A second active process on another machine cannot be ruled out.
- Official v0.0.19 release notes add supervised stdio child recovery and reset the MCP session state after child failures. The installed v0.0.15 predates this recovery behavior.
- The running tunnel health endpoint reported ready, active control-plane polling, an initialized MCP child, a dispatcher limit of 10 active requests, and a queue capacity of 20.
- The health snapshot also showed tools_list.ok=false with no observed tool names. This needs rechecking after upgrading; it is not proof that the ChatGPT connector has no tools.
- A doctor preflight run while the active daemon already occupied 127.0.0.1:8080 failed its health_listener bind check. The separate health command reported ready, so this was a port collision caused by running doctor alongside the daemon, not a demonstrated daemon failure.
- The original MCP initialization error was not present as a request-level error in the inspected Hadex server log. This points to a failure before the Hadex tool wrapper but does not prove the exact upstream cause.

## Remaining limitations and next steps
1. Upgrade the tunnel-client executable from v0.0.15 to the official v0.0.21 release, verifying the downloaded Windows binary against the published checksums. Stop the active client before replacing it; do not run old and new clients simultaneously on the same stdio tunnel ID.
2. Enforce one active tunnel-client per tunnel ID. If both E: and D: profiles must run simultaneously, create/use a distinct tunnel ID for the second profile and configure a separate ChatGPT connector. If only one workspace is active at a time, keep one tunnel-client running and let different chats select different project roots through begin_chat_context.
3. After the upgrade, recheck /readyz, /health?details=true, /health/mcp, the observed tool list, child generation, and recovery behavior.
4. Test two actual ChatGPT browser conversations simultaneously, each on a different project. Repeat the test after a child restart/reconnect to verify initialization recovery.
5. Re-run npm test and the live five-context tunnel test after the upgrade.
6. Keep the current MCP tool registry singular. Do not create duplicate read_file or write_file tools per chat; the existing context-aware tools are the intended design.
7. Run `start/Start-Hadex-GPT.bat` once by double-clicking it to confirm the launcher starts the tunnel successfully.
8. Restart/reconnect the active Hadex MCP server and refresh the ChatGPT connector tool list so the new projectContextId-only input schema becomes active; then test two real ChatGPT chats on separate projects.

## Known boundaries
- MCP does not guarantee a real ChatGPT conversation ID. Hadex-generated chatContextId is used unless the host explicitly supplies a real conversation identifier.
- Context and permit registries are in memory. Restarting the server invalidates existing contexts and permits; each chat must start a new context.
- run_command and debug_project set an initial working directory but are not OS sandboxes. run_command remains unrestricted by the user's earlier explicit instruction.
- Actual multiple ChatGPT browser conversations have not yet been verified after the tunnel-client upgrade.

## Hadex Desktop multi-tab installer — 2026-12-02
- **Verified artifact:** `Hadex-desktop/dist-1.1.0/Hadex-Desktop-Setup-1.1.0.exe` exists; size 121,309,443 bytes; SHA-256 `287F992EA72A51DFAF32FB4A2E5EAF33B583C7FEBEAE391829697FB052FDB45F`.
- **Build issue resolved for this artifact:** The original `dist/win-unpacked` output was locked by Windows (`EBUSY` on `rmdir`). Rebuilt into the separate `dist-1.1.0` output directory to avoid deleting or overwriting the old output.
- **Package verification:** `app.asar` contains the main/preload/renderer/UI files; embedded package version is 1.1.0; extracted main source contains the Ctrl/Command T/W/Tab shortcut branches.
- **Checks:** `node --check main.cjs`, `node --check preload.cjs`, `node --check renderer.js`, and `npm ls --depth=0` passed with Electron 45.6.0 and electron-builder 26.18.0.
- **Documentation:** `Hadex-desktop/README.md` now documents the alternate output command and installer path.
- **Still unverified:** Interactive launch, actual Windows installation, ChatGPT sign-in, multi-tab live browsing, and persistent login after restart. No claim is made that these GUI checks passed.
- **Scope:** Only the first `Hadex-desktop/` copy and its build output were changed; the second copy and Hadex MCP core remain untouched.

## Hadex Desktop multi-tab update — 2026-12-02
- **User-confirmed requirement:** Add a Chrome-like tab strip at the top of the first Hadex Desktop copy (Hadex-desktop/). Each new tab opens https://chatgpt.com/ by default. Keep the existing persistent sign-in session shared across tabs.
- **Changed files:** Reworked Hadex-desktop/main.cjs to manage independent Electron WebContentsView tabs; added preload.cjs, index.html, renderer.js, and styles.css; updated package.json, package-lock.json, and README.md.
- **Behavior implemented in source:** New tab button, tab selection, close buttons, title/loading updates, Ctrl+T, Ctrl+W, Ctrl+Tab, Ctrl+Shift+Tab, HTTPS-only remote navigation, shared persist:hadex-chatgpt session, and a narrow isolated preload IPC bridge.
- **Version:** Bumped the app package to 1.1.0 so a new installer does not overwrite the previous 1.0.0 installer.
- **Verification completed:** node --check main.cjs, node --check preload.cjs, node --check renderer.js, and npm ls --depth=0 all passed. Installed Electron type declarations confirm WebContentsView, addChildView, removeChildView, and setVisible are available in Electron 45.6.0.
- **Installer status (superseded):** This earlier entry described the state before the final build. The 1.1.0 installer was subsequently created and verified at `Hadex-desktop/dist-1.1.0/Hadex-Desktop-Setup-1.1.0.exe`; see the later “Hadex Desktop multi-tab installer” section for artifact metadata and remaining GUI-test limitations.
- **Not yet verified:** Interactive launch, real ChatGPT sign-in in multiple tabs, and session persistence after restart.
- **Scope preserved:** Only the first Hadex-desktop/ copy was changed. The Hadex-gpt2 copy, Hadex MCP server/core, workspace configuration, and existing 1.0.0 installer were not intentionally changed.

## Shared-stdio multi-chat initialization diagnosis — 2026-11-27
- Root cause identified in current source: the exact reported error is locally generated by the tunnel-client stdio initialization guard, before the request reaches Hadex. The main stdio channel is a shared child/connection with one shared readiness flag across chats. The current profile leaves mcp.stdio_send_initialized_notification unset; process/user/machine environment values are empty and the code default is false. Thus the client relies on the caller to send notifications/initialized after each successful initialize.
- Concurrency mechanism: the current serialized transport locks one JSON-RPC request lifecycle at a time, not the complete legacy initialize + initialized-notification pair when auto-notification is disabled. A second chat's initialize can reset the shared readiness flag; a tool request arriving before the corresponding initialized notification is accepted is rejected with HTTP 409 / JSON-RPC -32002 / mcp_initialization_required.
- Supported minimal remediation (not applied): set mcp.stdio_send_initialized_notification: true in the active %APPDATA%/tunnel-client/Hadex-GPT2.yaml profile, then restart the single active tunnel-client. The client will send the initialized notification after a successful initialize and suppress a duplicate caller notification. This profile change has not been made; application source and configuration remain untouched.
- Additional routing risk: Hadex-GPT2 and Hadex-GPT3 profiles currently share a tunnel ID despite targeting E: and D: workspaces. Only one tunnel-client process (Hadex-GPT2) was active on this laptop at inspection time, so a local duplicate-client conflict was not observed. If both profiles are ever run simultaneously, they need distinct tunnel IDs/connectors.
- Health limitation: /health/mcp state=initialized reflects a successful initialize response, not receipt of notifications/initialized; it cannot prove the operational gate is open. The observed tools_list state was not successful/observed.
- Tests: go test ./pkg/mcpclient -run TestStdio -count=1 passed. go test ./pkg/dispatcher/... passed. The combined mcpclient+dispatcher run failed in two pre-existing Windows-incompatible Unix socket tests using /tmp paths; dispatcher packages passed. A first targeted test invocation failed because CMD parsed a quoted pipe in the -run regex; the corrected TestStdio run passed.
- Next verification: after explicit approval for the profile-only setting, enable it, restart only the active Hadex-GPT2 tunnel-client, verify health and tool listing, then repeat two real ChatGPT chats concurrently. Do not modify config.json or application source as part of that profile-only test.

## Dedicated partial-file editing tool — 2026-11-28
- Added independent MCP tool `edit_file`; `write_file` remains the complete-file writer and its behavior was not changed.
- Added `core/file-editor.js` with exact, case-sensitive replacement, default one-match requirement, optional expected occurrence count, dry-run validation, same-process per-file serialization, change-detection checks, same-directory temporary write + atomic rename, mode preservation, and read-back verification.
- Registered `edit_file` in `server.js` and added its argument/path validation to `core/policy.js`.
- Added `skills/FILE-EDITING.md` and tests for exact replacement, CRLF preservation, missing/ambiguous matches, explicit multiple matches, dry run, invalid arguments, regular-file validation, MCP registration, and project-scoped operation.
- **Verification:** `node --check server.js && node --check core/file-editor.js && node --check core/policy.js` passed. `node --test tests/*.test.js` passed: 16 tests, 0 failures, including an MCP integration test that confirmed the tool is exposed and edits only the selected project file.
- **Limitation:** `npm test` currently discovers unrelated vendored Tunnel Client tests under `start/Hadex-Tunnel-Client` and fails because that embedded test tree has missing development dependencies and runtime assumptions. The Hadex-owned test suite was run directly and passed. No dependency installation or unrelated test-runner change was made.
- **Activation:** The currently running MCP server must be restarted/reconnected before the newly registered tool appears in the live connector tool list.

## Workspace-root file access — 2026-11-29
- **Decision:** The active workspace root is the security boundary for file tools. The selected project root remains the anchor for relative paths and the restricted working directory for `debug_project`.
- **Implementation:** `core/path-resolver.js` now checks file targets, canonical symlink targets, and new-file parents against the active workspace. It permits sibling-project traversal within the workspace, permits absolute paths inside the workspace, and rejects targets outside it. Dangling symlinks are rejected if they cannot be canonicalized. `server.js` routes `debug_project` through `getProjectPath`, which retains project-root containment.
- **Documentation:** Updated `skills/CHAT-PROJECT-ISOLATION.md`, the then-root-level `ROADMAP.md` and `DEBUG.md` (subsequently relocated to `.hadex/debuge/`), `core/policy.js`, and project memory. `config.json`, workspace selection, context IDs, permit semantics, and `run_command` were not changed.
- **Focused verification:** `node --test tests/request-context.test.js tests/mcp-server.integration.test.js` — 8 passed, 1 skipped, 0 failed. The MCP integration confirmed listing and reading a sibling project's file.
- **Full verification:** `node --test tests/*.test.js` — 17 passed, 1 skipped, 0 failed. Node syntax checks passed for `server.js`, `core/path-resolver.js`, `core/policy.js`, and the modified tests.
- **Limitation:** The symlink runtime test was skipped because directory symlink creation is unavailable in this environment. Production Hadex restart/reconnect remains pending.

## Hadex Desktop initial implementation — 2026-12-02
- **User-confirmed product choice:** A separate Windows desktop application that opens the official ChatGPT website, rather than a custom API-based chat interface.
- **Location:** `Hadex-desktop/` under the Hadex project root.
- **Created:** `main.cjs`, `package.json`, `package-lock.json`, and `README.md`.
- **Implementation:** Electron BrowserWindow loading `https://chatgpt.com/`; persistent isolated session partition for login continuity; Node integration disabled; context isolation and Chromium sandbox enabled; HTTPS pop-up links open in the system browser; single-instance behavior.
- **Dependencies:** Installed Electron 45.6.0 and electron-builder 26.18.0. `node --check main.cjs` and `npm ls --depth=0` passed.
- **Build:** Windows x64 NSIS installer created at `Hadex-desktop/dist/Hadex-Desktop-Setup-1.0.0.exe` (121,306,112 bytes). The build command call timed out at the orchestration layer, but subsequent directory and file-size checks confirmed the installer artifact exists.
- **Security audit:** `npm audit --omit=dev` reports 0 vulnerabilities. Full development dependency audit reports 7 findings (6 moderate, 1 high) in the Electron packaging/build toolchain; npm suggested a major-version electron-builder change for some findings. No automatic audit fix was applied. Review and resolve before distributing the installer broadly.
- **Unverified:** The app has not yet been launched interactively to test ChatGPT sign-in/session persistence, and the installer has not been installed on a clean Windows profile.
- **Scope preserved:** No Hadex core source, MCP server, Workspace config, or existing launcher was changed.
