# Memory Lifecycle

## 1. Discover

- Resolve the active workspace from the runtime, then resolve the actual project root relevant to the request.
- Confirm the project root through its structure or known project files.
- Check only that project's `.hadex/memory/` directory.
- If the project root is ambiguous, do not create memory until it is resolved.

## 2. Bootstrap

If `.hadex/memory/PROJECT_MEMORY.md` is absent:
1. Create `.hadex/memory/` automatically within the verified project root.
2. Inspect project metadata and a small, relevant set of source/configuration files before recording technical facts.
3. Create the entry point and only the core files justified by available evidence.
4. Mark unavailable information as Unknown or Open question. Never fill gaps with guesses.
5. Record the bootstrap date and evidence sources.
6. Read back every created file and verify the index.
7. Continue the user's task; do not ask the user to perform memory administration.

If the directory exists but the entry point is missing, inspect its contents first. Preserve useful files, create a new entry point that indexes them, and do not overwrite existing notes.

## 3. Load

Always load the entry point first. Use its reading order and the request type to select relevant files. For substantial work, load the core context and current status. Load module-specific notes only for the affected module.

## 4. Capture

At the end of every substantive project turn:
- identify durable new information;
- classify its evidence level;
- choose its authoritative destination;
- compare with existing content;
- update only if the new information adds, corrects, or supersedes something;
- refresh status and index where applicable.

Do not create activity by rewriting unchanged files.

## 5. Validate

After each write:
- read the file back;
- confirm required content and headings;
- verify source/date labels where relevant;
- check cross-references and index;
- ensure no unrelated section was lost.

If multiple files are updated, validate each one. If a validation fails, stop dependent updates and report the failure.

## 6. Maintain

Periodically during substantial work, not on every trivial turn:
- detect duplicate facts;
- identify stale status and outdated paths/versions;
- find contradictions and unresolved assumptions;
- consolidate repeated notes;
- move long chronology into history;
- mark replaced decisions as superseded;
- update module index and entry point.

Do not assume a memory fact is current merely because it is stored. Verify implementation facts against current files and tests.

## 7. Archive and snapshots

Before major reorganization or conflict resolution:
- create a dated snapshot of the affected memory files;
- preserve source material and decision rationale;
- move retired records to archive only when they are no longer part of the active reading path;
- update links in the entry point.

Do not snapshot every small edit.

## 8. Recovery

If the entry point is corrupted or missing:
1. Inspect all existing memory files without deleting or overwriting them.
2. Identify the latest valid snapshot if one exists.
3. Reconstruct an index from verified current files.
4. Mark uncertain or conflicting content for review.
5. Read back and validate the reconstructed entry point.
6. Preserve original damaged content in archive if it may contain useful history.

If memory files conflict, follow the evidence and precedence rules. Do not silently choose a convenient version.

## 9. Completion and user communication

Routine memory operations are silent. Mention them only when the user asks, a material conflict affects the task, or an update could not be completed. Never claim background processing or updates made outside an active GPT turn.
