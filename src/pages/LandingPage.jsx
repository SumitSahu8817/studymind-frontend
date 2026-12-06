import { Link } from 'react-router-dom';
import {
  BrainCircuit,
  FileText,
  Layers,
  Sparkles,
  Target,
  Activity,
  ArrowRight,
} from 'lucide-react';
import { useHealthStatus } from '../hooks/useHealthStatus.js';

const FEATURES = [
  {
    icon: FileText,
    title: 'Citations-Only Doubt Solver',
    description:
      'Ask questions over your PDFs, handwritten note photos, and pasted notes. Every answer cites exact pages.',
  },
  {
    icon: Sparkles,
    title: 'Instant Cheat Sheets',
    description:
      'Extract formulas, definitions, and high-yield exam points with KaTeX math and Markdown/PDF export.',
  },
  {
    icon: Layers,
    title: 'Flashcards & Adaptive Quizzes',
    description:
      'Flip-card revision and AI-generated MCQs with explanations for every wrong option.',
  },
  {
    icon: Target,
    title: 'Weak-Topic Tracking',
    description:
      'Automatically tracks accuracy per topic and generates targeted practice sets where you struggle most.',
  },
];

export default function LandingPage() {
  const health = useHealthStatus();

  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
      {/* Live API status banner */}
      <div className="mb-8 flex justify-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-600 shadow-xs dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
          <Activity className="h-3.5 w-3.5 text-indigo-500" />
          {health.status === 'checking' && <span>Checking backend health...</span>}
          {health.status === 'waking' && (
            <span className="text-amber-600 dark:text-amber-400">
              Waking up the AI engine... (takes ~30s on first load)
            </span>
          )}
          {health.status === 'ready' && (
            <span className="text-emerald-600 dark:text-emerald-400">
              API Online &bull; DB: {health.data?.db} &bull; Uptime: {health.data?.uptime}s
            </span>
          )}
          {health.status === 'error' && (
            <span className="text-rose-600 dark:text-rose-400">
              API status: {health.error}
            </span>
          )}
        </div>
      </div>

      {/* Hero */}
      <section className="mx-auto max-w-3xl text-center">
        <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
          <BrainCircuit className="h-4 w-4" />
          Agentic RAG for College Exams &amp; Placements
        </div>
        <h1 className="text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl dark:text-white">
          Study strictly from <span className="text-indigo-600 dark:text-indigo-400">your own notes</span>, with proof.
        </h1>
        <p className="mt-5 text-base leading-relaxed text-slate-600 sm:text-lg dark:text-slate-300">
          Upload lecture PDFs, photos of handwritten notes, or pasted summaries into organized notebooks. Get cited answers, cheat sheets, flashcards, and weak-topic drills.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
          <Link
            to="/signup"
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-500"
          >
            Get started free
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            to="/demo"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
          >
            Try demo
          </Link>
        </div>
      </section>

      {/* Feature cards */}
      <section className="mt-16 grid gap-6 sm:grid-cols-2">
        {FEATURES.map(({ icon: Icon, title, description }) => (
          <div
            key={title}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition hover:border-indigo-300 dark:border-slate-800 dark:bg-slate-900/70 dark:hover:border-indigo-700"
          >
            <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400">
              <Icon className="h-5 w-5" />
            </div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">{title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {description}
            </p>
          </div>
        ))}
      </section>
    </div>
  );
}
