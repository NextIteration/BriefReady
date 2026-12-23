# BriefReady

**Live app:** https://brief-ready-hacksmiths.vercel.app/

Freelancers get vague client requests ("bro ente bakery-kku oru website venam, simple aayirikkanam"). BriefReady turns one into a checked brief:

- every point is marked **Confirmed**, **Unclear** or **Missing**, with the client's **exact words** as proof
- a draft brief (PRD), a deliverables checklist, and polite **questions to send the client**
- works with English, Manglish and Hinglish
- rule: **guesses can become questions, never facts**. Unknown values show "To be confirmed".

## How to use it

1. Paste a client request (or press an example). The project type is read from the text; if it does not say, the app asks the client.
2. Press **Analyse Request**.
3. Review: click a requirement to highlight the client's words. Press **Enable Editing** to change anything.
4. Type the client's answers under the questions and press **Save & Review**. The review updates in one AI call. Anything that changed is flagged.
5. Copy the brief, download the PRD (.md), **Download PDF**, tick the checklist, or open the **Proof Pack**.
6. Your projects stay in this browser. Use **Back up** / **Restore from file** on the first screen to keep a copy.

## Tech

React 19, TypeScript, Vite, Tailwind + shadcn/ui, Zustand, Zod, Dexie (IndexedDB), Vitest. One Vercel serverless function (`api/analyze.ts`) calls Google Gemini.

| Part | Where |
|---|---|
| AI endpoint, prompt, quote verification | `api/analyze.ts`, `src/lib/prompt.ts`, `src/lib/verify.ts` |
| Shared data model | `src/lib/types.ts` (adapters to the UI shape: `src/lib/adapters.ts`) |
| Real call, masking, saved-example fallback | `src/lib/runAnalysis.ts`, `src/lib/mask.ts` |
| Readiness and client questions | `src/lib/readiness.ts`, `src/lib/questions.ts`, `src/components/*Panel.tsx` |
| Brief, PRD, checklist, Proof Pack, PDF | `src/lib/brief.ts`, `src/lib/exportDocs.ts` |
| Local storage and backup | `src/lib/storage.ts`, `src/lib/backup.ts` |

## Privacy and safety

- The Gemini key lives **only** in the server environment (`GEMINI_API_KEY`). It is never in browser code and never in a `VITE_` variable.
- Phone numbers and emails are masked in the browser before the text is sent, and put back afterwards.
- Every quote is checked word-for-word against the request. A point the AI cannot back up is dropped.
- Projects are stored on your device only.

## Run it

```bash
npm install
npm test          # unit tests
npm run build
npm run dev       # screens work; /api only exists on Vercel, so use "vercel dev" for live AI
```

For live AI, deploy to Vercel and add `GEMINI_API_KEY` (Production and Preview). Optional: `GEMINI_MODEL`, and `GEMINI_FALLBACK_MODELS` (comma-separated). If the main model is busy, the server tries `gemini-3.1-flash-lite`, then `gemini-3.6-flash`. Run `npm run check-models` to confirm all of them answer with your key. See `.env.example`.

Without the API (for example plain `npm run dev`, or a busy free-tier AI), the three built-in examples show a clearly labelled **saved example** result. Custom text then shows an error instead of invented results.

## Known limits

- Free-tier AI can be busy (rate limit). Wait a minute and retry.
- Save & Review adds the answers to the request text and re-analyses it. Matching old and new items uses titles, so a reworded item may not be flagged as a conflict.
- PDF pages are saved as images, so text in the PDF cannot be selected. Use the .md download for that.
- Data lives in one browser. Clearing site data deletes it, so use Back up.
- Requests are limited to 5,000 characters, including added answers.

## Team

CodeUnited India: Sreenandana S (AI backend), Shivesh Raja T (readiness and questions), Prardhana Anil (data model, brief/PRD, storage, tests), Arun M A (screens, security, deployment).
