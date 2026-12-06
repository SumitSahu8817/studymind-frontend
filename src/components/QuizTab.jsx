import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  HelpCircle,
  History,
  Loader2,
  Sparkles,
  Target,
  XCircle,
} from 'lucide-react';
import {
  generateQuizApi,
  getQuizHistoryApi,
  submitQuizApi,
} from '../api/study.js';
import { getApiError } from '../api/auth.js';
import { useToast } from '../context/ToastContext.jsx';

export default function QuizTab({
  notebookId,
  sources,
  weakRequest,
  onClearWeakRequest,
  onQuizCompleted,
}) {
  const toast = useToast();
  const readySources = sources.filter((s) => s.status === 'ready');

  const [count, setCount] = useState(5);
  const [generating, setGenerating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [activeQuiz, setActiveQuiz] = useState(null); // { mode, focusTopics, questions }
  const [answers, setAnswers] = useState({});
  const [review, setReview] = useState(null);
  const [history, setHistory] = useState([]);

  useEffect(() => {
    let active = true;
    getQuizHistoryApi(notebookId)
      .then((list) => {
        if (active) setHistory(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [notebookId]);

  const startQuiz = async (mode = 'general', topic = '') => {
    setGenerating(true);
    setReview(null);
    setAnswers({});
    try {
      const quiz = await generateQuizApi(notebookId, { mode, topic, count });
      setActiveQuiz(quiz);
      onQuizCompleted?.();
      toast.success(
        mode === 'weak_topics'
          ? `Generated targeted quiz on weak topics!`
          : `Generated ${quiz.questions.length} MCQs!`
      );
    } catch (err) {
      toast.error(getApiError(err, 'Failed to generate quiz').message);
    } finally {
      setGenerating(false);
    }
  };

  // Trigger weak-topic practice if user clicked "Practice weak topics" from Weak Areas tab
  useEffect(() => {
    if (weakRequest && !generating) {
      startQuiz('weak_topics', weakRequest.topic || '');
      onClearWeakRequest?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weakRequest]);

  const handleSubmitQuiz = async (e) => {
    e.preventDefault();
    if (!activeQuiz) return;

    const total = activeQuiz.questions.length;
    const answerList = [];
    for (let i = 0; i < total; i += 1) {
      if (answers[i] === undefined) {
        toast.error(`Please answer question #${i + 1} before submitting.`);
        return;
      }
      answerList.push(answers[i]);
    }

    setSubmitting(true);
    try {
      const result = await submitQuizApi(notebookId, {
        mode: activeQuiz.mode,
        questions: activeQuiz.questions,
        answers: answerList,
      });
      setReview(result);
      setActiveQuiz(null);
      onQuizCompleted?.(result.topicStats);
      getQuizHistoryApi(notebookId).then(setHistory).catch(() => {});
      toast.success(`Quiz graded! You scored ${result.score}/${result.totalQuestions}.`);
    } catch (err) {
      toast.error(getApiError(err, 'Failed to submit quiz').message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900/70">
        <div className="flex items-center gap-3">
          <select
            value={count}
            onChange={(e) => setCount(Number(e.target.value))}
            disabled={generating}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          >
            <option value={5}>5 Questions</option>
            <option value={8}>8 Questions</option>
            <option value={10}>10 Questions</option>
          </select>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Grounded in your uploaded notes
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => startQuiz('weak_topics')}
            disabled={generating || readySources.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-sm font-semibold text-amber-800 transition hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300 dark:hover:bg-amber-950"
          >
            <Target className="h-4 w-4" />
            Practice Weak Topics
          </button>

          <button
            type="button"
            onClick={() => startQuiz('general')}
            disabled={generating || readySources.length === 0}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {generating ? 'Generating Quiz...' : 'Start New Quiz'}
          </button>
        </div>
      </div>

      {/* Active Quiz Form */}
      {activeQuiz && (
        <form onSubmit={handleSubmitQuiz} className="space-y-4">
          <div className="flex items-center justify-between rounded-xl bg-indigo-50 px-4 py-2.5 text-xs font-semibold text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200">
            <span>
              {activeQuiz.mode === 'weak_topics'
                ? `Targeted Weak-Topics Practice (${activeQuiz.focusTopics.join(', ')})`
                : 'General Notebook Quiz'}
            </span>
            <span>
              {Object.keys(answers).length} / {activeQuiz.questions.length} answered
            </span>
          </div>

          {activeQuiz.questions.map((q, qIdx) => (
            <div
              key={qIdx}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/70"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                  Question {qIdx + 1}
                </span>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  {q.topic}
                </span>
              </div>

              <h3 className="mt-2 text-base font-semibold text-slate-900 dark:text-white">
                {q.question}
              </h3>

              <div className="mt-4 space-y-2">
                {q.options.map((opt, optIdx) => {
                  const selected = answers[qIdx] === optIdx;
                  return (
                    <label
                      key={optIdx}
                      className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm transition ${
                        selected
                          ? 'border-indigo-600 bg-indigo-50/70 text-slate-900 dark:border-indigo-500 dark:bg-indigo-950/50 dark:text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-900'
                      }`}
                    >
                      <input
                        type="radio"
                        name={`q-${qIdx}`}
                        checked={selected}
                        onChange={() => setAnswers((prev) => ({ ...prev, [qIdx]: optIdx }))}
                        className="mt-0.5 accent-indigo-600"
                      />
                      <span>{opt}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          ))}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Submit &amp; Grade Quiz
            </button>
          </div>
        </form>
      )}

      {/* Post-Quiz Review */}
      {review && (
        <div className="space-y-4">
          <div className="flex flex-col gap-4 rounded-2xl border border-indigo-200 bg-indigo-50/70 p-6 sm:flex-row sm:items-center sm:justify-between dark:border-indigo-900/70 dark:bg-indigo-950/40">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                Quiz Results
              </p>
              <h2 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
                Score: {review.score} / {review.totalQuestions} ({review.percentage}%)
              </h2>
              {review.wrongTopics.length > 0 && (
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                  Missed topics: <span className="font-medium">{review.wrongTopics.join(', ')}</span>
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => startQuiz('weak_topics')}
              className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-400"
            >
              <Target className="h-4 w-4" />
              Practice Weak Topics
            </button>
          </div>

          {review.results.map((item) => (
            <div
              key={item.index}
              className={`rounded-2xl border p-5 ${
                item.isCorrect
                  ? 'border-emerald-200 bg-white dark:border-emerald-900/60 dark:bg-slate-900/70'
                  : 'border-rose-200 bg-white dark:border-rose-900/60 dark:bg-slate-900/70'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {item.isCorrect ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <XCircle className="h-5 w-5 text-rose-600 dark:text-rose-400" />
                  )}
                  <span className="text-sm font-bold text-slate-900 dark:text-white">
                    Question {item.index + 1}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {item.topic}
                  </span>
                </div>
                <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                  {item.citation}
                </span>
              </div>

              <p className="mt-2 font-medium text-slate-900 dark:text-white">{item.question}</p>

              <div className="mt-3 space-y-1.5 text-sm">
                <p className="text-slate-700 dark:text-slate-300">
                  <span className="font-semibold">Your answer:</span>{' '}
                  <span
                    className={
                      item.isCorrect
                        ? 'font-medium text-emerald-600 dark:text-emerald-400'
                        : 'font-medium text-rose-600 dark:text-rose-400'
                    }
                  >
                    {item.options[item.chosenIndex]}
                  </span>
                </p>

                {!item.isCorrect && (
                  <>
                    <p className="text-slate-700 dark:text-slate-300">
                      <span className="font-semibold">Correct answer:</span>{' '}
                      <span className="font-medium text-emerald-600 dark:text-emerald-400">
                        {item.options[item.correctIndex]}
                      </span>
                    </p>
                    <div className="mt-2 rounded-xl bg-rose-50 p-3 text-xs text-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
                      <strong>Why your choice is wrong:</strong> {item.whyWrong}
                    </div>
                  </>
                )}

                <div className="mt-2 rounded-xl bg-emerald-50 p-3 text-xs text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
                  <strong>Why the right answer is correct:</strong> {item.whyRight}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Empty state & Recent History */}
      {!activeQuiz && !review && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7 rounded-2xl border border-dashed border-slate-300 bg-white/60 p-10 text-center dark:border-slate-800 dark:bg-slate-900/40">
            <HelpCircle className="mx-auto h-9 w-9 text-indigo-500" />
            <h3 className="mt-3 text-lg font-semibold text-slate-900 dark:text-white">
              Test your understanding
            </h3>
            <p className="mx-auto mt-1 max-w-md text-sm text-slate-600 dark:text-slate-400">
              Click <strong>Start New Quiz</strong> to generate cited MCQs. Every wrong answer is explained and tracked in <strong>Weak Areas</strong>.
            </p>
          </div>

          <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/70">
            <div className="mb-3 flex items-center gap-2">
              <History className="h-4 w-4 text-slate-500" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Recent Attempts
              </h3>
            </div>
            {history.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No quizzes taken in this notebook yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {history.slice(0, 6).map((h) => (
                  <div key={h._id} className="flex items-center justify-between py-2.5 text-xs">
                    <div>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {h.score}/{h.totalQuestions} ({Math.round((h.score / h.totalQuestions) * 100)}%)
                      </span>
                      <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] uppercase text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {h.mode === 'weak_topics' ? 'Weak Drill' : 'General'}
                      </span>
                    </div>
                    <span className="text-slate-400">
                      {new Date(h.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
