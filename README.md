# StudyMind Frontend

React single-page application for [StudyMind](https://studymind-sumitsahu-plum.vercel.app) — a citations-first AI study and placement prep workspace built around your own PDFs, handwritten note photos, and pasted notes.

Companion backend repository: [studymind-backend](https://github.com/SumitSahu8817/studymind-backend)

## What It Does

- **Account & OTP Auth:** Email signup, 6-digit OTP verification with 60s resend cooldown, login, and OTP-based password reset.
- **Notebooks & Multi-Format Ingestion:** Organize study material into subject notebooks, upload text-layer PDFs with async indexing status polling, run 2-step image OCR preview/edit before saving, or paste raw notes.
- **Cited Doubt Solver (SSE Chat) & Source Inspector:** Streams Markdown and GFM tables from the RAG backend with inline `[n]` citation pills. Clicking any citation across Chat, Cheat Sheets, Flashcards, or Quiz explanations opens a right-side slide-over Source Inspector drawer with the highlighted source passage and Prev/Next navigation.
- **Command Palette & Guided Onboarding:** Global `Ctrl/Cmd + K` fuzzy-search palette to switch notebooks, jump straight to PDF/OCR uploads, start quizzes, toggle sharing/theme, or load a pre-indexed OS/DBMS/Core CS Sample Prep Notebook (`POST /api/notebooks/sample`) during first-login onboarding or from the Dashboard.
- **Cheat Sheets, Flashcards & Adaptive Quizzes:** Renders LaTeX formulas via KaTeX, exports cheat sheets to Markdown or print-ready PDF, provides keyboard-navigable flip flashcards, and grades quizzes with per-option wrong-answer explanations plus saved attempt review.
- **Weak Areas & Public Sharing:** Highlights topics where accuracy drops below 60% for targeted drills, supports public read-only share links with one-click copy-to-account, and exposes an unauthenticated `/demo` workspace.

## Architecture

```
Browser (React 19 + React Router 7)
  │
  ├── ColdStartGate (useHealthStatus)
  │     └── Polls GET /api/health (up to 90s) with wake progress screen for Render free tier
  │
  ├── Contexts
  │     ├── ThemeContext          ──► Dark-first theme + Light toggle persisted in localStorage
  │     ├── ToastContext          ──► Accessible aria-live status/error notifications
  │     ├── AuthContext           ──► JWT persistence, /auth/me sync, onboarding state
  │     └── CommandPaletteContext ──► Global Ctrl/Cmd+K palette, recent commands, notebook shortcuts
  │
  ├── Pages & Tabs
  │     ├── Public: Landing (/), Demo (/demo), Shared (/share/:token), Auth flows
  │     └── Protected: Dashboard (/dashboard), Notebook Workspace (/notebooks/:id), Admin (/admin/users)
  │
  └── API Layer (src/api/)
        ├── axios.js      ──► Normalizes VITE_API_URL, attaches Bearer JWT, retries 502/503/504
        └── chat.js/share.js ► Native fetch ReadableStream parser for SSE events (status/token/citations/done)
```

### Implementation Notes

- **Vite proxy locally, direct origin in production:** In local dev (`vite.config.js`), `VITE_API_URL=/api` proxies requests to `http://localhost:5000`, avoiding local CORS setup. In production, `resolveApiBaseUrl()` in `src/api/axios.js` normalizes `VITE_API_URL` so missing `/api` suffixes or trailing slashes do not break API calls.
- **Cold-start handling:** Because the backend runs on Render's free tier, `ColdStartGate` holds interactive views and polls `/api/health` for up to 90 seconds if the initial check takes more than 2 seconds, preventing first-click network failures.
- **Client-side routing on Vercel:** `vercel.json` rewrites all non-file routes to `/index.html` so refreshing deep links (`/notebooks/:id`, `/share/:token`, `/verify-otp`) works cleanly.

## Tech Stack

- **Framework:** React 19, Vite 6, React Router 7
- **Styling:** Tailwind CSS v4 (`@tailwindcss/vite`)
- **HTTP & Streaming:** Axios (with transient retry interceptor), Fetch Streams API (SSE)
- **Rendering & Icons:** `react-markdown`, `remark-gfm`, `katex`, `lucide-react`

## Project Layout

```
client/
├── src/
│   ├── api/            # Axios instance, error normalization, REST & SSE callers
│   ├── components/     # Layout, Navbar, ColdStartGate, SourceInspectorDrawer, CommandPalette, OnboardingTour, Skeletons, tabs
│   ├── context/        # AuthContext, ThemeContext, ToastContext, CommandPaletteContext
│   ├── hooks/          # useHealthStatus (cold-start polling)
│   ├── pages/          # Route-level views (Landing, Auth, Dashboard, Notebook, Shared, Admin)
│   ├── App.jsx
│   ├── index.css
│   └── main.jsx
├── index.html
├── vite.config.js
├── vercel.json         # SPA fallback rewrite
├── .env.example
└── package.json
```

## Running Locally

1. Ensure `studymind-backend` is running on `http://localhost:5000`.
2. Clone and install dependencies:

```bash
git clone https://github.com/SumitSahu8817/studymind-frontend.git
cd studymind-frontend
npm install
```

3. Create `.env` from `.env.example`:

```bash
cp .env.example .env
```

Default `.env` uses `/api`, which hits the Vite dev proxy configured in `vite.config.js`.

4. Start the dev server:

```bash
npm run dev
```

Open `http://localhost:5173`.

Other scripts:

```bash
npm run build      # Production bundle -> dist/
npm run preview    # Preview production bundle locally
```

## Environment Variables

| Variable | Local Value | Production (Vercel) | Notes |
|---|---|---|---|
| `VITE_API_URL` | `/api` | `https://<your-render-service>.onrender.com/api` | Store as **Config** (not Secret) in Vercel since `VITE_` variables are bundled into client JS |

## Deployment (Vercel)

1. Import `studymind-frontend` in Vercel with Framework Preset **Vite** (`npm run build`, output directory `dist`).
2. Add `VITE_API_URL` as a **Config** environment variable pointing to your Render backend URL ending in `/api`.
3. Trigger a **Redeploy** after setting or updating `VITE_API_URL` because Vite inlines environment variables at build time.
4. Set `CLIENT_URL` on Render to match your live Vercel origin (for example `https://studymind-sumitsahu-plum.vercel.app`) so CORS allows browser requests.
