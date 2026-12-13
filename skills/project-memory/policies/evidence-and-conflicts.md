# Evidence, Confidence, and Conflict Policy

## Evidence labels

Every consequential memory entry should be classifiable as one of:

- **User-confirmed:** explicit user statement, instruction, or correction.
- **Verified fact:** supported by current source files, configuration, or test output.
- **Accepted decision:** explicitly accepted project direction.
- **Repeated-pattern inference:** inferred from multiple consistent interactions; include confidence and examples.
- **Working hypothesis:** plausible but unverified explanation.
- **Open question:** unresolved item requiring evidence or user input.
- **Superseded:** historical item replaced by a newer decision or fact.

## Source and date

For consequential entries, record:
- date in ISO format where available;
- source (user instruction, file path, command/test result, or earlier decision record);
- evidence label;
- confidence only when the entry is inferred or uncertain.

Do not invent dates, test outcomes, file contents, or source references. If the exact date is unavailable, use an explicit unknown or omit it.

## Confidence

- High: explicit user confirmation or direct current-file/test evidence.
- Medium: multiple consistent signals, but no direct confirmation.
- Low: plausible interpretation with incomplete evidence.

Confidence is not a substitute for a source. Keep low-confidence items as hypotheses or open questions, not durable rules.

## Conflict resolution

1. Determine whether two entries truly conflict or describe requirement versus implementation.
2. For user preferences and requirements, the latest explicit instruction wins within its scope.
3. For current implementation claims, current inspected files and relevant test results outrank stale memory.
4. Preserve the earlier entry as superseded when a decision changes.
5. If evidence is ambiguous, record the conflict and ask one focused question only if it blocks safe progress.
6. Never silently overwrite or delete meaningful historical rationale.

## Requirement versus implementation

Maintain separate statements when:
- user wants behavior X;
- current code demonstrably does Y.

Record X as User-confirmed requirement and Y as Verified fact. Track the difference as an open issue or status item. Do not alter either statement to force consistency.

## Staleness

Treat file paths, versions, dependency lists, deployment details, API behavior, and test results as potentially stale. Re-verify them against the current workspace before implementation decisions.

## Privacy

Do not record secrets, authentication material, payment credentials, private keys, sensitive personal information, or speculative sensitive traits. If such content appears in a conversation, exclude it from project memory.
