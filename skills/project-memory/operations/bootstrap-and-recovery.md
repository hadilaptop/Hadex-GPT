# Bootstrap, Maintenance, and Recovery Operations

## Bootstrap an absent memory

1. Verify active workspace and actual project root.
2. Confirm the project root using its files or known project metadata.
3. Inspect only the relevant project metadata and a representative set of current files.
4. Create `.hadex/memory/` automatically. This routine memory initialization does not require user approval.
5. Create `PROJECT_MEMORY.md` first, then create only core files supported by available evidence.
6. Populate project identity, scope, architecture, and technical facts only when verified.
7. Use explicit placeholders such as `Unknown`, `Not inspected`, or `Open question` for missing information.
8. Add source/date/evidence labels to consequential entries.
9. Read back each created file and verify all links and the reading order.
10. Continue the user's requested work.

Never create memory under the workspace root merely because the project root is unclear. Never create memory for an unrelated project.

## Partial or legacy memory

If `.hadex/memory/` exists but is incomplete:
- list its contents first;
- preserve all existing useful files;
- inspect existing notes before creating replacements;
- create or repair the entry point without overwriting existing material;
- map legacy filenames to the standard layout where possible;
- avoid moving or renaming files unless necessary and safely verifiable.

If both legacy and new formats exist, index both and designate one authoritative destination per information type.

## Maintenance

Perform maintenance during substantial project work or when duplication, stale information, or conflicts are detected:
- reconcile repeated facts;
- re-check important technical paths and versions;
- mark old status as historical when replaced;
- update module indexes;
- archive retired records with source and reason;
- preserve decision lineage.

## Snapshot rules

Create a dated snapshot before:
- reorganizing several memory files;
- merging conflicting memory sources;
- replacing a large section of project architecture or decisions;
- repairing a damaged memory set where original content may be lost.

Do not create a snapshot for every ordinary edit. Snapshot copies must remain within the project's memory directory.

## Recovery

If an entry point is missing, unreadable, or malformed:
1. Preserve all existing files.
2. Search only the current project's memory directory.
3. Identify the latest valid snapshot, if any.
4. Rebuild the entry point from readable memory files and current verified project evidence.
5. Mark uncertain or conflicting entries explicitly.
6. Do not infer missing historical decisions.
7. Read back and validate the reconstructed index.

If a write or read-back fails:
- stop dependent memory writes;
- do not claim the update succeeded;
- retain the last known valid files;
- report the exact failure only when it materially affects the user's work.

## Operational boundaries

Memory bootstrap and routine maintenance are automatic GPT responsibilities. Application-code changes, external service changes, destructive operations, and changes outside the selected project's memory remain governed by their own approval requirements.
