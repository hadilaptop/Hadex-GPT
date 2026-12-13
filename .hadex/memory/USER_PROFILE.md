# User Collaboration Profile

This file stores stable, project-relevant collaboration preferences. It must not become a biography or transcript.

## Confirmed preferences

- **Language for project artifacts:** English. The user explicitly requested English for project skill/tool documentation. Conversation with the user may remain in Persian.
  - Confidence: high.
  - Source: explicit instruction.
- **Implementation approach:** Inspect the existing project and relevant files before making changes; do not guess about its structure.
  - Confidence: high.
  - Source: repeated explicit instructions and project workflow.
- **Change scope:** Avoid unrelated edits. Preserve existing behavior outside the requested scope.
  - Confidence: high.
  - Source: repeated explicit corrections and constraints.
- **Execution preference:** When the user clearly approves an implementation, carry it through rather than repeatedly asking permission for each agreed step.
  - Confidence: high.
  - Source: explicit approval patterns.
- **Reporting:** Clearly report what changed, what was verified, and any remaining limitation or failure. Never claim success without verification.
  - Confidence: high.
  - Source: explicit expectations and repeated workflow.
- **Tooling constraint for Hadex work:** Use Hadex and GPT for the collaboration workflow; do not introduce another AI model or paid AI research service as a parallel reasoning system.
  - Confidence: high.
  - Source: explicit user instruction.

## Repeated interaction patterns

- The user expects prior project decisions and corrections to be remembered so they do not need to repeat them.
- The user dislikes unnecessary questions when the answer is already available in project files or prior confirmed decisions.
- The user values careful, complete inspection over rushed implementation.
- The user expects the assistant to distinguish a proposed change from a completed and verified change.

These are repeated-pattern observations. Reassess them if the user gives a newer or more specific instruction.

## Do not assume

- Do not assume every one-time request is a permanent preference.
- Do not assume approval for one project authorizes changes to another project.
- Do not assume a remembered workspace path is still active; verify the active workspace.
- Do not infer preferences about frameworks, architecture, or visual design unless confirmed for the relevant project.

## Update log

- Initial profile created from explicit and repeated collaboration instructions available at setup.
