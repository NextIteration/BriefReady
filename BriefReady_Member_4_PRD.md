# BriefReady — Member 4 PRD

**Owner:** Arun M. A. — Member 4  
**Role:** Frontend, Security, Deployment and Quality  
**Target:** Round 2 MVP  
**Repository:** https://github.com/NextIteration/BriefReady

## 1. Objective

Build the responsive application shell and user workflow that integrates the AI analysis, readiness and clarification, and PRD/checklist modules developed by the other members. Users should be able to paste a client request, analyse it, inspect evidence, intentionally edit the result and copy the output without assistance.

## 2. Technology stack

- React + TypeScript + Vite
- Tailwind CSS + shadcn/ui
- Zustand — shared application state
- Lucide React — icons
- Sonner — notifications
- Vercel — deployment
- GitHub — version control

## 3. Functional requirements

### 3.1 Application shell

- Provide consistent navigation and transitions between input and review screens.
- Use a clean, minimal and professional layout that works on desktop and mobile.
- Integrate the components owned by Members 2 and 3.
- Develop against the agreed `types.ts` and `sample.json` until the real API is ready.

### 3.2 Input screen

- Editable multiline textbox for the client's request.
- Project type selector: Website, Mobile application, Logo/branding, Other.
- Three example request buttons using Member 3's example data: English website, Manglish bakery and Hinglish app.
- Analyse button connected to Member 1's `POST /api/analyze`.
- Loading indicator; prevent duplicate submissions while processing.
- Validate empty and excessively long input.
- Preserve entered text if analysis fails.

### 3.3 Review screen

Display:

- Original client request at the top, with Edit Request and Save & Reanalyse.
- Confirmed, Unclear and Missing requirements, with status labels in words.
- Importance labels and supporting quotations.
- ReadinessBadge and QuestionsPanel (Member 2).
- BriefPanel and ChecklistPanel (Member 3).

The screen should reflect the shared saved project state. The original request and subsequent evidence remain traceable.

### 3.4 Evidence highlighting

- Clicking a requirement highlights its supporting quote in the original request or applicable source.
- Preserve the original wording, including Manglish and Hinglish.
- Visually distinguish the selected evidence.
- Missing requirements must not show fabricated quotations.
- Use validated source text and offsets where available; handle absent or ambiguous matches safely.

### 3.5 Intentional editing

- Results are read-only by default.
- Enable Editing unlocks editable requirement details and applicable classifications.
- Save Changes commits the validated draft; Cancel discards unsaved edits.
- Require confirmation before deleting a requirement.
- Preserve stable IDs for existing requirements and do not alter original evidence.
- Distinguish manually edited information from client-confirmed evidence using the agreed data contract.
- Update shared state after saving so readiness, checklist and PRD reflect the changes.
- Manual editing must not trigger AI calls.

### 3.6 Privacy masking

- Before API submission, mask common phone numbers and email addresses with unique placeholders.
- Maintain the placeholder mapping locally for the associated request.
- Restore masked information in validated responses before saving locally.
- Preserve original evidence and reject invalid responses rather than silently committing them.
- Never expose the Gemini API key in frontend code or commit credentials.

Example:

```text
Original: Contact me at 9876543210.
Sent to AI: Contact me at [PHONE_1].
```

Masking is a best-effort privacy measure, not a guarantee of anonymisation.

### 3.7 Error handling

Handle:

- Empty or excessively long input.
- Network failure, online/offline state and API timeout.
- API rate limits and invalid AI responses.
- Failed copy or save operations.

Show clear, actionable messages and retry options. Preserve input, unsaved drafts and the previous saved project on failure. Example projects should remain usable without AI availability once the app and example data are loaded.

### 3.8 Deployment

- Maintain the shared public GitHub repository and Vercel project.
- Store `GEMINI_API_KEY` in server-side Vercel environment variables only.
- Maintain a public working deployment and verify production builds.
- Verify the live link in incognito on desktop and mobile.

## 4. Conceptual interface

### Input screen

```text
BriefReady
New project
[Project type ▼]

Client request
[Paste or type request here                         ]

Try an example: [English] [Manglish] [Hinglish]
[Analyse Request]
```

### Review screen

```text
BriefReady | Project Review          [Ready / Not ready]
Original request                     [Edit Request]

Requirements                         [Enable Editing]
Confirmed | Unclear | Missing
Each item: title, status, importance, source quote

[Client Questions — Member 2]
[Project Brief — Member 3]
[Deliverables Checklist — Member 3]
```

These are conceptual layouts, not mandatory final designs. Prioritise clear navigation, readable information and a straightforward workflow.

## 5. Non-functional requirements

- Responsive desktop and mobile layouts.
- Minimal, intuitive navigation and consistent styling.
- Keyboard-accessible controls and readable contrast; status must not rely on colour alone.
- No unnecessary API calls.
- Secure handling of credentials and client data.
- Consistent shared state across components.
- No silent data loss during errors.
- Clear loading, success, failure and edit-mode feedback.

## 6. Integration and team boundaries

| Member | Dependencies / provided modules |
|---|---|
| Member 1 — Sreenandana | Analysis API, validated structured JSON |
| Member 2 — Shivesh | ReadinessBadge, QuestionsPanel |
| Member 3 — Prardhana | Shared types, storage, sample/example data, BriefPanel, ChecklistPanel |

Do not independently implement AI prompts, AI analysis, readiness algorithms, question generation, PRD generation or database logic. Integrate the other members' modules.

### Shared development order

1. Arun: create GitHub and Vercel projects; configure server-side Gemini environment variable.
2. Prardhana: share `types.ts`.
3. Sreenandana and Prardhana: share `sample.json`.
4. All members develop in parallel using the shared contract and mock output.

Work only in assigned files and on `m4-ui`. Merge into `main` via pull requests at least twice daily. Do not change `types.ts` without informing the group.

## 7. File ownership

```text
src/
├── App.tsx
├── components/
│   ├── InputScreen.tsx
│   ├── ReviewScreen.tsx
│   ├── RequestHighlight.tsx
│   └── ui/
├── lib/
│   └── mask.ts
└── index.css
```

Also responsible for shared frontend setup and deployment settings. Coordinate any changes to shared files with their owners.

## 8. Round 3 — out of scope for now

- Help walkthrough.
- Action tooltips.
- External AI brainstorming.
- Support for Member 3's PDF layout enhancements.
- Additional usability and accessibility polish.

## 9. Acceptance criteria

- [ ] Public deployment works without authentication.
- [ ] Users can enter requests and select project types.
- [ ] All three example requests work.
- [ ] Valid analysis results display correctly.
- [ ] Evidence highlighting works without altering original text.
- [ ] Intentional editing, saving, cancelling and deletion confirmation work.
- [ ] Privacy masking and restoration work.
- [ ] Invalid responses or API failures do not destroy saved data.
- [ ] Other members' components are integrated.
- [ ] Editing and copying work end to end.
- [ ] Application works on desktop and mobile.
- [ ] No API secrets are exposed.
- [ ] Production build passes and the public link is tested in incognito.
