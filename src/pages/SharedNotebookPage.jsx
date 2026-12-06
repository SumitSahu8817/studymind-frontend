import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  BookMarked,
  BookOpen,
  Bot,
  ChevronLeft,
  ChevronRight,
  CopyPlus,
  FileText,
  Layers,
  Loader2,
  MessageSquare,
  Printer,
  RotateCw,
  Send,
  Sigma,
  Sparkles,
  User,
  X,
  Zap,
} from 'lucide-react';
import {
  copySharedNotebookApi,
  getDemoWorkspaceApi,
  getSharedNotebookApi,
  streamDemoChatApi,
} from '../api/share.js';
import { getApiError } from '../api/auth.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import MathText from '../components/MathText.jsx';

const DEMO_PROMPTS = [
  'What are the 4 Coffman deadlock conditions?',
  'Explain the difference between 3NF and BCNF.',
  'Why are B+ Trees used for database indexing?',
];

function DemoCitedText({ content, citations, onSelectCitation }) {
  const citationMap = new Map((citations || []).map((c) => [c.index, c]));
  const linkedMarkdown = String(content || '').replace(/\[(\d+)\]/g, (full, numStr) => {
    const num = Number(numStr);
    return citationMap.has(num) ? `[${num}](#cite-${num})` : full;
  });

  return (
    <div className="prose prose-sm max-w-none text-sm leading-relaxed text-slate-800 dark:prose-invert dark:text-slate-100">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          p: ({ children }) => <p className="my-1.5">{children}</p>,
          ul: ({ children }) => <ul className="my-2 list-disc space-y-1 pl-5">{children}</ul>,
          ol: ({ children }) => <ol className="my-2 list-decimal space-y-1 pl-5">{children}</ol>,
          h3: ({ children }) => <h4 className="mt-2.5 mb-1 text-sm font-bold">{children}</h4>,
          a: ({ href, children }) => {
            if (href && href.startsWith('#cite-')) {
              const num = Number(href.replace('#cite-', ''));
              const cite = citationMap.get(num);
              if (cite) {
                return (
                  <button
                    type="button"
                    onClick={() => onSelectCitation(cite)}
                    className="mx-0.5 inline-flex items-center rounded-md bg-indigo-100 px-1.5 py-0.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-200 dark:bg-indigo-950 dark:text-indigo-300"
                  >
                    [{num}]
                  </button>
                );
              }
            }
            return (
              <a href={href} target="_blank" rel="noreferrer" className="text-indigo-600 underline">
                {children}
              </a>
            );
          },
        }}
      >
        {linkedMarkdown}
      </ReactMarkdown>
    </div>
  );
}

export default function SharedNotebookPage({ isDemo = false }) {
  const { shareToken } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const toast = useToast();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState(isDemo ? 'chat' : 'sources');
  const [copying, setCopying] = useState(false);

  // Flashcards viewer state
  const [cardIdx, setCardIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);

  // Demo chat state
  const [messages, setMessages] = useState([]);
  const [question, setQuestion] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [agentStatus, setAgentStatus] = useState('');
  const [selectedCitation, setSelectedCitation] = useState(null);
  const abortRef = useRef(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    const loader = isDemo ? getDemoWorkspaceApi() : getSharedNotebookApi(shareToken);
    loader
      .then((res) => {
        if (!active) return;
        setData(res);
        if (isDemo || res.notebook?.isSample) {
          setActiveTab('chat');
        } else {
          setActiveTab('sources');
        }
      })
      .catch((err) => {
        if (active) setError(getApiError(err, 'Shared notebook unavailable.').message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      abortRef.current?.abort();
    };
  }, [isDemo, shareToken]);

  const handleCopyToAccount = async () => {
    const tokenToCopy = data?.notebook?.shareToken || shareToken;
    if (!tokenToCopy) return;
    setCopying(true);
    try {
      const res = await copySharedNotebookApi(tokenToCopy);
      toast.success(`Copied "${res.notebook.title}" to your notebooks!`);
      navigate(`/notebooks/${res.notebook._id}`);
    } catch (err) {
      toast.error(getApiError(err, 'Failed to copy notebook').message);
    } finally {
      setCopying(false);
    }
  };

  const sendDemoQuestion = async (rawText) => {
    const trimmed = String(rawText ?? question).trim();
    if (!trimmed || streaming) return;

    setQuestion('');
    setStreaming(true);
    setAgentStatus('Searching sample notes...');

    const history = messages
      .filter((m) => !m.isStreaming)
      .slice(-4)
      .map((m) => ({ role: m.role, content: m.content }));

    const userMsgId = `u-${Date.now()}`;
    const assistantMsgId = `a-${Date.now()}`;

    setMessages((prev) => [
      ...prev,
      { id: userMsgId, role: 'user', content: trimmed, citations: [] },
      { id: assistantMsgId, role: 'assistant', content: '', citations: [], isStreaming: true },
    ]);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      await streamDemoChatApi({
        question: trimmed,
        history,
        signal: controller.signal,
        onStatus: (s) => setAgentStatus(s || ''),
        onToken: (tok) => {
          setAgentStatus('');
          setMessages((prev) =>
            prev.map((m) => (m.id === assistantMsgId ? { ...m, content: m.content + tok } : m))
          );
        },
        onCitations: (citations) => {
          setMessages((prev) =>
            prev.map((m) => (m.id === assistantMsgId ? { ...m, citations } : m))
          );
        },
        onDone: () => {
          setMessages((prev) =>
            prev.map((m) => (m.id === assistantMsgId ? { ...m, isStreaming: false } : m))
          );
        },
      });
    } catch (err) {
      if (err.name === 'AbortError') return;
      const msg = err.message || 'Demo chat failed.';
      toast.error(msg);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantMsgId
            ? { ...m, content: m.content || msg, isStreaming: false }
            : m
        )
      );
    } finally {
      setStreaming(false);
      setAgentStatus('');
      abortRef.current = null;
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="space-y-4 animate-pulse">
          <div className="h-10 w-72 rounded-xl bg-slate-200 dark:bg-slate-800" />
          <div className="h-64 w-full rounded-2xl bg-slate-200 dark:bg-slate-800" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">
          {error || 'Notebook not found'}
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          This notebook may be private, deleted, or the demo hasn&apos;t been seeded yet.
        </p>
        <Link
          to="/"
          className="mt-6 inline-block rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
        >
          Back to Home
        </Link>
      </div>
    );
  }

  const { notebook, sources, cheatSheet, flashcardSets } = data;
  const allowDemoChat = Boolean(isDemo || notebook.isSample);
  const cards = flashcardSets?.[0]?.cards || [];
  const activeCard = cards[cardIdx];

  const tabs = [
    ...(allowDemoChat ? [{ id: 'chat', label: 'Demo Chat', icon: MessageSquare }] : []),
    { id: 'sources', label: `Sources (${sources.length})`, icon: FileText },
    { id: 'cheatsheet', label: 'Cheat Sheet', icon: Sparkles },
    { id: 'flashcards', label: `Flashcards (${cards.length})`, icon: Layers },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 print:p-0">
      {/* Header */}
      <div className="print:hidden mb-6 flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900/70">
        <div>
          <span className="inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
            {allowDemoChat ? 'Interactive Sample Workspace (Read-Only)' : 'Shared Public Notebook (Read-Only)'}
          </span>
          <h1 className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {notebook.title}
          </h1>
          {notebook.description && (
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {notebook.description}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAuthenticated ? (
            <button
              type="button"
              onClick={handleCopyToAccount}
              disabled={copying}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 disabled:opacity-60"
            >
              {copying ? <Loader2 className="h-4 w-4 animate-spin" /> : <CopyPlus className="h-4 w-4" />}
              Copy to my notebooks
            </button>
          ) : (
            <Link
              to="/signup"
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500"
            >
              Sign up to upload your own notes
            </Link>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="print:hidden mb-6 flex gap-1 overflow-x-auto border-b border-slate-200 pb-px dark:border-slate-800">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id)}
            className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition ${
              activeTab === id
                ? 'border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400'
                : 'border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {/* Demo Chat Tab */}
      {activeTab === 'chat' && allowDemoChat && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className={selectedCitation ? 'lg:col-span-8' : 'lg:col-span-12'}>
            <div className="flex h-[560px] flex-col rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900/70">
              <div className="border-b border-slate-200 px-5 py-3 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                Try Demo Chat (5 free questions/hour per visitor &bull; Grounded strictly in the sample notes)
              </div>

              <div className="flex-1 space-y-4 overflow-y-auto p-5">
                {messages.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center text-center">
                    <MessageSquare className="h-10 w-10 text-indigo-500" />
                    <h2 className="mt-3 text-base font-semibold text-slate-900 dark:text-white">
                      Ask a placement question from the sample notes
                    </h2>
                    <div className="mt-4 flex flex-wrap justify-center gap-2">
                      {DEMO_PROMPTS.map((p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => sendDemoQuestion(p)}
                          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300"
                        >
                          {p}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  messages.map((msg) => {
                    const isUser = msg.role === 'user';
                    return (
                      <div key={msg.id} className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}>
                        {!isUser && (
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white">
                            <Bot className="h-4 w-4" />
                          </div>
                        )}
                        <div
                          className={`max-w-[85%] rounded-2xl px-4 py-3 ${
                            isUser
                              ? 'bg-indigo-600 text-white'
                              : 'border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950'
                          }`}
                        >
                          {isUser ? (
                            <p className="text-sm">{msg.content}</p>
                          ) : (
                            <>
                              {msg.isStreaming && !msg.content && agentStatus && (
                                <span className="inline-flex items-center gap-1.5 text-xs text-indigo-600 dark:text-indigo-400">
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  {agentStatus}
                                </span>
                              )}
                              <DemoCitedText
                                content={msg.content}
                                citations={msg.citations}
                                onSelectCitation={setSelectedCitation}
                              />
                              {!msg.isStreaming && msg.citations?.length > 0 && (
                                <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-slate-200 pt-2 dark:border-slate-800">
                                  {msg.citations.map((c) => (
                                    <button
                                      key={c.index}
                                      type="button"
                                      onClick={() => setSelectedCitation(c)}
                                      className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-600 hover:border-indigo-300 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
                                    >
                                      <span className="font-bold text-indigo-600 dark:text-indigo-400">[{c.index}]</span>{' '}
                                      {c.sourceTitle}
                                    </button>
                                  ))}
                                </div>
                              )}
                            </>
                          )}
                        </div>
                        {isUser && (
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                            <User className="h-4 w-4" />
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  sendDemoQuestion();
                }}
                className="flex gap-2 border-t border-slate-200 p-3 dark:border-slate-800"
              >
                <input
                  type="text"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  disabled={streaming}
                  placeholder="Ask a question about OS, DBMS, or DSA..."
                  className="flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
                <button
                  type="submit"
                  disabled={streaming || !question.trim()}
                  className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white hover:bg-indigo-500 disabled:opacity-50"
                >
                  {streaming ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                </button>
              </form>
            </div>
          </div>

          {selectedCitation && (
            <aside className="lg:col-span-4">
              <div className="rounded-2xl border border-indigo-200 bg-white p-5 shadow-sm dark:border-indigo-900/70 dark:bg-slate-900">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                      Citation [{selectedCitation.index}]
                    </span>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                      {selectedCitation.sourceTitle}
                    </h3>
                    <p className="text-xs text-slate-500">{selectedCitation.citationLabel}</p>
                  </div>
                  <button type="button" onClick={() => setSelectedCitation(null)} className="text-slate-400">
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="mt-3 max-h-96 overflow-y-auto rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-700 dark:bg-slate-950 dark:text-slate-300">
                  <p className="whitespace-pre-wrap">{selectedCitation.text}</p>
                </div>
              </div>
            </aside>
          )}
        </div>
      )}

      {/* Sources Tab (Read-Only) */}
      {activeTab === 'sources' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/70">
          {sources.length === 0 ? (
            <p className="text-sm text-slate-500">No sources in this shared notebook.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {sources.map((src) => (
                <div key={src._id} className="flex items-center justify-between py-3 first:pt-0 last:pb-0">
                  <div className="flex items-center gap-3">
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold uppercase text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      {src.type}
                    </span>
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">
                      {src.title}
                    </span>
                  </div>
                  <span className="text-xs text-slate-500">
                    {src.charCount?.toLocaleString() || 0} chars
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Cheat Sheet Tab (Read-Only) */}
      {activeTab === 'cheatsheet' && (
        <div className="space-y-6">
          {!cheatSheet ? (
            <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500 dark:border-slate-800">
              No cheat sheet has been generated for this shared notebook yet.
            </div>
          ) : (
            <>
              <div className="print:hidden flex justify-end">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print / Save PDF
                </button>
              </div>

              {cheatSheet.formulas?.length > 0 && (
                <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/70">
                  <div className="mb-3 flex items-center gap-2">
                    <Sigma className="h-5 w-5 text-indigo-600" />
                    <h2 className="font-bold text-slate-900 dark:text-white">Key Formulas</h2>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    {cheatSheet.formulas.map((f, i) => (
                      <div key={i} className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
                        <div className="flex justify-between gap-2">
                          <h3 className="text-sm font-semibold">{f.title}</h3>
                          <span className="text-[11px] text-indigo-600 dark:text-indigo-400">{f.citation}</span>
                        </div>
                        <MathText formula={f.formula} />
                        {f.description && <p className="text-xs text-slate-600 dark:text-slate-400">{f.description}</p>}
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {cheatSheet.definitions?.length > 0 && (
                <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/70">
                  <div className="mb-3 flex items-center gap-2">
                    <BookMarked className="h-5 w-5 text-indigo-600" />
                    <h2 className="font-bold text-slate-900 dark:text-white">Core Definitions</h2>
                  </div>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {cheatSheet.definitions.map((d, i) => (
                      <div key={i} className="py-3 first:pt-0 last:pb-0">
                        <div className="flex flex-wrap justify-between gap-2">
                          <strong className="text-sm">{d.term}</strong>
                          <span className="text-[11px] text-slate-500">{d.citation}</span>
                        </div>
                        <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">{d.definition}</p>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {cheatSheet.highYieldPoints?.length > 0 && (
                <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/70">
                  <div className="mb-3 flex items-center gap-2">
                    <Zap className="h-5 w-5 text-amber-500" />
                    <h2 className="font-bold text-slate-900 dark:text-white">High-Yield Points</h2>
                  </div>
                  <ul className="space-y-2">
                    {cheatSheet.highYieldPoints.map((p, i) => (
                      <li key={i} className="flex flex-wrap justify-between gap-2 rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-950">
                        <span className="flex-1">{p.point}</span>
                        <span className="text-[11px] text-indigo-600 dark:text-indigo-400">{p.citation}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          )}
        </div>
      )}

      {/* Flashcards Tab (Read-Only) */}
      {activeTab === 'flashcards' && (
        <div>
          {!activeCard ? (
            <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500 dark:border-slate-800">
              No flashcards in this shared notebook yet.
            </div>
          ) : (
            <div className="mx-auto max-w-2xl space-y-5">
              <div
                role="button"
                tabIndex={0}
                onClick={() => setFlipped((p) => !p)}
                onKeyDown={(e) => {
                  if (e.key === ' ' || e.key === 'Enter') {
                    e.preventDefault();
                    setFlipped((p) => !p);
                  }
                }}
                className={`flex min-h-[260px] cursor-pointer flex-col justify-between rounded-3xl border p-8 shadow-sm transition ${
                  flipped
                    ? 'border-indigo-300 bg-indigo-50/70 dark:border-indigo-700 dark:bg-indigo-950/50'
                    : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                }`}
              >
                <div className="flex justify-between text-xs font-semibold uppercase text-slate-400">
                  <span>{flipped ? 'Answer' : 'Prompt'}</span>
                  <span className="inline-flex items-center gap-1 normal-case">
                    <RotateCw className="h-3 w-3" /> Click to flip
                  </span>
                </div>
                <p className="my-6 text-center text-lg font-medium text-slate-900 dark:text-white">
                  {flipped ? activeCard.back : activeCard.front}
                </p>
                <div className="flex justify-between text-xs text-slate-500">
                  <span>
                    Card {cardIdx + 1} of {cards.length}
                  </span>
                  <span className="text-indigo-600 dark:text-indigo-400">{activeCard.citation}</span>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => {
                    setFlipped(false);
                    setCardIdx((p) => (p > 0 ? p - 1 : cards.length - 1));
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium dark:border-slate-700"
                >
                  <ChevronLeft className="h-4 w-4" /> Prev
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFlipped(false);
                    setCardIdx((p) => (p < cards.length - 1 ? p + 1 : 0));
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium dark:border-slate-700"
                >
                  Next <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
