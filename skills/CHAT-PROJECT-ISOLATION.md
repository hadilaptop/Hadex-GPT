# Hadex Chat and Project Isolation

## Purpose

This procedure prevents concurrent ChatGPT chats and different local projects from sharing authorization state, file boundaries, or diagnostic attribution.

## Start of every chat

1. Before calling any other Hadex tool, call the Hadex tool named begin_chat_context.
2. Supply the selected projectRoot as a directory inside the active workspace. Prefer a specific project folder, not the workspace root.
3. Keep the returned chatContextId, projectContextId, and projectId exactly as returned. The server retains the authoritative association between them.
4. Include only projectContextId in later Hadex tool calls. The server looks up the registered record and derives chatContextId, projectId, and projectRoot itself.
5. Never reuse projectContextId from another chat. Do not send client-cached chatContextId or projectId with ordinary tool calls; stale copies are ignored by the tool schema.
6. To add a second project within the same chat, call begin_chat_context again with the existing chatContextId and the new projectRoot. Use the newly returned projectContextId for that project's tool calls.
7. A context expires after twelve hours of inactivity. If it expires, create a new one.

## Identifier meanings

- chatContextId: opaque Hadex-generated identifier for one logical chat. It is not represented as the real ChatGPT conversation ID.
- projectContextId: unique binding between one chat and one selected project.
- projectId: stable identifier derived from the canonical project root.
- requestId: actual JSON-RPC request ID supplied by the MCP SDK for each tool invocation.
- sessionId: optional MCP session identifier, when the transport supplies one.
- serverInstanceId: unique identifier for the running Hadex server process.
- parentRequestId: optional link to a parent MCP request when the relationship is known.

Do not invent a host conversation ID. The MCP protocol does not guarantee that ChatGPT exposes one to a stdio server. The Hadex chatContextId is the supported per-chat correlation identifier.

## Global Skill and read authorization

1. Every read_file call must be preceded by a successful read_global_skill call in the same chat/project context.
2. read_global_skill returns a one-use permitToken and the issuingRequestId.
3. Pass the exact permitToken to the immediately following read_file call with the same chatContextId, projectContextId, and projectId.
4. Also pass issuingRequestId as parentRequestId on that read_file call so the monitor can connect the authorization request to the file-read request.
5. A permit expires after five minutes, can be used once, and is bound to the issuing chat, project, and available MCP session.
6. A different tool call in the same project context invalidates an unused permit. A call from another chat or another project does not consume or invalidate it.
7. A permit from another chat, project, or session is rejected. A rejected cross-context attempt does not consume the rightful owner's permit.
8. If the permit is missing, expired, or already used, call read_global_skill again before retrying read_file.

## Workspace path rules

1. The active workspace root is the security boundary for file operations. The selected project root is the anchor for relative paths and the default working directory, not the file-access boundary.
2. Relative file paths are resolved from the selected project root. They may use parent traversal to reach sibling projects or other folders, provided the final resolved target remains inside the active workspace.
3. Absolute file paths are accepted only when their resolved targets remain inside the active workspace.
4. Existing symbolic links may point anywhere inside the active workspace, including another project. A symbolic link whose target escapes the active workspace is rejected.
5. For a new file, its existing parent directory is canonicalized and must remain inside the active workspace.
6. delete_file may delete regular files inside the workspace but never the workspace root, directories, or symbolic links.
7. debug_project working directories may be anywhere inside the active workspace. Relative paths are anchored at the selected project root; the selected project root is only the default working directory, not an access boundary. Paths outside the active workspace are rejected.
8. run_command starts in the selected project root but remains unrestricted by explicit user instruction. Its working directory is not a security sandbox and commands can still access other locations.
9. debug_project also sets only the initial working directory; it is not an operating-system sandbox for arbitrary shell commands.
10. PDF page images created by read_document remain under the selected project's .hadex-temp/pdf-pages directory. Returned relative paths may traverse from the selected project to those files while remaining inside the active workspace.

## Diagnostic requirements

Every request-level diagnostic should carry, when available:

- serverInstanceId
- pid
- requestId
- parentRequestId
- sessionId
- chatContextId
- projectContextId
- projectId
- workspace-relative projectRoot

The wrapper must propagate this metadata to nested asynchronous diagnostic calls. A returned MCP error result must be logged as an error result, not as success. Preserve sanitized error code, name, message, and stack when available.

Never log file contents, document text, image bytes, Base64 payloads, prompts, successful tool results, command text, stdout, stderr, credentials, or secrets. Command diagnostics may include only the command length and a short hash. Absolute filesystem paths must be redacted. The private development monitor should group similar issues by project and cause, and retain a bounded history of the affected request/chat identifiers.

## Concurrency requirements

- Ten or more simultaneous chat contexts must remain independent.
- Each chat may register one or more project contexts.
- A permit issued in one chat/project must never authorize another chat/project.
- A request in one project must never resolve paths relative to another project's root.
- Similar errors in different projects must remain separate monitor issues.
- Repeated errors in one project may share an issue record, but recent samples must retain the separate chat and request identifiers.
- Never claim ten-chat concurrency is verified until an actual same-server integration test has passed.
