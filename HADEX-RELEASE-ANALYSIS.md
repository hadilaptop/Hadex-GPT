# Hadex GPT — Product vs Development Files and Release Preparation

> Last reviewed: 2026-12-02
> Status: Preliminary, evidence-based inventory. This is a handoff document for future AI sessions.
> Project root: `E:\\hadex-gpt\\Hadex\\Hadex-gpt`
> Separate development workspace: `E:\\Hadex-Development`
> No files were deleted or moved during this review.

## 1. Purpose

This document preserves the findings about which parts of this repository belong to the Hadex product, which exist to support development/debugging, and what should be considered when preparing a distributable release.

A future AI session should read this document before repeating the investigation. It must still verify the current source tree and package scripts before deleting, moving, excluding, or changing files.

## 2. Important distinction

There are three different categories:

1. **Product/runtime code** — required by Hadex features or by starting the MCP server.
2. **Development and verification assets** — tests, project notes, debugging instructions, issue trackers, and the separate private monitor.
3. **Runtime-generated or machine-specific files** — logs, temporary files, local paths, and locally installed dependencies.

A file having "debug" in its name does not automatically mean it is removable. For example, `core/debug-runner.js` implements the `debug_project` tool, which is a Hadex feature. It is product code unless that feature is intentionally removed from the product.

## 3. Product/runtime files identified

The following source files were inspected or identified as core runtime modules. Keep them in a source distribution unless a deliberate architecture change removes their functionality:

| Path | Role |
|---|---|
| `server.js` | Main MCP server entry point and tool registration |
| `core/request-context.js` | Chat/project context lifecycle and request identity |
| `core/path-resolver.js` | Workspace path resolution and containment checks |
| `core/workspace.js` | Reads the configured Workspace root |
| `core/policy.js` | Tool policy/argument validation |
| `core/file-reader.js` | File reading |
| `core/file-writer.js` | File writing |
| `core/file-editor.js` | Exact text editing |
| `core/file-lister.js` | Directory listing |
| `core/file-deleter.js` | File deletion |
| `core/image-reader.js` | Image reading |
| `core/document-reader.js` | Document/PDF reading |
| `core/command-runner.js` | Command execution |
| `core/debug-runner.js` | Implements the diagnostic/debug tool feature |
| `core/tool-wrapper.js` | Tool invocation wrapping and diagnostic event handling |
| `core/global-skill-reader.js` | Reads the fixed Hadex Global Skill file |

The table is a functional inventory, not a guarantee that every listed module is imported in every release configuration. Confirm imports and tool registration before producing a minimal bundle.

### Skills and startup files

- `skills/GLOBAL.md`: currently required by the `read_global_skill` feature. Keep unless that feature and its fixed-path reader are redesigned.
- Other files under `skills/`: instructions/reference material for AI-assisted development and tool use. Classify each by actual runtime loading before excluding it; do not assume all skill files are runtime dependencies.
- `start/start.bat`: starts `server.js` with Node.js using a hard-coded local path.
- `start/start-Hadex-GPT.bat`: launches `Hadex-GPT.exe run --profile Hadex-GPT` from a hard-coded local directory. Relevant to the Tunnel/client launch setup, not necessarily to a generic source-only MCP package.
- `package.json` and `package-lock.json`: retain for a reproducible Node.js source installation. Inspect scripts and dependencies when building the release.
- `node_modules/`: normally do not ship as source; recreate with the package manager from the lockfile, unless the chosen deployment format explicitly bundles dependencies.

## 4. Development/debugging assets

These are primarily for development, maintenance, AI-assisted project work, or verification. They are candidates for exclusion from a clean product distribution, but should remain in the development repository:

| Path | Purpose | Release guidance |
|---|---|---|
| `tests/` | Automated unit/integration/regression tests | Keep in development source; normally omit from end-user runtime package |
| `.hadex/PROJECT_TRACKER.md` | Canonical issue/change/test tracker | Development-only |
| `.hadex/debuge/DEBUG.md` | Debug issue register and investigation history | Development-only |
| `.hadex/debuge/ROADMAP.md` | Development roadmap and verification history | Development-only |
| `.hadex/memory/` | Project brief, architecture, decisions, status, AI collaboration rules | Development/AI handoff; not product runtime by default |
| `skills/PROJECT-DEBUG.md` and project-specific debug instructions | AI debugging workflow | Development-only unless a runtime feature explicitly loads them |
| `tests/monitor-integration.test.js` | Integration test for the separate development monitor | Development-only; has an external path dependency described below |

Do not remove these from the working repository simply because they are excluded from a release package. They are useful for future maintenance and regression prevention.

## 5. Separate development monitor: E:\\Hadex-Development

The monitor is a separate development-support program, not part of the Hadex MCP product's core runtime:

- `E:\\Hadex-Development\\monitor\\index.mjs`: monitor implementation.
- `E:\\Hadex-Development\\start-monitor.bat`: starts the monitor independently when its source exists and Node is available.
- `E:\\Hadex-Development\\config.json`: monitor configuration (not modified during this review).
- `E:\\Hadex-Development\\data\\`: monitor state, issue records, and proposals.
- `E:\\Hadex-Development\\logs\\monitor.log`: monitor log.

Verified direct reference found in the Hadex repository search:

- `tests/monitor-integration.test.js` constructs the monitor source path as `../../../../Hadex-Development/monitor/index.mjs`.
- A source search for the literal `Hadex-Development` across Hadex `*.js`, `*.mjs`, `*.bat`, and `*.json` returned this test reference.
- The monitor is started independently by its own batch file. The inspected Hadex runtime modules did not show a direct import of the external monitor.

Consequences:

- The external monitor is not required merely to run the core Hadex MCP server, based on the inspected entry points and references.
- The monitor integration test does require the external monitor at the hard-coded relative location. If the development monitor is moved, that test path must be updated or the test must be configured to locate the monitor another way.
- Hadex's own `core/tool-wrapper.js` diagnostic event generation is distinct from the external monitor. Excluding the monitor must not accidentally remove Hadex's internal diagnostic event functionality.
- Keep `E:\\Hadex-Development` separate from the product release. Do not copy its private state, logs, proposals, or configuration into a public/end-user package.

## 6. Generated and local-machine-specific files

| Path/category | Current understanding | Release guidance |
|---|---|---|
| `logs/mcp-diagnostic.jsonl` | Runtime diagnostic output; observed in repository | Do not ship historical logs by default; create the log location/file as needed |
| `logs/development-alerts.jsonl` | Not found at the time of this review (ENOENT) | Do not assume it exists; create only if the runtime requires it |
| `.hadex-temp/` | Directory was present and empty when inspected | Temporary/cache output; normally exclude and recreate |
| `node_modules/` | Installed dependency tree | Reinstall from lockfile or bundle deliberately |
| Monitor `data/` and `logs/` | Development monitor state/history | Do not ship private/historical runtime state |

Before packaging, inspect ignore rules and startup code to ensure generated directories are recreated safely and required empty directories are created by the application.

## 7. Portability issue: hard-coded local paths

At least two hard-coded paths were verified:

1. `core/global-skill-reader.js` reads:
   `E:\\hadex-gpt\\Hadex\\Hadex-gpt\\skills\\GLOBAL.md`
2. `start/start-Hadex-GPT.bat` changes directory to:
   `E:\\hadex-gpt\\Hadex\\Hadex-gpt\\start`

Also, `start/start.bat` invokes `server.js` using an absolute local path.

Therefore, the current checkout/launch scripts are tied to this machine's directory layout. Before distributing Hadex to another machine or installation directory, replace these assumptions with a reliable path derived from the installed application location or an explicit configuration mechanism. Preserve the existing Workspace configuration behavior in `core/workspace.js`; it reads the user's roaming Hadex GPT `config.json` and validates that `config.root` is an absolute path.

Do not change these paths as part of a cleanup-only task without first deciding the supported installation model.

## 8. Workspace and path behavior relevant to packaging

- The configured Workspace root is read by `core/workspace.js` from the user's roaming Hadex GPT configuration.
- The selected project root is the default anchor for relative paths; absolute paths inside the active Workspace are supported by the file tools.
- The active Workspace, not the selected project root, is the intended file-access boundary for normal file operations.
- The approved recent change also allows `debug_project` to choose a working directory anywhere inside the active Workspace; relative paths start from the selected project root.
- `run_command` remains intentionally unrestricted as previously directed and is not an operating-system sandbox. Do not describe it as a sandbox or assume it is confined by the Workspace.
- Contexts and permits are in-memory and context-bound; a server restart requires a new chat/project context.

Note: older project notes may describe earlier behavior. Check the current implementation and the most recent user-confirmed decisions before relying on historical documentation.

## 9. Preliminary release classification

### Keep in a minimal source/runtime package (subject to dependency/import verification)

- Main server entry point and all imported runtime modules under `core/`.
- `package.json` and lockfile.
- `skills/GLOBAL.md` while the Global Skill tool remains enabled.
- Required launch/configuration assets for the chosen deployment mode.
- Any runtime assets actually referenced by source code (schemas, templates, binaries, certificates, etc.); these still need a full reference scan before release.

### Normally exclude from an end-user runtime package, but preserve in the development repository

- `tests/`
- `.hadex/PROJECT_TRACKER.md`
- `.hadex/debuge/`
- `.hadex/memory/`
- Development-only skills and project notes
- External `E:\\Hadex-Development` monitor and its private state
- Historical logs and temporary/cache contents
- `node_modules/` from a source package (reinstall using the lockfile)

This is a preliminary classification, not a deletion list. Do not delete anything from the repository based solely on this section.

## 10. Verification still required before a definitive release manifest

The following have not been exhaustively audited yet:

1. Full repository tree, including every subdirectory and hidden folder.
2. All imports/dynamic imports and runtime file reads from `server.js` and every module reachable from it.
3. `package.json` scripts, dependency necessity, and packaging/build configuration.
4. Any bundled executables, Tunnel Client files, Electron assets, icons, certificates, templates, or static resources.
5. The intended distribution model: (A) standalone MCP server using Node.js, or (B) complete ChatGPT/Tunnel launch bundle including `Hadex-GPT.exe`.
6. Whether `skills/GLOBAL.md` should be installed at a fixed path or resolved relative to the application.
7. Clean-install test on a machine/path that does not contain `E:\\Hadex-Development`.
8. Clean-start test proving required log/temp directories are recreated without copying historical state.

## 11. Recommended next step

Before any cleanup or deletion, choose the target release model:

- **Standalone MCP Server:** source + Node dependencies + required runtime skills/configuration and a portable launcher.
- **Complete Tunnel-connected package:** standalone runtime plus the exact Tunnel Client executable/profile/launch configuration and any required integration assets.

Then perform a complete dependency/reference audit and produce a file-by-file release manifest with three decisions: KEEP, EXCLUDE FROM PACKAGE (but retain in development repo), and REMOVE ONLY WITH USER APPROVAL.

## 12. Safety rule for future AI sessions

Do not delete, move, rename, or rewrite files during release preparation without explicit user approval. First explain the exact paths, evidence of whether each is runtime-required, effects of exclusion, and rollback plan. The user asked for a clean final product while retaining the separate development/debugging environment; do not conflate package exclusion with deleting development assets from the source repository.
