# Memory Architecture

## Design principles

1. **Project isolation:** each project owns one `.hadex/memory/` namespace. Never merge unrelated project contexts.
2. **Single entry point:** `PROJECT_MEMORY.md` is the index and navigation contract, not a dumping ground.
3. **Layered detail:** brief and status first; technical, decision, module, and historical detail on demand.
4. **Evidence-aware:** every durable claim has a class, source, and date where practical.
5. **Small updates:** change only the file and section affected by new information.
6. **Traceable evolution:** supersede rather than erase meaningful decisions.
7. **Recoverability:** keep concise snapshots before large restructuring and preserve retired records in archive.
8. **No false automation claims:** GPT performs this workflow during turns; it is not an always-running background service.

## Layers

### Layer 0 — Entry point
`PROJECT_MEMORY.md` contains:
- project identifier and resolved project root;
- last reviewed/updated date;
- precedence rules;
- required reading order;
- links to active memory files;
- module index;
- short current-state summary;
- pointers to open questions and archived history.

Keep it concise enough to scan quickly.

### Layer 1 — Core context
- `PROJECT_BRIEF.md`: purpose, goals, scope, constraints.
- `USER_PROFILE.md`: stable project collaboration preferences.
- `PROJECT_STATUS.md`: current progress and next priorities.
- `DEVELOPMENT_RULES.md`: workflow rules.

### Layer 2 — Technical knowledge
- `ARCHITECTURE.md`: components, boundaries, flows, integration map.
- `TECHNICAL.md`: stack, versions, commands, paths, technical constraints.
- `modules/<module>.md`: detailed subsystem context when justified.

### Layer 3 — Decisions and history
- `DECISIONS.md`: active and superseded decisions.
- `history/`: concise dated change or milestone notes.
- `archive/`: retired documents and obsolete structures.

### Layer 4 — Recovery
- `snapshots/`: dated copies before high-impact restructuring, migrations, or conflict resolution.
- `recovery.md` procedure: rebuild index, compare sources, and restore only verified information.

## Entry point contract

The entry point must state:
1. Which files are authoritative for each information type.
2. Which files should be loaded for common work types.
3. The evidence labels and conflict precedence.
4. The active module index.
5. What is known, inferred, assumed, or unresolved.
6. How to treat stale or contradictory notes.

## Module creation threshold

Create a module-specific file only if at least one condition applies:
- subsystem has independent architecture or lifecycle;
- several durable decisions or constraints need focused retrieval;
- the module has separate APIs, data model, or integration boundaries;
- core files are becoming too large or difficult to navigate.

Do not split files merely to maximize file count.

## Growth and maintenance

- Keep primary files concise and actionable.
- Move detailed chronology to history when it obscures current state.
- Move retired content to archive only after preserving links and rationale.
- Do not duplicate the same fact in multiple files; link to its authoritative location.
- Refresh the entry point whenever files, priorities, modules, or precedence change.
