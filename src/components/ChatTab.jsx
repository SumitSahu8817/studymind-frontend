import { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  BookOpen,
  Bot,
  FileText,
  Loader2,
  MessageSquare,
  Send,
  Sparkles,
  Trash2,
  User,
  X,
} from 'lucide-react';
import {
  clearChatHistoryApi,
  getChatHistoryApi,
  streamChatApi,
} from '../api/chat.js';
import { getApiError } from '../api/auth.js';
import { useToast } from '../context/ToastContext.jsx';

const STARTER_PROMPTS = [
  'Summarize the core concepts from my uploaded notes.',
  'List the most important definitions for exam prep.',
  'What weak areas do I have in this notebook?',
];

function CitedText({ content, citations, onSelectCitation }) {
  const citationMap = new Map((citations || []).map((c) => [c.index, c]));

  // Turn [n] into markdown links [n](#cite-n) when citation n exists so ReactMarkdown renders
  // clickable pills inside headings, bullet lists, blockquotes, and tables seamlessly.
  const linkedMarkdown = String(content || '').replace(/\[(\d+)\]/g, (full, numStr) => {
    const num = Number(numStr);
    return citationMap.has(num) ? `[${num}](#cite-${num})` : full;
  });

  return (
    <div className="prose prose-sm max-w-none text-sm leading-relaxed text-slate-800 dark:prose-invert dark:text-slate-100">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => <h3 className="mt-3 mb-1.5 text-base font-bold">{children}</h3>,
          h2: ({ children }) => <h3 className="mt-3 mb-1.5 text-base font-bold">{children}</h3>,
          h3: ({ children }) => <h4 className="mt-3 mb-1 text-sm font-bold text-slate-900 dark:text-white">{children}</h4>,
          p: ({ children }) => <p className="my-1.5 leading-relaxed">{children}</p>,
          ul: ({ children }) => <ul className="my-2 list-disc space-y-1 pl-5">{children}</ul>,
          ol: ({ children }) => <ol className="my-2 list-decimal space-y-1 pl-5">{children}</ol>,
          li: ({ children }) => <li className="leading-relaxed">{children}</li>,
          blockquote: ({ children }) => (
            <blockquote className="my-2 border-l-3 border-indigo-400 bg-indigo-50/50 py-1 pl-3 text-slate-700 dark:border-indigo-500 dark:bg-indigo-950/30 dark:text-slate-300">
              {children}
            </blockquote>
          ),
          table: ({ children }) => (
            <div className="my-2.5 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full border-collapse text-left text-xs sm:text-sm">{children}</table>
            </div>
          ),
          thead: ({ children }) => (
            <thead className="bg-slate-100 text-slate-700 dark:bg-slate-900 dark:text-slate-200">{children}</thead>
          ),
          th: ({ children }) => (
            <th className="border-b border-slate-200 px-3 py-2 font-semibold dark:border-slate-800">{children}</th>
          ),
          td: ({ children }) => (
            <td className="border-b border-slate-100 px-3 py-2 align-top dark:border-slate-800/80">{children}</td>
          ),
          code: ({ className, children }) => {
            const isBlock = Boolean(className);
            return isBlock ? (
              <pre className="my-2 overflow-x-auto rounded-lg bg-slate-900 p-3 text-xs text-slate-100">
                <code>{children}</code>
              </pre>
            ) : (
              <code className="rounded bg-slate-200/80 px-1 py-0.5 text-xs font-mono text-slate-800 dark:bg-slate-800 dark:text-slate-200">
                {children}
              </code>
            );
          },
          a: ({ href, children }) => {
            if (href && href.startsWith('#cite-')) {
              const num = Number(href.replace('#cite-', ''));
              const cite = citationMap.get(num);
              if (cite) {
                return (
                  <button
                    type="button"
                    onClick={() => onSelectCitation(cite)}
                    title={`${cite.sourceTitle} (${cite.citationLabel})`}
                    className="mx-0.5 inline-flex items-center rounded-md bg-indigo-100 px-1.5 py-0.5 text-xs font-semibold text-indigo-700 no-underline transition hover:bg-indigo-200 dark:bg-indigo-950 dark:text-indigo-300 dark:hover:bg-indigo-900"
                  >
                    [{num}]
                  </button>
                );
              }
            }
            return (
              <a
                href={href}
                target="_blank"
                rel="noreferrer"
                className="text-indigo-600 underline dark:text-indigo-400"
              >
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

export default function ChatTab({ notebookId, sources, onGoToSources, onQuotaChanged }) {
  const toast = useToast();
  const scrollEndRef = useRef(null);
  const abortRef = useRef(null);

  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [question, setQuestion] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [agentStatus, setAgentStatus] = useState('');
  const [selectedCitation, setSelectedCitation] = useState(null);

  const readyCount = sources.filter((s) => s.status === 'ready').length;

  useEffect(() => {
    let active = true;
    setLoading(true);
    getChatHistoryApi(notebookId)
      .then((history) => {
        if (active) setMessages(history);
      })
      .catch((err) => {
        if (active) toast.error(getApiError(err, 'Failed to load chat history').message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      abortRef.current?.abort();
    };
  }, [notebookId, toast]);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streaming, agentStatus]);

  const sendQuestion = async (rawText) => {
    const trimmed = String(rawText ?? question).trim();
    if (!trimmed || streaming) return;

    setQuestion('');
    setStreaming(true);
    setAgentStatus('Thinking...');

    const tempUserId = `user-${Date.now()}`;
    const tempAssistantId = `assistant-${Date.now()}`;

    setMessages((prev) => [
      ...prev,
      { _id: tempUserId, role: 'user', content: trimmed, citations: [] },
      { _id: tempAssistantId, role: 'assistant', content: '', citations: [], isStreaming: true },
    ]);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      await streamChatApi({
        notebookId,
        question: trimmed,
        signal: controller.signal,
        onStatus: (statusMsg) => {
          setAgentStatus(statusMsg || '');
        },
        onToken: (token) => {
          setAgentStatus('');
          setMessages((prev) =>
            prev.map((msg) =>
              msg._id === tempAssistantId ? { ...msg, content: msg.content + token } : msg
            )
          );
        },
        onCitations: (citations) => {
          setMessages((prev) =>
            prev.map((msg) =>
              msg._id === tempAssistantId ? { ...msg, citations } : msg
            )
          );
        },
        onDone: ({ messageId }) => {
          setMessages((prev) =>
            prev.map((msg) =>
              msg._id === tempAssistantId
                ? { ...msg, _id: messageId || tempAssistantId, isStreaming: false }
                : msg
            )
          );
          onQuotaChanged?.();
        },
      });
    } catch (err) {
      if (err.name === 'AbortError') return;
      const errMsg = err.message || 'Failed to get response.';
      toast.error(errMsg);
      setMessages((prev) =>
        prev.map((msg) =>
          msg._id === tempAssistantId
            ? {
                ...msg,
                content: msg.content || `Error: ${errMsg}`,
                isStreaming: false,
              }
            : msg
        )
      );
    } finally {
      setStreaming(false);
      setAgentStatus('');
      abortRef.current = null;
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendQuestion();
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendQuestion();
    }
  };

  const handleClear = async () => {
    if (messages.length === 0 || streaming) return;
    if (!window.confirm('Clear all chat messages in this notebook?')) return;
    try {
      await clearChatHistoryApi(notebookId);
      setMessages([]);
      setSelectedCitation(null);
      toast.success('Chat history cleared.');
    } catch (err) {
      toast.error(getApiError(err).message);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Main Chat Window */}
      <div className={selectedCitation ? 'lg:col-span-8' : 'lg:col-span-12'}>
        <div className="flex h-[640px] flex-col rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900/70">
          {/* Chat Header */}
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400">
                <Sparkles className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Doubt Solver (Citations-Only RAG)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {readyCount} ready source{readyCount === 1 ? '' : 's'} indexed
                </p>
              </div>
            </div>

            {messages.length > 0 && (
              <button
                type="button"
                onClick={handleClear}
                disabled={streaming}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-100 disabled:opacity-50 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear
              </button>
            )}
          </div>

          {/* Messages Area */}
          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            {loading ? (
              <div className="space-y-4 animate-pulse">
                <div className="ml-auto h-12 w-2/3 rounded-2xl bg-slate-200 dark:bg-slate-800" />
                <div className="h-24 w-3/4 rounded-2xl bg-slate-200 dark:bg-slate-800" />
              </div>
            ) : readyCount === 0 ? (
              <div className="flex h-full flex-col items-center justify-center text-center">
                <FileText className="h-10 w-10 text-slate-400" />
                <h3 className="mt-3 text-base font-semibold text-slate-900 dark:text-white">
                  Upload study material first
                </h3>
                <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">
                  StudyMind only answers from your own uploaded PDFs, OCR notes, or pasted notes.
                </p>
                {onGoToSources && (
                  <button
                    type="button"
                    onClick={onGoToSources}
                    className="mt-4 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
                  >
                    Go to Sources
                  </button>
                )}
              </div>
            ) : messages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center text-center">
                <MessageSquare className="h-10 w-10 text-indigo-500" />
                <h3 className="mt-3 text-base font-semibold text-slate-900 dark:text-white">
                  Ask anything from your notes
                </h3>
                <p className="mt-1 max-w-md text-sm text-slate-500 dark:text-slate-400">
                  Every claim comes with clickable citations pointing to the exact page or note snippet.
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  {STARTER_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => sendQuestion(prompt)}
                      className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300 dark:hover:border-indigo-700 dark:hover:bg-indigo-950/40"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => {
                const isUser = msg.role === 'user';
                return (
                  <div
                    key={msg._id}
                    className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
                  >
                    {!isUser && (
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white">
                        <Bot className="h-4 w-4" />
                      </div>
                    )}

                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-3 ${
                        isUser
                          ? 'bg-indigo-600 text-white'
                          : 'border border-slate-200 bg-slate-50 text-slate-900 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100'
                      }`}
                    >
                      {isUser ? (
                        <p className="whitespace-pre-wrap text-sm leading-relaxed">{msg.content}</p>
                      ) : (
                        <>
                          {msg.isStreaming && !msg.content && agentStatus && (
                            <div className="flex items-center gap-2 text-xs font-medium text-indigo-600 dark:text-indigo-400">
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              <span>{agentStatus}</span>
                            </div>
                          )}

                          <CitedText
                            content={msg.content}
                            citations={msg.citations}
                            onSelectCitation={setSelectedCitation}
                          />

                          {msg.isStreaming && msg.content && (
                            <span className="ml-0.5 inline-block h-4 w-1.5 animate-pulse bg-indigo-500 align-middle" />
                          )}

                          {!msg.isStreaming && msg.citations?.length > 0 && (
                            <div className="mt-3 flex flex-wrap gap-1.5 border-t border-slate-200/80 pt-2.5 dark:border-slate-800">
                              {msg.citations.map((cite) => (
                                <button
                                  key={`${msg._id}-cite-${cite.index}`}
                                  type="button"
                                  onClick={() => setSelectedCitation(cite)}
                                  className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-medium transition ${
                                    selectedCitation?.chunkId === cite.chunkId &&
                                    selectedCitation?.index === cite.index
                                      ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300'
                                      : 'border-slate-200 bg-white text-slate-600 hover:border-indigo-300 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                                  }`}
                                >
                                  <span className="font-bold text-indigo-600 dark:text-indigo-400">
                                    [{cite.index}]
                                  </span>
                                  <span className="max-w-[140px] truncate">{cite.sourceTitle}</span>
                                  <span className="text-slate-400">&bull; {cite.citationLabel}</span>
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
            <div ref={scrollEndRef} />
          </div>

          {/* Input Bar */}
          <form
            onSubmit={handleSubmit}
            className="border-t border-slate-200 p-3 sm:p-4 dark:border-slate-800"
          >
            <div className="flex items-end gap-2">
              <textarea
                rows={1}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                onKeyDown={handleKeyDown}
                disabled={streaming || readyCount === 0}
                placeholder={
                  readyCount === 0
                    ? 'Upload at least one source first...'
                    : 'Ask a doubt from your notes... (Enter to send, Shift+Enter for newline)'
                }
                className="max-h-32 flex-1 resize-none rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
              <button
                type="submit"
                disabled={streaming || !question.trim() || readyCount === 0}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
                aria-label="Send message"
              >
                {streaming ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Clickable Citation Side Panel */}
      {selectedCitation && (
        <aside className="lg:col-span-4">
          <div className="sticky top-20 rounded-2xl border border-indigo-200 bg-white p-5 shadow-sm dark:border-indigo-900/70 dark:bg-slate-900/90">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-xs font-bold text-white">
                  [{selectedCitation.index}]
                </span>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    {selectedCitation.sourceTitle}
                  </h3>
                  <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
                    {selectedCitation.citationLabel}
                    {selectedCitation.score > 0 && ` • Match ${(selectedCitation.score * 100).toFixed(0)}%`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCitation(null)}
                aria-label="Close citation panel"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 max-h-[480px] overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
              <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <BookOpen className="h-3.5 w-3.5" />
                Exact Source Passage
              </div>
              <p className="whitespace-pre-wrap">{selectedCitation.text}</p>
            </div>
          </div>
        </aside>
      )}
    </div>
  );
}
