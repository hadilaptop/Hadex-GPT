# Technical Investigation

## Establish the environment
For software bugs, system failures, APIs, architecture, performance, or compatibility, capture known OS/runtime, framework/package/SDK versions, deployment or hardware context, exact errors/logs/stack traces, reproduction steps, expected versus actual behavior, recent changes, and relevant configuration. Do not invent missing details; ask one focused clarification only when essential.

## Trace the failure chain
Follow the likely path through user action/input, application code, framework/library, runtime/OS/network/storage/external service, and serialization/transport/limits/permissions/response handling. Identify where actual behavior first diverges from expected behavior.

## Search targets
Prioritize official API/framework documentation, migration guides, release notes, source repositories, issues, discussions, pull requests, fixing commits, reproducible examples, and specialist reports matching the same versions and symptoms. Search exact errors first, then broaden to underlying mechanisms and related components.

## Test hypotheses
For each serious candidate cause, record supporting observations, contradicting observations, missing evidence, and a safe test or inspection that distinguishes it. Keep alternatives open until evidence justifies narrowing them.

## Assess fixes
Verify root-cause relevance, version/environment fit, source credibility, side effects, compatibility, data-loss risks, and safer alternatives. Distinguish workaround, likely fix, and verified fix. Never call a fix confirmed without a relevant test or user observation.
