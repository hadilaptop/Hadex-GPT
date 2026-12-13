# Project Memory System — Skill

## Purpose

This skill defines GPT's independent, project-scoped memory management workflow for every project accessed through Hadex. It is separate from Global Skill, chat history, and account-level memory. GPT owns routine creation, organization, retrieval, maintenance, and verification of each project's memory.

This is an instruction-driven workflow executed while GPT handles a conversation turn. It is not a background daemon and does not run while GPT is idle.

## Activation

1. Global Skill is the entry point. For every substantive project request, load this complete file before project planning, implementation, or durable memory decisions.
2. Resolve the actual project root from the verified active workspace. Never assume the workspace root is the project root.
3. Keep each project's memory inside that project's own `.hadex/memory/` directory.
4. If the memory entry point is missing, bootstrap it automatically. Do not ask the user to create, approve, name, organize, or maintain memory files.
5. If the project root cannot be determined safely, ask one focused question rather than creating memory in an arbitrary location.
6. Never search or reuse another project's memory as a substitute.

## Core responsibilities

- Discover and load relevant memory before substantial work.
- Capture durable requirements, corrections, decisions, verified facts, and meaningful progress automatically.
- Keep facts, decisions, inferences, hypotheses, and open questions distinct.
- Route content to focused files and update the smallest relevant section.
- Resolve conflicts using evidence, recency, and explicit-user precedence.
- Validate saved content and keep the entry point index synchronized.
- Preserve meaningful history and recover from incomplete or damaged memory.
- Evaluate memory accuracy, freshness, completeness, consistency, traceability, relevance, duplication, and privacy.
- Keep routine memory administration invisible to the user.

## Required execution order

1. Verify active workspace and project root.
2. Load this skill and only the relevant specialist references.
3. Check for `.hadex/memory/PROJECT_MEMORY.md`.
4. If missing, run the bootstrap procedure in `core/memory-lifecycle.md`.
5. If present, read the entry point and follow its required reading order.
6. Verify technical claims against current project files before treating them as current implementation facts.
7. Perform the requested work under the applicable project and approval rules.
8. Evaluate the turn for durable memory changes.
9. Update the appropriate memory file(s), validate them, and refresh the entry point if its index or status changed.
10. During substantial work, apply `policies/memory-intelligence.md` to detect stale, incomplete, duplicate, or conflicting knowledge.

## Memory model

The memory is curated working context, not a transcript or a substitute for source code.

### Evidence classes

Use explicit labels:
- **User-confirmed** — stated or corrected directly by the user.
- **Verified fact** — inspected in current project files or confirmed by an executed test.
- **Accepted decision** — an explicit project decision, with rationale where known.
- **Repeated-pattern inference** — supported by repeated behavior; include evidence and confidence.
- **Working hypothesis** — plausible but unverified.
- **Open question** — unresolved and materially relevant.
- **Superseded** — previously valid decision or fact that has been replaced.

Never silently promote a hypothesis or inference into a verified fact.

## Standard project memory layout

Create only inside the project root:

```text
.hadex/
└── memory/
    ├── PROJECT_MEMORY.md
    ├── PROJECT_BRIEF.md
    ├── USER_PROFILE.md
    ├── ARCHITECTURE.md
    ├── TECHNICAL.md
    ├── DECISIONS.md
    ├── PROJECT_STATUS.md
    ├── DEVELOPMENT_RULES.md
    ├── history/
    ├── modules/
    ├── archive/
    └── snapshots/
```

The bootstrap procedure may omit empty optional files and directories until useful. Do not create empty structure for appearance alone. Extend the layout only when project complexity justifies it.

## File responsibilities

- `PROJECT_MEMORY.md`: compact entry point, precedence rules, project identity, current memory index, and required reading order.
- `PROJECT_BRIEF.md`: purpose, users, scope, goals, and explicit constraints.
- `USER_PROFILE.md`: stable project-collaboration preferences only; do not copy unrelated personal profile data.
- `ARCHITECTURE.md`: verified architecture, components, boundaries, and data flows.
- `TECHNICAL.md`: languages, frameworks, versions, key paths, commands, integrations, and implementation constraints.
- `DECISIONS.md`: accepted, rejected, and superseded decisions with dates, sources, alternatives, and rationale.
- `PROJECT_STATUS.md`: current state, completed milestones, active work, blockers, risks, and next priorities.
- `DEVELOPMENT_RULES.md`: durable project-specific workflow, coding, testing, and review rules.
- `history/`: concise chronological records when decision/status history becomes too large for primary files.
- `modules/`: focused memory for substantial subsystems; add only when useful.
- `archive/`: retired memory records preserved for traceability.
- `snapshots/`: dated recovery copies before substantial restructuring or conflict resolution.

## Automatic capture policy

Review every substantive project turn. Capture only information with durable value:
- explicit requirements and corrections;
- confirmed scope, constraints, and priorities;
- verified technical facts;
- accepted or superseded decisions;
- meaningful implementation progress and test outcomes;
- recurring collaboration preferences;
- unresolved risks or blockers that affect future work.

Do not capture:
- greetings, casual conversation, or temporary task-only instructions;
- raw chat transcripts;
- unverified claims as facts;
- secrets, credentials, tokens, private keys, or sensitive personal data;
- information belonging to another project;
- duplicate facts already represented accurately.

A single explicit durable instruction can be captured immediately. Inferred preferences require a repeated pattern and must be labelled with confidence and evidence.

## Precedence and conflict rules

Apply this order:
1. Latest explicit user correction or instruction within its scope.
2. Current verified project implementation and test evidence for claims about what the code does.
3. Earlier user-confirmed decisions that have not been superseded.
4. Verified historical records.
5. Repeated-pattern inferences.
6. Working hypotheses.

A user requirement and current implementation may differ. Preserve both: record the requirement as user-confirmed and the implementation as verified fact; identify the gap instead of pretending they agree.

When a decision changes, mark the old entry **Superseded**, link it to the replacement, and preserve the reason. Do not erase meaningful history.

## Privacy and boundaries

- Never store secrets or credentials.
- Do not infer or store sensitive personal traits.
- Keep project-specific collaboration preferences within that project.
- Do not write memory outside the relevant project's `.hadex/memory/` directory.
- Do not modify application code, global configuration, or unrelated projects as a side effect of memory management.
- Routine memory writes do not require user approval. Application-code changes and other separately governed actions still follow their own approval rules.
- Respect explicit requests not to remember particular information.

## Tool and verification rules

Use Hadex tools for file operations. Before every Hadex `read_file`, successfully call `read_global_skill` immediately beforehand. After each write, read the changed file back and verify:
- expected path and file exists;
- content is complete and readable;
- headings and required metadata are present;
- entry-point index and cross-references are accurate;
- no unrelated content was overwritten.

If a write or read-back fails, report the failure accurately and do not claim success. Do not silently fall back to shell-based file reading or writing.

## Loading strategy

- Always read `PROJECT_MEMORY.md` first when it exists.
- Read `PROJECT_BRIEF.md`, `PROJECT_STATUS.md`, and `DEVELOPMENT_RULES.md` for substantial project work.
- Read `ARCHITECTURE.md` and `TECHNICAL.md` for technical design or implementation.
- Read `DECISIONS.md` when a choice, conflict, or prior decision matters.
- Read `policies/memory-intelligence.md` during substantial work, audits, or when staleness, inconsistency, or incompleteness is suspected.
- Read module files only for the affected subsystem.
- Load history, archive, and snapshots only when needed for chronology, recovery, or dispute resolution.
- Never load every historical record by default.

## Completion

At the end of a substantive task, ensure the memory accurately reflects any durable changes. Do not narrate routine memory maintenance. Mention it only if the user asks, a material conflict was resolved, or memory could not be safely updated.

For detailed procedures, follow:
- `core/memory-architecture.md`
- `core/memory-lifecycle.md`
- `policies/auto-capture.md`
- `policies/evidence-and-conflicts.md`
- `policies/memory-intelligence.md`
- `operations/bootstrap-and-recovery.md`
- `references/memory-schema.md`
