import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  HelpCircle,
  History,
  Loader2,
  Sparkles,
  Target,
  XCircle,
} from 'lucide-react';
import {
  generateQuizApi,
  getQuizAttemptApi,
  getQuizHistoryApi,
  submitQuizApi,
} from '../api/study.js';
import { getApiError } from '../api/auth.js';
import { useToast } from '../context/ToastContext.jsx';
import CitationBadge from './CitationBadge.jsx';
import { QuizSkeleton } from './Skeletons.jsx';

export default function QuizTab({
  notebookId,
  isSample = false,
  sources,
  weakRequest,
  onClearWeakRequest,
  onQuizCompleted,
  onInspectCitations,
  activeInspectorChunkId,
  triggerStartKey = 0,
}) {
  const toast = useToast();
  const readySources = sources.filter((s) => s.status === 'ready');
  const autoOpenedSampleRef = useRef(false);

  const [count, setCount] = useState(5);
  const [generating, setGenerating] = useState(false);
  const [loadingAttempt, setLoadingAttempt] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [activeQuiz, setActiveQuiz] = useState(null); // { mode, focusTopics, questions }
  const [answers, setAnswers] = useState({});
  const [review, setReview] = useState(null);
  const [history, setHistory] = useState([]);

  const openAttemptReview = async (attemptId, silent = false) => {
    setLoadingAttempt(true);
    try {
      const attempt = await getQuizAttemptApi(notebookId, attemptId);
      setReview(attempt);
      setActiveQuiz(null);
    } catch (err) {
      if (!silent) toast.error(getApiError(err, 'Failed to load quiz details').message);
    } finally {
      setLoadingAttempt(false);
    }
  };

  useEffect(() => {
    let active = true;
    autoOpenedSampleRef.current = false;
    setReview(null);
    setActiveQuiz(null);

    getQuizHistoryApi(notebookId)
      .then((list) => {
        if (!active) return;
        setHistory(list);
        if (isSample && list.length > 0 && !autoOpenedSampleRef.current) {
          autoOpenedSampleRef.current = true;
          openAttemptReview(list[0]._id, true);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notebookId, isSample]);

  const startQuiz = async (mode = 'general', topic = '') => {
    if (generating || readySources.length === 0) return;
    setGenerating(true);
    setReview(null);
    setAnswers({});
    try {
      const quiz = await generateQuizApi(notebookId, { mode, topic, count });
      setActiveQuiz(quiz);
      onQuizCompleted?.();
      toast.success(
        mode === 'weak_topics'
          ? 'Generated targeted quiz on weak topics!'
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

  // Trigger quiz generation from Command Palette ("Start Quiz")
  useEffect(() => {
    if (triggerStartKey > 0 && !generating && readySources.length > 0) {
      startQuiz('general');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [triggerStartKey]);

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

  const reviewCitations = useMemo(() => {
    if (!review?.results) return [];
    return review.results.map((item) => ({
      chunkId: item.chunkId || '',
      label: item.citation,
      citationLabel: item.citation.split('•')[1]?.trim() || item.citation,
      sourceTitle: item.citation.split('•')[0]?.trim() || 'Uploaded Source',
      snippet: `${item.question} — ${item.whyRight}`,
    }));
  }, [review]);

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div className="sm-surface-1 flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <select
            value={count}
            onChange={(e) => setCount(Number(e.target.value))}
            disabled={generating}
            aria-label="Quiz question count"
            className="sm-surface-2 rounded-xl px-3 py-2 text-sm text-slate-800 outline-none focus:border-indigo-500 dark:text-slate-100"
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
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2 text-sm font-semibold text-amber-800 transition hover:bg-amber-500/20 disabled:cursor-not-allowed disabled:opacity-60 dark:text-amber-300"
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

      {/* Loading Skeleton */}
      {(generating || loadingAttempt) && <QuizSkeleton />}

      {/* Active Quiz Form */}
      {!generating && !loadingAttempt && activeQuiz && (
        <form onSubmit={handleSubmitQuiz} className="space-y-4">
          <div className="flex items-center justify-between rounded-xl bg-indigo-500/12 px-4 py-2.5 text-xs font-semibold text-indigo-800 dark:text-indigo-200">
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
            <div key={qIdx} className="sm-surface-1 rounded-2xl p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                  Question {qIdx + 1}
                </span>
                <span className="sm-surface-2 rounded-full px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:text-slate-300">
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
                          ? 'border-indigo-500 bg-indigo-500/12 text-slate-900 dark:text-white'
                          : 'sm-surface-2 text-slate-700 hover:border-indigo-400/50 dark:text-slate-300'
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
      {!generating && !loadingAttempt && review && (
        <div className="space-y-4">
          <div className="flex flex-col gap-4 rounded-2xl border border-indigo-500/30 bg-indigo-500/10 p-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-300">
                  Quiz Results &amp; Cited Explanations
                </p>
                {isSample && (
                  <span className="rounded-full bg-indigo-600 px-2 py-0.5 text-[10px] font-semibold uppercase text-white">
                    Sample Quiz
                  </span>
                )}
              </div>
              <h2 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
                Score: {review.score} / {review.totalQuestions} ({review.percentage}%)
              </h2>
              {review.wrongTopics?.length > 0 && (
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                  Missed topics: <span className="font-medium">{review.wrongTopics.join(', ')}</span>
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setReview(null)}
                className="sm-surface-1 inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Quiz Overview
              </button>
              <button
                type="button"
                onClick={() => startQuiz('weak_topics')}
                className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-400"
              >
                <Target className="h-4 w-4" />
                Practice Weak Topics
              </button>
            </div>
          </div>

          {review.results.map((item, idx) => (
            <div
              key={item.index}
              className={`sm-surface-1 rounded-2xl border p-5 ${
                item.isCorrect
                  ? 'border-emerald-500/30'
                  : 'border-rose-500/30'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {item.isCorrect ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                  ) : (
                    <XCircle className="h-5 w-5 text-rose-500" />
                  )}
                  <span className="text-sm font-bold text-slate-900 dark:text-white">
                    Question {item.index + 1}
                  </span>
                  <span className="sm-surface-2 rounded-full px-2.5 py-0.5 text-xs text-slate-600 dark:text-slate-300">
                    {item.topic}
                  </span>
                </div>
                <CitationBadge
                  compact
                  label={item.citation}
                  active={Boolean(
                    activeInspectorChunkId && item.chunkId && activeInspectorChunkId === item.chunkId
                  )}
                  onClick={() => onInspectCitations?.(reviewCitations, idx)}
                />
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
                    <div className="mt-2 rounded-xl border border-rose-500/20 bg-rose-500/10 p-3 text-xs text-rose-900 dark:text-rose-200">
                      <strong>Why your choice is wrong:</strong> {item.whyWrong}
                    </div>
                  </>
                )}

                <div className="mt-2 rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3 text-xs text-emerald-950 dark:text-emerald-200">
                  <strong>Explanation:</strong> {item.whyRight}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Empty state & Clickable Recent History */}
      {!generating && !loadingAttempt && !activeQuiz && !review && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="sm-surface-1 lg:col-span-7 rounded-2xl border-dashed p-10 text-center">
            <HelpCircle className="mx-auto h-9 w-9 text-indigo-500" />
            <h3 className="mt-3 text-lg font-semibold text-slate-900 dark:text-white">
              Test your understanding
            </h3>
            <p className="mx-auto mt-1 max-w-md text-sm text-slate-600 dark:text-slate-400">
              Click <strong>Start New Quiz</strong> to generate cited MCQs, or click any past attempt on the right to review explanations and inspect source citations.
            </p>
          </div>

          <div className="sm-surface-1 lg:col-span-5 rounded-2xl p-5">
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
              <div className="divide-y divide-slate-200/70 dark:divide-slate-800">
                {history.slice(0, 6).map((h) => (
                  <div key={h._id} className="flex items-center justify-between gap-2 py-2.5 text-xs">
                    <div>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {h.score}/{h.totalQuestions} ({Math.round((h.score / h.totalQuestions) * 100)}%)
                      </span>
                      <span className="sm-surface-2 ml-2 rounded px-1.5 py-0.5 text-[10px] uppercase text-slate-600 dark:text-slate-300">
                        {h.mode === 'weak_topics' ? 'Weak Drill' : 'General'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-slate-400">
                        {new Date(h.createdAt).toLocaleDateString()}
                      </span>
                      <button
                        type="button"
                        onClick={() => openAttemptReview(h._id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-indigo-500/12 px-2 py-1 font-semibold text-indigo-700 transition hover:bg-indigo-500/20 dark:text-indigo-300"
                      >
                        <Eye className="h-3 w-3" />
                        Review
                      </button>
                    </div>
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
