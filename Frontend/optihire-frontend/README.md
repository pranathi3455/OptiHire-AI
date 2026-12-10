# OptiHire AI — Frontend

React frontend for the OptiHire AI recruitment platform, built against the Flask backend running at `http://127.0.0.1:5000`.

## Setup

```bash
npm install
npm run dev
```

The app runs at `http://localhost:5173` and expects your Flask backend to already be running at `http://127.0.0.1:5000` (see `src/api/client.js` if you need to change the base URL).

## What's included

- **Auth flow**: `/signup` → `/verify-otp` → `/login`, JWT stored in `localStorage`, auto-redirect to `/login` on any `401`.
- **`/dashboard`**: job cards grid with a "New job" modal (paste JD text or upload a file).
- **`/jobs/:jobId`**: parsed JD detail + candidate list, with a "Screen new candidate" modal (paste resume text or upload a file).
- **`/jobs/:jobId/candidates/:candidateId`**: screening result (matched/missing skills, score, reasoning), "Generate interview questions" (grouped Technical / Behavioral / Gap-focused), and "Send shortlist email" with a post-send preview.
- **`/pipeline`**: audit log table + a per-job candidate funnel (screened → questions generated → invited).

## Structure

```
src/
├── api/            # one file per backend resource, matches the API contract exactly
├── components/      # shared UI: nav shell, modals, badges, form controls
├── context/         # AuthContext (JWT + company in localStorage)
└── pages/            # one file per route
```

## Not built (per the brief)

No calendar/scheduling UI, no in-browser AI voice interview UI, no company settings page, no password reset — none of these have backend routes yet. If you wire those up later, the corresponding pages are straightforward to add following the existing patterns.

## Brand

Navy `#0F1E4D` / Blue `#2F6FED` / Light blue background `#EFF4FC`. Manrope for headings, Inter for body — both loaded via Google Fonts in `index.html`. All tokens live in `tailwind.config.js`.
