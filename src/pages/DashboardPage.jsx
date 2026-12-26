import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  BookPlus,
  CheckCircle2,
  FolderOpen,
  Gauge,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useCommandPalette } from '../context/CommandPaletteContext.jsx';
import { getApiError } from '../api/auth.js';
import {
  createNotebookApi,
  deleteNotebookApi,
  listNotebooksApi,
  loadSampleNotebookApi,
} from '../api/notebooks.js';
import { NotebookGridSkeleton } from '../components/Skeletons.jsx';

export default function DashboardPage() {
  const navigate = useNavigate();
  const { user, refreshUser } = useAuth();
  const toast = useToast();
  const { setNotebooks: syncPaletteNotebooks } = useCommandPalette();

  const [notebooks, setNotebooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ title: '', description: '' });
  const [creating, setCreating] = useState(false);
  const [loadingSample, setLoadingSample] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  useEffect(() => {
    let active = true;
    refreshUser();
    listNotebooksApi()
      .then((list) => {
        if (!active) return;
        setNotebooks(list);
        syncPaletteNotebooks(list);
      })
      .catch((err) => {
        if (active) toast.error(getApiError(err, 'Failed to load notebooks').message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [toast, refreshUser, syncPaletteNotebooks]);

  useEffect(() => {
    if (!showModal) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setShowModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showModal]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;

    setCreating(true);
    try {
      const nb = await createNotebookApi({
        title: form.title.trim(),
        description: form.description.trim(),
      });
      setNotebooks((prev) => {
        const next = [nb, ...prev];
        syncPaletteNotebooks(next);
        return next;
      });
      setForm({ title: '', description: '' });
      setShowModal(false);
      toast.success('Notebook created!');
    } catch (err) {
      toast.error(getApiError(err).message);
    } finally {
      setCreating(false);
    }
  };

  const handleLoadSample = async () => {
    if (loadingSample) return;
    setLoadingSample(true);
    try {
      const res = await loadSampleNotebookApi();
      setNotebooks((prev) => {
        const exists = prev.some((nb) => nb._id === res.notebook._id);
        const next = exists ? prev : [res.notebook, ...prev];
        syncPaletteNotebooks(next);
        return next;
      });
      toast.success(
        res.created
          ? 'Sample Placement Prep notebook loaded! Explore Sources, Cheat Sheet, Flashcards & Quiz.'
          : 'Opened your Sample Prep notebook.'
      );
      navigate(`/notebooks/${res.notebook._id}`);
    } catch (err) {
      toast.error(getApiError(err, 'Failed to load sample notebook').message);
    } finally {
      setLoadingSample(false);
    }
  };

  const handleDelete = async (nb) => {
    if (!window.confirm(`Delete "${nb.title}" and all of its sources and indexed chunks?`)) {
      return;
    }

    setDeletingId(nb._id);
    try {
      await deleteNotebookApi(nb._id);
      setNotebooks((prev) => {
        const next = prev.filter((item) => item._id !== nb._id);
        syncPaletteNotebooks(next);
        return next;
      });
      toast.success('Notebook deleted.');
    } catch (err) {
      toast.error(getApiError(err).message);
    } finally {
      setDeletingId(null);
    }
  };

  const existingSample = notebooks.find((nb) => nb.isSample);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      {/* Header */}
      <div className="sm-surface-1 flex flex-col gap-4 rounded-2xl p-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
              Welcome, {user?.name}
            </h1>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Verified
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Organize lecture PDFs, handwritten note photos, and summaries. Press{' '}
            <kbd className="sm-kbd">Ctrl K</kbd> anytime for quick commands.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleLoadSample}
            disabled={loadingSample}
            className="sm-surface-2 inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-indigo-700 transition hover:border-indigo-400 hover:bg-indigo-500/10 disabled:opacity-60 dark:text-indigo-300"
          >
            {loadingSample ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            {existingSample ? 'Open Sample Notebook' : 'Load Sample Prep Notebook'}
          </button>

          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-500"
          >
            <BookPlus className="h-4 w-4" />
            New Notebook
          </button>
        </div>
      </div>

      {/* Daily Quota Usage */}
      {user?.quota && (
        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          {[
            { label: 'Daily Chat Questions', entry: user.quota.chat },
            { label: 'Daily Uploads', entry: user.quota.upload },
            { label: 'Daily AI Generations', entry: user.quota.generation },
          ].map(({ label, entry }) => {
            const pct = entry.limit > 0 ? Math.min(100, Math.round((entry.used / entry.limit) * 100)) : 0;
            const exhausted = entry.remaining === 0;
            return (
              <div key={label} className="sm-surface-1 rounded-2xl p-4">
                <div className="flex items-center justify-between text-xs font-medium">
                  <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                    <Gauge className="h-3.5 w-3.5 text-indigo-500" />
                    {label}
                  </span>
                  <span
                    className={
                      exhausted
                        ? 'font-bold text-rose-600 dark:text-rose-400'
                        : 'font-semibold text-slate-900 dark:text-white'
                    }
                  >
                    {entry.remaining} / {entry.limit} left
                  </span>
                </div>
                <div className="sm-surface-2 mt-2.5 h-1.5 w-full overflow-hidden rounded-full">
                  <div
                    className={`h-full rounded-full transition-all ${
                      exhausted ? 'bg-rose-500' : pct >= 80 ? 'bg-amber-500' : 'bg-indigo-600'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Notebooks Grid */}
      <div className="mt-8">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Your Notebooks ({notebooks.length})
          </h2>
        </div>

        {loading ? (
          <NotebookGridSkeleton count={3} />
        ) : notebooks.length === 0 ? (
          <div className="sm-surface-1 rounded-2xl border-dashed p-12 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-300">
              <FolderOpen className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-lg font-semibold text-slate-900 dark:text-white">
              No notebooks yet
            </h3>
            <p className="mx-auto mt-2 max-w-md text-sm text-slate-600 dark:text-slate-400">
              Create your own notebook or load the pre-built Core CS, OS &amp; DBMS Sample Prep Notebook (doesn&apos;t consume AI quota).
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleLoadSample}
                disabled={loadingSample}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-500 disabled:opacity-60"
              >
                {loadingSample ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                Load Sample Prep Notebook
              </button>

              <button
                type="button"
                onClick={() => setShowModal(true)}
                className="sm-surface-2 inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:border-indigo-400 dark:text-slate-100"
              >
                <Plus className="h-4 w-4" />
                Create Blank Notebook
              </button>
            </div>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {notebooks.map((nb) => (
              <div
                key={nb._id}
                className="sm-surface-1 group flex flex-col justify-between rounded-2xl p-5 transition hover:border-indigo-500/50"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <Link
                      to={`/notebooks/${nb._id}`}
                      className="flex min-w-0 items-center gap-2.5 text-base font-semibold text-slate-900 group-hover:text-indigo-600 dark:text-white dark:group-hover:text-indigo-400"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-500/15 text-indigo-600 dark:text-indigo-300">
                        <BookOpen className="h-4 w-4" />
                      </span>
                      <span className="line-clamp-1">{nb.title}</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDelete(nb)}
                      disabled={deletingId === nb._id}
                      aria-label={`Delete ${nb.title}`}
                      className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-500/10 hover:text-rose-500 disabled:opacity-50"
                    >
                      {deletingId === nb._id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Trash2 className="h-4 w-4" />
                      )}
                    </button>
                  </div>

                  {nb.isSample && (
                    <span className="mt-2 inline-block rounded-full bg-indigo-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-indigo-600 dark:text-indigo-300">
                      Sample Workspace
                    </span>
                  )}

                  <p className="mt-2.5 line-clamp-2 text-sm text-slate-600 dark:text-slate-400">
                    {nb.description || 'No description added.'}
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-slate-200/70 pt-3.5 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <span>
                    {nb.sourceCount ?? 0} source{nb.sourceCount === 1 ? '' : 's'}
                  </span>
                  <Link
                    to={`/notebooks/${nb._id}`}
                    className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                  >
                    Open &rarr;
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create Notebook Modal */}
      {showModal && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setShowModal(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-notebook-title"
            className="sm-surface-3 relative z-10 w-full max-w-md rounded-2xl p-6"
          >
            <div className="flex items-center justify-between">
              <h2 id="create-notebook-title" className="text-lg font-bold text-slate-900 dark:text-white">
                Create Notebook
              </h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                aria-label="Close modal"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="mt-4 space-y-4">
              <div>
                <label htmlFor="nb-title" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Title
                </label>
                <input
                  id="nb-title"
                  type="text"
                  required
                  maxLength={120}
                  autoFocus
                  value={form.title}
                  onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                  placeholder="e.g., DBMS & SQL Placement Prep"
                  className="sm-surface-2 mt-1.5 w-full rounded-xl px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:text-white"
                />
              </div>

              <div>
                <label htmlFor="nb-desc" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Description (optional)
                </label>
                <textarea
                  id="nb-desc"
                  rows={3}
                  maxLength={500}
                  value={form.description}
                  onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                  placeholder="Lecture slides, handwritten notes, and interview questions..."
                  className="sm-surface-2 mt-1.5 w-full rounded-xl px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:text-white"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="sm-surface-2 rounded-xl px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating || !form.title.trim()}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-60"
                >
                  {creating && <Loader2 className="h-4 w-4 animate-spin" />}
                  Create
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
