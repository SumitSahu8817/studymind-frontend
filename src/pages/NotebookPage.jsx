import { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  Copy,
  FileText,
  Globe,
  HelpCircle,
  Layers,
  Lock,
  MessageSquare,
  Sparkles,
  Target,
} from 'lucide-react';
import { getNotebookApi, listSourcesApi } from '../api/notebooks.js';
import { toggleNotebookShareApi } from '../api/share.js';
import { getApiError } from '../api/auth.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useCommandPalette } from '../context/CommandPaletteContext.jsx';
import SourcesTab from '../components/SourcesTab.jsx';
import ChatTab from '../components/ChatTab.jsx';
import CheatSheetTab from '../components/CheatSheetTab.jsx';
import FlashcardsTab from '../components/FlashcardsTab.jsx';
import QuizTab from '../components/QuizTab.jsx';
import WeakAreasTab from '../components/WeakAreasTab.jsx';
import SourceInspectorDrawer from '../components/SourceInspectorDrawer.jsx';
import { CheatSheetSkeleton } from '../components/Skeletons.jsx';

const TABS = [
  { id: 'sources', label: 'Sources', icon: FileText },
  { id: 'chat', label: 'Chat', icon: MessageSquare },
  { id: 'cheatsheet', label: 'Cheat Sheet', icon: Sparkles },
  { id: 'flashcards', label: 'Flashcards', icon: Layers },
  { id: 'quiz', label: 'Quiz', icon: HelpCircle },
  { id: 'weak', label: 'Weak Areas', icon: Target },
];

const VALID_TABS = new Set(TABS.map((t) => t.id));

export default function NotebookPage() {
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, refreshUser } = useAuth();
  const toast = useToast();
  const { setActiveNotebookApi } = useCommandPalette();

  const [activeTab, setActiveTab] = useState('sources');
  const [notebook, setNotebook] = useState(null);
  const [sources, setSources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [weakPracticeReq, setWeakPracticeReq] = useState(null);
  const [sharingBusy, setSharingBusy] = useState(false);

  // Command palette cross-tab triggers
  const [requestedSourceMode, setRequestedSourceMode] = useState(null);
  const [cheatSheetTriggerKey, setCheatSheetTriggerKey] = useState(0);
  const [quizTriggerKey, setQuizTriggerKey] = useState(0);

  // Right-side Source Inspector Drawer state
  const [inspector, setInspector] = useState({
    isOpen: false,
    citations: [],
    activeIndex: 0,
  });

  const openInspector = useCallback((citationsList, startIndex = 0) => {
    if (!citationsList || citationsList.length === 0) return;
    setInspector({
      isOpen: true,
      citations: citationsList,
      activeIndex: Math.min(Math.max(startIndex, 0), citationsList.length - 1),
    });
  }, []);

  const handleToggleShare = useCallback(async () => {
    if (!notebook || sharingBusy) return;
    setSharingBusy(true);
    try {
      const updated = await toggleNotebookShareApi(notebook._id, !notebook.isPublic);
      setNotebook((prev) => ({
        ...prev,
        isPublic: updated.isPublic,
        shareToken: updated.shareToken,
      }));
      if (updated.isPublic) {
        const shareUrl = `${window.location.origin}/share/${updated.shareToken}`;
        await navigator.clipboard?.writeText(shareUrl).catch(() => {});
        toast.success('Notebook is now public! Share link copied to clipboard.');
      } else {
        toast.info('Notebook set to private.');
      }
    } catch (err) {
      toast.error(getApiError(err, 'Failed to update sharing settings').message);
    } finally {
      setSharingBusy(false);
    }
  }, [notebook, sharingBusy, toast]);

  const handleCopyShareLink = async () => {
    if (!notebook?.shareToken) return;
    const shareUrl = `${window.location.origin}/share/${notebook.shareToken}`;
    await navigator.clipboard?.writeText(shareUrl).catch(() => {});
    toast.success('Public share link copied!');
  };

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setInspector({ isOpen: false, citations: [], activeIndex: 0 });

    Promise.all([getNotebookApi(id), listSourcesApi(id)])
      .then(([nb, srcList]) => {
        if (!active) return;
        setNotebook(nb);
        setSources(srcList);
      })
      .catch((err) => {
        if (!active) return;
        const msg = getApiError(err, 'Failed to load notebook').message;
        setError(msg);
        toast.error(msg);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id, toast]);

  // Honor ?tab=, ?mode=, and ?action= search params sent by Command Palette navigation
  useEffect(() => {
    if (loading || !notebook) return;
    const tabParam = searchParams.get('tab');
    const modeParam = searchParams.get('mode');
    const actionParam = searchParams.get('action');

    if (!tabParam && !modeParam && !actionParam) return;

    if (tabParam && VALID_TABS.has(tabParam)) {
      setActiveTab(tabParam);
    }
    if (modeParam && ['pdf', 'image', 'text'].includes(modeParam)) {
      setActiveTab('sources');
      setRequestedSourceMode({ mode: modeParam, ts: Date.now() });
    }
    if (actionParam === 'generate') {
      setActiveTab('cheatsheet');
      setCheatSheetTriggerKey((k) => k + 1);
    } else if (actionParam === 'start') {
      setActiveTab('quiz');
      setQuizTriggerKey((k) => k + 1);
    }

    setSearchParams({}, { replace: true });
  }, [loading, notebook, searchParams, setSearchParams]);

  // Register live Command Palette actions for this notebook
  useEffect(() => {
    if (!notebook) {
      setActiveNotebookApi(null);
      return undefined;
    }

    setActiveNotebookApi({
      notebook,
      onSelectTab: (tab) => setActiveTab(tab),
      onSelectSourceMode: (mode) => {
        setActiveTab('sources');
        setRequestedSourceMode({ mode, ts: Date.now() });
      },
      onGenerateCheatSheet: () => {
        setActiveTab('cheatsheet');
        setCheatSheetTriggerKey((k) => k + 1);
      },
      onStartQuiz: () => {
        setActiveTab('quiz');
        setQuizTriggerKey((k) => k + 1);
      },
      onToggleShare: handleToggleShare,
    });

    return () => setActiveNotebookApi(null);
  }, [notebook, handleToggleShare, setActiveNotebookApi]);

  // Poll every 2 seconds while any source is processing
  const hasProcessing = sources.some((s) => s.status === 'processing');
  useEffect(() => {
    if (!hasProcessing) return undefined;

    const timer = setInterval(() => {
      listSourcesApi(id)
        .then((updated) => setSources(updated))
        .catch(() => {});
    }, 2000);

    return () => clearInterval(timer);
  }, [id, hasProcessing]);

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="mb-6 space-y-3">
          <div className="sm-skeleton h-8 w-64 rounded-lg" />
          <div className="sm-skeleton h-11 w-full rounded-xl" />
        </div>
        <CheatSheetSkeleton />
      </div>
    );
  }

  if (error || !notebook) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">
          {error || 'Notebook not found'}
        </h1>
        <Link
          to="/dashboard"
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Dashboard
        </Link>
      </div>
    );
  }

  const activeInspectorChunkId =
    inspector.isOpen ? inspector.citations[inspector.activeIndex]?.chunkId || '' : '';

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 print:p-0">
      <div className="print:hidden mb-6">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          All Notebooks
        </Link>

        <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-300">
              <BookOpen className="h-5 w-5" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
                  {notebook.title}
                </h1>
                {notebook.isSample && (
                  <span className="rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-600 dark:text-indigo-300">
                    Sample Prep
                  </span>
                )}
              </div>
              {notebook.description && (
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  {notebook.description}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleToggleShare}
              disabled={sharingBusy}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                notebook.isPublic
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300'
                  : 'sm-surface-1 text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              {notebook.isPublic ? (
                <>
                  <Globe className="h-3.5 w-3.5" />
                  Public
                </>
              ) : (
                <>
                  <Lock className="h-3.5 w-3.5" />
                  Private
                </>
              )}
            </button>

            {notebook.isPublic && notebook.shareToken && (
              <button
                type="button"
                onClick={handleCopyShareLink}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
              >
                <Copy className="h-3.5 w-3.5" />
                Copy Link
              </button>
            )}
          </div>
        </div>

        {user?.quota && (
          <div className="mt-3 flex flex-wrap gap-2 text-[11px] font-medium text-slate-600 dark:text-slate-400">
            <span className="sm-surface-2 rounded-lg px-2.5 py-1">
              Chat: <strong className="text-slate-900 dark:text-white">{user.quota.chat.remaining}</strong>/{user.quota.chat.limit} left
            </span>
            <span className="sm-surface-2 rounded-lg px-2.5 py-1">
              Uploads: <strong className="text-slate-900 dark:text-white">{user.quota.upload.remaining}</strong>/{user.quota.upload.limit} left
            </span>
            <span className="sm-surface-2 rounded-lg px-2.5 py-1">
              AI Gen: <strong className="text-slate-900 dark:text-white">{user.quota.generation.remaining}</strong>/{user.quota.generation.limit} left
            </span>
          </div>
        )}
      </div>

      {/* Tab Bar */}
      <div
        role="tablist"
        aria-label="Notebook study tools"
        className="print:hidden mb-6 flex gap-1 overflow-x-auto border-b border-slate-200/80 pb-px dark:border-slate-800"
      >
        {TABS.map(({ id: tabId, label, icon: Icon }) => {
          const active = activeTab === tabId;
          return (
            <button
              key={tabId}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tabId)}
              className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition ${
                active
                  ? 'border-indigo-500 text-indigo-600 dark:text-indigo-400'
                  : 'border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
              {tabId === 'sources' && (
                <span className="sm-surface-2 rounded-full px-2 py-0.5 text-xs text-slate-600 dark:text-slate-300">
                  {sources.length}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {activeTab === 'sources' && (
        <SourcesTab
          notebookId={notebook._id}
          sources={sources}
          requestedMode={requestedSourceMode}
          onSourcesChange={(updater) => {
            setSources(updater);
            refreshUser();
          }}
        />
      )}
      {activeTab === 'chat' && (
        <ChatTab
          notebookId={notebook._id}
          sources={sources}
          onGoToSources={() => setActiveTab('sources')}
          onQuotaChanged={refreshUser}
          onInspectCitations={openInspector}
          activeInspectorChunkId={activeInspectorChunkId}
        />
      )}
      {activeTab === 'cheatsheet' && (
        <CheatSheetTab
          notebookId={notebook._id}
          notebookTitle={notebook.title}
          sources={sources}
          onQuotaChanged={refreshUser}
          onInspectCitations={openInspector}
          activeInspectorChunkId={activeInspectorChunkId}
          triggerGenerateKey={cheatSheetTriggerKey}
        />
      )}
      {activeTab === 'flashcards' && (
        <FlashcardsTab
          notebookId={notebook._id}
          sources={sources}
          onQuotaChanged={refreshUser}
          onInspectCitations={openInspector}
          activeInspectorChunkId={activeInspectorChunkId}
        />
      )}
      {activeTab === 'quiz' && (
        <QuizTab
          notebookId={notebook._id}
          isSample={Boolean(notebook.isSample)}
          sources={sources}
          weakRequest={weakPracticeReq}
          onClearWeakRequest={() => setWeakPracticeReq(null)}
          onQuizCompleted={refreshUser}
          onInspectCitations={openInspector}
          activeInspectorChunkId={activeInspectorChunkId}
          triggerStartKey={quizTriggerKey}
        />
      )}
      {activeTab === 'weak' && (
        <WeakAreasTab
          notebookId={notebook._id}
          onPracticeWeakTopics={(topic) => {
            setWeakPracticeReq({ topic, ts: Date.now() });
            setActiveTab('quiz');
          }}
        />
      )}

      {/* Slide-Over Source Inspector Drawer */}
      <SourceInspectorDrawer
        isOpen={inspector.isOpen}
        notebookId={notebook._id}
        citations={inspector.citations}
        activeIndex={inspector.activeIndex}
        onChangeIndex={(nextIdx) =>
          setInspector((prev) => ({ ...prev, activeIndex: nextIdx }))
        }
        onClose={() =>
          setInspector((prev) => ({ ...prev, isOpen: false }))
        }
      />
    </div>
  );
}
