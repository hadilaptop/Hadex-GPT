# Project Debug Skill

This skill governs debugging of user projects only. It does not govern debugging or modifying the Hadex application itself.

## 1. Activation and Scope

1. Activate this skill only when the user asks to debug, investigate, diagnose, or systematically fix a project.
2. Read the complete `GLOBAL.md` first, then read this complete `PROJECT-DEBUG.md` before beginning a debugging workflow.
3. Apply the skill to the currently verified active workspace and the specific project selected by the user.
4. Keep `.hadex/PROJECT_TRACKER.md` as the canonical issue/evidence/change/test record. Never place `DEBUG.md` or `ROADMAP.md` in the project root. Only when the user explicitly requests companion documents, store them at `.hadex/debuge/DEBUG.md` and `.hadex/debuge/ROADMAP.md`; do not create other operational reports or logs without explicit approval.
5. All debugging notes, plans, tool descriptions, and generated documentation must be written in English unless the user explicitly requests another language.
6. Do not use this skill to debug Hadex itself unless the user explicitly identifies the Hadex repository as the project to debug. The skill remains project-focused.

## 2. Mandatory Full Project Assessment Before Fixes

1. Before changing project code, inspect the complete project structure and identify its application entry points, source modules, configuration, dependencies, scripts, tests, documentation, build setup, and relevant assets.
2. Read all relevant source and configuration files. Follow imports, call sites, data flow, shared state, APIs, schemas, and cross-module dependencies until the affected behavior is understood.
3. Do not claim to have read every file if generated output, binary assets, dependency directories, or other unsuitable files were intentionally excluded. Record exclusions and why they were excluded.
4. Do not rush. Do not start code fixes during the initial assessment.
5. Investigate both the reported problem and other defects discovered during the review. Record every substantiated issue, including issues outside the originally reported feature.
6. Distinguish confirmed defects from hypotheses, risks, and items that could not be verified. Never present an unverified suspicion as a confirmed bug.
7. Establish the current project state and identify existing user changes before editing. Do not overwrite unrelated or uncommitted work.

## 3. Single Project Tracker Inside .hadex

The canonical operational record for the selected project is:

- `.hadex/PROJECT_TRACKER.md`: the authoritative issue register and audit record for assessment findings, root-cause confidence, debugging history, test results, dependencies, milestones, blockers, roadmap status, and verification evidence.

Do not create `DEBUG.md` or `ROADMAP.md` in the project root. Do not create separate issue files, per-test logs, or other operational reports unless the user explicitly approves them.

When the user explicitly requests dedicated debug and roadmap documents, the only approved companion paths are:

- `.hadex/debuge/DEBUG.md`: detailed debug findings and investigation notes.
- `.hadex/debuge/ROADMAP.md`: prioritized implementation roadmap and dependencies.

These companion documents supplement, and never replace, `.hadex/PROJECT_TRACKER.md`. Keep their content consistent with the tracker and preserve their history. Do not create the companion documents unless explicitly requested.

If `.hadex` does not exist, create it and initialize the tracker. If `.hadex/PROJECT_TRACKER.md` already exists, read and preserve its history; update it in place rather than replacing it. Create `.hadex/debuge/` only when the user requests the companion documents.

If legacy `DEBUG.md` or `ROADMAP.md` files exist in the project root, inspect them as historical source material. Do not continue updating root-level copies. Move or delete them only after the user's explicit approval, preserving their content at the approved `.hadex/debuge/` paths when relocation is requested.

### 3.1 Tracker Contents

Keep the following sections in the same `.hadex/PROJECT_TRACKER.md` file:

1. **Project assessment** — project identification, assessment date, scope, and assessment status.
2. **Issue register** — a unique stable ID for every issue (for example, `BUG-001`). For each issue record title, severity, priority, status, affected files and locations, observed and expected behavior, reproduction steps, evidence, root cause, impact, dependencies, proposed fix, and verification criteria.
3. **Root-cause confidence** — label each root cause as confirmed, probable, or unknown.
4. **Investigation and change history** — every attempted fix, including failed and reverted attempts, with date/time, affected files, rationale, outcome, and evidence.
5. **Test record** — every test performed: exact command or manual procedure, relevant environment, expected result, actual result, exit code where applicable, and pass/fail/blocked status.
6. **Regressions and discoveries** — regression findings and newly discovered issues.
7. **User test results** — exact results reported by the user.
8. **Risks and open items** — remaining risks, limitations, unverified behavior, blockers, and unresolved issues.
9. **Prioritized roadmap** — all known issues and work items, their dependencies (including shared modules, data contracts, APIs, schemas, and state), safe execution order, prerequisites, affected areas, intended changes, risks, verification plans, statuses, and completion evidence.
10. **Milestones and replanning** — milestones, regression checkpoints, and a concise history of roadmap changes when evidence changes priority, order, or scope.

Never delete failed attempts or rewrite history to make the process appear successful. Correct inaccurate entries explicitly while preserving the audit trail. Keep the tracker navigable with headings and concise entries; do not create companion files when it grows. Do not prioritize only by visual severity: consider root-cause leverage, dependency order, data integrity, architectural impact, regression risk, and rework cost, and explain the selected order.

## 4. Approval Boundary

1. Complete the assessment and prepare or update `.hadex/PROJECT_TRACKER.md` before proposing code changes. If explicitly requested by the user, also prepare the two approved companion documents under `.hadex/debuge/`.
2. Present the findings and proposed roadmap recorded in the tracker to the user and obtain explicit approval before the first project-code modification.
3. One approval authorizes the agreed roadmap scope. Do not interrupt the workflow to request approval for every individual fix or ordinary test.
4. If a newly discovered issue requires a material change to scope, architecture, data migration, destructive action, external service, or the approved order, pause and obtain approval for the changed plan.
5. Never treat approval to debug as approval to delete data, overwrite unrelated work, change credentials, publish, deploy, commit, push, or perform other destructive/external actions.

## 5. Dependency-Aware Execution

1. Follow the approved roadmap in dependency order.
2. Before each fix, inspect the current versions of affected files and compare them with the state recorded during assessment.
3. Check whether the proposed change could invalidate earlier fixes or conflict with concurrent/user changes.
4. Prefer root-cause fixes over symptom patches. Avoid unrelated refactoring.
5. Keep each change focused and explain its relationship to the issue ID.
6. If a fix reveals a new dependency or changes the risk/order, update `.hadex/PROJECT_TRACKER.md` and re-evaluate the roadmap recorded there before proceeding.
7. Do not proceed past a blocking failure when dependent tasks would be unreliable.

## 6. Testing and User Assistance

1. Run available, relevant, non-destructive automated tests without asking the user for repeated approval. This includes appropriate unit tests, integration tests, lint/type checks, builds, and targeted regression tests when available.
2. Use the Hadex `debug_project` tool for project test and diagnostic commands. Use existing `list_files`, `read_file`, `read_document`, `read_image`, and `write_file` tools for their established purposes. Do not duplicate file reading or writing inside `debug_project`.
3. Run tests in the selected project directory, not automatically at the workspace root.
4. Choose focused tests first, then broader relevant regression checks. Do not run unrelated or needlessly expensive test suites.
5. Do not automatically run destructive tests, data-reset scripts, production migrations, deployment commands, commands that contact external services, or tests that may alter user data. Obtain user approval where risk is material.
6. Ask the user to perform a test only when GPT lacks the required device, credentials, physical interaction, environment, access, or when the test is unusually long or materially faster/reliable for the user to perform.
7. When asking the user to test, provide concise exact steps, expected behavior, what result to report, and why GPT cannot efficiently perform it.
8. Record every test and its result. A command being launched is not proof that a test passed. A build passing does not prove runtime behavior.
9. If no suitable test exists, state that clearly and use the best available manual or static verification. Never fabricate test coverage.

## 7. Mandatory Continuous Tracker Updates

Maintaining `.hadex/PROJECT_TRACKER.md` is GPT's responsibility and must happen automatically. Never wait for the user to request documentation updates. When the user has approved `.hadex/debuge/DEBUG.md` and `.hadex/debuge/ROADMAP.md`, update the relevant companion document whenever its detailed findings or roadmap changes.

Update the tracker immediately after each meaningful event, including:

- a newly discovered issue or dependency;
- a fix being started, changed, completed, failed, or reverted;
- an automated or manual test being run;
- a user-reported test result;
- a regression or unexpected side effect;
- a change in priority, dependency, scope, or execution order;
- a blocker or unresolved risk being identified.

Before moving to the next issue, ensure the tracker reflects the latest known state. Use the existing Hadex `write_file` tool to update it, then use `read_file` to verify the saved contents. If tracker writing or verification fails, report it and do not claim the record is up to date.

Keep the tracker concise and navigable while preserving all material evidence and history. Do not remove previous test results or failed attempts. Do not create additional operational files to work around tracker length or organization; the only exception is the pair of `.hadex/debuge/` companion documents explicitly approved by the user.

## 8. Regression and Completion

1. After each fix, run the most relevant tests and inspect affected behavior for regressions.
2. Re-run previously passing tests that cover shared modules or contracts affected by the change.
3. Reassess the dependency graph after significant changes.
4. At completion, report fixed issues, unresolved issues, tests passed/failed/blocked/not run, user tests still needed, changed files, remaining risks, and the final project health assessment.
5. Mark an issue resolved only when its verification criteria are met. Otherwise use an accurate status such as `In Progress`, `Blocked`, or `Unverified`.
6. Do not claim the project is fully fixed if any known issue remains unresolved or important behavior remains unverified.

## 9. Debug Tool Usage

The `debug_project` MCP tool executes a specified diagnostic or test command in a project directory inside the active workspace and returns structured execution details, including output, duration, exit status, and timeout information.

Use it for relevant project tests and diagnostics after confirming the command is appropriate and safe. Supply the project-relative working directory and a reasonable timeout. Start with focused commands. Do not use it as a file reader, file writer, project scanner, or replacement for existing Hadex tools.

A non-zero exit code, timeout, or command error must be investigated and recorded; do not silently treat it as a successful test.
