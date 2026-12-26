import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Command,
  FileUp,
  Layers,
  Loader2,
  MessageSquare,
  Sparkles,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useCommandPalette } from '../context/CommandPaletteContext.jsx';
import { loadSampleNotebookApi } from '../api/notebooks.js';
import { getApiError } from '../api/auth.js';

const TOUR_STEPS = [
  {
    icon: FileUp,
    title: 'Upload Your Real Study Material',
    description:
      'Create subject notebooks and ingest text PDFs (keeping Page X citations), handwritten photo notes via editable Tesseract OCR, or pasted summaries.',
    tip: 'Max 20 sources per notebook. Re-editing OCR text before indexing improves citation accuracy.',
  },
  {
    icon: MessageSquare,
    title: 'Inspect Exact Sources Behind Every Answer',
    description:
      'StudyMind answers strictly from your indexed chunks. Click any [1] badge or citation pill across Chat, Cheat Sheets, Flashcards, or Quiz explanations to inspect the highlighted source chunk.',
    tip: 'Use Prev / Next in the slide-over Source Inspector drawer to review multiple sources.',
  },
  {
    icon: Layers,
    title: 'Generate Cheat Sheets, Flashcards & Drills',
    description:
      'Extract KaTeX formulas (with Markdown/PDF export), practice flip flashcards, and take graded quizzes that track missed topics in Weak Areas automatically.',
    tip: 'Missed quiz options include explanations for both why your choice was wrong and why the right one works.',
  },
  {
    icon: Command,
    title: 'Navigate Faster With Ctrl / Cmd + K',
    description:
      'Press Ctrl + K (or Cmd + K on Mac) anywhere to fuzzy-search commands, switch notebooks, jump straight to PDF/OCR uploads, toggle themes, or load the Sample Prep Notebook.',
    tip: 'Want to explore immediately? Load our pre-built OS, DBMS & Core CS Sample Notebook below without spending AI quota.',
  },
];

export default function OnboardingTour() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated, user, completeOnboarding } = useAuth();
  const { tourOpen, closeTour, setNotebooks } = useCommandPalette();
  const toast = useToast();

  const [step, setStep] = useState(0);
  const [loadingSample, setLoadingSample] = useState(false);
  const [dismissedLocally, setDismissedLocally] = useState(false);
  const closeBtnRef = useRef(null);

  const isWorkspaceRoute =
    pathname.startsWith('/dashboard') || pathname.startsWith('/notebooks');

  const shouldShow =
    isAuthenticated &&
    Boolean(user) &&
    (tourOpen || (!user.onboardingDone && isWorkspaceRoute && !dismissedLocally));

  useEffect(() => {
    if (shouldShow) {
      setStep(0);
      const timer = setTimeout(() => closeBtnRef.current?.focus(), 20);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [shouldShow]);

  const finishOrSkip = async () => {
    setDismissedLocally(true);
    closeTour();
    if (!user?.onboardingDone) {
      await completeOnboarding();
    }
  };

  useEffect(() => {
    if (!shouldShow) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        finishOrSkip();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shouldShow, user?.onboardingDone]);

  const handleLoadSampleFromTour = async () => {
    setLoadingSample(true);
    try {
      const res = await loadSampleNotebookApi();
      setNotebooks((prev) => {
        const exists = prev.some((nb) => nb._id === res.notebook._id);
        return exists ? prev : [res.notebook, ...prev];
      });
      await finishOrSkip();
      toast.success(
        res.created
          ? 'Sample Prep Notebook ready! Explore Sources, Cheat Sheet, Flashcards & Quiz.'
          : 'Opened your Sample Prep Notebook.'
      );
      navigate(`/notebooks/${res.notebook._id}`);
    } catch (err) {
      toast.error(getApiError(err, 'Failed to load sample notebook').message);
    } finally {
      setLoadingSample(false);
    }
  };

  if (!shouldShow) return null;

  const current = TOUR_STEPS[step];
  const Icon = current.icon;
  const isLast = step === TOUR_STEPS.length - 1;

  return (
    <div className="print:hidden fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs"
        onClick={finishOrSkip}
        aria-hidden="true"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="onboarding-tour-title"
        className="sm-surface-3 relative z-10 w-full max-w-lg rounded-3xl border border-slate-200 p-6 sm:p-7 dark:border-slate-700/80"
      >
        {/* Top bar */}
        <div className="flex items-center justify-between">
          <div className="inline-flex items-center gap-2 rounded-full bg-indigo-500/15 px-3 py-1 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
            <Sparkles className="h-3.5 w-3.5" />
            Quick Tour &bull; Step {step + 1} of {TOUR_STEPS.length}
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            onClick={finishOrSkip}
            aria-label="Skip guided tour"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Content */}
        <div className="mt-5">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-sm">
            <Icon className="h-6 w-6" />
          </div>

          <h2
            id="onboarding-tour-title"
            className="mt-4 text-xl font-bold text-slate-900 dark:text-white"
          >
            {current.title}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {current.description}
          </p>

          <div className="sm-surface-2 mt-4 rounded-xl p-3 text-xs text-slate-600 dark:text-slate-300">
            <strong className="text-indigo-600 dark:text-indigo-300">Tip:</strong> {current.tip}
          </div>
        </div>

        {/* Progress Dots */}
        <div className="mt-5 flex items-center gap-1.5">
          {TOUR_STEPS.map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setStep(idx)}
              aria-label={`Jump to tour step ${idx + 1}`}
              className={`h-2 rounded-full transition-all ${
                idx === step
                  ? 'w-7 bg-indigo-600 dark:bg-indigo-400'
                  : 'w-2 bg-slate-300 dark:bg-slate-700'
              }`}
            />
          ))}
        </div>

        {/* Actions */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-4 dark:border-slate-800">
          <button
            type="button"
            onClick={finishOrSkip}
            className="text-xs font-semibold text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
          >
            Skip tour
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {step > 0 && (
              <button
                type="button"
                onClick={() => setStep((s) => s - 1)}
                className="sm-surface-2 inline-flex items-center gap-1 rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200/70 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back
              </button>
            )}

            {isLast && (
              <button
                type="button"
                onClick={handleLoadSampleFromTour}
                disabled={loadingSample}
                className="sm-surface-2 inline-flex items-center gap-1.5 rounded-xl border-indigo-500/40 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-500/15 disabled:opacity-60 dark:text-indigo-300"
              >
                {loadingSample ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <BookOpen className="h-3.5 w-3.5" />
                )}
                Load Sample Notebook
              </button>
            )}

            {!isLast ? (
              <button
                type="button"
                onClick={() => setStep((s) => s + 1)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
              >
                Next
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={finishOrSkip}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
              >
                Get Started
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
