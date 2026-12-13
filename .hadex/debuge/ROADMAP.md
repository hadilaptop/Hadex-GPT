# Hadex GPT — Implementation Roadmap

> Canonical location: `.hadex/debuge/ROADMAP.md`. The authoritative issue register and test/change evidence remain in `.hadex/PROJECT_TRACKER.md`.

## Goal
Keep concurrent chats and projects attributable from MCP request entry through tool execution, diagnostics, issue records, and user-facing development alerts. Enforce the active workspace root as the file-access boundary while keeping relative paths anchored at the selected project root, and never log private file contents.

## Completed tasks

### TASK-001 — Define and propagate chat/request/project identity
- Issue: BUG-002
- Priority: P1
- Status: Complete
- Affected areas: server.js, core/request-context.js, core/tool-wrapper.js
- Implemented:
  - Added begin_chat_context. It creates a Hadex-generated chatContextId and a distinct projectContextId for each project registered within that chat.
  - Added stable projectId derived from the canonical project root.
  - Forwarded MCP SDK callback context through the wrapper.
  - Recorded the actual JSON-RPC requestId from ctx.mcpReq.id, optional sessionId, pid, and serverInstanceId.
  - Added optional parentRequestId correlation.
  - Added a twelve-hour inactivity expiry for chat/project contexts.
- Verification: Ten chat contexts created concurrently in one live MCP server process; all IDs were unique and the request logs retained the correct chat/project identifiers.

### TASK-002 — Enforce project-root boundaries and derive project identity
- Issue: BUG-005
- Priority: P1
- Status: Complete for file operations and initial working directories
- Affected areas: server.js, core/path-resolver.js, core/command-runner.js, core/document-reader.js
- Implemented:
  - All file/document/image/list/write/delete tools now require a registered chat/project context.
  - Paths resolve relative to the selected canonical project root, not the broad workspace root.
  - Lexical traversal and symlinks escaping the project are rejected.
  - delete_file preserves the lexical path after containment validation so its lstat check can still reject symbolic links.
  - run_command and debug_project start in the selected project root.
  - PDF-rendered temporary pages are stored under the selected project's .hadex-temp/pdf-pages folder.
  - Existing workspace and roaming configuration files were not modified.
- Verification: Project traversal rejection and two-project read tests pass.
- Limitation: run_command remains unrestricted by the user's earlier explicit instruction. debug_project also sets only its initial working directory; neither command runner is an OS sandbox. A shell command can still access other locations.

### TASK-003 — Replace the shared Global Skill boolean with scoped one-use permits
- Issue: BUG-001
- Priority: P1
- Status: Complete
- Affected areas: server.js, core/request-context.js
- Implemented:
  - Removed the shared readFileGlobalSkillPermit boolean.
  - A successful read_global_skill issues an opaque permitToken bound to chatContextId, projectContextId, projectId, available sessionId, and the issuing requestId.
  - The permit expires after five minutes and can be consumed once by read_file in the same context.
  - A mismatched cross-chat/project attempt is rejected without consuming the rightful owner's permit.
  - A different tool call in the same project context invalidates an unused permit; other chats/projects do not consume it.
- Verification: Parallel permit isolation, replay rejection, cross-context rejection, and correct-owner reuse tests pass.

### TASK-004 — Preserve structured, privacy-safe error details
- Issue: BUG-003
- Priority: P1
- Status: Complete
- Affected areas: core/tool-wrapper.js
- Implemented:
  - MCP isError results now produce tool_execution_error_result, not tool_execution_success.
  - Thrown exceptions preserve sanitized error name, code, message, and stack.
  - AsyncLocalStorage propagates request correlation into nested diagnostic writes.
  - Diagnostic sanitization redacts content, stdout/stderr, prompts, Base64/data URIs, secrets, absolute Windows paths, and command text. Commands are represented only by length and a short SHA-256 hash.
  - Successful tool results and file contents are not written to diagnostics.
- Verification: Sanitizer and async correlation tests pass; live MCP integration confirms successful file contents are absent from diagnostic logs.

### TASK-005 — Preserve correlation and root cause in the development monitor
- Issues: BUG-004, BUG-006
- Priority: P1
- Status: Complete
- Affected areas: E:\Hadex-Development\monitor\index.mjs
- Implemented:
  - Monitor recognizes tool_execution_error_result and retains the original sanitized error code/message/stack.
  - Legacy tool_execution_success + is_error_result records remain supported.
  - Issue signatures include projectId.
  - Issue records retain up to twenty recent event samples with serverInstanceId, pid, requestId, parentRequestId, sessionId, chatContextId, projectContextId, projectId, and workspace-relative projectRoot.
  - New user alerts include the correlation identifiers.
- Verification: Monitor integration test confirms repeated errors in one project aggregate with distinct chat/request samples, while the same error in another project creates a separate issue.

### TASK-006 — Run concurrency, isolation, redaction and monitor integration tests
- Issues: BUG-001 through BUG-006
- Priority: P1
- Status: Complete for the implemented MCP contract
- Affected areas: tests/
- Implemented:
  - Added node:test suite and npm test script.
  - Added a live MCP stdio integration test that starts one server process, creates ten concurrent chat contexts across two projects, reads Global Skill concurrently, and reads each project's marker file with its own permit.
  - Tested cross-context permit rejection without consuming the rightful permit.
  - Tested project path traversal rejection.
  - Tested monitor issue separation, deduplication, and correlation samples.
  - Tested async diagnostic correlation and privacy redaction.
- Verification: Latest npm test result: 10 tests passed, 0 failed, exit code 0.

## Remaining tasks and limitations

### TASK-007 — Verify multiple actual ChatGPT windows through the production host
- Issues: BUG-002, BUG-005
- Priority: P1
- Status: Pending user-side production verification
- Prerequisites: TASK-001 through TASK-006
- Affected areas: Hadex launch integration and actual ChatGPT/MCP host connection
- Intended verification:
  - Restart Hadex so the production MCP process loads the new tool schemas and code.
  - Open multiple ChatGPT chats and confirm each begins with begin_chat_context and retains its own identifiers.
  - Run concurrent project operations from separate chats and confirm no cross-chat context or permit failures.
- Risk: The MCP standard does not guarantee a real ChatGPT conversation ID to a stdio server. Hadex-generated chatContextId is the available correlation identifier unless the host explicitly supplies a real conversation ID.
- Do not claim production host verification complete until this manual host-level check passes.

### TASK-009 — Store development-monitor timestamps in Iran local time
- Issue: BUG-008
- Priority: P2
- Status: Complete in source/tests; runtime activation pending monitor restart
- Prerequisites: Confirmed the monitor's timestamp writer and baseline integration test before changing the monitor code.
- Affected areas: `E:\\Hadex-Development\\monitor\\index.mjs`, `tests/monitor-integration.test.js`.
- Intended change: Format monitor-owned timestamps with the IANA timezone `Asia/Tehran`, including conversion of incoming diagnostic event times while preserving the exact instant. Use ISO-8601 timestamps with the applicable numeric offset (currently `+03:30`).
- Safeguards: Do not modify monitor `config.json`, workspace/roaming configuration, the MCP diagnostic source format, or historical logs/alerts.
- Verification: Assert the Iran offset for alert, issue, monitor-state, and monitor-log timestamps; assert that a converted alert timestamp represents the same instant as its source UTC event; run the focused monitor integration test and syntax check.

- **Completion evidence:** `node --check E:\\Hadex-Development\\monitor\\index.mjs` passed; `node --test tests/monitor-integration.test.js` passed (1/1); `node --test tests/*.test.js` passed (17/17). The integration test confirms `Asia/Tehran` timestamps with `+03:30` and verifies the converted alert timestamp preserves the original UTC instant.

### TASK-010 — Use the active workspace as the file-access boundary
- Issue: BUG-009
- Priority: P1
- Status: Complete in source and automated tests; production activation pending Hadex restart/reconnect.
- Prerequisites: Confirm the active workspace root and selected project root are independently resolved; preserve the existing context registry and one-use permits.
- Affected areas: `core/path-resolver.js`, `server.js`, `core/policy.js`, path/context tests, and `skills/CHAT-PROJECT-ISOLATION.md`.
- Implemented:
  - File paths remain anchored at the selected project root when relative, but may traverse to sibling folders/projects inside the active workspace.
  - Absolute paths are accepted only when their canonical targets remain inside the active workspace.
  - Existing symlinks may resolve to other workspace locations; targets outside the workspace and unresolved/dangling symlinks are rejected.
  - New-file parent directories are canonicalized and checked against the workspace boundary.
  - `debug_project` working directories remain restricted to the selected project through `getProjectPath`.
  - `run_command` behavior, workspace configuration, chat/project identity, and Global Skill permits remain unchanged.
- Verification:
  - Focused request-context and MCP integration tests: 8 passed, 1 skipped, 0 failed.
  - Full Hadex-owned suite: 17 passed, 1 skipped, 0 failed.
  - Node syntax checks passed for all changed source and test files.
  - Sibling-project listing and reading succeeded in the live MCP integration test; paths outside the workspace were rejected in unit tests.
- Remaining limitation: The symlink runtime test was skipped because directory symlink creation is unavailable in this environment. Production Hadex must restart/reconnect before the change is active.

## Milestones
1. **Identity and project contract:** Complete.
2. **Scoped authorization:** Complete.
3. **Diagnostic fidelity and monitor attribution:** Complete.
4. **Automated same-server concurrency/regression gate:** Complete.
5. **Production ChatGPT multi-window verification:** Pending restart and user-side validation.

## Blockers and safeguards
- Do not modify the active workspace config.json or Hadex roaming configuration.
- Do not fabricate a host conversation ID. Record the Hadex-generated chatContextId and actual MCP requestId separately.
- Keep command execution limitations explicit: initial cwd is not a security sandbox.
- Never log successful tool payloads, file contents, prompts, document text, Base64, or secrets.
- Existing monitor configuration and diagnostic source paths remain unchanged.

## Replanning history
- 2026-11-26: Initial assessment expanded the original scope to include request-context management, project path resolution, command working directories, and tests.
- 2026-11-26: Implemented all six foundational tasks. Added a live stdio MCP test after unit-level tests passed; the live test demonstrated ten concurrent contexts on one server process.
- 2026-11-26: Added TASK-007 to distinguish automated same-server verification from production ChatGPT multi-window verification.

### TASK-008 — Reproduce and resolve production multi-chat MCP initialization failure
- Issue: BUG-007
- Priority: P1
- Status: Open — independent-process test passed; production host topology still unverified
- Prerequisites: Existing same-process tests and two-independent-process test pass; production host topology must be observed.
- Affected areas: MCP host connection lifecycle, start/launcher integration, server.js transport initialization, request-context persistence/routing.
- Intended work:
  1. Capture correlation and lifecycle evidence from two overlapping ChatGPT chats.
  2. Determine whether both chats share one MCP server process/session or are routed to separate/restarted processes.
  3. Reproduce the observed topology with an integration test, including initialization, notifications/initialized, concurrent tool calls, and disconnect/reconnect behavior.
  4. Fix only the confirmed lifecycle/routing cause; preserve chat/project isolation and privacy-safe diagnostics.
  5. Verify with the actual production host and regression tests.
- Risk: A change to process/session management could affect all Hadex chats. Do not modify launcher, server lifecycle, or persistence architecture until the topology and root cause are confirmed.
- Verification criteria: Two actual ChatGPT chats can overlap file operations repeatedly without `MCP server is not initialized`, context-not-found errors, permit cross-talk, or diagnostic attribution loss.

## 2026-11-27 — TASK-008 verification update
- Two independent MCP server processes with separate stdio transports were launched from temporary copies of the current server/core modules.
- Both completed initialize and notifications/initialized; each independently registered its own chat/project context.
- Concurrent Global Skill reads and file reads passed; each process returned only its own temporary project's marker.
- Distinct serverInstanceIds and correct per-process request/chat/project diagnostic correlation were verified.
- Final test command: `node .hadex-temp/dual-mcp-process-test.mjs`; exit code 0, approximately 2.4 seconds.
- The first harness attempt passed functional assertions but failed during Windows cleanup with EBUSY because a child process still held its working directory. Cleanup was corrected to wait for child close; the second run passed. Temporary harness and generated folders were removed.
- Conclusion: independent process operation is verified at the Hadex server layer. Actual ChatGPT host routing and the original initialization error remain unverified; TASK-008 stays Open.
- No production code or launcher changes authorized or performed.