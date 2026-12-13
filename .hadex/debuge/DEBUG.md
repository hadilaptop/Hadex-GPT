# Hadex GPT — Debug Register

> Canonical location: `.hadex/debuge/DEBUG.md`. The authoritative issue register and test/change evidence remain in `.hadex/PROJECT_TRACKER.md`.

## Assessment

- **Project:** Hadex GPT and its private development monitor.
- **Assessment date:** 2026-11-28.
- **Scope:** Timestamp formatting for development-monitor issue records and user-facing alert JSONL.
- **Status:** Root cause confirmed; focused fix approved by the user's request and pending implementation/verification.
- **Inspected areas:** `server.js`, `core/tool-wrapper.js`, `core/request-context.js`, `tests/monitor-integration.test.js`, `tests/tool-wrapper.test.js`, `package.json`, `.hadex/debuge/ROADMAP.md`, and `E:\Hadex-Development\monitor\index.mjs`.
- **Excluded from this change:** Electron desktop UI, vendored Tunnel Client, image/document readers, project path resolution, workspace configuration, monitor `config.json`, existing logs and alert history. These areas are unrelated to the timestamp defect.

## BUG-008 — Development-monitor timestamps use UTC instead of Iran local time

- **Severity:** Low
- **Priority:** P2
- **Status:** Resolved; implementation and automated verification complete.
- **Affected files:** `E:\Hadex-Development\monitor\index.mjs`; `tests/monitor-integration.test.js`.
- **Observed behavior:** The monitor uses `Date.prototype.toISOString()` for its own timestamps and copies incoming diagnostic `event.time` values unchanged. `toISOString()` always emits UTC (`Z`), so alert timestamps and persisted monitor timestamps do not display Iran local time.
- **Expected behavior:** New monitor-generated timestamps, including alert `timestamp`, issue `firstSeen`/`lastSeen`, event samples, monitor log entries, lock start time, and monitor-state timestamps, use the `Asia/Tehran` timezone with the correct offset (currently `+03:30`). Converting an incoming UTC diagnostic timestamp must preserve the exact same instant.
- **Reproduction:** Run `node --test tests/monitor-integration.test.js`; baseline result before the fix: 1 test passed, 0 failed. Inspect `E:\Hadex-Development\monitor\index.mjs` for `new Date().toISOString()` and the direct `event.time` assignments.
- **Root cause:** Confirmed. The monitor serializes timestamps with UTC-only `toISOString()` and does not convert source event timestamps before persisting them.
- **Impact:** Users reading development alerts see UTC clock values rather than Iran local clock values. The underlying instant is not lost, but the displayed wall-clock time is offset by 3 hours 30 minutes.
- **Dependencies:** The monitor is started independently; the running monitor process must be restarted/reconnected for code changes to take effect. The MCP diagnostic source may remain UTC; the monitor converts timestamps when writing its own records and alerts.
- **Proposed fix:** Add one IANA-timezone-aware formatter using `Intl.DateTimeFormat` with `Asia/Tehran`; use it consistently for monitor-owned timestamps and convert incoming event timestamps before storing them. Extend the monitor integration test to verify the `+03:30` suffix and preservation of the original instant.
- **Untouched areas:** `config.json`, workspace/roaming configuration, `core/tool-wrapper.js` diagnostic source format, old alert records, old monitor logs, and application projects.
- **Verification criteria:** The monitor integration test passes with assertions for Iran-offset timestamps in alerts, issue records, monitor state and logs; the converted alert timestamp parses to the same epoch as its original UTC event timestamp; syntax check passes.

## Investigation history

- 2026-11-28: Confirmed the alert log contained a UTC timestamp.
- 2026-11-28: Added the `Asia/Tehran` formatter and converted monitor-owned timestamps plus incoming diagnostic event times. The first post-change test run exposed an over-escaped test regex; corrected the assertion, then the focused integration test passed and the full Hadex-owned suite passed (17/17). Node syntax validation also passed.
- 2026-11-28: The existing monitor process (PID 4692) is still running the previously loaded module. A restart is required for runtime activation. No restart was performed because the monitor's startup routine clears the alert inbox and reported-ID file; preserving those existing entries must be considered before restarting. Located the timestamp writer in `E:\Hadex-Development\monitor\index.mjs`; verified the current monitor integration test passes before the change.

## BUG-009 — File operations incorrectly stop at the selected project root

- **Severity:** Medium
- **Priority:** P1
- **Status:** Resolved in source and automated tests; production activation pending Hadex server restart/reconnect.
- **Affected files:** `core/path-resolver.js`, `server.js`, `core/policy.js`, `tests/request-context.test.js`, `tests/mcp-server.integration.test.js`, `skills/CHAT-PROJECT-ISOLATION.md`.
- **Observed behavior:** The active workspace is `E:\\`, but file paths were lexically and canonically constrained to the selected project root. A request from one project could not read a sibling project even when both were inside the active workspace.
- **Expected behavior:** File tools may access any target inside the canonical active workspace. Relative paths remain anchored at the selected project root; absolute paths are accepted only inside the workspace. Parent traversal and symlinks must never escape the workspace.
- **Root cause:** Confirmed. `core/path-resolver.js` already resolved and validated the active workspace, but used `canonicalProjectRoot` for target, symlink, and parent containment checks.
- **Impact:** Legitimate cross-folder workspace inspection and editing failed with `PROJECT_PATH_OUTSIDE_ROOT` and related parent-path errors.
- **Implemented fix:** Changed file target, symlink, and parent containment to the canonical workspace root; added explicit workspace-bound error `PROJECT_PATH_OUTSIDE_WORKSPACE`; added dangling-symlink rejection when a target cannot be canonicalized; introduced `getProjectPath` so `debug_project` working directories remain project-scoped. Updated server tool descriptions, policy labels, and the isolation skill.
- **Untouched areas:** `config.json`, workspace selection, project/chat context identity, one-use Global Skill permits, application projects, and the separately approved unrestricted `run_command` behavior.
- **Verification:** `node --test tests/*.test.js` — 17 passed, 0 failed, 1 skipped; the skipped symlink test could not create directory symlinks in this environment. Focused path/context integration tests passed. `node --check` passed for server, path resolver, policy, and modified tests.
- **Remaining risk:** The symlink regression test was skipped by the environment; the canonical-target checks and dangling-link guard are implemented but require an environment with symlink creation enabled for full runtime verification. Production Hadex must restart/reconnect to load the changed code.

## Investigation and implementation history

- 2026-11-29: Confirmed the old containment checks used the selected project root despite the workspace root being correctly loaded.
- 2026-11-29: Changed file operations to use the workspace boundary while keeping `debug_project` working directories restricted to the selected project.
- 2026-11-29: Added tests proving sibling-project listing/reading works, absolute in-workspace paths work, and lexical traversal outside the workspace is rejected.
- 2026-11-29: Added canonical symlink boundary and dangling-symlink checks. Runtime symlink test was skipped because the environment denied directory symlink creation.
- 2026-11-29: Focused tests passed (8 passed, 1 skipped); full Hadex-owned suite passed (17 passed, 1 skipped); syntax checks passed.