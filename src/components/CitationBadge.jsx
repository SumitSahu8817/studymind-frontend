import { FileText, Image as ImageIcon, StickyNote } from 'lucide-react';

function resolveSourceType(type, label = '') {
  if (type === 'pdf' || type === 'image' || type === 'text') return type;
  const lower = String(label).toLowerCase();
  if (lower.includes('page ')) return 'pdf';
  if (lower.includes('image')) return 'image';
  return 'text';
}

export function getSourceTypeMeta(type, citationLabel = '') {
  const kind = resolveSourceType(type, citationLabel);
  if (kind === 'pdf') {
    return { kind: 'pdf', label: 'PDF Document', Icon: FileText };
  }
  if (kind === 'image') {
    return { kind: 'image', label: 'OCR Image Note', Icon: ImageIcon };
  }
  return { kind: 'text', label: 'Pasted Note', Icon: StickyNote };
}

/**
 * Clickable citation badge for Chat, Cheat Sheets, Flashcards, and Quiz Explanations.
 */
export default function CitationBadge({
  label,
  indexNumber = null,
  sourceType = '',
  active = false,
  onClick,
  title,
  compact = false,
}) {
  const { Icon } = getSourceTypeMeta(sourceType, label);

  return (
    <button
      type="button"
      onClick={onClick}
      title={title || `Inspect source chunk: ${label}`}
      className={`inline-flex items-center gap-1.5 rounded-lg border font-medium transition ${
        compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
      } ${
        active
          ? 'border-indigo-500 bg-indigo-500/15 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-500/20 dark:text-indigo-200'
          : 'border-indigo-500/25 bg-indigo-500/8 text-indigo-700 hover:border-indigo-500/60 hover:bg-indigo-500/15 dark:border-indigo-400/25 dark:bg-indigo-500/10 dark:text-indigo-300 dark:hover:border-indigo-400/50 dark:hover:bg-indigo-500/20'
      }`}
    >
      <Icon className="h-3 w-3 shrink-0 opacity-85" aria-hidden="true" />
      {indexNumber !== null && (
        <span className="font-bold text-indigo-600 dark:text-indigo-300">[{indexNumber}]</span>
      )}
      <span className="max-w-[220px] truncate">{label}</span>
    </button>
  );
}
