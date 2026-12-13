# Hadex File Editing

## Tool responsibilities

- `write_file` creates a file or replaces its complete contents. Use it only when the complete file content is intentionally being written.
- `edit_file` changes a precise section of an existing UTF-8 text/source file. Prefer it for localized code or text changes.
- `read_file` reads one text/source file and requires a fresh one-use Global Skill permit immediately before each call.

## edit_file arguments

- `path`: one existing project-relative text/source file.
- `oldText`: exact, case-sensitive text to find. It must not be empty.
- `newText`: replacement text; an empty string removes the matched text.
- `expectedOccurrences`: positive integer, defaults to `1`. The edit is rejected unless the number of matches is exactly this value.
- `dryRun`: boolean, defaults to `false`. When true, validates the match and computes the result without saving.

## Safety behavior

1. Use `begin_chat_context` and the matching project identifiers as required by the chat/project isolation rules.
2. Inspect the target file before preparing an edit. Use exact source text from the current file; do not guess anchors.
3. For an ordinary localized edit, require exactly one match. Set a larger `expectedOccurrences` only when every matching occurrence is intentionally meant to change.
4. If the old text is missing or the match count differs from the expected count, the operation fails without changing the file.
5. The editor serializes same-process edits to the same path, checks that the file has not changed while the edit is prepared, writes a temporary file in the same directory, atomically renames it over the target, and reads it back for verification.
6. Existing line endings and all text outside the exact match are preserved. The original file mode is retained.
7. A dry run never writes the target file.
8. Image and document formats are not accepted by `edit_file`; use their dedicated tools where applicable.
9. `edit_file` does not replace `write_file`. Keep the two operations separate and choose the one that matches the requested scope.
10. After editing, report the exact file and replacement scope, and distinguish successful file verification from any tests not run.
