# Development Rules

- Inspect the affected source and event flow before proposing a fix.
- Obtain explicit user approval before changing application code.
- Keep fixes narrowly scoped; avoid unrelated refactors.
- Preserve existing tab strip dimensions, tab behavior, login session, and zoom behavior.
- Run relevant non-destructive syntax/build checks where available.
- Distinguish static verification from Windows runtime verification.
- Record meaningful findings, changes, failures, and tests in `.hadex/PROJECT_TRACKER.md`.
