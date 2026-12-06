import { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Layers,
  Loader2,
  RotateCw,
  Shuffle,
  Sparkles,
} from 'lucide-react';
import { generateFlashcardsApi, listFlashcardSetsApi } from '../api/study.js';
import { getApiError } from '../api/auth.js';
import { useToast } from '../context/ToastContext.jsx';

export default function FlashcardsTab({ notebookId, sources, onQuotaChanged }) {
  const toast = useToast();
  const readySources = sources.filter((s) => s.status === 'ready');

  const [sets, setSets] = useState([]);
  const [activeSetId, setActiveSetId] = useState('');
  const [cards, setCards] = useState([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [count, setCount] = useState(10);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    listFlashcardSetsApi(notebookId)
      .then((list) => {
        if (!active) return;
        setSets(list);
        if (list.length > 0) {
          setActiveSetId(list[0]._id);
          setCards(list[0].cards || []);
          setCurrentIdx(0);
          setFlipped(false);
        }
      })
      .catch((err) => {
        if (active) toast.error(getApiError(err, 'Failed to load flashcards').message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [notebookId, toast]);

  const handleSelectSet = (setId) => {
    setActiveSetId(setId);
    const found = sets.find((s) => s._id === setId);
    setCards(found?.cards || []);
    setCurrentIdx(0);
    setFlipped(false);
  };

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      const newSet = await generateFlashcardsApi(notebookId, { count });
      setSets((prev) => [newSet, ...prev]);
      setActiveSetId(newSet._id);
      setCards(newSet.cards || []);
      setCurrentIdx(0);
      setFlipped(false);
      onQuotaChanged?.();
      toast.success(`Generated ${newSet.cards.length} flashcards!`);
    } catch (err) {
      toast.error(getApiError(err, 'Failed to generate flashcards').message);
    } finally {
      setGenerating(false);
    }
  };

  const handleShuffle = () => {
    if (cards.length < 2) return;
    const copy = [...cards];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    setCards(copy);
    setCurrentIdx(0);
    setFlipped(false);
    toast.info('Cards shuffled.');
  };

  const goPrev = () => {
    setFlipped(false);
    setCurrentIdx((prev) => (prev > 0 ? prev - 1 : cards.length - 1));
  };

  const goNext = () => {
    setFlipped(false);
    setCurrentIdx((prev) => (prev < cards.length - 1 ? prev + 1 : 0));
  };

  const currentCard = cards[currentIdx];

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900/70">
        <div className="flex flex-wrap items-center gap-3">
          {sets.length > 0 && (
            <select
              value={activeSetId}
              onChange={(e) => handleSelectSet(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              {sets.map((s, idx) => (
                <option key={s._id} value={s._id}>
                  Set #{sets.length - idx} ({s.cards?.length || 0} cards)
                </option>
              ))}
            </select>
          )}

          <select
            value={count}
            onChange={(e) => setCount(Number(e.target.value))}
            disabled={generating}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          >
            <option value={6}>6 cards</option>
            <option value={10}>10 cards</option>
            <option value={15}>15 cards</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          {cards.length > 1 && (
            <button
              type="button"
              onClick={handleShuffle}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Shuffle className="h-3.5 w-3.5" />
              Shuffle
            </button>
          )}
          <button
            type="button"
            onClick={handleGenerate}
            disabled={generating || readySources.length === 0}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {generating ? 'Generating...' : 'Generate Flashcards'}
          </button>
        </div>
      </div>

      {loading ? (
        <div className="mx-auto h-72 max-w-xl animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
      ) : !currentCard ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white/60 p-12 text-center dark:border-slate-800 dark:bg-slate-900/40">
          <Layers className="mx-auto h-9 w-9 text-indigo-500" />
          <h3 className="mt-3 text-lg font-semibold text-slate-900 dark:text-white">
            No flashcards yet
          </h3>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-600 dark:text-slate-400">
            Generate active-recall flashcards from your notebook sources and practice with flip cards.
          </p>
        </div>
      ) : (
        <div className="mx-auto max-w-2xl space-y-5">
          {/* Interactive Flip Card */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => setFlipped((prev) => !prev)}
            onKeyDown={(e) => {
              if (e.key === ' ' || e.key === 'Enter') {
                e.preventDefault();
                setFlipped((prev) => !prev);
              } else if (e.key === 'ArrowRight') {
                goNext();
              } else if (e.key === 'ArrowLeft') {
                goPrev();
              }
            }}
            className="perspective-1000 cursor-pointer select-none focus:outline-none"
          >
            <div
              className={`relative min-h-[280px] w-full rounded-3xl border transition-all duration-300 shadow-sm ${
                flipped
                  ? 'border-indigo-300 bg-indigo-50/70 dark:border-indigo-700 dark:bg-indigo-950/50'
                  : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
              } flex flex-col justify-between p-7 sm:p-9`}
            >
              <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider">
                <span className={flipped ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400'}>
                  {flipped ? 'Answer' : 'Prompt / Question'}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium normal-case text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  <RotateCw className="h-3 w-3" />
                  Click to flip
                </span>
              </div>

              <div className="my-6 text-center">
                <p className="text-lg font-medium leading-relaxed text-slate-900 sm:text-xl dark:text-white">
                  {flipped ? currentCard.back : currentCard.front}
                </p>
              </div>

              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>
                  Card {currentIdx + 1} of {cards.length}
                </span>
                <span className="rounded-md bg-indigo-50 px-2 py-0.5 font-medium text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                  {currentCard.citation}
                </span>
              </div>
            </div>
          </div>

          {/* Navigation */}
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={goPrev}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <ChevronLeft className="h-4 w-4" />
              Previous
            </button>

            <div className="flex gap-1.5">
              {cards.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setFlipped(false);
                    setCurrentIdx(idx);
                  }}
                  aria-label={`Go to card ${idx + 1}`}
                  className={`h-2 rounded-full transition-all ${
                    idx === currentIdx
                      ? 'w-6 bg-indigo-600 dark:bg-indigo-400'
                      : 'w-2 bg-slate-300 dark:bg-slate-700'
                  }`}
                />
              ))}
            </div>

            <button
              type="button"
              onClick={goNext}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
