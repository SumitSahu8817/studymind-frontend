import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Hash,
  Sparkles,
  X,
} from 'lucide-react';
import { getChunkDetailApi, resolveChunkApi } from '../api/notebooks.js';
import { getApiError } from '../api/auth.js';
import { getSourceTypeMeta } from './CitationBadge.jsx';
import { ChunkInspectorSkeleton } from './Skeletons.jsx';

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'which', 'where', 'when',
  'what', 'into', 'only', 'using', 'used', 'such', 'are', 'was', 'were', 'have',
  'has', 'can', 'not', 'but', 'than', 'then', 'page', 'note', 'image', 'source',
]);

function extractKeywords(snippet) {
  const tokens = String(snippet || '')
    .replace(/\[(\d+)\]/g, ' ')
    .replace(/[^a-zA-Z0-9\s-]/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 4 && !STOP_WORDS.has(t.toLowerCase()));

  return [...new Set(tokens)].sort((a, b) => b.length - a.length).slice(0, 12);
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function renderHighlightedChunk(text, snippet) {
  const sourceText = String(text || '');
  if (!sourceText) return null;

  const cleanSnippet = String(snippet || '')
    .replace(/\[(\d+)\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // 1) Try highlighting the strongest matching sentence or direct clause first
  if (cleanSnippet.length >= 16) {
    const clauses = cleanSnippet
      .split(/[.!?\n;:]/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 18);

    for (const clause of clauses) {
      const idx = sourceText.toLowerCase().indexOf(clause.toLowerCase());
      if (idx !== -1) {
        return (
          <>
            {sourceText.slice(0, idx)}
            <mark className="rounded bg-amber-300/60 px-1 py-0.5 text-slate-950 dark:bg-amber-400/30 dark:text-amber-100">
              {sourceText.slice(idx, idx + clause.length)}
            </mark>
            {sourceText.slice(idx + clause.length)}
          </>
        );
      }
    }
  }

  // 2) Fallback: highlight top significant terms from the cited answer/claim
  const keywords = extractKeywords(cleanSnippet);
  if (keywords.length === 0) return sourceText;

  const pattern = new RegExp(`(${keywords.map(escapeRegExp).join('|')})`, 'gi');
  const parts = sourceText.split(pattern);
  const keywordSet = new Set(keywords.map((k) => k.toLowerCase()));

  return parts.map((part, idx) =>
    keywordSet.has(part.toLowerCase()) ? (
      <mark
        key={idx}
        className="rounded bg-amber-300/55 px-0.5 text-slate-950 dark:bg-amber-400/25 dark:text-amber-100"
      >
        {part}
      </mark>
    ) : (
      <Fragment key={idx}>{part}</Fragment>
    )
  );
}

function getFocusableElements(container) {
  if (!container) return [];
  const selectors = [
    'a[href]',
    'button:not([disabled])',
    'textarea:not([disabled])',
    'input:not([disabled])',
    'select:not([disabled])',
    '[tabindex]:not([tabindex="-1"])',
  ].join(',');

  return [...container.querySelectorAll(selectors)].filter(
    (el) => el.offsetParent !== null || el === document.activeElement
  );
}

export default function SourceInspectorDrawer({
  isOpen,
  notebookId,
  citations = [],
  activeIndex = 0,
  onChangeIndex,
  onClose,
}) {
  const drawerRef = useRef(null);
  const closeBtnRef = useRef(null);
  const previousFocusRef = useRef(null);
  const chunkCacheRef = useRef(new Map());

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [resolvedChunk, setResolvedChunk] = useState(null);

  const safeIndex = citations.length > 0 ? Math.min(Math.max(activeIndex, 0), citations.length - 1) : 0;
  const activeCitation = citations[safeIndex] || null;

  // Restore focus cleanly when drawer closes
  useEffect(() => {
    if (isOpen) {
      previousFocusRef.current = document.activeElement;
      const timer = setTimeout(() => {
        closeBtnRef.current?.focus();
      }, 20);
      return () => clearTimeout(timer);
    }

    if (previousFocusRef.current && typeof previousFocusRef.current.focus === 'function') {
      previousFocusRef.current.focus();
      previousFocusRef.current = null;
    }
    return undefined;
  }, [isOpen]);

  // Focus trap + Escape key handling while drawer is open
  useEffect(() => {
    if (!isOpen) return undefined;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }

      if (e.key === 'Tab') {
        const focusables = getFocusableElements(drawerRef.current);
        if (focusables.length === 0) {
          e.preventDefault();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];

        if (e.shiftKey) {
          if (document.activeElement === first || !drawerRef.current?.contains(document.activeElement)) {
            e.preventDefault();
            last.focus();
          }
        } else if (document.activeElement === last || !drawerRef.current?.contains(document.activeElement)) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Lock body scroll while drawer is open
  useEffect(() => {
    if (!isOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  // Fetch chunk details from GET /api/notebooks/:notebookId/chunks/:chunkId (or fallback resolve)
  useEffect(() => {
    if (!isOpen || !activeCitation) {
      setResolvedChunk(null);
      setError('');
      return undefined;
    }

    // Read-only demo / shared pages already provide inline chunk text
    if (!notebookId) {
      setResolvedChunk({
        chunkId: activeCitation.chunkId || '',
        sourceTitle: activeCitation.sourceTitle || activeCitation.label || 'Study Source',
        sourceType: activeCitation.sourceType || '',
        citationLabel: activeCitation.citationLabel || activeCitation.label || 'Source',
        pageNumber: activeCitation.pageNumber ?? null,
        chunkIndex: activeCitation.chunkIndex ?? null,
        text: activeCitation.text || '',
      });
      setLoading(false);
      setError('');
      return undefined;
    }

    const cacheKey = activeCitation.chunkId
      ? `${notebookId}:id:${activeCitation.chunkId}`
      : `${notebookId}:res:${activeCitation.label || activeCitation.citationLabel || ''}:${(activeCitation.snippet || '').slice(0, 60)}`;

    if (chunkCacheRef.current.has(cacheKey)) {
      setResolvedChunk(chunkCacheRef.current.get(cacheKey));
      setLoading(false);
      setError('');
      return undefined;
    }

    let cancelled = false;
    setLoading(true);
    setError('');

    const loader = activeCitation.chunkId
      ? getChunkDetailApi(notebookId, activeCitation.chunkId)
      : resolveChunkApi(notebookId, {
          citation: activeCitation.label || activeCitation.citationLabel || activeCitation.sourceTitle || '',
          snippet: activeCitation.snippet || '',
        });

    loader
      .then((chunk) => {
        if (cancelled) return;
        chunkCacheRef.current.set(cacheKey, chunk);
        setResolvedChunk(chunk);
      })
      .catch((err) => {
        if (cancelled) return;
        if (activeCitation.text) {
          setResolvedChunk({
            chunkId: activeCitation.chunkId || '',
            sourceTitle: activeCitation.sourceTitle || 'Uploaded Source',
            sourceType: activeCitation.sourceType || 'text',
            citationLabel: activeCitation.citationLabel || activeCitation.label || 'Source',
            pageNumber: activeCitation.pageNumber ?? null,
            text: activeCitation.text,
          });
        } else {
          setError(getApiError(err, 'Failed to load cited source passage.').message);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, notebookId, activeCitation]);

  const highlightedText = useMemo(
    () =>
      renderHighlightedChunk(
        resolvedChunk?.text || activeCitation?.text || '',
        activeCitation?.snippet || ''
      ),
    [resolvedChunk, activeCitation]
  );

  if (!isOpen || !activeCitation) return null;

  const displayTitle = resolvedChunk?.sourceTitle || activeCitation.sourceTitle || activeCitation.label || 'Source Material';
  const displayLabel = resolvedChunk?.citationLabel || activeCitation.citationLabel || activeCitation.label || 'Reference';
  const displayType = resolvedChunk?.sourceType || activeCitation.sourceType || '';
  const { Icon: SourceIcon, label: typeLabel } = getSourceTypeMeta(displayType, displayLabel);
  const canNavigate = citations.length > 1;

  return (
    <div className="print:hidden fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Right Slide-Over Panel */}
      <aside
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="source-inspector-title"
        aria-describedby="source-inspector-body"
        className="sm-surface-3 relative z-10 flex h-full w-full max-w-lg flex-col border-l border-slate-200 dark:border-slate-800"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200/80 px-5 py-4 dark:border-slate-800">
          <div className="flex min-w-0 items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-300">
              <SourceIcon className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                  {typeLabel}
                </span>
                <span className="inline-flex items-center rounded-md bg-indigo-500/12 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 dark:text-indigo-200">
                  {displayLabel}
                </span>
                {resolvedChunk?.chunkIndex !== undefined && resolvedChunk?.chunkIndex !== null && (
                  <span className="inline-flex items-center gap-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    <Hash className="h-3 w-3" aria-hidden="true" />
                    Chunk {resolvedChunk.chunkIndex + 1}
                  </span>
                )}
              </div>
              <h2
                id="source-inspector-title"
                className="mt-1 truncate text-base font-bold text-slate-900 dark:text-white"
              >
                {displayTitle}
              </h2>
            </div>
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close source inspector"
            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div id="source-inspector-body" className="flex-1 space-y-4 overflow-y-auto p-5">
          {activeCitation.snippet && (
            <div className="sm-surface-2 rounded-xl p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Cited Claim / Study Item
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                {activeCitation.snippet}
              </p>
            </div>
          )}

          <div className="sm-surface-1 rounded-2xl p-4">
            <div className="mb-3 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                Exact Extracted Passage
              </span>
              {activeCitation.score > 0 && (
                <span>Match {(activeCitation.score * 100).toFixed(0)}%</span>
              )}
            </div>

            {loading ? (
              <ChunkInspectorSkeleton />
            ) : error ? (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-700 dark:text-rose-300">
                {error}
              </div>
            ) : (
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                {highlightedText}
              </p>
            )}
          </div>
        </div>

        {/* Footer: Prev / Next Citation Navigation */}
        <div className="flex items-center justify-between border-t border-slate-200/80 px-5 py-3.5 dark:border-slate-800">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Citation <strong className="text-slate-900 dark:text-white">{safeIndex + 1}</strong> of{' '}
            {citations.length}
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!canNavigate}
              onClick={() => onChangeIndex(safeIndex > 0 ? safeIndex - 1 : citations.length - 1)}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Prev
            </button>
            <button
              type="button"
              disabled={!canNavigate}
              onClick={() => onChangeIndex(safeIndex < citations.length - 1 ? safeIndex + 1 : 0)}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}
