# Automatic Capture Policy

## Review trigger

Review each substantive project turn and each meaningful project operation. Capture only durable information that changes the future understanding or safe continuation of the project.

## Eligible information

- User-confirmed goals, scope, requirements, constraints, and corrections.
- Verified architecture, implementation facts, dependencies, file paths, and test results.
- Accepted, rejected, or superseded decisions and their rationale.
- Meaningful milestones, blockers, risks, regressions, and next priorities.
- Stable project-specific collaboration preferences supported by explicit instruction or repeated evidence.

## Capture thresholds

- Explicit durable user instruction: eligible immediately.
- Verified technical fact: eligible after inspecting authoritative files or test output.
- Inference: requires repeated evidence; record confidence and evidence.
- Hypothesis: keep in a clearly labelled working-hypothesis or open-question section; never present as fact.
- Temporary instruction: do not retain unless it changes a durable project rule.

## Routing

| Information | Destination |
|---|---|
| Goal, scope, outcomes | PROJECT_BRIEF.md |
| Stable collaboration preferences | USER_PROFILE.md |
| Architecture and component boundaries | ARCHITECTURE.md |
| Stack, versions, commands, paths | TECHNICAL.md |
| Accepted/rejected decisions | DECISIONS.md |
| Progress, blockers, priorities | PROJECT_STATUS.md |
| Project-specific workflow rules | DEVELOPMENT_RULES.md |
| Subsystem-specific knowledge | modules/<module>.md |
| Dated milestones and chronology | history/ |

## Update procedure

1. Read the authoritative destination and relevant entry point.
2. Compare new information with existing entries.
3. Add, correct, or supersede only what changed.
4. Add date and source/evidence label for consequential entries.
5. Update cross-references and the entry-point index if necessary.
6. Update PROJECT_STATUS.md when meaningful progress or priority changed.
7. Read back every changed file and verify it.
8. If no durable information changed, do not write.

## Silent operation

Do not ask the user to approve routine memory creation or updates. Do not narrate ordinary bookkeeping. The user may explicitly correct or prohibit retention of specific information; obey that instruction.
