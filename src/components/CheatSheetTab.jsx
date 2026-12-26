import { useEffect, useMemo, useState } from 'react';
import {
  BookMarked,
  Download,
  Loader2,
  Printer,
  RefreshCw,
  Sigma,
  Sparkles,
  Zap,
} from 'lucide-react';
import { generateCheatSheetApi, getCheatSheetApi } from '../api/study.js';
import { getApiError } from '../api/auth.js';
import { useToast } from '../context/ToastContext.jsx';
import MathText from './MathText.jsx';
import CitationBadge from './CitationBadge.jsx';
import { CheatSheetSkeleton } from './Skeletons.jsx';

function buildCheatSheetMarkdown(notebookTitle, content) {
  const lines = [`# ${notebookTitle} — Cheat Sheet`, ''];

  if (content.formulas?.length > 0) {
    lines.push('## Key Formulas', '');
    content.formulas.forEach((f) => {
      lines.push(`### ${f.title}`);
      lines.push(`$$${f.formula}$$`);
      if (f.description) lines.push(`${f.description}`);
      lines.push(`*Source: ${f.citation}*`, '');
    });
  }

  if (content.definitions?.length > 0) {
    lines.push('## Core Definitions', '');
    content.definitions.forEach((d) => {
      lines.push(`- **${d.term}:** ${d.definition} *(${d.citation})*`);
    });
    lines.push('');
  }

  if (content.highYieldPoints?.length > 0) {
    lines.push('## High-Yield Exam Points', '');
    content.highYieldPoints.forEach((p) => {
      lines.push(`- ${p.point} *(${p.citation})*`);
    });
    lines.push('');
  }

  return lines.join('\n');
}

function buildCheatSheetCitations(content) {
  if (!content) return { list: [], formulaStart: 0, defStart: 0, pointStart: 0 };

  const list = [];
  const formulaStart = 0;
  (content.formulas || []).forEach((f) => {
    list.push({
      chunkId: f.chunkId || '',
      label: f.citation,
      citationLabel: f.citation.split('•')[1]?.trim() || f.citation,
      sourceTitle: f.citation.split('•')[0]?.trim() || 'Uploaded Source',
      snippet: `${f.title}: ${f.description || f.formula}`,
    });
  });

  const defStart = list.length;
  (content.definitions || []).forEach((d) => {
    list.push({
      chunkId: d.chunkId || '',
      label: d.citation,
      citationLabel: d.citation.split('•')[1]?.trim() || d.citation,
      sourceTitle: d.citation.split('•')[0]?.trim() || 'Uploaded Source',
      snippet: `${d.term}: ${d.definition}`,
    });
  });

  const pointStart = list.length;
  (content.highYieldPoints || []).forEach((p) => {
    list.push({
      chunkId: p.chunkId || '',
      label: p.citation,
      citationLabel: p.citation.split('•')[1]?.trim() || p.citation,
      sourceTitle: p.citation.split('•')[0]?.trim() || 'Uploaded Source',
      snippet: p.point,
    });
  });

  return { list, formulaStart, defStart, pointStart };
}

export default function CheatSheetTab({
  notebookId,
  notebookTitle,
  sources,
  onQuotaChanged,
  onInspectCitations,
  activeInspectorChunkId,
  triggerGenerateKey = 0,
}) {
  const toast = useToast();
  const readySources = sources.filter((s) => s.status === 'ready');

  const [selectedSourceId, setSelectedSourceId] = useState('');
  const [cheatSheet, setCheatSheet] = useState(null);
  const [isCached, setIsCached] = useState(false);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    getCheatSheetApi(notebookId, selectedSourceId || null)
      .then((doc) => {
        if (!active) return;
        setCheatSheet(doc);
        setIsCached(Boolean(doc));
      })
      .catch(() => {
        if (active) setCheatSheet(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [notebookId, selectedSourceId]);

  const handleGenerate = async (regenerate = false) => {
    if (generating || readySources.length === 0) return;
    setGenerating(true);
    try {
      const data = await generateCheatSheetApi(notebookId, {
        sourceId: selectedSourceId || null,
        regenerate,
      });
      setCheatSheet(data.cheatSheet);
      setIsCached(Boolean(data.cached));
      if (!data.cached) onQuotaChanged?.();
      toast.success(
        data.cached ? 'Loaded cached cheat sheet (sources unchanged).' : 'Cheat sheet generated!'
      );
    } catch (err) {
      toast.error(getApiError(err, 'Failed to generate cheat sheet').message);
    } finally {
      setGenerating(false);
    }
  };

  useEffect(() => {
    if (triggerGenerateKey > 0 && !loading && readySources.length > 0) {
      handleGenerate(Boolean(cheatSheet));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [triggerGenerateKey]);

  const handleExportMarkdown = () => {
    if (!cheatSheet?.content) return;
    const md = buildCheatSheetMarkdown(notebookTitle, cheatSheet.content);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${notebookTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-cheatsheet.md`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Markdown exported!');
  };

  const handleExportPdf = () => {
    window.print();
  };

  const content = cheatSheet?.content;
  const citationIndex = useMemo(() => buildCheatSheetCitations(content), [content]);

  return (
    <div className="space-y-6">
      {/* Controls Bar (hidden when printing PDF) */}
      <div className="print:hidden sm-surface-1 flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={selectedSourceId}
            onChange={(e) => setSelectedSourceId(e.target.value)}
            disabled={readySources.length === 0 || generating}
            aria-label="Filter cheat sheet by source"
            className="sm-surface-2 rounded-xl px-3 py-2 text-sm text-slate-800 outline-none focus:border-indigo-500 dark:text-slate-100"
          >
            <option value="">All Ready Sources ({readySources.length})</option>
            {readySources.map((src) => (
              <option key={src._id} value={src._id}>
                {src.title}
              </option>
            ))}
          </select>

          {cheatSheet && isCached && (
            <span className="rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">
              Cached
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {cheatSheet && (
            <>
              <button
                type="button"
                onClick={handleExportMarkdown}
                className="sm-surface-2 inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-200/70 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Download className="h-3.5 w-3.5" />
                Export MD
              </button>
              <button
                type="button"
                onClick={handleExportPdf}
                className="sm-surface-2 inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-200/70 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Printer className="h-3.5 w-3.5" />
                Export PDF
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => handleGenerate(Boolean(cheatSheet))}
            disabled={generating || readySources.length === 0}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {generating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : cheatSheet ? (
              <RefreshCw className="h-4 w-4" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            {generating ? 'Extracting...' : cheatSheet ? 'Regenerate' : 'Generate Cheat Sheet'}
          </button>
        </div>
      </div>

      {/* Cheat Sheet Body */}
      {loading || generating ? (
        <CheatSheetSkeleton />
      ) : !content ? (
        <div className="sm-surface-1 rounded-2xl border-dashed p-12 text-center">
          <Sparkles className="mx-auto h-9 w-9 text-indigo-500" />
          <h3 className="mt-3 text-lg font-semibold text-slate-900 dark:text-white">
            No cheat sheet generated yet
          </h3>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-600 dark:text-slate-400">
            Extract formulas (with KaTeX math), key definitions, and high-yield exam points with clickable citations back to your notes.
          </p>
        </div>
      ) : (
        <div className="space-y-6 print:space-y-4">
          <div className="hidden print:block border-b border-slate-300 pb-3">
            <h1 className="text-2xl font-bold text-slate-900">{notebookTitle} — StudyMind Cheat Sheet</h1>
          </div>

          {/* Formulas */}
          {content.formulas?.length > 0 && (
            <section className="sm-surface-1 rounded-2xl p-5 print:border-slate-300">
              <div className="mb-4 flex items-center gap-2">
                <Sigma className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Key Formulas ({content.formulas.length})
                </h2>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                {content.formulas.map((item, idx) => (
                  <div
                    key={idx}
                    className="sm-surface-2 rounded-xl p-4 print:bg-white"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                        {item.title}
                      </h3>
                      <CitationBadge
                        compact
                        label={item.citation}
                        active={Boolean(activeInspectorChunkId && item.chunkId && activeInspectorChunkId === item.chunkId)}
                        onClick={() =>
                          onInspectCitations?.(citationIndex.list, citationIndex.formulaStart + idx)
                        }
                      />
                    </div>
                    <div className="my-2 rounded-lg bg-white px-3 py-2 dark:bg-slate-950">
                      <MathText formula={item.formula} displayMode />
                    </div>
                    {item.description && (
                      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                        {item.description}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Definitions */}
          {content.definitions?.length > 0 && (
            <section className="sm-surface-1 rounded-2xl p-5 print:border-slate-300">
              <div className="mb-4 flex items-center gap-2">
                <BookMarked className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Core Definitions ({content.definitions.length})
                </h2>
              </div>
              <div className="divide-y divide-slate-200/70 dark:divide-slate-800">
                {content.definitions.map((item, idx) => (
                  <div key={idx} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-bold text-slate-900 dark:text-white">
                        {item.term}
                      </span>
                      <CitationBadge
                        compact
                        label={item.citation}
                        active={Boolean(activeInspectorChunkId && item.chunkId && activeInspectorChunkId === item.chunkId)}
                        onClick={() =>
                          onInspectCitations?.(citationIndex.list, citationIndex.defStart + idx)
                        }
                      />
                    </div>
                    <p className="mt-1 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                      {item.definition}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* High-Yield Points */}
          {content.highYieldPoints?.length > 0 && (
            <section className="sm-surface-1 rounded-2xl p-5 print:border-slate-300">
              <div className="mb-4 flex items-center gap-2">
                <Zap className="h-5 w-5 text-amber-500" />
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  High-Yield Exam Points ({content.highYieldPoints.length})
                </h2>
              </div>
              <ul className="space-y-2.5">
                {content.highYieldPoints.map((item, idx) => (
                  <li
                    key={idx}
                    className="sm-surface-2 flex flex-wrap items-start justify-between gap-2 rounded-xl p-3 text-sm text-slate-800 dark:text-slate-200 print:bg-white"
                  >
                    <span className="flex-1 leading-relaxed">{item.point}</span>
                    <CitationBadge
                      compact
                      label={item.citation}
                      active={Boolean(activeInspectorChunkId && item.chunkId && activeInspectorChunkId === item.chunkId)}
                      onClick={() =>
                        onInspectCitations?.(citationIndex.list, citationIndex.pointStart + idx)
                      }
                    />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
