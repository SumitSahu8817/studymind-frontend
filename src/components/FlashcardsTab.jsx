import { useEffect, useMemo, useState } from 'react';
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
import CitationBadge from './CitationBadge.jsx';
import { FlashcardSkeleton } from './Skeletons.jsx';

export default function FlashcardsTab({
  notebookId,
  sources,
  onQuotaChanged,
  onInspectCitations,
  activeInspectorChunkId,
}) {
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

  const inspectorCitations = useMemo(
    () =>
      cards.map((card) => ({
        chunkId: card.chunkId || '',
        label: card.citation,
        citationLabel: card.citation.split('•')[1]?.trim() || card.citation,
        sourceTitle: card.citation.split('•')[0]?.trim() || 'Uploaded Source',
        snippet: `${card.front} — ${card.back}`,
      })),
    [cards]
  );

  const currentCard = cards[currentIdx];

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div className="sm-surface-1 flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          {sets.length > 0 && (
            <select
              value={activeSetId}
              onChange={(e) => handleSelectSet(e.target.value)}
              aria-label="Select flashcard set"
              className="sm-surface-2 rounded-xl px-3 py-2 text-sm text-slate-800 outline-none focus:border-indigo-500 dark:text-slate-100"
            >
              {sets.map((s, idx) => (
                <option key={s._id} value={s._id}>
                  {s.title || `Set #${sets.length - idx}`} ({s.cards?.length || 0} cards)
                </option>
              ))}
            </select>
          )}

          <select
            value={count}
            onChange={(e) => setCount(Number(e.target.value))}
            disabled={generating}
            aria-label="Number of flashcards to generate"
            className="sm-surface-2 rounded-xl px-3 py-2 text-sm text-slate-800 outline-none focus:border-indigo-500 dark:text-slate-100"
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
              className="sm-surface-2 inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200/70 dark:text-slate-200 dark:hover:bg-slate-800"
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

      {loading || generating ? (
        <FlashcardSkeleton />
      ) : !currentCard ? (
        <div className="sm-surface-1 rounded-2xl border-dashed p-12 text-center">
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
            aria-label={`Flashcard ${currentIdx + 1} of ${cards.length}: ${flipped ? 'showing answer' : 'showing prompt'}. Press Space or Enter to flip.`}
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
            className="perspective-1000 cursor-pointer select-none rounded-3xl"
          >
            <div
              className={`relative flex min-h-[280px] w-full flex-col justify-between rounded-3xl border p-7 transition-all duration-300 shadow-sm sm:p-9 ${
                flipped
                  ? 'border-indigo-400/70 bg-indigo-50/75 dark:border-indigo-500/60 dark:bg-indigo-950/45'
                  : 'sm-surface-1'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider">
                <span className={flipped ? 'text-indigo-600 dark:text-indigo-300' : 'text-slate-400'}>
                  {flipped ? 'Answer' : 'Prompt / Question'}
                </span>
                <span className="sm-surface-2 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium normal-case text-slate-600 dark:text-slate-300">
                  <RotateCw className="h-3 w-3" />
                  Click or Space to flip
                </span>
              </div>

              <div className="my-6 text-center">
                <p className="text-lg font-medium leading-relaxed text-slate-900 sm:text-xl dark:text-white">
                  {flipped ? currentCard.back : currentCard.front}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span>
                  Card {currentIdx + 1} of {cards.length}
                </span>
                <div onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
                  <CitationBadge
                    compact
                    label={currentCard.citation}
                    active={Boolean(
                      activeInspectorChunkId &&
                      currentCard.chunkId &&
                      activeInspectorChunkId === currentCard.chunkId
                    )}
                    onClick={() => onInspectCitations?.(inspectorCitations, currentIdx)}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Navigation */}
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={goPrev}
              className="sm-surface-1 inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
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
              className="sm-surface-1 inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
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
