import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Target } from 'lucide-react';
import { getWeakAreasApi } from '../api/study.js';
import { getApiError } from '../api/auth.js';
import { useToast } from '../context/ToastContext.jsx';

export default function WeakAreasTab({ notebookId, onPracticeWeakTopics }) {
  const toast = useToast();
  const [stats, setStats] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    getWeakAreasApi(notebookId)
      .then((list) => {
        if (active) setStats(list);
      })
      .catch((err) => {
        if (active) toast.error(getApiError(err, 'Failed to load weak areas').message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [notebookId, toast]);

  const weakTopics = stats.filter((s) => s.isWeak);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900/70">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Topic Mastery &amp; Weak Areas
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            A topic is flagged as <strong>Weak</strong> when accuracy is &le; 60% (error rate &ge; 40%) across at least 2 quiz attempts.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onPracticeWeakTopics('')}
          disabled={weakTopics.length === 0}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Target className="h-4 w-4" />
          Practice Weak Topics ({weakTopics.length})
        </button>
      </div>

      {loading ? (
        <div className="space-y-3 animate-pulse">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 rounded-2xl bg-slate-200 dark:bg-slate-800" />
          ))}
        </div>
      ) : stats.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white/60 p-12 text-center dark:border-slate-800 dark:bg-slate-900/40">
          <Target className="mx-auto h-9 w-9 text-indigo-500" />
          <h3 className="mt-3 text-lg font-semibold text-slate-900 dark:text-white">
            No topic stats recorded yet
          </h3>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-600 dark:text-slate-400">
            Complete a quiz in the <strong>Quiz</strong> tab to start tracking your accuracy per topic automatically.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {stats.map((item) => (
            <div
              key={item._id}
              className={`rounded-2xl border p-5 shadow-xs ${
                item.isWeak
                  ? 'border-amber-300 bg-amber-50/40 dark:border-amber-800/80 dark:bg-amber-950/20'
                  : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/70'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                    {item.topic}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {item.correctCount} correct out of {item.attempts} attempt{item.attempts === 1 ? '' : 's'}
                  </p>
                </div>

                {item.isWeak ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Weak Area
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    On Track
                  </span>
                )}
              </div>

              {/* Accuracy bar */}
              <div className="mt-4">
                <div className="mb-1 flex justify-between text-xs font-medium">
                  <span className="text-slate-600 dark:text-slate-400">Accuracy</span>
                  <span className="text-slate-900 dark:text-white">{item.accuracy}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                  <div
                    className={`h-full rounded-full transition-all ${
                      item.isWeak ? 'bg-amber-500' : 'bg-emerald-500'
                    }`}
                    style={{ width: `${item.accuracy}%` }}
                  />
                </div>
              </div>

              {item.isWeak && (
                <button
                  type="button"
                  onClick={() => onPracticeWeakTopics(item.topic)}
                  className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 hover:underline dark:text-amber-400"
                >
                  <Target className="h-3.5 w-3.5" />
                  Practice {item.topic} &rarr;
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
