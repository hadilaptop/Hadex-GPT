# Hadex GPT — Project Assessment Tracker

## 1. Project assessment

- **Project:** Hadex GPT (Node.js MCP bridge plus the bundled Hadex Tunnel Client source/runtime).
- **Project root:** `E:\\hadex-gpt\\Hadex\\Hadex-gpt`.
- **Assessment date:** 2026-12-02.
- **Scope inspected:** Root MCP server, all files in `core/`, root package metadata, launch scripts, root tests, project skills/memory, selected Tunnel Client runtime entrypoint and integration packages, current Tunnel Client executable version, and relevant Go tests.
- **Excluded:** `node_modules/` contents, generated/binary assets, the full vendored Tunnel Client source tree outside selected runtime/integration areas, external Hadex Development Monitor source/configuration, and user roaming profile contents/secrets. These were not exhaustively audited.
- **Assessment status:** Initial broad technical assessment complete for the inspected scope; several confirmed defects and test failures remain. No application code was changed.
- **Current revalidation (2026-12-02, read_file investigation):** The live root contains `tests/` with six test files. The live `start/` directory contains only `Hadex-GPT.exe`, `start-Hadex-GPT.bat`, and `start.bat`; `start/Hadex-Tunnel-Client/` is absent. Earlier tracker references to nested Tunnel Client source/tests do not describe the current live tree and remain historical pending reconciliation.
- **Current test evidence:** `npm test` completed with 18 tests: 17 passed, 0 failed, 1 skipped (directory symlink test unavailable in this Windows environment). `node --test tests/*.test.js` produced the same result. `npm ls --depth=0` succeeds. `node --check` previously succeeded for `server.js` and every `core/*.js` file. `git status --short` cannot run because this project root is not a Git repository.
- **Current assessment limitation:** Current root inventory, `core/file-reader.js`, `core/path-resolver.js`, `core/policy.js`, `server.js` read_file registration, package metadata, six test files, and relevant project skills/memory were inspected. Earlier tracker entries BUG-010 through BUG-025 still require reconciliation against the current live tree before being treated as current findings. No application code was changed.
- **Documentation layout (2026-12-02):** At the user's explicit direction, the existing debug register and roadmap were relocated from the project root to `.hadex/debuge/DEBUG.md` and `.hadex/debuge/ROADMAP.md`. `.hadex/PROJECT_TRACKER.md` remains the canonical issue/evidence/change/test tracker.
- **Existing user changes:** The nested Git repository `start/Hadex-Tunnel-Client` has five modified tracked files and one untracked `README-HADEX.md`. These were preserved. `git diff --check` passed.

## 2. Issue register

### BUG-010 — Root npm test command discovers unrelated vendored tests
- **Severity / priority:** Medium / P1
- **Status:** Confirmed
- **Affected files:** `package.json`; `start/Hadex-Tunnel-Client/adminui/**`; `start/Hadex-Tunnel-Client/**` test/example files.
- **Observed:** Root script is `node --test`. On Node v24.22.1 it recursively discovers tests and runnable files inside the bundled Tunnel Client, including TypeScript/Vitest/Svelte tests and examples. The command fails on unsupported TypeScript syntax, missing `@testing-library/svelte` and `vitest`, a missing compiled example argument, and tunnel-client tests that require a native executable.
- **Expected:** Root `npm test` should execute only Hadex-owned tests; nested Go/Admin UI projects should use their own test commands.
- **Root cause confidence:** Confirmed.
- **Impact:** The advertised root test command fails even though Hadex-owned tests pass, making the root project appear broken and preventing a reliable CI gate.
- **Proposed fix:** Narrow the root script to `node --test tests/*.test.js` or an explicit Hadex test glob; keep nested project tests separate.
- **Verification:** `npm test` failed (exit 1). `node --test tests/*.test.js` passed 17, failed 0, skipped 1.

### BUG-011 — Tunnel Client Go tests use a hard-coded Unix /tmp path on Windows
- **Severity / priority:** Medium / P2
- **Status:** Confirmed
- **Affected files:** `start/Hadex-Tunnel-Client/pkg/mcpclient/fxmodule_test.go`, `channel_transport_factory_test.go`, `pkg/runtimehealth/health_test.go`.
- **Observed:** The test helper calls `os.CreateTemp("/tmp", ...)`; Windows resolves this to a non-existent `/tmp` path. Three Unix-socket tests fail in the Windows environment.
- **Expected:** Use `t.TempDir()` or `os.TempDir()` and skip Unix-domain socket tests where the platform does not support them.
- **Root cause confidence:** Confirmed.
- **Impact:** The relevant Go test packages cannot pass on this Windows machine even though production TCP health and stdio paths may work.
- **Proposed fix:** Replace hard-coded `/tmp` fixtures with platform temp directories and use explicit OS capability skips for Unix sockets.
- **Verification:** `go test ./pkg/mcpclient ./pkg/dispatcher/... -count=1` failed only in two mcpclient Unix-socket tests; dispatcher packages passed. The broader runtime test command also failed in runtimehealth on the same path assumption.

### BUG-012 — AWS workload-identity token-cache test returns token-1 instead of token-2
- **Severity / priority:** Medium / P2
- **Status:** Failing test; production impact unverified
- **Affected files:** `start/Hadex-Tunnel-Client/pkg/runtimeconfig/aws_identity.go`, `aws_identity_test.go`.
- **Observed:** `TestAWSWorkloadIdentityExchangesAndCachesTokens` expects the second provider call to refresh after a fixture response with `expires_in: 0`, but receives `token-1` instead of `token-2`.
- **Expected:** An immediately expired token should be refreshed on the next provider call, or the test fixture should accurately represent the SDK's documented expiration semantics.
- **Root cause confidence:** Unknown. The failure is reproducible in the current package test run; whether it is a production cache defect or an invalid test expectation requires investigation of the auth SDK behavior.
- **Impact:** The AWS workload-identity regression test is red; token refresh behavior at the zero-TTL boundary is not verified.
- **Proposed fix:** Inspect the SDK cache/expiry contract and adjust implementation or fixture accordingly; add a deterministic refresh-boundary test.
- **Verification:** The prescribed Tunnel Client runtime Go test command failed this test. No production code was changed.

### BUG-013 — Two launchers start different Tunnel Client builds with the same profile
- **Severity / priority:** High / P1
- **Status:** Confirmed configuration hazard; simultaneous collision not reproduced
- **Affected files:** `start/start-hadex.bat`, `start/Start-Hadex-GPT.bat`, `start/Hadex-GPT4.exe`, `start/Hadex-Tunnel-Client/pkg/version/VERSION`.
- **Observed:** `start-hadex.bat` launches the bundled executable with profile `Hadex-GPT4`; the executable reports `0.0.15+a390c168ff1b2d14e73a95991c186c6aba3ff5a0`. `Start-Hadex-GPT.bat` launches the current Go source with the same profile and runtime flavor; source VERSION is `0.1.0-dev`. There is no single canonical launcher or visible single-instance guard in these scripts.
- **Expected:** One documented production entrypoint and one active tunnel-client process per tunnel ID; a fallback launcher should not silently select a substantially older build.
- **Root cause confidence:** Confirmed version divergence; duplicate-process impact follows the shared-profile configuration but has not been reproduced.
- **Impact:** Users can unknowingly run different runtime implementations; launching both can create two clients using the same profile/tunnel and cause request routing or initialization conflicts.
- **Proposed fix:** Designate one supported launcher/build, clearly mark the other as legacy, and add a single-instance/tunnel-ID guard or explicit warning before startup. Do not remove the old executable without approval.
- **Verification:** Read both scripts and queried `Hadex-GPT4.exe --version`; profile `Hadex-GPT4.yaml` exists.

### BUG-014 — PDF image rendering does not validate the temporary output path against symlink escape
- **Severity / priority:** High / P1
- **Status:** Confirmed static path-validation gap; exploit not executed
- **Affected files:** `core/document-reader.js`, `core/path-resolver.js`.
- **Observed:** The input PDF path is resolved through workspace validation, but `readPdf()` directly creates `<selectedProjectRoot>/.hadex-temp/pdf-pages` with `fs.mkdir({recursive:true})`. An existing `.hadex-temp` symlink/junction pointing outside the active workspace can redirect generated PNG writes outside the workspace.
- **Expected:** Every generated output path must be canonicalized and contained within the active workspace before writing, including intermediate/temp paths.
- **Root cause confidence:** Confirmed from the current write path.
- **Impact:** The PDF reader can bypass the intended workspace boundary when a project-local temp-directory symlink/junction is present.
- **Proposed fix:** Resolve and validate the temp base and final output directory; reject symlink/junction escapes; create a controlled temp directory with safe ownership/permissions.
- **Verification:** Static source inspection. No symlink exploit was run.

### BUG-015 — File, image, and directory reads have no explicit resource limits
- **Severity / priority:** High / P1
- **Status:** Confirmed
- **Affected files:** `core/file-reader.js`, `core/image-reader.js`, `core/file-lister.js`, `server.js`.
- **Observed:** `read_file` reads an entire file into memory with no byte cap; `read_image` reads the entire original file before optimization and has no input-byte cap; `list_files` reads and returns every directory entry without pagination or entry limits. The document reader has a 50 MiB limit, but these paths do not.
- **Expected:** Bound input bytes, item counts, and returned output; provide pagination/truncation metadata and reject oversized inputs safely.
- **Root cause confidence:** Confirmed.
- **Impact:** Very large files, images, or directories can cause excessive memory use, long tool calls, oversized MCP responses, or process instability.
- **Proposed fix:** For `read_file`, add a 1 MiB hard byte cap enforced with bounded file-handle reads (check file metadata, then read no more than cap + 1 byte to guard against growth), reject non-regular files, and decode UTF-8 strictly with clear `FILE_TOO_LARGE`, `UNSUPPORTED_ENCODING`, and `BINARY_FILE` errors. Align `.gif` handling in `core/policy.js` with the core reader. Keep workspace-path resolution, context binding, and one-use permit behavior unchanged. Add dedicated `tests/file-reader.test.js` coverage. Review image input caps and directory pagination separately when those tools are assessed.
- **Verification:** For `read_file`, direct non-destructive tests used temporary files outside the project: UTF-8 Unicode and empty files were read correctly; a 32 MiB text file was accepted and fully materialized in memory (33,554,432 returned characters; about 62 ms in this run); invalid UTF-8 binary bytes were accepted and returned with replacement characters; GIF was rejected by the core reader; directory and missing-file inputs failed with `EISDIR` and `ENOENT`. The 32 MiB result confirms there is no configured read-size cap. Image-reader and directory-lister resource limits remain statically identified but were not load-tested.

### BUG-016 — run_command has no execution timeout
- **Severity / priority:** Medium / P2
- **Status:** Confirmed
- **Affected files:** `core/command-runner.js`, `server.js`.
- **Observed:** `exec()` is called without a timeout. Node's default maxBuffer applies, but a command that waits indefinitely can keep the tool call and child process alive indefinitely.
- **Expected:** A bounded configurable timeout, clear termination behavior, and structured exit/timeout metadata.
- **Root cause confidence:** Confirmed.
- **Impact:** A stalled command can occupy a request/child process indefinitely. The command runner is intentionally unrestricted by the user's earlier decision and is not an OS sandbox.
- **Proposed fix:** Add a conservative default timeout, configurable upper bound, and explicit timeout reporting; retain the existing unrestricted command capability unless the user changes that decision.
- **Verification:** Static source inspection; no hanging command was started.

### BUG-017 — Global Skill path is hard-coded to one absolute E: installation
- **Severity / priority:** Medium / P2
- **Status:** Confirmed portability defect
- **Affected files:** `core/global-skill-reader.js`.
- **Observed:** `GLOBAL_SKILL_PATH` is a literal `E:\\hadex-gpt\\Hadex\\Hadex-gpt\\skills\\GLOBAL.md`.
- **Expected:** Resolve the skill file relative to the installed module/project root or a verified installation configuration.
- **Root cause confidence:** Confirmed.
- **Impact:** A relocated installation, another drive, or a second Hadex copy can read the wrong installation's skill or fail to read it.
- **Proposed fix:** Use a module-relative path derived from `import.meta.url` or an explicitly configured canonical install root.
- **Verification:** Static source inspection; current E: installation path exists.

### BUG-018 — File writes are not fully atomic and edit/write operations can race
- **Severity / priority:** Medium / P2
- **Status:** Confirmed concurrency/data-integrity risk
- **Affected files:** `core/file-writer.js`, `core/file-editor.js`.
- **Observed:** `write_file` writes directly to the destination and verifies only after the write; interruption can leave a truncated/partial file. `edit_file` uses a process-local lock and temp rename, but its final compare and rename are separate operations, and `write_file` does not share the edit lock. Separate server processes also have independent lock maps.
- **Expected:** Atomic replacement for whole-file writes and coordinated conflict protection for edits/writes to the same canonical file.
- **Root cause confidence:** Confirmed from implementation.
- **Impact:** Concurrent or interrupted writes can overwrite a newer version or leave partial content.
- **Proposed fix:** Use same-directory temporary files plus atomic rename for `write_file`; share per-file serialization/conflict checks between write and edit operations; consider cross-process locking if multiple server instances may modify one workspace.
- **Verification:** Static source inspection; no concurrent-write stress test was run.

### BUG-019 — Session binding is fail-open when a tool request omits sessionId
- **Severity / priority:** Medium / P2
- **Status:** Confirmed behavior; host-level security impact depends on SDK session metadata
- **Affected files:** `core/request-context.js`.
- **Observed:** `ensureSession()` rejects only when both the stored and incoming session IDs are present and differ. Permit matching also accepts a missing incoming session ID.
- **Expected:** If a context/permit was bound to a session, absence of the session identifier should be rejected or handled by an explicit documented fallback mode.
- **Root cause confidence:** Confirmed.
- **Impact:** Session binding provides no protection on requests where the host omits sessionId; opaque projectContextId remains the other isolation key.
- **Proposed fix:** Define an explicit policy for transports without session IDs. For session-bound contexts, reject missing incoming IDs; for transports that never supply IDs, mark the context as unbound at creation and rely on the opaque projectContextId.
- **Verification:** Static source inspection; existing tests cover mismatched IDs but not missing IDs.

### BUG-020 — In-memory context registry has no active-context cap
- **Severity / priority:** Medium / P2
- **Status:** Confirmed resource-management gap
- **Affected files:** `core/request-context.js`.
- **Observed:** Contexts expire after twelve hours of inactivity, but there is no maximum active chats/projects, admission limit, or per-session quota.
- **Expected:** Bounded registry growth with explicit capacity/eviction behavior.
- **Root cause confidence:** Confirmed.
- **Impact:** Repeated context creation can grow maps until expiry and consume server memory.
- **Proposed fix:** Add configurable global/per-session limits and safe expiry/eviction metrics.
- **Verification:** Static source inspection; no load test was run.

### BUG-021 — Diagnostic writes are synchronous and the JSONL log has no rotation
- **Severity / priority:** Medium / P2
- **Status:** Confirmed operational/performance risk
- **Affected files:** `core/tool-wrapper.js`.
- **Observed:** Each diagnostic event uses synchronous `mkdirSync`/ `appendFileSync`; there is no size cap, retention, or rotation in this module.
- **Expected:** Non-blocking/batched writes or a bounded rotating log strategy with safe failure handling.
- **Root cause confidence:** Confirmed.
- **Impact:** Frequent diagnostics block the event loop; the log can grow indefinitely.
- **Proposed fix:** Use a serialized async writer or buffered stream, rotate by size/age, and retain privacy-safe fields.
- **Verification:** Static source inspection. The current diagnostic file was approximately 205 KB during this assessment; long-term growth was not measured.

### BUG-022 — Successful PDF rendering leaves temporary PNG files behind
- **Severity / priority:** Low / P2
- **Status:** Confirmed cleanup gap
- **Affected files:** `core/document-reader.js`.
- **Observed:** The temporary directory is removed only on an exception. On success, rendered pages remain under `.hadex-temp/pdf-pages`; cleanup is delegated to a later model action and is not enforced by the reader.
- **Expected:** A defined lifecycle/retention policy for rendered pages, including cleanup after successful consumption or safe expiry.
- **Root cause confidence:** Confirmed.
- **Impact:** Repeated scans can accumulate generated files and consume disk space.
- **Proposed fix:** Add explicit cleanup/expiry management while preserving files until the model has completed the required read_image step.
- **Verification:** Static source inspection; no PDF fixture was run.

### BUG-023 — write_file can overwrite binary/document/image files with UTF-8 text
- **Severity / priority:** Medium / P2
- **Status:** Confirmed safety gap
- **Affected files:** `server.js`, `core/policy.js`, `core/file-writer.js`.
- **Observed:** `edit_file` rejects image/document extensions, but `write_file` has no corresponding extension/type restriction and writes UTF-8 text to any accepted path.
- **Expected:** Explicitly restrict text writer targets or require a distinct, clearly intentional binary replacement workflow.
- **Root cause confidence:** Confirmed.
- **Impact:** An accidental write to PNG/JPEG/PDF/DOCX/XLSX can corrupt the file.
- **Proposed fix:** Apply a documented text-file allow/deny policy to `write_file`, matching the safer edit/document/image tool boundaries.
- **Verification:** Static source inspection; no file was overwritten.

### BUG-024 — Core file/document/image/command tools lack direct regression coverage
- **Severity / priority:** Medium / P2
- **Status:** Confirmed test-coverage gap
- **Affected files:** `tests/`; `core/file-reader.js`, `file-writer.js`, `file-lister.js`, `file-deleter.js`, `command-runner.js`, `debug-runner.js`, `image-reader.js`, `document-reader.js`.
- **Observed:** Existing Hadex-owned tests cover MCP integration, context/permits/path resolution, diagnostics, and file editing. `mcp-server.integration.test.js` exercises read_file authorization and path access, but there is no dedicated `file-reader` unit test for size limits, binary/encoding rejection, empty files, directory inputs, or reader-specific error behavior.
- **Expected:** Focused unit/integration coverage for size limits, malformed inputs, symlink/temp output boundaries, atomic writes, deletion, command timeout, and PDF/Office handling.
- **Root cause confidence:** Confirmed from the test directory inventory.
- **Impact:** Regressions in important file tools can pass the current Hadex-owned test suite.
- **Proposed fix:** Add focused, isolated fixtures and platform-aware tests for each module.
- **Verification:** `findstr /s /i /n "read_file readFile" tests\*.test.js` found MCP integration coverage for authorization/path isolation but no dedicated reader-unit test. `node --test tests/*.test.js` and `npm test` both completed with 17 passed, 0 failed, 1 skipped; these green tests do not cover the demonstrated large-file and invalid-UTF-8 behavior.

### BUG-025 — Legacy dual-process test artifacts remain in .hadex-temp
- **Severity / priority:** Low / P3
- **Status:** Confirmed leftover artifact
- **Affected path:** `.hadex-temp/dual-mcp-process-IY2t4F/`.
- **Observed:** The directory still contains temporary project markers and copied server/core directories from an earlier dual-process test.
- **Expected:** Test harnesses should reliably remove temporary artifacts after success/failure, or a safe cleanup policy should be documented.
- **Root cause confidence:** Unknown; likely prior harness cleanup did not remove this directory.
- **Impact:** Unnecessary workspace clutter and possible accumulation of test copies.
- **Proposed fix:** Inspect provenance, then remove only after explicit user approval; improve the originating harness cleanup.
- **Verification:** Listed the directory and its four child directories. No files were modified or deleted.

## 3. Root-cause confidence

- **Confirmed implementation defects/gaps:** BUG-010, BUG-011, BUG-013 version divergence, BUG-014, BUG-015, BUG-016, BUG-017, BUG-018, BUG-019 behavior, BUG-020, BUG-021, BUG-022, BUG-023, BUG-024.
- **Failing test with unresolved root cause:** BUG-012.
- **Confirmed residue with unknown origin:** BUG-025.
- **Not reproduced:** Duplicate tunnel-client processes, PDF symlink escape, concurrent write corruption, context exhaustion, indefinitely hanging command, and long-term diagnostic log growth.

## 4. Investigation and change history

- 2026-12-02: Verified active Hadex project context and inspected root structure, skills, project memory, server registration, all root core modules, launch scripts, root tests, selected Tunnel Client runtime integration source, and relevant Go tests.
- 2026-12-02: `npm test` failed because Node test discovery entered the vendored Tunnel Client tree.
- 2026-12-02: `node --test tests/*.test.js` passed 17, failed 0, skipped 1 (Windows environment could not create directory symlinks).
- 2026-12-02: `npm ls --depth=0` passed; installed root dependencies were present.
- 2026-12-02: Tunnel Client mcpclient/dispatcher tests: two Windows Unix-socket tests failed; dispatcher packages passed.
- 2026-12-02: Tunnel Client runtime tests: runtimeconfig AWS token-cache test failed; runtimehealth Unix-socket test failed; client-runtime and runtimeharpoon packages passed.
- 2026-12-02: Confirmed bundled executable version 0.0.15 and source VERSION 0.1.0-dev.
- 2026-12-02: `git diff --check` passed in the nested Tunnel Client repository. Existing user modifications were preserved.
- 2026-12-02: No application code, launch script, profile, dependency, executable, or user configuration was modified.

## 5. Test record

| Command / check | Result | Notes |
|---|---|---|
| `npm test` | FAIL | Root Node test discovery includes vendored tests and examples |
| `node --test tests/*.test.js` | PASS: 17, FAIL: 0, SKIP: 1 | Symlink test skipped by Windows environment |
| `npm ls --depth=0` | PASS | Root dependencies installed |
| `go test ./pkg/mcpclient ./pkg/dispatcher/... -count=1` | FAIL | Two hard-coded /tmp Unix-socket tests; dispatcher packages pass |
| `go test ./cmd/client-runtime ./pkg/runtimeapp/... ./pkg/runtimeconfig ./pkg/runtimehealth ./pkg/runtimeharpoon/...` | FAIL | AWS token-cache test and Unix-socket test fail; other listed packages pass |
| `go test ./pkg/mcpclient -run TestStdio -count=1` | PASS | Focused stdio test |
| `git diff --check` | PASS | Nested Tunnel Client repository |
| `Hadex-GPT4.exe --version` | PASS | Reports 0.0.15+a390c168ff1b2d14e73a95991c186c6aba3ff5a0 |

## 6. Regressions and discoveries

- The root npm test command is not scoped to the root project.
- Tunnel Client's Windows test environment has Unix-path assumptions.
- AWS workload token cache behavior at zero expiry is not verified.
- Two launchers select different Tunnel Client builds while using the same profile.
- PDF temp output path is not independently checked against workspace symlink escapes.
- The root tests do not exercise several core file-processing modules.

## 7. User test results

- No user-side tests were requested during this assessment.

## 8. Risks and open items

- Production ChatGPT multi-window/tunnel routing behavior remains unverified in this assessment.
- The old executable and current Go source are different builds.
- The actual duplicate-client collision has not been reproduced.
- The Windows symlink regression test remains skipped.
- No PDF/image/Office fixture or command-hang stress test was run.
- The full vendored Tunnel Client source tree and external development monitor were not exhaustively audited.
- The current nested Tunnel Client Git modifications and untracked README must be preserved during any future work.
- The former root-level `DEBUG.md` and `ROADMAP.md` were moved, with their contents preserved, to `.hadex/debuge/DEBUG.md` and `.hadex/debuge/ROADMAP.md` at the user's explicit request.

## 9. Prioritized roadmap

1. **P1 — Correct the root test command (BUG-010).** Narrow the script to Hadex-owned tests and rerun the root suite.
2. **P1 — Close PDF temp-path workspace escape (BUG-014).** Validate every generated output directory and test junction/symlink escapes.
3. **P1 — Establish one canonical Tunnel Client launcher/build (BUG-013).** Confirm desired production version, prevent duplicate same-profile instances, and preserve the old executable until approved.
4. **P1 — Add bounded file/image/list operations (BUG-015).** Define safe input/response limits and regression tests.
5. **P2 — Fix/resolve Go test failures (BUG-011, BUG-012).** Make Unix socket tests platform-aware and investigate AWS token expiration behavior.
6. **P2 — Improve command execution safety (BUG-016).** Add bounded timeout and structured termination results without silently changing the user's unrestricted-command decision.
7. **P2 — Fix path portability (BUG-017).** Resolve Global Skill relative to installation.
8. **P2 — Improve write integrity (BUG-018, BUG-023).** Atomic whole-file writes, coordinated edits, and binary/document target policy.
9. **P2 — Harden context/session/resource management (BUG-019, BUG-020).** Define missing-session behavior and registry quotas.
10. **P2 — Make diagnostics non-blocking and bounded (BUG-021).**
11. **P2 — Add PDF temp retention/cleanup (BUG-022).**
12. **P2 — Expand core module test coverage (BUG-024).**
13. **P3 — Review leftover temporary test artifacts (BUG-025) and low-priority path edge cases.**

## 10. Milestones and replanning

- **M1 — Assessment baseline:** Complete for inspected Hadex-owned Node modules, launch integration, and selected Tunnel Client runtime packages.
- **M2 — P1 fixes:** Not started; requires user approval before any application-code modification.
- **M3 — P2 hardening and coverage:** Not started.
- **M4 — Full production-host verification:** Pending canonical launcher selection, restart/reconnect, and real multi-chat tests.
- Replan after each P1 fix and rerun affected regression suites before proceeding to dependent work.

## 11. Documentation location correction — 2026-12-02

- **User request:** Keep the debug and roadmap documents under `E:\\hadex-gpt\\Hadex\\Hadex-gpt\\.hadex\\debuge`, not in the project root.
- **Files relocated:** `DEBUG.md` → `.hadex/debuge/DEBUG.md`; `ROADMAP.md` → `.hadex/debuge/ROADMAP.md`.
- **Content preservation:** Both destination files were created from the original root files and read back byte-for-byte/text-for-text identical before adding the new location note. The original root files were then deleted through the Hadex file tool.
- **Instruction/reference updates:** Updated `skills/GLOBAL.md`, `skills/PROJECT-DEBUG.md`, `.hadex/memory/DECISIONS.md` (D-011 superseded; D-012 active), `.hadex/memory/DEVELOPMENT_RULES.md`, `.hadex/memory/PROJECT_STATUS.md`, and this tracker. Updated the relative roadmap reference inside the moved DEBUG document.
- **Verification:** Hadex directory listing confirms the root no longer contains `DEBUG.md` or `ROADMAP.md`; `.hadex/debuge/` contains both files. Destination files were read back successfully. Documentation-only change; application source and runtime configuration were not modified.
- **Tests:** No application test suite was run because no executable source or test files changed. Static verification command: PowerShell `Test-Path` checks for both root files being absent and both `.hadex/debuge/` files being present, plus `Select-String` for D-012 and content checks in both skill files. Result: all seven checks returned `True`, exit code 0. Directory listings and read-back of all eight changed Markdown files also succeeded. Remaining mentions of the old root names are historical descriptions or explicit prohibitions, not active root-path references.

## 13. Product vs development release inventory — 2026-12-02

- **User request:** Preserve the investigation in a root-level document so future AI sessions can understand the distinction between Hadex product files and development/debugging infrastructure without repeating the investigation.
- **Created:** `HADEX-RELEASE-ANALYSIS.md` in the project root.
- **Contents:** Product/runtime module inventory; development-only tests, tracker, debug register, roadmap and project memory; external `E:\\Hadex-Development` monitor and its single discovered direct repository reference; generated logs/temp directories; hard-coded installation paths; preliminary release classification; outstanding dependency audit and packaging decisions.
- **Verified external monitor dependency:** Search across Hadex `*.js`, `*.mjs`, `*.bat`, and `*.json` found `E:\\Hadex-Development` only in `tests/monitor-integration.test.js`, which loads `monitor/index.mjs`. The external monitor is separately started by its own `start-monitor.bat`. This is evidence that the monitor is not directly imported by the inspected runtime path, not a proof that every possible runtime integration was audited.
- **Verified portability issue:** `core/global-skill-reader.js` contains an absolute installation path to `E:\\hadex-gpt\\Hadex\\Hadex-gpt\\skills\\GLOBAL.md`; launch scripts also contain absolute local paths.
- **Important classification:** `core/debug-runner.js` is product code because it implements the Hadex `debug_project` tool. Do not remove it merely because its name contains "debug". `core/tool-wrapper.js` internal diagnostic logging is also distinct from the separate external development monitor.
- **Release decision still open:** User has not yet selected standalone MCP Server vs complete Tunnel-connected package. Therefore the report is preliminary and explicitly prohibits deletion based on its classification alone.
- **Files changed:** Added `HADEX-RELEASE-ANALYSIS.md`; updated this tracker only. No application source, tests, package metadata, launchers, external monitor, or user configuration were modified.
- **Verification:** `write_file` reported: "File saved and verified: HADEX-RELEASE-ANALYSIS.md".

## 12. Workspace-wide debug_project access — 2026-12-02

- **User-confirmed requirement:** All Hadex tools, including `debug_project`, must operate anywhere inside the canonical active Workspace. The folder selected when a chat starts is only the relative-path anchor/default working directory; it must not become an additional access boundary. Paths outside the active Workspace remain rejected.
- **Confirmed root cause:** `server.js` resolves `debug_project` working directories with `getProjectPath(p, context.projectRoot)`. That helper passes the selected project root as both project and workspace boundary, so sibling directories inside the real Workspace are rejected. This is inconsistent with file tools, which use `getPath(p, context.projectRoot)` and enforce the canonical Workspace root.
- **Verified environment:** Active Workspace configuration is `E:/`. Live MCP listing from the current project context successfully reached `E:\\hadex-gpt\\Hadex`, demonstrating cross-folder access for list_files. No source changes have yet been made for this issue.
- **Approved implementation:** Change only the `debug_project` handler to resolve its working directory with `getPath(p, context.projectRoot)`; update its MCP description/schema wording and the isolation/debug skill documentation; add an MCP integration regression test proving a chat selected in one project can run debug_project in a sibling project inside the Workspace and is still denied outside the Workspace. Preserve the selected project as the default cwd when path is `.`; preserve chat/project context and permit isolation; do not change `run_command` or unrelated tools.
- **Status:** Implemented in source and verified by tests on 2026-12-02. The MCP integration regression test successfully ran debug_project from project A in sibling project B inside the Workspace.
- **Changed files:** `server.js`, `core/policy.js`, `tests/mcp-server.integration.test.js`, `skills/CHAT-PROJECT-ISOLATION.md`, `.hadex/memory/DECISIONS.md`, `.hadex/memory/PROJECT_STATUS.md`, and this tracker.
- **Focused verification:** `node --test tests/mcp-server.integration.test.js tests/request-context.test.js` — exit 0; 8 passed, 0 failed, 1 skipped (Windows directory symlink unavailable).
- **Full Hadex-owned suite:** `node --test tests/*.test.js` — exit 0; 17 passed, 0 failed, 1 skipped (Windows directory symlink unavailable).
- **Remaining activation step:** Restart/reconnect the live Hadex MCP server and refresh the connector tool schema. The currently running server process still has its pre-edit handler loaded until restarted.

## 14. Hadex Desktop initial implementation — 2026-12-02

- **User-confirmed request:** Build a separate Windows desktop application in `Hadex-desktop/` that opens the official ChatGPT website in its own window.
- **Chosen architecture:** Electron wrapper around `https://chatgpt.com/`; no OpenAI API key or custom chat backend. The user's normal ChatGPT account is used inside the web window.
- **Files created:** `Hadex-desktop/main.cjs`, `package.json`, `package-lock.json`, and `README.md`.
- **Runtime behavior:** Persistent isolated Electron session partition; Node integration disabled; context isolation and Chromium sandbox enabled; HTTPS pop-ups are sent to the default system browser; one app instance is allowed.
- **Dependencies installed:** Electron 45.6.0 and electron-builder 26.18.0. `node --check main.cjs` passed and `npm ls --depth=0` passed.
- **Build artifact:** `Hadex-desktop/dist/Hadex-Desktop-Setup-1.0.0.exe`, Windows x64 NSIS installer, 121,306,112 bytes. The build tool call timed out at the orchestration layer, but a subsequent listing and file-size check confirmed that the installer was successfully emitted.
- **Audit:** `npm audit --omit=dev` reports zero vulnerabilities. The full development/build dependency tree reports seven vulnerabilities (six moderate, one high), including Electron packaging/build tooling. npm's proposed fix for several findings requires changing electron-builder to a different major version; no automatic fix was applied.
- **Not yet verified:** Interactive launch, ChatGPT sign-in, session persistence across restarts, and installation on a clean Windows profile.
- **Isolation:** No Hadex core source, MCP server, Workspace config, existing launcher, or external development monitor was changed.
- **Next steps:** Resolve the development-toolchain audit findings; then launch the app and test sign-in/session persistence before treating the installer as a release candidate.

## 15. Hadex Desktop multi-tab installer 1.1.0 — 2026-12-02

- **User request:** Complete the first Hadex Desktop multi-tab build and explain the previous build errors.
- **Verified root cause of the first concrete build failure:** `electron-builder` exited with `EBUSY: resource busy or locked, rmdir ...\\Hadex-desktop\\dist\\win-unpacked`. Windows could not remove the previous unpacked output directory because it was in use. The earlier build log ended at the packaging stage and did not contain a compiler/source error. The `author is missed` message is a non-fatal metadata warning.
- **Build workaround:** Used a separate output directory to avoid touching or deleting the locked/old `dist` output: `npm run dist:win -- --config.directories.output=dist-1.1.0`. The orchestration call timed out while the build process continued; the generated installer was subsequently checked on disk after the builder processes had exited.
- **Created artifact:** `Hadex-desktop/dist-1.1.0/Hadex-Desktop-Setup-1.1.0.exe`.
- **Verified artifact metadata:** 121,309,443 bytes; last write 2026-12-02 18:03:04 local machine time; SHA-256 `287F992EA72A51DFAF32FB4A2E5EAF33B583C7FEBEAE391829697FB052FDB45F`.
- **Package-content verification:** `app.asar` exists in `dist-1.1.0/win-unpacked/resources/`; its archive listing includes `main.cjs`, `preload.cjs`, `index.html`, `renderer.js`, `styles.css`, `package.json`, and `README.md`. Extracted package metadata reports version `1.1.0`. Extracted main-process source confirms the Ctrl/Command modifier and T/W/Tab shortcut branches.
- **Code/dependency checks:** `node --check main.cjs && node --check preload.cjs && node --check renderer.js && npm ls --depth=0` passed; installed versions are Electron 45.6.0 and electron-builder 26.18.0.
- **Documentation:** Updated `Hadex-desktop/README.md` to document the alternate-output build command and actual installer path; edit was read-back verified.
- **Failures/limitations retained:** A build attempt against the old `dist` folder failed with EBUSY. The alternate-output build command exceeded the tool orchestration timeout, but its process continued and produced the verified artifact. One exploratory archive-inspection command failed because of shell quoting; a corrected command successfully listed and inspected the archive. No application source code was changed during this completion turn.
- **Not tested:** Interactive launch, actual Windows installation, ChatGPT sign-in, multi-tab browsing against the live ChatGPT site, and persistent login after restart. These require GUI/user-session testing and are not claimed as passed.
- **Scope preserved:** Only the first `Hadex-desktop/` copy and its README/build outputs were involved. The second `Hadex-gpt2` copy, Hadex MCP server/core, workspace configuration, and existing 1.0.0 installer were not modified.

## 16. Hadex Desktop tab reload control visual defect — 2026-12-13

- **User-reported issue:** The per-tab reload control looks unlike Chrome; the supplied screenshot shows a large persistent square gray button that visually disrupts the tab.
- **Verified affected source:** `Hadex-desktop/styles.css` and `Hadex-desktop/renderer.js`.
- **Confirmed cause:** The shared button reset/style selector currently includes `.tab-close` and `.new-tab` but omits `.tab-reload`. Consequently the reload button retains browser-default button appearance; its hover selector alone does not remove that default appearance. The renderer also uses a text glyph (`↻`) rather than a consistently sized vector icon.
- **Verified existing behavior:** `preload.cjs` exposes `hadexTabs.reload(tabId)`; renderer passes the selected tab ID, and the main process already handles per-tab reload. No reload API change is indicated by the inspected code.
- **Proposed focused fix (awaiting approval):** In `styles.css`, include `.tab-reload` in the common transparent, borderless, circular button reset and define compact dimensions/hover treatment matching Chrome-like tab controls. In `renderer.js`, replace the text glyph with a small inline SVG reload icon, retaining title, accessible label, click propagation handling, and per-tab reload call.
- **Untouched areas:** `main.cjs`, `preload.cjs`, Workspace/Login controls, tab selection/closing, theme synchronization, zoom, tab sizing, session behavior, package metadata, and existing build outputs.
- **Verification plan:** Read back both changed files; run `node --check renderer.js`; inspect CSS/DOM consistency. Live visual verification still requires opening the Windows desktop app.
- **Status:** Implemented after user approval on 2026-12-13. `styles.css` now resets the reload button like the other tab controls, gives it a compact 23×23 transparent circular hit area, and shows its 16×16 SVG only with a subtle hover background. `renderer.js` now creates an accessible inline SVG reload icon and preserves the existing per-tab reload handler and event propagation behavior.
- **Verification:** Both changed files were read back. `node --check renderer.js` passed (exit code 0). Live visual appearance and per-tab interaction still require launching the Windows desktop app.

