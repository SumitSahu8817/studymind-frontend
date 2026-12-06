import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  BookPlus,
  CheckCircle2,
  FolderOpen,
  Gauge,
  Loader2,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { getApiError } from '../api/auth.js';
import {
  createNotebookApi,
  deleteNotebookApi,
  listNotebooksApi,
} from '../api/notebooks.js';

export default function DashboardPage() {
  const { user, refreshUser } = useAuth();
  const toast = useToast();

  const [notebooks, setNotebooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ title: '', description: '' });
  const [creating, setCreating] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  useEffect(() => {
    let active = true;
    refreshUser();
    listNotebooksApi()
      .then((list) => {
        if (active) setNotebooks(list);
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
  }, [toast, refreshUser]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;

    setCreating(true);
    try {
      const nb = await createNotebookApi({
        title: form.title.trim(),
        description: form.description.trim(),
      });
      setNotebooks((prev) => [nb, ...prev]);
      setForm({ title: '', description: '' });
      setShowModal(false);
      toast.success('Notebook created!');
    } catch (err) {
      toast.error(getApiError(err).message);
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (nb) => {
    if (!window.confirm(`Delete "${nb.title}" and all of its sources and indexed chunks?`)) {
      return;
    }

    setDeletingId(nb._id);
    try {
      await deleteNotebookApi(nb._id);
      setNotebooks((prev) => prev.filter((item) => item._id !== nb._id));
      toast.success('Notebook deleted.');
    } catch (err) {
      toast.error(getApiError(err).message);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      {/* Header */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900/70">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
              Welcome, {user?.name}
            </h1>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Verified
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Organize your lecture PDFs, handwritten note photos, and study notes by subject.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowModal(true)}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-500"
        >
          <BookPlus className="h-4 w-4" />
          New Notebook
        </button>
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
              <div
                key={label}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900/70"
              >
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
                <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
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
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/60"
              >
                <div className="h-5 w-2/3 rounded bg-slate-200 dark:bg-slate-800" />
                <div className="mt-3 h-4 w-full rounded bg-slate-200 dark:bg-slate-800" />
                <div className="mt-2 h-4 w-1/2 rounded bg-slate-200 dark:bg-slate-800" />
              </div>
            ))}
          </div>
        ) : notebooks.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white/60 p-12 text-center dark:border-slate-800 dark:bg-slate-900/40">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400">
              <FolderOpen className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-lg font-semibold text-slate-900 dark:text-white">
              No notebooks yet
            </h3>
            <p className="mx-auto mt-2 max-w-md text-sm text-slate-600 dark:text-slate-400">
              Create your first notebook (for example, &ldquo;Operating Systems&rdquo; or &ldquo;DBMS Placement Prep&rdquo;) and upload your study material.
            </p>
            <button
              type="button"
              onClick={() => setShowModal(true)}
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-500"
            >
              <Plus className="h-4 w-4" />
              Create first notebook
            </button>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {notebooks.map((nb) => (
              <div
                key={nb._id}
                className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-indigo-300 dark:border-slate-800 dark:bg-slate-900/70 dark:hover:border-indigo-700"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <Link
                      to={`/notebooks/${nb._id}`}
                      className="flex items-center gap-2.5 text-base font-semibold text-slate-900 group-hover:text-indigo-600 dark:text-white dark:group-hover:text-indigo-400"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400">
                        <BookOpen className="h-4 w-4" />
                      </span>
                      <span className="line-clamp-1">{nb.title}</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDelete(nb)}
                      disabled={deletingId === nb._id}
                      aria-label={`Delete ${nb.title}`}
                      className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50 dark:hover:bg-rose-950/60 dark:hover:text-rose-400"
                    >
                      {deletingId === nb._id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Trash2 className="h-4 w-4" />
                      )}
                    </button>
                  </div>

                  <p className="mt-3 line-clamp-2 text-sm text-slate-600 dark:text-slate-400">
                    {nb.description || 'No description added.'}
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3.5 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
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
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Create Notebook
              </h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                aria-label="Close modal"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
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
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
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
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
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
