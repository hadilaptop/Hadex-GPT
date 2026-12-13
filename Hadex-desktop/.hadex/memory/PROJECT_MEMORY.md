# Hadex Desktop Project Memory

## Project identity
Hadex Desktop is an Electron desktop wrapper for the official ChatGPT website. Project root: `E:\\hadex-gpt\\Hadex\\Hadex-gpt\\Hadex-desktop`.

## Reading order
1. `PROJECT_BRIEF.md`
2. `ARCHITECTURE.md`
3. `DEVELOPMENT_RULES.md`
4. `DECISIONS.md`
5. `PROJECT_STATUS.md`

## Evidence rules
Keep user requirements, verified implementation facts, hypotheses, and unresolved questions distinct. Verify implementation facts against current source. Never store secrets.

## Current focus
Stabilize synchronization of ChatGPT theme, tab strip theme, and Windows native caption. See `.hadex/PROJECT_TRACKER.md` for issue evidence and test history.

## Collaboration requirements
- User expects diagnosis before code changes and explicit approval before application-code edits.
- Preserve existing UI geometry and unrelated tab/login/zoom behavior unless explicitly approved otherwise.
- Do not claim runtime success from static inspection or syntax checks alone.
