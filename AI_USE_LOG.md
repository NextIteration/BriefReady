# AI use log (integration branch)

Honest record of how AI tools were used when joining the four members' work. A person ran every command, reviewed the result, and owns the final code.

- The product itself calls Google Gemini through `api/analyze.ts` to read client requests.
- Claude (Anthropic) was used as a coding assistant on `integration-final` to:
  - merge `m3-brief` and check that the build and tests pass
  - connect the screen to `/api/analyze` with masking, clear errors and a labelled saved-example fallback
  - plug Shivesh's readiness and question panels into Arun's review screen
  - add Save & Review, conflict flags, follow-ups, vague-word display, PDF export (browser print), Proof Pack and backup/restore
  - write tests, this README and the deploy notes
- Checks run after each step: `npm run build`, `npm test`; at the end `npm run lint` (3 old shadcn warnings remain) and a browser test with a mocked AI server.
- Not tested by the assistant: a real Gemini call and the live Vercel site. The team must test those.
