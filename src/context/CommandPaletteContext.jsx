import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { listNotebooksApi } from '../api/notebooks.js';
import { useAuth } from './AuthContext.jsx';

const CommandPaletteContext = createContext(null);
const RECENT_KEY = 'studymind-recent-commands';
const MAX_RECENT = 5;

function loadRecentIds() {
  try {
    const raw = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
    return Array.isArray(raw) ? raw.slice(0, MAX_RECENT) : [];
  } catch {
    return [];
  }
}

export function CommandPaletteProvider({ children }) {
  const { isAuthenticated } = useAuth();

  const [isOpen, setIsOpen] = useState(false);
  const [notebooks, setNotebooks] = useState([]);
  const [recentIds, setRecentIds] = useState(loadRecentIds);
  const [activeNotebookApi, setActiveNotebookApi] = useState(null);
  const [tourOpen, setTourOpen] = useState(false);

  const refreshNotebooksCache = useCallback(async () => {
    if (!isAuthenticated) {
      setNotebooks([]);
      return [];
    }
    try {
      const list = await listNotebooksApi();
      setNotebooks(list);
      return list;
    } catch {
      return [];
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (isAuthenticated) {
      refreshNotebooksCache();
    } else {
      setNotebooks([]);
    }
  }, [isAuthenticated, refreshNotebooksCache]);

  const recordRecentCommand = useCallback((id) => {
    if (!id) return;
    setRecentIds((prev) => {
      const next = [id, ...prev.filter((item) => item !== id)].slice(0, MAX_RECENT);
      try {
        localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const openPalette = useCallback(() => {
    if (isAuthenticated) {
      refreshNotebooksCache();
    }
    setIsOpen(true);
  }, [isAuthenticated, refreshNotebooksCache]);

  const closePalette = useCallback(() => setIsOpen(false), []);
  const togglePalette = useCallback(() => {
    setIsOpen((prev) => {
      const next = !prev;
      if (next && isAuthenticated) {
        refreshNotebooksCache();
      }
      return next;
    });
  }, [isAuthenticated, refreshNotebooksCache]);

  // Global Ctrl+K / Cmd+K keyboard shortcut
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        togglePalette();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [togglePalette]);

  return (
    <CommandPaletteContext.Provider
      value={{
        isOpen,
        openPalette,
        closePalette,
        togglePalette,
        notebooks,
        setNotebooks,
        refreshNotebooksCache,
        recentIds,
        recordRecentCommand,
        activeNotebookApi,
        setActiveNotebookApi,
        tourOpen,
        openTour: () => setTourOpen(true),
        closeTour: () => setTourOpen(false),
      }}
    >
      {children}
    </CommandPaletteContext.Provider>
  );
}

export function useCommandPalette() {
  const ctx = useContext(CommandPaletteContext);
  if (!ctx) throw new Error('useCommandPalette must be used inside CommandPaletteProvider');
  return ctx;
}
