import { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardPaste,
  FileText,
  FileUp,
  Image as ImageIcon,
  Loader2,
  Trash2,
} from 'lucide-react';
import {
  createTextSourceApi,
  deleteSourceApi,
  runImageOcrApi,
  uploadPdfSourceApi,
} from '../api/notebooks.js';
import { getApiError } from '../api/auth.js';
import { useToast } from '../context/ToastContext.jsx';

const MAX_SOURCES = 20;
const MAX_TEXT_CHARS = 50000;

const INPUT_MODES = [
  { id: 'pdf', label: 'Upload PDF', icon: FileUp },
  { id: 'image', label: 'Photo / Image OCR', icon: ImageIcon },
  { id: 'text', label: 'Paste Text', icon: ClipboardPaste },
];

export default function SourcesTab({ notebookId, sources, onSourcesChange }) {
  const toast = useToast();
  const pdfInputRef = useRef(null);
  const imageInputRef = useRef(null);

  const [mode, setMode] = useState('pdf');
  const [uploading, setUploading] = useState(false);

  // PDF state
  const [pdfFile, setPdfFile] = useState(null);
  const [pdfTitle, setPdfTitle] = useState('');

  // Image OCR 2-step state
  const [ocrRunning, setOcrRunning] = useState(false);
  const [ocrDraft, setOcrDraft] = useState(null); // { title, text, originalFileName, confidence }

  // Paste text state
  const [pasteTitle, setPasteTitle] = useState('');
  const [pasteText, setPasteText] = useState('');

  const [deletingId, setDeletingId] = useState(null);

  const limitReached = sources.length >= MAX_SOURCES;

  const handlePdfUpload = async (e) => {
    e.preventDefault();
    if (!pdfFile) {
      toast.error('Please select a PDF file.');
      return;
    }

    setUploading(true);
    try {
      const source = await uploadPdfSourceApi(notebookId, pdfFile, pdfTitle.trim());
      onSourcesChange((prev) => [source, ...prev]);
      setPdfFile(null);
      setPdfTitle('');
      if (pdfInputRef.current) pdfInputRef.current.value = '';
      toast.info('PDF uploaded! Extracting text and generating embeddings...');
    } catch (err) {
      toast.error(getApiError(err).message);
    } finally {
      setUploading(false);
    }
  };

  const handleImageSelected = async (file) => {
    if (!file) return;
    setOcrRunning(true);
    setOcrDraft(null);
    try {
      const result = await runImageOcrApi(file);
      const defaultTitle = file.name.replace(/\.[^.]+$/, '') || 'Handwritten Note';
      setOcrDraft({
        title: defaultTitle,
        text: result.text || '',
        originalFileName: file.name,
        confidence: result.confidence ?? 0,
      });
      if (!result.text) {
        toast.info('OCR finished, but very little text was detected. You can type or edit below.');
      } else {
        toast.success(`OCR extracted text (${result.confidence}% confidence). Review and save below.`);
      }
    } catch (err) {
      toast.error(getApiError(err, 'OCR failed. Try a clearer image.').message);
    } finally {
      setOcrRunning(false);
      if (imageInputRef.current) imageInputRef.current.value = '';
    }
  };

  const handleSaveOcrDraft = async (e) => {
    e.preventDefault();
    if (!ocrDraft) return;
    if (!ocrDraft.title.trim()) {
      toast.error('Please enter a title for this note.');
      return;
    }
    if (ocrDraft.text.trim().length < 10) {
      toast.error('Please enter at least 10 characters of text.');
      return;
    }

    setUploading(true);
    try {
      const source = await createTextSourceApi(notebookId, {
        title: ocrDraft.title.trim(),
        text: ocrDraft.text,
        type: 'image',
        originalFileName: ocrDraft.originalFileName,
      });
      onSourcesChange((prev) => [source, ...prev]);
      setOcrDraft(null);
      toast.info('Note saved! Generating embeddings...');
    } catch (err) {
      toast.error(getApiError(err).message);
    } finally {
      setUploading(false);
    }
  };

  const handlePasteSubmit = async (e) => {
    e.preventDefault();
    if (!pasteTitle.trim()) {
      toast.error('Please enter a title for your note.');
      return;
    }
    if (pasteText.trim().length < 10) {
      toast.error('Note text must be at least 10 characters.');
      return;
    }

    setUploading(true);
    try {
      const source = await createTextSourceApi(notebookId, {
        title: pasteTitle.trim(),
        text: pasteText,
        type: 'text',
      });
      onSourcesChange((prev) => [source, ...prev]);
      setPasteTitle('');
      setPasteText('');
      toast.info('Note added! Generating embeddings...');
    } catch (err) {
      toast.error(getApiError(err).message);
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteSource = async (source) => {
    if (!window.confirm(`Delete "${source.title}" and remove its indexed chunks?`)) return;
    setDeletingId(source._id);
    try {
      await deleteSourceApi(notebookId, source._id);
      onSourcesChange((prev) => prev.filter((item) => item._id !== source._id));
      toast.success('Source deleted.');
    } catch (err) {
      toast.error(getApiError(err).message);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Left: Ingestion Panel */}
      <div className="lg:col-span-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/70">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Add Study Material
            </h2>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {sources.length} / {MAX_SOURCES} sources
            </span>
          </div>

          {/* Mode Tabs */}
          <div className="mt-4 grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-slate-950">
            {INPUT_MODES.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setMode(id)}
                className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-medium transition ${
                  mode === id
                    ? 'bg-white text-indigo-600 shadow-xs dark:bg-slate-800 dark:text-indigo-400'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{label}</span>
              </button>
            ))}
          </div>

          {limitReached && (
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-800/70 dark:bg-amber-950/60 dark:text-amber-300">
              Maximum 20 sources reached for this notebook. Delete an existing source to add more.
            </div>
          )}

          {/* Mode 1: PDF Upload */}
          {mode === 'pdf' && (
            <form onSubmit={handlePdfUpload} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Custom title (optional)
                </label>
                <input
                  type="text"
                  maxLength={200}
                  value={pdfTitle}
                  onChange={(e) => setPdfTitle(e.target.value)}
                  placeholder="Defaults to PDF filename"
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  PDF file (max 10 MB)
                </label>
                <input
                  ref={pdfInputRef}
                  type="file"
                  accept="application/pdf,.pdf"
                  disabled={limitReached || uploading}
                  onChange={(e) => setPdfFile(e.target.files?.[0] || null)}
                  className="mt-1 block w-full cursor-pointer rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3 text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-600 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
                />
                <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                  Each page keeps its exact citation (e.g. &ldquo;Page 3&rdquo;). Scanned PDFs without text should use Photo / Image OCR.
                </p>
              </div>

              <button
                type="submit"
                disabled={limitReached || uploading || !pdfFile}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {uploading && <Loader2 className="h-4 w-4 animate-spin" />}
                {uploading ? 'Uploading...' : 'Upload & Index PDF'}
              </button>
            </form>
          )}

          {/* Mode 2: Image OCR (2-step) */}
          {mode === 'image' && (
            <div className="mt-4 space-y-4">
              {!ocrDraft ? (
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Upload photo of notes (PNG, JPG, WEBP — max 5 MB)
                  </label>
                  <input
                    ref={imageInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    disabled={limitReached || ocrRunning}
                    onChange={(e) => handleImageSelected(e.target.files?.[0])}
                    className="mt-1 block w-full cursor-pointer rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3 text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-600 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
                  />
                  {ocrRunning && (
                    <div className="mt-3 flex items-center gap-2 rounded-xl bg-indigo-50 p-3 text-xs font-medium text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Running Tesseract OCR on image... Nothing is saved until you review.
                    </div>
                  )}
                </div>
              ) : (
                <form onSubmit={handleSaveOcrDraft} className="space-y-3">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span>Review &amp; fix OCR text before saving</span>
                    <span className="rounded bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                      {ocrDraft.confidence}% confidence
                    </span>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Source title
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={200}
                      value={ocrDraft.title}
                      onChange={(e) =>
                        setOcrDraft((prev) => ({ ...prev, title: e.target.value }))
                      }
                      className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Extracted text (editable)
                    </label>
                    <textarea
                      rows={8}
                      required
                      maxLength={MAX_TEXT_CHARS}
                      value={ocrDraft.text}
                      onChange={(e) =>
                        setOcrDraft((prev) => ({ ...prev, text: e.target.value }))
                      }
                      className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setOcrDraft(null)}
                      className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      Discard
                    </button>
                    <button
                      type="submit"
                      disabled={limitReached || uploading}
                      className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-60"
                    >
                      {uploading && <Loader2 className="h-4 w-4 animate-spin" />}
                      Save to Notebook
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* Mode 3: Paste Text */}
          {mode === 'text' && (
            <form onSubmit={handlePasteSubmit} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Note title
                </label>
                <input
                  type="text"
                  required
                  maxLength={200}
                  value={pasteTitle}
                  onChange={(e) => setPasteTitle(e.target.value)}
                  placeholder="e.g., Normalization Cheat Notes"
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Study text
                  </label>
                  <span className="text-xs text-slate-400">
                    {pasteText.length.toLocaleString()} / {MAX_TEXT_CHARS.toLocaleString()}
                  </span>
                </div>
                <textarea
                  rows={8}
                  required
                  maxLength={MAX_TEXT_CHARS}
                  value={pasteText}
                  onChange={(e) => setPasteText(e.target.value)}
                  placeholder="Paste lecture notes, definitions, or textbook summaries here..."
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              <button
                type="submit"
                disabled={limitReached || uploading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {uploading && <Loader2 className="h-4 w-4 animate-spin" />}
                {uploading ? 'Saving...' : 'Save Note'}
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Right: Sources List */}
      <div className="lg:col-span-7">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/70">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Uploaded Sources
          </h2>

          {sources.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-slate-300 p-10 text-center dark:border-slate-800">
              <FileText className="mx-auto h-8 w-8 text-slate-400" />
              <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-300">
                No sources uploaded yet
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Upload a PDF, snap a photo of handwritten notes, or paste text on the left to start indexing.
              </p>
            </div>
          ) : (
            <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
              {sources.map((src) => (
                <div key={src._id} className="flex items-start justify-between gap-4 py-3.5 first:pt-0 last:pb-0">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {src.type}
                      </span>
                      <h3 className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                        {src.title}
                      </h3>
                    </div>

                    <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                      {src.status === 'processing' && (
                        <span className="inline-flex items-center gap-1 font-medium text-amber-600 dark:text-amber-400">
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          Processing &amp; indexing...
                        </span>
                      )}
                      {src.status === 'ready' && (
                        <span className="inline-flex items-center gap-1 font-medium text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Ready
                        </span>
                      )}
                      {src.status === 'failed' && (
                        <span className="inline-flex items-center gap-1 font-medium text-rose-600 dark:text-rose-400">
                          <AlertCircle className="h-3.5 w-3.5" />
                          Failed
                        </span>
                      )}

                      {src.pageCount > 0 && src.type === 'pdf' && (
                        <span>{src.pageCount} page{src.pageCount === 1 ? '' : 's'}</span>
                      )}
                      {src.charCount > 0 && (
                        <span>{src.charCount.toLocaleString()} chars</span>
                      )}
                    </div>

                    {src.status === 'failed' && src.errorMessage && (
                      <p className="mt-1.5 rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
                        {src.errorMessage}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDeleteSource(src)}
                    disabled={deletingId === src._id}
                    aria-label={`Delete ${src.title}`}
                    className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50 dark:hover:bg-rose-950/60 dark:hover:text-rose-400"
                  >
                    {deletingId === src._id ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Trash2 className="h-4 w-4" />
                    )}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
