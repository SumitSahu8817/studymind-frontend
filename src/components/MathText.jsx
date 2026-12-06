import { useMemo } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';

function stripDelimiters(expr) {
  const trimmed = String(expr || '').trim();
  if (trimmed.startsWith('$$') && trimmed.endsWith('$$')) {
    return trimmed.slice(2, -2).trim();
  }
  if (trimmed.startsWith('$') && trimmed.endsWith('$')) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

export default function MathText({ formula, displayMode = true }) {
  const html = useMemo(() => {
    const cleaned = stripDelimiters(formula);
    if (!cleaned) return '';
    try {
      return katex.renderToString(cleaned, {
        displayMode,
        throwOnError: false,
        strict: false,
      });
    } catch {
      return '';
    }
  }, [formula, displayMode]);

  if (!html) {
    return <code className="font-mono text-sm">{formula}</code>;
  }

  return (
    <div
      className="overflow-x-auto py-1 text-slate-900 dark:text-slate-100"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
