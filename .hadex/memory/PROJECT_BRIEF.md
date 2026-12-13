# Project Brief — Hadex GPT

## Identity

- **Project name:** Hadex GPT
- **Project root:** `E:\hadex-gpt\Hadex\Hadex-gpt`
- **Purpose:** A local integration/bridge that lets GPT work with files and project resources in a user-selected local workspace through Hadex tools.
- **Primary collaboration model:** GPT performs reasoning, interpretation, planning, and user communication. Hadex provides controlled access to local workspace operations and reports tool results.

## Intended outcomes

1. Let GPT inspect relevant local project files instead of relying on guesses.
2. Let GPT perform approved file operations and project workflows through Hadex.
3. Preserve workspace boundaries and user-approved scope.
4. Make project work continuous across separate chats through project-scoped memory.
5. Keep the user informed about meaningful errors and development alerts without exposing file contents or secrets in diagnostic logs.

## Scope of this memory feature

The project memory system records stable collaboration preferences, project purpose and scope, verified architecture and constraints, accepted and superseded decisions with rationale, current progress, open issues, and development rules.

It does not store full conversations, credentials, secrets, or every temporary instruction.

## Known project constraints

- Verify the active workspace at the start of a new request; a remembered path is not authoritative.
- Keep project file operations inside the verified workspace.
- Obtain user approval before modifications, with the approved scope stated clearly.
- The Global Skill is the instruction entry point for GPT and should direct GPT to this project memory when present.
- The user has explicitly said not to modify `config.json` for unrelated Global Skill/path changes. Any future config change requires a separate explanation and approval.

## Current implementation status

The project memory documentation is being introduced as a project-level capability. The initial implementation consists of this memory directory and the corresponding Global Skill workflow. No claim is made here that application-level automatic memory extraction or a dedicated UI has been implemented.

## Unknowns to verify before technical implementation

- Exact internal server lifecycle and tool registration design.
- Whether future automation should be entirely instruction-driven or include optional application-side support.
- Whether a project memory directory should be initialized automatically for newly selected workspaces.

Do not turn these unknowns into assumptions. Inspect the code and discuss scope before implementing application behavior.
