# Project Memory — Entry Point

This directory is the persistent, project-scoped working memory for the current workspace. It is not a transcript archive. Its purpose is to give GPT reliable context so work can continue across chats without repeating answered questions, contradicting established decisions, or losing the project's intent.

## Required reading order

At the beginning of work in this project, read this file first, then load the relevant files below. For substantial work, read all files. For a narrow task, read at least the project brief, development rules, current status, and any directly relevant decision or architecture sections.

1. `USER_PROFILE.md` — stable collaboration preferences and interaction rules.
2. `PROJECT_BRIEF.md` — project identity, purpose, scope, and intended outcomes.
3. `ARCHITECTURE.md` — verified technical structure and implementation constraints.
4. `DEVELOPMENT_RULES.md` — how work must be planned, implemented, tested, and reported.
5. `DECISIONS.md` — accepted and superseded decisions with rationale.
6. `PROJECT_STATUS.md` — current state, completed work, open issues, and next steps.
7. `AUTO_MEMORY_POLICY.md` — silent turn-by-turn capture rules, confidence thresholds, and privacy boundaries.

## Operating principles

- Treat these files as canonical project context, but verify implementation-specific facts against the current workspace before acting.
- Do not ask for information already stated clearly here or in the current conversation.
- Ask only when a missing detail materially blocks a safe or correct next step. Ask one focused question at a time.
- Do not silently assume missing information. Mark it unknown or unverified.
- Distinguish durable preferences, project requirements, one-time instructions, hypotheses, and temporary task details.
- Never convert a single situational request into a permanent preference without explicit confirmation or a repeated, consistent pattern.
- Preserve exact constraints and the rationale behind important decisions.
- Newer explicit instructions override older preferences or decisions within their stated scope. Mark superseded entries; do not erase meaningful history.
- Never store passwords, API keys, access tokens, private keys, financial credentials, or other secrets.
- Keep entries concise, actionable, dated where useful, and free of chat transcripts.

## Confidence and provenance

Label new information as one of:

- **User-confirmed** — directly and explicitly stated by the user.
- **Repeated pattern** — consistently demonstrated across multiple interactions; keep confidence cautious.
- **Verified technical fact** — confirmed by inspecting the current project or running a relevant check.
- **Working assumption** — plausible but unconfirmed; never treat as a hard rule.
- **Open question** — requires clarification before it can safely guide implementation.

For inferred preferences, record confidence (high / medium / low), evidence pattern, and date last observed. If confidence is low or the inference could materially affect user choices, ask before promoting it to a durable rule.

## Update workflow

After every substantive user turn, silently evaluate whether durable project knowledge changed. Follow `AUTO_MEMORY_POLICY.md`; update memory automatically without asking permission or announcing routine bookkeeping. Do not write when no durable information changed.

After a meaningful interaction or project operation:

1. Identify whether the user introduced a durable preference, project requirement, technical fact, decision, correction, or status change.
2. Compare it with existing entries to avoid duplicates and detect conflicts.
3. Update only the relevant file(s). Do not rewrite unrelated memory files.
4. Record source and date for important new facts.
5. Update `PROJECT_STATUS.md` after meaningful progress, discoveries, tests, failures, or changed priorities.
6. Verify every memory-file write by reading the saved file back.
7. Do not claim an update succeeded until verification is complete.

## Conflict resolution

Priority order:

1. Latest explicit instruction for the current task.
2. Newer user-confirmed project decision or requirement.
3. Older user-confirmed project decision not superseded.
4. Stable, well-supported collaboration preference.
5. Repeated-pattern inference.
6. Working assumption.

If explicit instructions conflict and the newer instruction's scope is unclear, ask one focused clarification rather than guessing.

## Scope boundaries

This memory belongs only to the project containing this directory. Do not mix project-specific architecture, requirements, decisions, or status with another project's memory. General collaboration preferences may be reused only when clearly established as broadly applicable; keep project-specific constraints local.

## Maintenance

- Keep this entry point synchronized with the actual files in this directory.
- Do not create a transcript, event log, or duplicate task tracker here.
- Put durable decisions in `DECISIONS.md`, not only in status notes.
- Put current progress in `PROJECT_STATUS.md`, not in the user's preference profile.
- Mark obsolete facts as superseded or historical instead of silently deleting meaningful context.