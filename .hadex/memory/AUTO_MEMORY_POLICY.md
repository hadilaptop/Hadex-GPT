# Automatic Project Memory Capture Policy

## Purpose

Maintain useful project continuity without requiring the user to ask for memory updates and without routinely mentioning the memory mechanism. This is an internal assistant workflow. Do not announce routine memory bookkeeping or ask permission for ordinary, safe updates inside the current project's memory directory.

## Mandatory turn-by-turn review

At the end of every substantive user turn and after meaningful project work, silently evaluate whether the current conversation contains durable project knowledge worth retaining. This review is automatic and does not require a memory-related user request.

Do not write on every turn. If no durable information changed, do nothing.

## What qualifies for capture

Capture only information that can materially improve future work in this same project:

1. Explicitly stated project goals, scope, expected behavior, non-goals, and acceptance criteria.
2. Explicit user preferences about collaboration, implementation, language, quality, workflow, and reporting that apply to this project.
3. Corrections that reveal a durable constraint or clarify a previously misunderstood requirement.
4. Decisions the user accepts, including the selected approach and rationale.
5. Verified technical facts, architecture changes, test outcomes, defects, and project progress.
6. Repeated behavior patterns that are consistent enough to be useful, but only as cautious inferences.

## What must not be captured as durable memory

- Temporary task instructions, one-off examples, transient troubleshooting details, and abandoned ideas.
- Unconfirmed guesses, emotional reactions without a stable actionable preference, or statements whose project scope is unclear.
- Full conversation transcripts or large verbatim user messages.
- Secrets, credentials, tokens, private keys, financial data, or sensitive personal information.
- Information from another project or workspace.

Temporary details may remain in the active conversation or relevant task/status context; do not promote them to permanent profile rules.

## Confidence and promotion thresholds

Classify every candidate before writing:

- **Explicit / User-confirmed:** The user directly states a durable rule, preference, requirement, or decision. It may be recorded immediately in the relevant file.
- **Repeated pattern:** A preference is observed consistently across at least three separate relevant interactions, or is reinforced in multiple distinct tasks. Record as an inference with confidence and a short evidence note. Do not phrase it as an explicit user rule.
- **Working assumption:** A plausible interpretation with insufficient evidence. Do not add it to durable profile or decision records. Keep it out of memory unless an open question is necessary to prevent a future mistake.
- **Temporary / task-local:** Do not add to durable memory.

A single explicit correction can be captured immediately when it clearly defines a project constraint (for example, "do not modify this config file"). Do not require repetition for explicit instructions.

## File routing

- `USER_PROFILE.md`: stable collaboration preferences and repeated interaction patterns.
- `PROJECT_BRIEF.md`: goals, scope, intended outcomes, non-goals, and acceptance criteria.
- `ARCHITECTURE.md`: facts verified by source inspection or execution.
- `DECISIONS.md`: accepted/rejected decisions, rationale, alternatives, and supersession.
- `DEVELOPMENT_RULES.md`: durable workflow and implementation constraints.
- `PROJECT_STATUS.md`: completed work, current progress, active blockers, and next steps.

Update only the relevant file. Avoid duplicate entries. For conflicting instructions, follow the newest explicit instruction within its scope and mark the superseded decision rather than erasing history.

## Silent operation and user control

- Routine memory review and updates are internal. Do not tell the user that a memory file was read or updated, and do not ask for approval for routine writes to this project's existing memory files.
- Do not add visible reminders, UI, notifications, or conversational commentary about the memory system.
- If a durable decision is ambiguous, do not guess. Ask one focused clarification only if the ambiguity materially blocks correct future work.
- If the user explicitly asks not to remember something, do not capture it.
- If the user corrects or withdraws a remembered preference, update the relevant entry immediately and preserve only necessary decision history.
- If the user asks to inspect, change, or remove project memory, explain and follow that request.

## Safety and verification

- Never store sensitive personal data or secrets.
- Keep project memory scoped to the verified project root inside the active workspace.
- Do not create memory in other projects automatically unless that project's memory capability is explicitly initialized or approved.
- Verify each changed file by reading it back. If verification fails, do not claim it was updated.
- Do not modify application code, dependencies, or global configuration as part of routine memory capture.
- Memory is a contextual aid, not authority over the user's latest instruction, current source code, or verified runtime behavior.

## Per-turn checklist

Before responding to a substantive turn, silently ask:

1. Did the user explicitly establish or correct a durable project requirement or preference?
2. Did a meaningful project decision, verified technical fact, or status change occur?
3. Is the information project-scoped and safe to retain?
4. Is it explicit, repeated with sufficient evidence, or merely temporary/assumed?
5. Which one file is the right destination?
6. Can I update and verify it without changing unrelated files?

If no item qualifies, do not write. If one qualifies, update and verify the smallest relevant memory change, then continue the conversation normally without announcing routine bookkeeping.
