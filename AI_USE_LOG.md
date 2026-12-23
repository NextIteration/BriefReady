# AI use log (integration branch)

Honest record of how AI tools were used when joining the four members' work. Claude wrote the integration code and ran many of the checks itself. The team chose what to build, ran the app and the git steps, and owns the final code.

- The product itself calls Google Gemini through `api/analyze.ts` to read client requests.
- Claude (Anthropic) was used as a coding assistant on `integration-final` to:
  - merge `m3-brief` and check that the build and tests pass
  - connect the screen to `/api/analyze` with masking, clear errors and a labelled saved-example fallback
  - plug Shivesh's readiness and question panels into Arun's review screen
  - add Save & Review, conflict flags, follow-ups, vague-word display, PDF export (browser print), Proof Pack and backup/restore
  - write tests, this README and the deploy notes
- Checks run after each step: `npm run build`, `npm test`; at the end `npm run lint` (3 old shadcn warnings remain) and a browser test with a mocked AI server.
- Not tested by the assistant: a real Gemini call and the live Vercel site. The team must test those.
- On `ui-polish`, Claude designed two layout options and built the one the team chose: collapsible Review sections, new fonts and button colours. It also rewrote the client questions in plain language, in the Gemini prompt and in the saved examples, and made the checklist follow requirement edits. Masking and storage did not change.

## Round 2 improvements (`round2-improvements`)

- Claude wrote the AI answer quality eval (`npm run eval`, `scripts/`) with its tests, including turning `expectedNotes` into checkable points. The checks are approximate.
- Claude ran the eval on the live site, wrote `eval-report.md` and added notes from reading the answers.
- After the team agreed, Claude edited `SYSTEM_PROMPT` (missing-item checklist, no made-up prices, vague dates, splitting, clearer questions).
- Claude added the promise line, the static before/after example (`BeforeAfterExample.tsx`) and clearer example buttons on the first screen.
- Claude added the progress steps shown while the AI works (`AnalysisProgress.tsx`, `progressSteps.ts`) with tests, and checked the screens in headless Chrome with a fake AI reply.
- Claude ran the eval again after the change, compared before and after, and fixed four false alarms in the checks.
- After the team agreed, Claude adjusted the prompt again: whole quotes only, the main deliverable is always listed, fewer extra questions, unsettled choices are unclear.
- From the team's findings list, Claude added direct PDF download, removed the vague words box and the project type dropdown, and added backup Gemini models.
