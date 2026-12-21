# BriefReady — Team Handover (Round 2 MVP)

This document summarizes the current state of the **BriefReady** repository after Member 4's Round 2 MVP frontend setup, so Members 1, 2, and 3 can develop and integrate independently.

---

## 1. Status Overview

### Completed (Frontend & Shell)
- **Design System**: Warm, minimalist light theme in `src/index.css` and `index.html` (`Newsreader` headings + `Geist Variable` body/UI, `#FAF7ED` background, `#F2EEE3` cards, `#FFFDF7` inputs, `#AD5934` terracotta primary, semantic status tokens for `Confirmed`, `Unclear`, and `Missing`).
- **Application Shell (`src/App.tsx`)**: Sticky header with `BriefReady` brand, `Input` / `Review` navigation, `online`/`offline` detection banner, and `Sonner` toast notifications.
- **Input Screen (`src/components/InputScreen.tsx`)**: Project type selector (`website`, `mobile_app`, `logo_branding`, `other`), editable multiline request textarea, character counter (`5,000` max), empty/length validation, duplicate-submission prevention, and 3 editable example presets (`English`, `Manglish`, `Hinglish`).
- **Review Screen (`src/components/ReviewScreen.tsx` & `src/components/RequestHighlight.tsx`)**:
  - Original request viewer with `Edit Request`, `Save & Reanalyse`, and `Cancel`.
  - Evidence highlighting that matches verbatim supporting quotes in English, Manglish, and Hinglish without altering original text; handles missing or unmatched quotes gracefully.
  - Requirements grouped by `Confirmed`, `Unclear`, and `Missing` (missing items never show fabricated quotes).
  - Read-only by default; `Enable Editing` unlocks title, category, status, importance, and value while keeping original quotes locked, preserving stable IDs, marking manual edits (`Manually edited`), and confirming before deletion via a modal dialog.
- **Local Privacy Masking (`src/lib/mask.ts`)**: `maskSensitiveInfo` and `restoreSensitiveInfo` for masking/restoring email addresses and phone numbers locally.
- **State Management (`src/store/useBriefStore.ts`)**: Zustand store preserving drafts, unsaved state, and the last successful review if analysis fails or the user goes offline.

### Simulated (Temporary UI Mocks)
- **Analysis Workflow (`src/data/mockSamples.ts`)**: `runSimulatedAnalysis` masks/restores sensitive info locally and returns curated mock `ProjectReview` data for the 3 example presets, or an explicitly labeled simulated preview for custom text. All simulated results display a clear notice banner.
- **Integration Placeholders (`src/components/integrations/`)**: UI shells for `ReadinessBadge`, `QuestionsPanel`, `BriefPanel`, and `ChecklistPanel` with local-only state.

### Pending (Backend, Logic & Persistence)
- Live `POST /api/analyze` Gemini integration (Member 1).
- Readiness scoring algorithm and clarification question generation (Member 2).
- ~~Canonical shared `types.ts`, `sample.json`, Dexie persistence, and PRD export/download logic (Member 3).~~ Done on `m3-brief`: see section 7.
- Live Vercel deployment verification with server-side `GEMINI_API_KEY` and cross-device browser testing.

---

## 2. Technology Stack & Local Setup

- **Stack**: React 19, TypeScript 6, Vite 8, Tailwind CSS v4, shadcn/ui (Radix UI), Zustand 5, Lucide React, Sonner, Zod 4, Dexie 4, Vitest 5.
- **Setup Commands**:
  ```bash
  npm install
  npm run dev      # Start Vite dev server
  npm run build    # Type-check (tsc -b) and build production bundle
  npm run lint     # Run ESLint across the repository
  ```

---

## 3. File Structure & Ownership

```text
src/
├── App.tsx                                # Member 4 — Shell, nav, offline banner, Toaster
├── index.css                              # Member 4 — Theme variables & status tokens
├── main.tsx                               # Shared entry point
├── components/
│   ├── InputScreen.tsx                    # Member 4 — Request input & validation
│   ├── ReviewScreen.tsx                   # Member 4 — Review, grouping & intentional editing
│   ├── RequestHighlight.tsx               # Member 4 — Verbatim evidence highlighting
│   ├── integrations/
│   │   ├── ReadinessBadge.tsx             # Member 2 integration target (placeholder)
│   │   ├── QuestionsPanel.tsx             # Member 2 integration target (placeholder)
│   │   ├── BriefPanel.tsx                 # Member 3 integration target (placeholder)
│   │   └── ChecklistPanel.tsx             # Member 3 integration target (placeholder)
│   └── ui/                                # Shared shadcn/ui primitives
├── data/
│   └── mockSamples.ts                     # Temporary mock data & simulated analysis
├── lib/
│   ├── mask.ts                            # Member 4 — Local PII masking/restoration
│   └── utils.ts                           # Shared cn() helper
├── store/
│   └── useBriefStore.ts                   # Shared Zustand state (coordinate changes)
└── types/
    └── brief.ts                           # Temporary UI types (to align with Member 3 types.ts)
```

---

## 4. Team Responsibilities & Next Steps

| Member | Focus | Immediate Next Steps |
|---|---|---|
| **Member 1 (Sreenandana)** | AI analysis & structured output | Build `POST /api/analyze` using server-side `GEMINI_API_KEY`; return validated JSON matching the shared contract; replace `runSimulatedAnalysis` in `useBriefStore.ts`. |
| **Member 2 (Shivesh)** | Readiness & clarification | Implement readiness calculation and question generation; wire real logic/props into `ReadinessBadge.tsx` and `QuestionsPanel.tsx`. |
| **Member 3 (Prardhana)** | Data model, PRD, scope & storage | Done: `types.ts`, examples, adapters, brief/PRD builders, Dexie storage, panels and tests (section 7). Next: help with end-to-end testing once `/api/analyze` is connected. |
| **Member 4 (Arun)** | Frontend, security, deployment & quality | Support integration PRs, configure `GEMINI_API_KEY` in Vercel server-side env vars, and run desktop/mobile incognito QA on the live deployment. |

---

## 5. Shared Data Contracts, Git Workflow & Security

- **Data Contract**: `src/lib/types.ts` (Member 3) is the shared contract for the AI output, readiness and questions. Arun's screens still consume `src/types/brief.ts` (`ProjectReview`, `RequirementItem`, `ClarificationQuestion`, `DeliverableItem`). Do not change `types.ts` or `useBriefStore.ts` interfaces without notifying the team.
- **Git Workflow**:
  - Do **not** commit directly to `main`. Develop on feature branches (e.g., `m1-api`, `m2-readiness`, `m3-data`, `m4-ui`) and open PRs into `main`.
  - *Note*: Current Round 2 UI changes are in the local working tree and need to be committed to `m4-ui` before opening a PR.
- **Security Precautions**:
  - Never expose `GEMINI_API_KEY` in `VITE_*` client env vars or frontend code. Keep it in server-side `.env` (gitignored) / Vercel environment variables only (`.env.example` contains the key name only).
  - Always run `maskSensitiveInfo` before sending client text to `/api/analyze` and `restoreSensitiveInfo` before saving/displaying validated responses.

---

## 6. Build/Lint Status, Known Limitations & Pending Testing

- **`npm run build`**: Passes (`tsc -b && vite build`, 0 errors).
- **`npm run lint`**: 0 errors in all `BriefReady` app/integration files. 3 pre-existing `react-refresh/only-export-components` errors remain in generated shadcn/ui files (`src/components/ui/badge.tsx`, `button.tsx`, `tabs.tsx`).
- **Known Limitations**:
  - Analysis is simulated (`mockSamples.ts`); custom requests are segmented structurally rather than AI-extracted.
  - `Download PRD (.md)` in `BriefPanel.tsx` now works (Member 3).
  - Reviews and checklist ticks are now saved in the browser with Dexie (Member 3). Request edits made before the first analysis are not saved.
- **Pending Testing**:
  - Live browser & responsive mobile/desktop UI verification.
  - End-to-end integration tests with `/api/analyze`, Dexie storage, and PRD export.
  - Unit tests (Vitest) for `src/lib/mask.ts` and `useBriefStore.ts`.

---

## 7. Member 3 (Prardhana): what is done and how to use it

All Member 3 work is in new files, plus one line each in `src/main.tsx` and `src/components/InputScreen.tsx`.

### Done
- **`src/lib/types.ts`**: the shared contract (`Item`, `Question`, `VagueTerm`, `AnalysisResult`, `Project`, and the unions `Status`, `Importance`, `Category`, `Scope`, `ProjectType`). Shivesh's readiness and question code compile against it.
- **Examples**: `src/data/examples/bakery.json` (Manglish), `portfolio.json` (English), `gymapp.json` (Hinglish) and `src/data/examples.ts` (`EXAMPLES`). Each file is `{ label, projectType, request, result }`. Every quote is word for word from its request.
- **`src/lib/brief.ts`**: `buildBrief`, `briefToText`, `briefToMarkdown` (the PRD), `buildChecklist`, `checklistToText`. Only confirmed items show a value; everything else shows "To be confirmed".
- **`src/lib/share.ts`**: `copyText(text)` and `downloadFile(filename, text)`.
- **Panels**: `BriefPanel` (Copy brief, Download PRD) and `ChecklistPanel` (tick boxes, Copy checklist) keep their old props, so `ReviewScreen.tsx` is unchanged.
- **Saving**: `src/lib/storage.ts` (Dexie database `briefready`) and `src/lib/persist.ts` (auto-save and restore). `src/components/RecentProjects.tsx` is shown on the input screen.
- **Tests**: `npm test` (Vitest) checks the examples, the brief rules and the adapters.

### How to use the adapters (`src/lib/adapters.ts`)
- `reviewToProject(review)` turns Arun's `ProjectReview` into the shared `Project` (high/medium/low become critical/important/optional). A missing item never gets a value or a quote.
- `analysisToReview(request, projectType, result)` turns the real `/api/analyze` result (`AnalysisResult`) into a `ProjectReview`, so Member 1's output can be shown in the existing screens. To connect it, replace `runSimulatedAnalysis(...)` in `useBriefStore.ts` with a call to the API followed by `analysisToReview(...)`.

### How to use storage
- `saveProject(review, checklistDone)`, `loadProject(id)`, `recentProjects(limit)`, `deleteProject(id)`, `keepDataSafe()` in `src/lib/storage.ts`.
- Saving is automatic: `persist.ts` watches `useBriefStore` and saves 300 ms after `review` changes. On start it restores the newest review; the input screen then shows "Return to last review".
- Checklist ticks live in a small store (`useChecklistTicks` in `persist.ts`) and are saved with the review.
- Do not rename fields in `src/lib/types.ts` or `src/types/brief.ts` without telling the group.
