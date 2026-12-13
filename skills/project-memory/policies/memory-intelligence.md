# Memory Intelligence and Quality Control

## Purpose

Memory Intelligence keeps the project memory useful, current, coherent, and appropriately small. It detects stale claims, missing context, duplicate records, contradictions, weak evidence, and misplaced information.

This is a GPT reasoning workflow, not a separate search engine or background service.

## Review dimensions

During substantial project work, assess relevant memory using these dimensions:

1. **Accuracy:** Is the statement supported by its cited source or current evidence?
2. **Freshness:** Could paths, versions, architecture, status, or test results have changed?
3. **Completeness:** Is a key constraint, rationale, dependency, or unresolved question missing?
4. **Consistency:** Does the statement conflict with a newer instruction, decision, or verified implementation?
5. **Traceability:** Can GPT identify where the information came from and whether it was confirmed?
6. **Relevance:** Will the information materially help future project work?
7. **Duplication:** Is the same fact already recorded in a more authoritative location?
8. **Privacy:** Does the entry contain secrets or sensitive personal information that must not be retained?

## Memory health labels

Use simple qualitative labels rather than pretending to have precise automated scores:

- **Healthy:** current, supported, consistent, and easy to navigate.
- **Needs review:** potentially stale, incomplete, or weakly sourced.
- **Conflicted:** two or more material claims disagree.
- **Unverified:** plausible but not confirmed.
- **Retired:** no longer active but preserved for history.

Do not assign numeric scores unless the user explicitly asks for a measurable scoring model and the criteria are defined.

## Staleness detection

Re-check entries when:
- a referenced path is missing or moved;
- dependency versions or framework details may have changed;
- the user reports behavior that contradicts memory;
- a code change affects a remembered architecture statement;
- a test result is old and the relevant implementation has changed;
- a project phase or priority has moved on.

Mark a stale claim as Needs review until re-verified. Do not delete it simply because it is old.

## Completeness checks

For substantial projects, check whether the memory captures:
- purpose and scope;
- architecture and major boundaries;
- key technical stack and entry points;
- user-confirmed requirements and constraints;
- important decisions and rationale;
- current status, blockers, and next priorities;
- known risks and open questions.

Do not invent missing information. Add an Open question or leave the section explicitly unknown.

## Conflict detection

Compare new information with:
- current explicit user instructions;
- current inspected code and configuration;
- recent verified test output;
- active decisions;
- prior memory notes.

When a conflict is found:
1. classify the conflicting statements;
2. determine whether one is a requirement and the other implementation;
3. apply the precedence rules;
4. preserve replaced decisions as superseded;
5. update current status and entry-point links;
6. ask the user only if ambiguity materially blocks safe progress.

## Relevance and pruning

- Keep only information that improves future decisions or prevents repeated work.
- Move obsolete but historically meaningful entries to archive.
- Remove only accidental duplicates after confirming the authoritative copy remains.
- Never prune a user-confirmed requirement merely because it is not implemented yet.
- Preserve the reason for important rejected or superseded decisions.

## Output discipline

Memory quality review should not become a user-facing report on every turn. Report only material conflicts, unverified blockers, failed updates, or a requested memory audit.
