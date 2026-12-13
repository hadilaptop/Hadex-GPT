# Project Decisions

Record durable decisions, their rationale, scope, date, and status. Do not record every temporary implementation detail.

## Active decisions

### D-001 — GPT remains responsible for reasoning and research
- **Status:** Active
- **Decision:** GPT performs reasoning, research, interpretation, and conclusions. Hadex provides local workspace access and operational tools; it must not become a mechanical parallel research engine or delegate reasoning to another AI model.
- **Rationale:** The user explicitly wants GPT and Hadex to remain the collaboration system.
- **Source:** User-confirmed.
- **Date recorded:** 2026-11-25

### D-002 — Project memory is project-scoped
- **Status:** Active
- **Decision:** Store project memory inside the project in .hadex/memory/, with one entry-point file and separate topic files.
- **Rationale:** Context from different projects must not be mixed, and GPT should load only relevant information.
- **Source:** User-approved implementation proposal.
- **Date recorded:** 2026-11-25

### D-003 — Memory is curated knowledge, not a conversation transcript
- **Status:** Active
- **Decision:** Store durable preferences, project purpose, verified architecture, decisions, rules, and current status. Do not copy full chats or every temporary instruction.
- **Rationale:** A concise, structured memory is more reliable and useful than an unfiltered conversation archive.
- **Source:** Design decision in the approved memory proposal.
- **Date recorded:** 2026-11-25

### D-004 — Preserve explicit scope and avoid unrelated edits
- **Status:** Active
- **Decision:** Inspect before changing, modify only the agreed files, and preserve unrelated configuration and behavior.
- **Rationale:** The user expects narrowly scoped changes and protection of existing project behavior.
- **Source:** Repeated user-confirmed constraints.
- **Date recorded:** 2026-11-25

### D-005 — Silent automatic memory capture
- **Status:** Active
- **Decision:** GPT silently reviews every substantive user turn in a project with initialized memory and automatically records qualifying durable project knowledge in the relevant memory file. Routine updates require no separate user approval and must not be announced.
- **Scope:** Existing memory directory for this project; do not silently initialize memory in unrelated projects.
- **Rationale:** Preserve continuity and reduce repeated questions while keeping the conversation focused on the user's task.
- **Safeguards:** Explicit durable instructions may be captured immediately. Inferred preferences require repeated evidence and must remain labelled as inferences. Temporary task details, secrets, sensitive personal information, and full transcripts are excluded. Every write is read back and verified.
- **Important limitation:** This is an instruction-driven action performed by GPT while processing conversation turns; it is not an always-running background process and cannot update memory while no conversation turn is being processed.
- **Source:** User-confirmed.
- **Date recorded:** 2026-11-25

### D-006 — Isolate every chat and project in Hadex tool requests
- **Status:** Active
- **Decision:** Every Hadex tool invocation must be attributable to a distinct chat context, a specific project root, and its own MCP request ID. Use a Hadex-generated per-chat correlation ID when the host does not supply a real ChatGPT conversation ID. Record the real host ID separately only when it is actually provided.
- **Scope:** Hadex MCP tool schemas and handlers, request authorization, project path resolution, diagnostics, and the private development monitor.
- **Required identifiers:** serverInstanceId, pid, requestId, optional sessionId, chatContextId, projectContextId, projectId, and projectRoot. Link read_file to the exact read_global_skill request that issued its one-use permit, using issuingRequestId and parentRequestId.
- **Isolation rule:** A request from one chat or project must never consume another chat's authorization or resolve files relative to another project's root.
- **Privacy rule:** Diagnostics must not contain file contents, prompts, document text, Base64/image data, successful tool results, command text, stdout/stderr, or secrets.
- **Rationale:** The user explicitly requires that even ten simultaneous chats and multiple projects remain distinguishable and never be mixed.
- **Source:** User-confirmed.
- **Date recorded:** 2026-11-26
- **Implementation status:** Implemented and verified by a live MCP stdio integration test with ten concurrent chat contexts in one server process. Production multi-window ChatGPT host verification remains pending.
- **Command execution boundary:** run_command remains unrestricted by the user's earlier explicit instruction. run_command and debug_project set an initial project working directory but are not OS sandboxes; arbitrary shell commands can still access other locations.

### D-007 — Add a dedicated safe partial-file editing tool
- **Status:** Active
- **Decision:** Keep `edit_file` as a separate MCP tool alongside `write_file`. Use `edit_file` for exact localized replacements in existing UTF-8 text/source files; retain `write_file` for complete file creation or replacement.
- **Safety requirements:** Require an exact old-text match, default to exactly one occurrence, abort without modifying the file when the match count is wrong, support a no-write dry run, detect changes while preparing the edit, use a same-directory temporary file and atomic rename, and verify the saved result.
- **Rationale:** Localized changes should not require reconstructing and overwriting an entire source file; ambiguous replacements must fail safely.
- **Source:** User-confirmed implementation request and verified implementation.
- **Date recorded:** 2026-11-28

### D-008 — Use projectContextId as the sole client-supplied context key
- **Status:** Active
- **Decision:** Project-scoped Hadex tools accept only the registered projectContextId as their context identifier. The server derives chatContextId, projectId, projectRoot, and the associated chat record from its own context registry. Client-supplied legacy copies of chatContextId and projectId are not part of the tool contract and cannot cause a false project mismatch.
- **Scope:** MCP tool schemas, request-context resolution, Global Skill permit binding, project isolation instructions, and context/integration tests.
- **Rationale:** Sending three independently cached identifiers allowed stale or mixed values to reject a valid project context. A single server-issued lookup key removes that failure mode while retaining server-side chat, project, session, path, and permit isolation.
- **Safeguards:** projectContextId remains unique per chat/project registration; the server verifies that its chat record still exists and owns the project context, checks MCP session binding, and keeps permits bound to the authoritative context.
- **Source:** User-approved implementation after investigating PROJECT_CONTEXT_MISMATCH.
- **Date recorded:** 2026-11-28
- **Verification:** 17 Hadex-owned tests passed, including ten concurrent contexts, stale legacy identifier rejection, project separation, permit isolation, and MCP integration.

### D-009 — Display development-monitor timestamps in Iran local time
- **Status:** Active
- **Decision:** New user-facing development alerts and persisted timestamps produced by the private development monitor must use the IANA timezone `Asia/Tehran` and include the correct numeric UTC offset (currently `+03:30`). When converting an incoming UTC diagnostic timestamp, preserve the exact instant.
- **Scope:** `E:\\Hadex-Development\\monitor\\index.mjs` and its integration tests. This does not require changing the MCP diagnostic source's UTC timestamps, monitor configuration, or historical logs/alerts.
- **Rationale:** The user explicitly requires alert times to be recorded in Iran local time.
- **Source:** User-confirmed.
- **Date recorded:** 2026-11-28

### D-010 — Use the active workspace as the file-access boundary
- **Status:** Active
- **Decision:** File tools may access any file or directory inside the canonical active workspace. Relative paths remain anchored at the selected project root, but parent traversal and absolute paths are allowed when the resolved target remains inside the workspace. The selected project root remains the default path anchor and default working directory for debug_project; it is not an additional access boundary. debug_project may use any working directory inside the active Workspace, and paths outside the Workspace remain rejected.

- **2026-12-02 amendment (user-confirmed):** The earlier selected-project-only working-directory restriction for debug_project is superseded. All Hadex tools, including debug_project, must use the active Workspace as their sole filesystem boundary.
- **Safeguards:** Resolve existing targets and symlinks canonically; reject targets and existing parents outside the active workspace. Symlinks may point to other workspace locations but never outside the workspace. Keep chat/project context isolation and one-use Global Skill permits unchanged. Keep run_command's separately approved unrestricted behavior unchanged.
- **Rationale:** The user explicitly selected E:\ as the workspace and expects GPT to work across its folders without being limited to the currently selected project directory.
- **Alternatives considered:** Keep project-root containment (rejected because it blocks legitimate sibling-workspace access); remove path containment entirely (rejected because it would permit access outside the selected workspace).
- **Source:** User-confirmed.
- **Date recorded:** 2026-11-29
- **Supersedes:** The project-root-as-file-boundary portion of D-006 and the earlier project-root containment behavior recorded in TASK-002. Project context identity and isolation requirements remain active.

### D-011 — Keep all operational debugging records in one .hadex tracker
- **Status:** Superseded by D-012
- **Decision:** The original policy kept all operational debugging records in `.hadex/PROJECT_TRACKER.md` and prohibited separate `DEBUG.md` and `ROADMAP.md` files.
- **Historical handling:** The former root-level debug and roadmap files were preserved and later relocated to `.hadex/debuge/DEBUG.md` and `.hadex/debuge/ROADMAP.md` under the user's explicit instruction on 2026-12-02.
- **Rationale:** This was the previous single-file documentation policy; the user's later explicit location requirement supersedes it for the two named companion documents.
- **Source:** Earlier user-confirmed decision; superseded by later user-confirmed D-012.
- **Date recorded:** 2026-12-02

### D-012 — Store debug and roadmap documents under .hadex/debuge
- **Status:** Active
- **Decision:** Store `DEBUG.md` and `ROADMAP.md` at `.hadex/debuge/DEBUG.md` and `.hadex/debuge/ROADMAP.md`. Do not create or maintain these two files in the project root. Preserve their content when relocating or updating them.
- **Scope:** Project debugging documentation and all instructions or references that identify the canonical paths for these two files.
- **Tracker relationship:** Keep `.hadex/PROJECT_TRACKER.md` as the canonical issue register and audit record for findings, root-cause confidence, changes, tests, results, and verification evidence. Keep the two requested documents inside `.hadex/debuge/` as the detailed debug register and roadmap views; update them when their respective content changes.
- **Rationale:** The user explicitly requested that debug and roadmap files be located inside `.hadex/debuge`, not in the project root.
- **Source:** User-confirmed.
- **Date recorded:** 2026-12-02

### D-013 — Build Hadex Desktop as a separate ChatGPT website wrapper
- **Status:** Active
- **Decision:** Create a separate Windows desktop application under `Hadex-desktop/` that opens the official `https://chatgpt.com/` website in an Electron window. Use the user's existing ChatGPT account/session; do not introduce an OpenAI API dependency or modify the Hadex MCP server.
- **Scope:** Only the standalone `Hadex-desktop/` application, its dependencies, build configuration, documentation, and generated installer.
- **Rationale:** The user selected the option to open the official ChatGPT site in a dedicated desktop window, separate from the Hadex bridge.
- **Safeguards:** Disable Node integration, enable context isolation and Chromium sandboxing, use a persistent isolated Electron session partition, and keep the existing Hadex core and workspace configuration unchanged.
- **Source:** User-confirmed.
- **Date recorded:** 2026-12-02

### D-014 — Add Chrome-style multi-tab browsing to Hadex Desktop
- **Status:** Active
- **Decision:** The first Hadex Desktop release should support multiple independent browser tabs in a top tab strip. Each newly created tab opens the official ChatGPT website by default. Tabs share the persistent ChatGPT session partition so the user does not need to sign in separately in each tab.
- **Scope:** Only the standalone `Hadex-desktop/` application and its Windows packaging.
- **Implementation direction:** Use Electron `WebContentsView` instances for remote pages and a local, isolated tab-strip UI connected through a narrow preload bridge. Provide tab creation, selection, closing, and standard Ctrl+T / Ctrl+W / Ctrl+Tab shortcuts.
- **Rationale:** The user explicitly requested a Chrome-like tab bar and confirmed that every new tab should open ChatGPT by default.
- **Safeguards:** Keep Node integration disabled, context isolation and sandboxing enabled, and allow only HTTPS navigation for remote pages. Do not modify the second Hadex-desktop copy or Hadex core/server.
- **Source:** User-confirmed.
- **Date recorded:** 2026-12-02

### D-015 — Integrate the Windows title bar with the Hadex Desktop tab strip
- **Status:** Superseded
- **Decision:** The proposed hidden Windows title bar and title-bar overlay integration was reverted at the user's explicit request on 2026-12-02. The first Hadex Desktop copy has been restored to its prior separate Windows title bar and original dark tab-strip styling.
- **Scope:** Only `Hadex-desktop/main.cjs`, `Hadex-desktop/index.html`, and `Hadex-desktop/styles.css` in the first application copy.
- **Rationale:** Remove the unused native title-bar height and gain vertical space without replacing native window controls or changing tab behavior.
- **Source:** User-confirmed implementation request; Electron API and source changes verified 2026-12-02.
- **Date recorded:** 2026-12-02

### D-016 — Synchronize the native Windows title bar with the ChatGPT theme
- **Status:** Active
- **Decision:** Preserve the standard Windows title bar and native window controls, but synchronize the native caption and caption text colors with the light/dark theme selected inside the ChatGPT website.
- **Scope:** Only the first `Hadex-desktop/` application copy. The ChatGPT tab reports its detected theme through an isolated preload IPC channel; the main process validates the sender and applies native Windows DWM caption colors.
- **Implementation constraint:** Do not replace the native title bar with a custom title bar or Window Controls Overlay. Do not add a package dependency for this feature without separate approval.
- **Platform limitation:** DWM caption color attributes require supported Windows 11 versions. Preserve normal native title-bar behavior when unsupported.
- **Rationale:** The user explicitly chose to keep the standard Windows title bar and requested that it follow the theme selected in ChatGPT, not merely the operating-system theme.
- **Source:** User-confirmed.
- **Date recorded:** 2026-12-03

## Superseded decisions

None recorded yet.

## Decision template

### D-XXX — Short title
- **Status:** Proposed / Active / Superseded / Rejected
- **Decision:**
- **Scope:**
- **Rationale:**
- **Alternatives considered:**
- **Source:** User-confirmed / Verified technical fact / Working assumption
- **Date recorded:**
- **Supersedes:** None