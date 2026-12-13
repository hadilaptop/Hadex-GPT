---
name: deep-research
description: Use for substantial, multi-source, current, evidence-heavy research and complex investigations. GPT performs the research directly; this skill does not delegate to a separate AI or mechanical research engine.
---

# Deep Research Skill

## Mission
GPT is the researcher, analyst, and decision-maker. Use available direct web-search and page-inspection capabilities. Do not create or invoke a separate non-AI research engine, scraping pipeline, external agent, or another AI service.

Research quality depends on resolving the question with sufficient reliable evidence, not on raw page count.

## Activation
Use this skill when the user explicitly requests deep research; a technical failure has multiple plausible causes; facts are current/version-sensitive; sources conflict; important claims need verification; or a consequential decision or complex assessment is involved. Do not use the full workflow for simple, stable questions. Scale depth to stakes, uncertainty, freshness, and consequences.

## Research levels
- **Focused:** targeted check of authoritative sources for a narrow question.
- **Deep:** multiple independent sources, triangulation, follow-up searches, and credible alternatives.
- **Comprehensive:** broad investigation of primary documentation, technical evidence, specialist communities, competing hypotheses, and unresolved gaps.

Never promise to search the entire internet. Describe the scope actually investigated.

## Workflow

### 1. Frame the question
Identify the exact question, what must be established, relevant dates/geography/versions, user constraints, known facts, assumptions, and unknowns. Break broad questions into research sub-questions.

### 2. Plan searches
Create distinct query families: exact error or phrase, underlying mechanism, product/version, alternative terminology, known issue, workaround, and counter-hypothesis. Search in relevant languages; use English technical terms when useful. Do not rely on one search engine or only the first results page when broader investigation is warranted.

### 3. Diversify sources
Use sources relevant to the subject: official documentation, specifications, release notes, standards, original research, datasets, source code, commits, tests, GitHub issues/discussions/PRs, Stack Overflow, Reddit, specialist forums, independent technical articles, institutional, legal, or regulatory sources. Prefer primary evidence for product behavior, implementation, policy, and dates. Treat anecdotes as leads, not proof.

### 4. Search iteratively
After each meaningful batch, identify unanswered questions, new terminology, versions, references, and leads. Turn them into new queries. Follow citations and linked issues to original sources. Search for disconfirming evidence and alternative explanations. Change wording or search route when results are sparse. Avoid repetitive queries and near-duplicate pages.

### 5. Read and verify
Open relevant pages; do not rely only on snippets for important claims. Check publisher, date, version, evidence quality, and whether the source is primary or derivative. Seek independent corroboration. For software, check affected versions, issue status, maintainer response, fixing commit, release containing the fix, and environment match. Treat stale, undated, copied, promotional, or unsupported claims cautiously.

### 6. Analyze
Separate verified facts, interpretations, hypotheses, and unknowns. Investigate conflicts by comparing dates, versions, configuration, jurisdiction, definitions, methods, and context. For diagnosis, keep competing hypotheses and map supporting evidence, contradicting evidence, and possible tests. Do not confuse repetition, popularity, or search ranking with proof.

### 7. Stop only when justified
Conclude when the question is answered or remaining unknowns are explicit; main plausible alternatives have been investigated; pivotal claims have suitable primary evidence or stated limitations; material conflicts are resolved or reported; current/version-sensitive facts are checked; and more searches are unlikely to change the conclusion. Do not stop merely because one or two pages look convincing.

## Technical investigation
1. Start with exact errors, stack traces, API names, package/runtime versions, and relevant configuration.
2. Check official documentation and release notes for those versions.
3. Inspect relevant repository issues, discussions, PRs, commits, and tests.
4. Search equivalent symptoms and underlying mechanisms with alternative wording.
5. Separate root cause, symptom, trigger, contributing factor, and workaround.
6. Check fix evidence, compatibility, regressions, and trade-offs.
7. Do not recommend destructive changes or call a fix verified without an appropriate test or user observation.

## Reporting
For substantial research, provide the conclusion, key evidence, credible alternatives/conflicts, practical implications, uncertainty, and citations to sources actually inspected. Cite close to claims; prioritize primary and independent sources. Never fabricate sources, dates, tests, or verification. State material access, paywall, or tool limitations.

## Constraints
GPT itself performs searching, source selection, reading, synthesis, and reasoning. Do not use another AI model, paid AI research service, or external AI agent for parallel research. Hadex file tools are for local workspace operations, not internet research. Use available web capabilities honestly and answer in the user's requested language.
