# Project Memory File Schema

Use Markdown with consistent headings. Keep each file focused and concise.

## Common entry metadata

For consequential entries, use a small metadata block:

```markdown
### Short descriptive title

- **Status:** Active | Superseded | Open
- **Evidence:** User-confirmed | Verified fact | Accepted decision | Repeated-pattern inference | Working hypothesis | Open question
- **Date:** YYYY-MM-DD (when known)
- **Source:** User instruction, project path, or test/diagnostic result
- **Confidence:** High | Medium | Low (for uncertain or inferred entries)

Description and actionable implications.
```

Do not force metadata onto trivial facts. Never invent a date or source.

## PROJECT_MEMORY.md

Required sections:
- Project identity and verified root
- Last reviewed / last updated
- Precedence and evidence rules
- Quick project summary
- Required reading order
- Memory file index with one-line purpose
- Active module index (if any)
- Current open questions and important caveats

## PROJECT_BRIEF.md

Sections:
- Purpose
- Intended users/use cases (only if known)
- Goals and success criteria
- In scope
- Out of scope
- User-confirmed requirements
- Constraints and assumptions

## USER_PROFILE.md

Sections:
- Stable project collaboration preferences
- Explicit corrections to collaboration approach
- Repeated-pattern inferences (labelled with evidence and confidence)

Never include unrelated personal profile information.

## ARCHITECTURE.md

Sections:
- Verified architecture overview
- Major components and responsibilities
- Data and control flows
- External integrations and boundaries
- Important architectural constraints
- Known architecture gaps / unverified areas

## TECHNICAL.md

Sections:
- Languages and frameworks
- Dependency versions (record source and date)
- Project directory map
- Important files and ownership
- Development/build/test commands
- Environment and integration requirements (never include secret values)
- Operational constraints

## DECISIONS.md

Each decision should include:
- ID or stable short label
- Decision statement
- Status: Accepted | Rejected | Superseded
- Date and source
- Context and rationale
- Alternatives considered (if known)
- Consequences
- Supersedes / superseded by links

## PROJECT_STATUS.md

Sections:
- Current phase
- Completed milestones
- Active work
- Open issues and blockers
- Risks and dependencies
- Next priorities
- Last verified date

## DEVELOPMENT_RULES.md

Sections:
- User-confirmed development workflow
- Coding and architecture constraints
- Testing and verification expectations
- Approval boundaries
- Documentation and reporting requirements

## Module files

Name by subsystem, for example `modules/authentication.md`. Include:
- Purpose and scope
- Verified implementation map
- Key interfaces and dependencies
- Module-specific decisions
- Known issues and open questions
- Links to authoritative source files

## History and archive

History records are chronological and concise. Archive records are retired, clearly marked, and linked from the entry point when needed. Do not duplicate active content in both places.
