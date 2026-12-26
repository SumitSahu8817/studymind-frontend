import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BookOpen,
  ClipboardPaste,
  Compass,
  FileUp,
  Globe,
  HelpCircle,
  Image as ImageIcon,
  LayoutDashboard,
  Loader2,
  MessageSquare,
  Moon,
  Search,
  Sparkles,
  Sun,
  Target,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useCommandPalette } from '../context/CommandPaletteContext.jsx';
import { loadSampleNotebookApi } from '../api/notebooks.js';
import { getApiError } from '../api/auth.js';

/**
 * Lightweight fuzzy scorer returning > 0 for matching strings, 0 for non-matches.
 */
function fuzzyScore(query, text) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return 1;

  const target = String(text || '').toLowerCase();
  if (target === q) return 200;
  if (target.startsWith(q)) return 140;

  const substrIdx = target.indexOf(q);
  if (substrIdx !== -1) return 100 - Math.min(substrIdx, 40);

  let qIdx = 0;
  let score = 0;
  let consecutive = 0;

  for (let i = 0; i < target.length && qIdx < q.length; i += 1) {
    if (target[i] === q[qIdx]) {
      qIdx += 1;
      consecutive += 1;
      score += 6 + consecutive * 3;
    } else {
      consecutive = 0;
    }
  }

  return qIdx === q.length ? score : 0;
}

export default function CommandPalette() {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const toast = useToast();
  const {
    isOpen,
    closePalette,
    notebooks,
    setNotebooks,
    recentIds,
    recordRecentCommand,
    activeNotebookApi,
    openTour,
  } = useCommandPalette();

  const inputRef = useRef(null);
  const previousFocusRef = useRef(null);
  const listRef = useRef(null);

  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [busyId, setBusyId] = useState('');

  useEffect(() => {
    if (isOpen) {
      previousFocusRef.current = document.activeElement;
      setQuery('');
      setSelectedIndex(0);
      const timer = setTimeout(() => inputRef.current?.focus(), 15);
      return () => clearTimeout(timer);
    }

    if (previousFocusRef.current && typeof previousFocusRef.current.focus === 'function') {
      previousFocusRef.current.focus();
      previousFocusRef.current = null;
    }
    return undefined;
  }, [isOpen]);

  const navigateNotebookAction = (params) => {
    const targetId = activeNotebookApi?.notebook?._id || notebooks[0]?._id;
    if (!targetId) {
      toast.info('Create or load a notebook first to use this command.');
      navigate('/dashboard');
      return;
    }
    const qs = new URLSearchParams(params).toString();
    navigate(`/notebooks/${targetId}?${qs}`);
  };

  const handleLoadSample = async () => {
    setBusyId('action:load-sample');
    try {
      const res = await loadSampleNotebookApi();
      setNotebooks((prev) => {
        const exists = prev.some((nb) => nb._id === res.notebook._id);
        return exists ? prev : [res.notebook, ...prev];
      });
      toast.success(
        res.created
          ? 'Sample Prep Notebook created! Exploring Core CS & Placement notes.'
          : 'Opened your Sample Prep Notebook.'
      );
      closePalette();
      navigate(`/notebooks/${res.notebook._id}`);
    } catch (err) {
      toast.error(getApiError(err, 'Could not load sample notebook').message);
    } finally {
      setBusyId('');
    }
  };

  const allCommands = useMemo(() => {
    const cmds = [];

    if (isAuthenticated) {
      cmds.push(
        {
          id: 'action:upload-pdf',
          category: 'Study Actions',
          label: 'Upload PDF',
          subtitle: activeNotebookApi
            ? `In ${activeNotebookApi.notebook.title}`
            : 'Open PDF uploader in notebook',
          keywords: 'pdf source upload document lecture notes',
          icon: FileUp,
          run: () => {
            if (activeNotebookApi) {
              activeNotebookApi.onSelectSourceMode?.('pdf');
            } else {
              navigateNotebookAction({ tab: 'sources', mode: 'pdf' });
            }
          },
        },
        {
          id: 'action:upload-image',
          category: 'Study Actions',
          label: 'Upload Image (OCR)',
          subtitle: activeNotebookApi
            ? `In ${activeNotebookApi.notebook.title}`
            : 'Snap or upload handwritten note photo',
          keywords: 'image photo ocr tesseract handwritten camera',
          icon: ImageIcon,
          run: () => {
            if (activeNotebookApi) {
              activeNotebookApi.onSelectSourceMode?.('image');
            } else {
              navigateNotebookAction({ tab: 'sources', mode: 'image' });
            }
          },
        },
        {
          id: 'action:add-text',
          category: 'Study Actions',
          label: 'Add Pasted Note',
          subtitle: activeNotebookApi
            ? `In ${activeNotebookApi.notebook.title}`
            : 'Paste plain study notes directly',
          keywords: 'paste text note summary markdown',
          icon: ClipboardPaste,
          run: () => {
            if (activeNotebookApi) {
              activeNotebookApi.onSelectSourceMode?.('text');
            } else {
              navigateNotebookAction({ tab: 'sources', mode: 'text' });
            }
          },
        },
        {
          id: 'action:open-chat',
          category: 'Study Actions',
          label: 'Open Doubt Solver (RAG Chat)',
          subtitle: 'Ask questions grounded in your notes',
          keywords: 'chat rag ask doubt citations',
          icon: MessageSquare,
          run: () => {
            if (activeNotebookApi) {
              activeNotebookApi.onSelectTab?.('chat');
            } else {
              navigateNotebookAction({ tab: 'chat' });
            }
          },
        },
        {
          id: 'action:generate-cheatsheet',
          category: 'Study Actions',
          label: 'Generate Cheat Sheet',
          subtitle: 'Extract KaTeX formulas, definitions & high-yield points',
          keywords: 'cheatsheet formulas katex definitions export',
          icon: Sparkles,
          run: () => {
            if (activeNotebookApi) {
              activeNotebookApi.onGenerateCheatSheet?.();
            } else {
              navigateNotebookAction({ tab: 'cheatsheet', action: 'generate' });
            }
          },
        },
        {
          id: 'action:start-quiz',
          category: 'Study Actions',
          label: 'Start Quiz',
          subtitle: 'Generate grounded MCQs from your notebook',
          keywords: 'quiz mcq practice test exam',
          icon: HelpCircle,
          run: () => {
            if (activeNotebookApi) {
              activeNotebookApi.onStartQuiz?.();
            } else {
              navigateNotebookAction({ tab: 'quiz', action: 'start' });
            }
          },
        },
        {
          id: 'action:weak-areas',
          category: 'Study Actions',
          label: 'Inspect Weak Areas',
          subtitle: 'View low-accuracy topics and start drills',
          keywords: 'weak areas stats analytics accuracy',
          icon: Target,
          run: () => {
            if (activeNotebookApi) {
              activeNotebookApi.onSelectTab?.('weak');
            } else {
              navigateNotebookAction({ tab: 'weak' });
            }
          },
        },
        {
          id: 'action:toggle-share',
          category: 'Workspace',
          label: activeNotebookApi?.notebook?.isPublic
            ? 'Make Notebook Private'
            : 'Toggle Share Link (Make Public & Copy)',
          subtitle: activeNotebookApi
            ? `Current: ${activeNotebookApi.notebook.isPublic ? 'Public' : 'Private'}`
            : 'Opens a notebook to toggle share link',
          keywords: 'share link public private copy url',
          icon: Globe,
          run: () => {
            if (activeNotebookApi) {
              activeNotebookApi.onToggleShare?.();
            } else {
              navigateNotebookAction({ tab: 'sources' });
              toast.info('Use the Share toggle at the top of the notebook.');
            }
          },
        },
        {
          id: 'action:load-sample',
          category: 'Workspace',
          label: 'Load Sample Prep Notebook',
          subtitle: 'OS, DBMS & Core CS placement workspace with quiz + flashcards',
          keywords: 'sample demo placement prep seed os dbms',
          icon: BookOpen,
          keepOpenWhileBusy: true,
          run: handleLoadSample,
        },
        {
          id: 'nav:dashboard',
          category: 'Navigation',
          label: 'Go to Dashboard',
          subtitle: 'View all notebooks and daily quota usage',
          keywords: 'dashboard home notebooks quota',
          icon: LayoutDashboard,
          run: () => navigate('/dashboard'),
        },
        {
          id: 'action:guided-tour',
          category: 'Workspace',
          label: 'Open Guided Tour',
          subtitle: 'Quick 4-step walkthrough of StudyMind features',
          keywords: 'onboarding tour help guide walkthrough',
          icon: Compass,
          run: () => openTour(),
        }
      );

      // Dynamic Switch Notebook entries
      notebooks.forEach((nb) => {
        const isCurrent = activeNotebookApi?.notebook?._id === nb._id;
        cmds.push({
          id: `nb:${nb._id}`,
          category: 'Switch Notebook',
          label: `Switch Notebook: ${nb.title}`,
          subtitle: isCurrent
            ? 'Currently open'
            : `${nb.sourceCount ?? 0} source${nb.sourceCount === 1 ? '' : 's'}`,
          keywords: `switch open notebook ${nb.title} ${nb.description || ''}`,
          icon: BookOpen,
          run: () => navigate(`/notebooks/${nb._id}`),
        });
      });
    } else {
      cmds.push(
        {
          id: 'nav:demo',
          category: 'Navigation',
          label: 'Try Interactive Demo Workspace',
          subtitle: 'Explore sample OS/DBMS/DSA RAG chat without signing up',
          keywords: 'demo sample try workspace',
          icon: BookOpen,
          run: () => navigate('/demo'),
        },
        {
          id: 'nav:login',
          category: 'Navigation',
          label: 'Login to StudyMind',
          subtitle: 'Access your notebooks',
          keywords: 'login sign in auth',
          icon: LayoutDashboard,
          run: () => navigate('/login'),
        },
        {
          id: 'nav:signup',
          category: 'Navigation',
          label: 'Create Free Account',
          subtitle: 'Sign up with email OTP verification',
          keywords: 'signup register account',
          icon: Sparkles,
          run: () => navigate('/signup'),
        }
      );
    }

    cmds.push({
      id: 'pref:toggle-theme',
      category: 'Preferences',
      label: isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode',
      subtitle: `Current theme: ${isDark ? 'Dark' : 'Light'}`,
      keywords: 'theme dark light appearance mode toggle',
      icon: isDark ? Sun : Moon,
      run: () => {
        toggleTheme();
        toast.info(isDark ? 'Switched to Light mode.' : 'Switched to Dark mode.');
      },
    });

    return cmds;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, isDark, notebooks, activeNotebookApi]);

  const displayedItems = useMemo(() => {
    const trimmed = query.trim();
    if (trimmed) {
      return allCommands
        .map((cmd) => {
          const bestScore = Math.max(
            fuzzyScore(trimmed, cmd.label) * 1.4,
            fuzzyScore(trimmed, cmd.category),
            fuzzyScore(trimmed, cmd.keywords)
          );
          return { ...cmd, score: bestScore };
        })
        .filter((cmd) => cmd.score > 0)
        .sort((a, b) => b.score - a.score);
    }

    // No search query: show Recent commands first, then remaining commands
    const cmdMap = new Map(allCommands.map((c) => [c.id, c]));
    const recentItems = recentIds
      .map((id) => cmdMap.get(id))
      .filter(Boolean)
      .map((item) => ({ ...item, group: 'Recent' }));

    const recentSet = new Set(recentItems.map((i) => i.id));
    const rest = allCommands
      .filter((c) => !recentSet.has(c.id))
      .map((item) => ({ ...item, group: item.category }));

    return [...recentItems, ...rest];
  }, [allCommands, query, recentIds]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query, isOpen]);

  // Keep selected option scrolled cleanly into view
  useEffect(() => {
    if (!isOpen || !listRef.current) return;
    const activeEl = listRef.current.querySelector(`[data-cmd-index="${selectedIndex}"]`);
    activeEl?.scrollIntoView({ block: 'nearest' });
  }, [selectedIndex, isOpen]);

  const executeCommand = async (cmd) => {
    if (!cmd || busyId) return;
    recordRecentCommand(cmd.id);
    if (!cmd.keepOpenWhileBusy) {
      closePalette();
    }
    await cmd.run?.();
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      closePalette();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (displayedItems.length > 0) {
        setSelectedIndex((prev) => (prev + 1) % displayedItems.length);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (displayedItems.length > 0) {
        setSelectedIndex((prev) => (prev - 1 + displayedItems.length) % displayedItems.length);
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (displayedItems[selectedIndex]) {
        executeCommand(displayedItems[selectedIndex]);
      }
    }
  };

  if (!isOpen) return null;

  let lastGroup = '';

  return (
    <div className="print:hidden fixed inset-0 z-50 flex items-start justify-center px-4 pt-16 sm:pt-24">
      <div
        className="fixed inset-0 bg-slate-950/65 backdrop-blur-xs"
        onClick={closePalette}
        aria-hidden="true"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command Palette"
        onKeyDown={handleKeyDown}
        className="sm-surface-3 relative z-10 w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700/80"
      >
        {/* Search Header */}
        <div className="flex items-center gap-3 border-b border-slate-200/80 px-4 py-3 dark:border-slate-800">
          <Search className="h-4 w-4 shrink-0 text-indigo-500" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type a command or search notebooks... (e.g. Upload PDF, Sample, Quiz)"
            aria-label="Search commands"
            className="w-full bg-transparent text-sm text-slate-900 placeholder-slate-400 outline-none dark:text-white"
          />
          <button
            type="button"
            onClick={closePalette}
            aria-label="Close command palette"
            className="rounded-md p-1 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Results */}
        <div
          ref={listRef}
          role="listbox"
          aria-label="Matching commands"
          className="max-h-96 overflow-y-auto p-2"
        >
          {displayedItems.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No matching commands found for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            displayedItems.map((cmd, idx) => {
              const Icon = cmd.icon || BookOpen;
              const isSelected = idx === selectedIndex;
              const groupName = query.trim() ? null : cmd.group;
              const showGroupHeader = Boolean(groupName && groupName !== lastGroup);
              if (groupName) lastGroup = groupName;

              return (
                <div key={cmd.id}>
                  {showGroupHeader && (
                    <div className="px-3 pt-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      {groupName}
                    </div>
                  )}
                  <button
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    data-cmd-index={idx}
                    onMouseEnter={() => setSelectedIndex(idx)}
                    onClick={() => executeCommand(cmd)}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                      isSelected
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-800 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800/80'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                          isSelected
                            ? 'bg-white/20 text-white'
                            : 'sm-surface-2 text-indigo-600 dark:text-indigo-300'
                        }`}
                      >
                        {busyId === cmd.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Icon className="h-4 w-4" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{cmd.label}</p>
                        {cmd.subtitle && (
                          <p
                            className={`truncate text-xs ${
                              isSelected ? 'text-indigo-100' : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {cmd.subtitle}
                          </p>
                        )}
                      </div>
                    </div>

                    <span
                      className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase ${
                        isSelected
                          ? 'bg-white/20 text-white'
                          : 'sm-surface-2 text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {cmd.category}
                    </span>
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Footer Hints */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 px-4 py-2 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <kbd className="sm-kbd">&uarr;</kbd>
              <kbd className="sm-kbd">&darr;</kbd>
              navigate
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="sm-kbd">Enter</kbd>
              run
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="sm-kbd">Esc</kbd>
              close
            </span>
          </div>
          <span className="hidden sm:inline">StudyMind Quick Actions</span>
        </div>
      </div>
    </div>
  );
}
