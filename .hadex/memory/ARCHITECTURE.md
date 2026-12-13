# Architecture and Technical Reference

This file contains verified technical facts only. Update it after inspecting relevant source code; do not infer architecture from filenames alone.

## Workspace and runtime

- Hadex GPT project root: E:\hadex-gpt\Hadex\Hadex-gpt.
- Active workspace during this implementation: E:\.
- Project root is resolved relative to the active workspace through the configured root in the user's existing roaming configuration.
- The project uses Node.js ES modules and declares @modelcontextprotocol/server ^2.3.1.
- Main MCP entry point: server.js.
- Hadex uses StdioServerTransport.
- The private development monitor is E:\Hadex-Development\monitor\index.mjs.
- The monitor watches the existing diagnostic JSONL source configured in its existing config.json. The configuration was not changed.

## MCP request context

- The installed MCP SDK ToolCallback receives parsed tool arguments and a ServerContext.
- ServerContext.mcpReq.id contains the actual JSON-RPC request ID.
- ServerContext.sessionId is optional and is available only when the transport provides it.
- ServerContext.mcpReq._meta may contain client metadata, but no actual ChatGPT conversation ID is assumed or fabricated.
- Hadex-generated chatContextId is the per-chat correlation identifier when the host does not provide a real conversation ID.
- The current wrapper forwards the SDK context to handlers and records requestId, optional sessionId, pid, serverInstanceId, chatContextId, projectContextId, projectId, workspace-relative projectRoot, and optional parentRequestId.
- AsyncLocalStorage propagates the current request correlation metadata to nested asynchronous diagnostic writes.

## Chat and project context manager

- Module: core/request-context.js.
- begin_chat_context creates a Hadex-generated chatContextId when starting a new chat.
- One chatContextId can register multiple project contexts by calling begin_chat_context again with the existing chatContextId and a new projectRoot.
- Each chat/project binding receives a distinct projectContextId.
- projectId is a stable SHA-256-derived identifier based on the canonical project root.
- The context registry is in memory within one server process. Contexts expire after twelve hours of inactivity.
- If MCP sessionId is available, the context is bound to that session and a mismatch is rejected.
- A server restart clears the in-memory chat/project contexts; clients must start a new context after restart.

## Global Skill authorization

- The fixed Global Skill reader remains core/global-skill-reader.js and reads the configured fixed Hadex Global Skill file.
- Each successful read_global_skill call issues a cryptographically random, one-use permitToken.
- The permit is bound to chatContextId, projectContextId, projectId, optional sessionId, and the requestId that issued it.
- Permit lifetime is five minutes.
- read_file requires the permit token from the immediately preceding read_global_skill call in the same chat/project context.
- A different tool call in the same project context invalidates an unused permit. Calls in other chats or projects do not consume it.
- Cross-context permit attempts are rejected without consuming the rightful owner's permit.
- The read_file diagnostic includes the issuing request ID through permitIssuedByRequestId; parentRequestId can link the file read to the Global Skill read.

## Workspace path boundaries

- Module: core/path-resolver.js.
- Every file operation resolves relative paths against the canonical project root registered for that chat/project context; absolute paths are also accepted when their targets remain inside the active workspace.
- The selected project root must remain inside the active workspace.
- The active workspace root, not the selected project root, is the security boundary for list_files, read_file, read_document, read_image, write_file, edit_file, and delete_file.
- Lexical parent traversal is permitted between projects and folders within the active workspace. Any resolved target outside the workspace is rejected with PROJECT_PATH_OUTSIDE_WORKSPACE.
- Existing symlinks may target another location inside the workspace; symlink targets outside the workspace are rejected.
- For new files, the existing parent directory is canonicalized and checked against the workspace boundary.
- delete_file requests preserve the lexical path after validation so its lstat check can reject symlinks instead of accidentally deleting the resolved target. Deletion still rejects the workspace root, directories, and symlinks.
- debug_project uses getProjectPath and remains restricted to the selected project root. run_command remains unrestricted by explicit user instruction and is not a security sandbox.
- PDF pages without extractable text are rendered under the selected project's .hadex-temp/pdf-pages directory. Their returned paths are relative to the selected project and may traverse within the active workspace.

## Command execution boundary

- run_command starts with the selected project root as cwd.
- debug_project resolves its working directory inside the selected project and starts the command there.
- Both tools execute shell commands and set only the initial working directory; neither is an operating-system sandbox.
- run_command intentionally remains unrestricted by explicit user instruction. Commands can still access paths outside the selected project.
- Do not claim command-level isolation or a security sandbox.

## Diagnostic pipeline

- Module: core/tool-wrapper.js.
- A unique serverInstanceId is generated for each running server process.
- Tool events include request metadata and the validated chat/project context when available.
- Returned isError results are recorded as tool_execution_error_result, not as tool_execution_success.
- Thrown exceptions are recorded as tool_execution_failed.
- AsyncLocalStorage carries correlation data into nested events from file writers, debug runners, and other modules.
- Diagnostic sanitization redacts content, data, stdout, stderr, prompts, Base64/data URIs, secret-like values, absolute Windows paths, and command text. Commands are represented only by length and a short hash.
- Successful tool results and file contents are not written to diagnostic logs.

## Development monitor

- File: E:\Hadex-Development\monitor\index.mjs.
- The monitor recognizes structured tool_execution_error_result events and preserves their sanitized error code/name/message/stack.
- Legacy tool_execution_success records with is_error_result remain supported.
- Issue signatures include projectId, so similar errors in different projects are not merged.
- Each issue stores up to twenty recent event samples with serverInstanceId, pid, requestId, parentRequestId, sessionId, chatContextId, projectContextId, projectId, and workspace-relative projectRoot.
- New user alerts include request/chat/project correlation fields.
- The existing monitor config.json and diagnostic input paths were not modified.

## Global Skill integration

- skills/GLOBAL.md instructs GPT to call begin_chat_context before any other Hadex tool in a new chat.
- It directs GPT to read skills/CHAT-PROJECT-ISOLATION.md and follow the context/permit/path/diagnostic rules.
- skills/CHAT-PROJECT-ISOLATION.md documents identifiers, context creation, permit usage, project boundaries, privacy, and concurrency requirements.

## Verified tests

- npm test: 10 tests passed, 0 failed on 2026-11-26.
- Live MCP stdio integration: a temporary copy of the updated server was started as one process. Ten chat contexts were created concurrently across two temporary projects. Ten Global Skill reads and ten matching file reads were issued concurrently. All reads returned only the selected project's marker.
- Cross-context permit: rejected with READ_FILE_BLOCKED; the original owner then successfully used the same permit.
- Path traversal: rejected with PROJECT_PATH_OUTSIDE_ROOT.
- Diagnostic correlation: request/chat/project identifiers were present in events; successful file markers were absent from logs.
- Monitor integration: same-project repeated failures retained separate request/chat samples; identical failures in different projects produced separate issues.
- Node syntax checks passed for the core changed modules and test files included in the syntax-check command.

## Not yet verified

- Actual multiple ChatGPT browser conversations through the production host after restarting the production Hadex server.
- Whether the production host exposes a real conversation ID through MCP metadata.
- Dedicated Windows symlink escape integration test.
- End-to-end PDF rendering and subsequent read_image inside a project-scoped context.
- OS-level sandboxing for command execution; this is not provided and run_command remains unrestricted by user instruction.

## Tunnel Client integration and multi-chat transport findings — 2026-11-27

- The launcher start/start-hadex.bat starts the OpenAI tunnel-client executable with profile Hadex-GPT2. That profile launches start/start.bat as its stdio MCP child; start/start.bat starts node server.js.
- The inspected Hadex-GPT2 profile targets the E: workspace. The Hadex-GPT3 profile targets a D: workspace. Both profile files contain the same tunnel ID and both use stdio command bindings. The profiles also specify the same local health listener address, 127.0.0.1:8080.
- At inspection time, the local Windows process list showed one active Hadex-gpt.exe process using Hadex-GPT2 and its node server child. A second active tunnel-client process was not observed on this machine. This does not rule out another device or host using the same tunnel ID.
- The installed tunnel-client executable reports version 0.0.15+a390c16. The official OpenAI tunnel-client release page showed v0.0.21 as latest on 2026-11-27.
- Official tunnel-client documentation states that stdio deployments must run only one active tunnel-client per tunnel ID. If multiple instances share a tunnel ID, initialize may reach one stdio child and a later tools/call another. Independent concurrent stdio instances require distinct tunnel IDs.
- Official v0.0.19 release notes add supervised stdio child recovery after unexpected child exit, stdout EOF, or stdin write failure, resetting MCP session state to avoid stale connections. The installed v0.0.15 predates this recovery change.
- The profile uses default MCP limits observed in the running health snapshot: 10 active MCP requests, a local queue capacity of 20, and a 10-minute connection maximum TTL. These limits do not justify duplicating tools; concurrency is managed by the shared tool server and the tunnel dispatcher.
- Live tunnel test on 2026-11-27: five distinct Hadex chat contexts were created concurrently through the active tunnel. Five Global Skill reads and five matching package.json reads then ran concurrently. All five contexts, permits, and file reads succeeded across the E: site, E: native app, and Hadex project roots.
- Current tunnel health snapshot: process live and ready; control-plane polling successful; MCP initialize observed; dispatcher pool limit 10 and queue capacity 20. The same snapshot reported tools_list.ok=false with an empty observed tool list; this is an observation to recheck after the tunnel-client upgrade, not proof that the ChatGPT connector has no tools.
- The original "MCP server is not initialized" error did not appear as a request-level error in the local Hadex server diagnostic log during the inspected reproduction window. This supports a failure before the request reached the Hadex tool wrapper, but does not by itself identify the upstream component.
- npm test on 2026-11-27: 10 passed, 0 failed, exit code 0.
- A live tunnel-client doctor check was attempted while the daemon already occupied 127.0.0.1:8080. Its health_listener preflight failed because the port was already in use by the running daemon. This is a diagnostic invocation collision, not evidence that the active daemon is unhealthy; the separate health command reported ready.
- No application code, launcher, profile YAML, workspace configuration, or dependency was changed during this investigation.

## Architecture update rules

For every technical entry, record the source file(s) inspected and the date verified. If implementation changes, re-check the relevant source before updating this document. Never treat a previous architecture note as proof that current code still behaves the same way.

## Shared-stdio initialization failure — source-verified findings (2026-11-27)

- The exact user-reported message, "MCP server is not initialized; send initialize and notifications/initialized before operational requests", is generated locally by start/Hadex-Tunnel-Client/pkg/mcpclient/serialized_forwarding_transport.go in rejectBeforeInitialization. It is returned as HTTP 409 / JSON-RPC error -32002 with origin=tunnel-client and error_type=mcp_initialization_required. The operational request is rejected before it is written to the Hadex stdio child.
- The active Hadex-GPT2.yaml profile does not set mcp.stdio_send_initialized_notification; the process, user, and machine environment variables are also unset. pkg/runtimeconfig/config.go defines the default as false. pkg/dispatcher/fxmodule.go passes that false value into NewStdioForwardingTransportWithOptions.
- stdioCommandTransportFactory caches one stdio command transport per channel; stdioCommandTransport owns one child process and one mcp.IOTransport; sharedConnectionTransport reuses its physical connection. The stdio forwarding wrapper therefore maintains one shared initializationReady state for the main channel, not a separate MCP handshake state per ChatGPT chat.
- For legacy requests, a successful initialize resets readiness; notifications/initialized opens the operational-request gate. The serialized wrapper holds its lifecycle slot for one JSON-RPC request through its response, but with the auto-notification option disabled the initialize response and the no-ID initialized notification are separate lifecycles. Concurrent logical chat sessions can interleave in that gap, or a caller can omit the notification, producing the exact local rejection.
- Enabling mcp.stdio_send_initialized_notification: true (or MCP_STDIO_SEND_INITIALIZED_NOTIFICATION=true) makes the wrapper send the initialized notification immediately after a successful initialize response and before admitting the next command; a later duplicate caller notification is suppressed. This is an existing supported configuration path, not an implemented change. No profile, source, or application configuration was modified during this investigation.
- The active Hadex server reports protocol version 2025-11-25; the tunnel client's self-contained request bypass requires a protocol version on or after 2026-07-28 plus valid client capabilities. That bypass therefore does not apply to the current Hadex server.
- The tunnel client's /health/mcp observer marks state initialized on a successful initialize response but does not observe notifications/initialized; that health state does not prove the operational gate is open. The observed tools_list.ok=false means no successful tools/list observation was recorded in that snapshot.
- The two local profiles Hadex-GPT2.yaml and Hadex-GPT3.yaml currently share one tunnel ID, while targeting E: and D: workspaces respectively. Only one tunnel-client process (Hadex-GPT2) was active locally during inspection. Running both profiles against the same tunnel ID, locally or elsewhere, remains a separate possible routing conflict; it was not observed locally in this check.
- Verification: go test ./pkg/mcpclient -run TestStdio -count=1 passed; go test ./pkg/dispatcher/... passed. The broader go test ./pkg/mcpclient ./pkg/dispatcher/... run failed only in two Windows-incompatible Unix-socket tests that hard-code /tmp paths; dispatcher packages passed. Existing stdio tests cover sequential handshake/notification behavior but do not establish real two-ChatGPT-window concurrency.
- Sources inspected: pkg/mcpclient/serialized_forwarding_transport.go, stdio_command.go, stdio_command_factory.go, shared_connection_transport.go, transport_provider.go, channel_transport_factory.go, pkg/dispatcher/fxmodule.go, pkg/runtimeconfig/config.go, docs/protocol.md, active profile metadata, and runtime health. Verified 2026-11-27.

## Dedicated partial-file editing tool — verified 2026-11-28

- MCP registration: `server.js` registers a separate `edit_file` tool; `write_file` remains unchanged as a whole-file writer.
- Policy: `core/policy.js` recognizes `edit_file`, validates the project-relative path and required text arguments, and rejects image/document extensions.
- Implementation: `core/file-editor.js` performs exact case-sensitive UTF-8 text replacement. It requires one match by default, supports an explicit expected occurrence count and dry-run validation, serializes same-process edits per file, checks for concurrent file changes, writes a same-directory temporary file, atomically renames it, preserves the original mode, and verifies the saved content.
- Path authorization is shared with other project file tools: `server.js` resolves the path through `getPath` before invoking the editor, preserving selected-project and active-workspace boundaries.
- Diagnostics record operation metadata and sizes, not source text or replacement contents.
- Tests: `tests/edit-file.test.js` and `tests/edit-file-mcp.integration.test.js`. Verified by `node --test tests/*.test.js`: 16 passed, 0 failed. Syntax checks for `server.js`, `core/file-editor.js`, and `core/policy.js` passed.
- Activation note: the MCP process must restart/reconnect to publish the newly registered tool to the live connector.
- Sources inspected: `server.js`, `core/file-editor.js`, `core/policy.js`, `core/path-resolver.js`, `core/file-writer.js`, and the two new test files.

## Single-key project context resolution — verified 2026-11-28

- server.js now exposes projectContextId as the only required client-supplied project-context identifier for project-scoped tools. chatContextId remains an input to begin_chat_context only when adding another project to an existing chat; projectId remains returned metadata and server-side correlation data.
- core/request-context.js resolves the project context from the registered projectContextId, then derives its owning chat record, stable project ID, and canonical project root from the server-owned registry. It verifies that the chat still exists and owns the project context, and preserves MCP session binding.
- Global Skill permits remain bound to the resolved chat, project context, stable project ID, optional session, and issuing request. Permit authorization and one-use semantics are unchanged.
- Client-supplied stale chatContextId or projectId values are not part of the tool schema and cannot create a false PROJECT_CONTEXT_MISMATCH. Project path isolation and cross-context permit isolation remain enforced by the authoritative server record.
- skills/GLOBAL.md and skills/CHAT-PROJECT-ISOLATION.md now instruct GPT to send only projectContextId in ordinary tool calls.
- Integration coverage now deliberately sends a valid projectContextId together with mismatched legacy chat/project values and confirms the selected project is still resolved correctly.
- Verification: node --test tests/*.test.js passed with 17 tests, 0 failures. The focused context/MCP integration run passed 8 tests, 0 failures. Verified 2026-11-28.
- Activation limitation: the running MCP server and host tool schema must be restarted/reconnected before the new input schema is published to the live connector. Existing contexts from the old server process are not portable across a restart.
- Sources inspected: server.js, core/request-context.js, tests/request-context.test.js, tests/mcp-server.integration.test.js, skills/GLOBAL.md, and skills/CHAT-PROJECT-ISOLATION.md.
