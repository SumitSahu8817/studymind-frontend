import { Link, NavLink, useNavigate } from 'react-router-dom';
import { BookOpen, Compass, LogOut, Moon, Search, ShieldCheck, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useCommandPalette } from '../context/CommandPaletteContext.jsx';

export default function Navbar() {
  const { isDark, toggleTheme } = useTheme();
  const { isAuthenticated, user, logout } = useAuth();
  const { openPalette, openTour } = useCommandPalette();
  const toast = useToast();
  const navigate = useNavigate();

  const linkClass = ({ isActive }) =>
    `text-sm font-medium transition-colors ${
      isActive
        ? 'text-indigo-600 dark:text-indigo-400'
        : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
    }`;

  const handleLogout = () => {
    logout();
    toast.info('Logged out successfully.');
    navigate('/login');
  };

  return (
    <header className="print:hidden sm-glass sticky top-0 z-30">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5 font-semibold tracking-tight">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
            <BookOpen className="h-5 w-5" />
          </span>
          <span className="text-lg text-slate-900 dark:text-white">StudyMind</span>
        </Link>

        <nav className="flex items-center gap-2.5 sm:gap-4" aria-label="Main Navigation">
          <button
            type="button"
            onClick={openPalette}
            aria-label="Open Command Palette (Ctrl + K)"
            className="sm-surface-2 inline-flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:border-indigo-400 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
          >
            <Search className="h-3.5 w-3.5 text-indigo-500" />
            <span className="hidden sm:inline">Commands</span>
            <kbd className="sm-kbd hidden sm:inline-block">Ctrl K</kbd>
          </button>

          {isAuthenticated ? (
            <>
              <NavLink to="/dashboard" className={linkClass}>
                Dashboard
              </NavLink>
              {user?.role === 'admin' && (
                <NavLink to="/admin/users" className={linkClass}>
                  <span className="inline-flex items-center gap-1">
                    <ShieldCheck className="h-4 w-4" />
                    <span className="hidden sm:inline">Admin</span>
                  </span>
                </NavLink>
              )}
              <button
                type="button"
                onClick={openTour}
                aria-label="Open guided tour"
                title="Quick tour"
                className="sm-surface-2 hidden h-9 w-9 items-center justify-center rounded-lg text-slate-600 transition hover:text-indigo-500 md:inline-flex dark:text-slate-300"
              >
                <Compass className="h-4 w-4" />
              </button>
              <span className="sm-surface-2 hidden rounded-full px-3 py-1 text-xs font-medium text-slate-700 lg:inline-block dark:text-slate-300">
                {user?.name}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="sm-surface-2 inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-200/70 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </>
          ) : (
            <>
              <NavLink to="/login" className={linkClass}>
                Login
              </NavLink>
              <Link
                to="/signup"
                className="rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-500"
              >
                Sign up
              </Link>
            </>
          )}

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="sm-surface-2 flex h-9 w-9 items-center justify-center rounded-lg text-slate-700 transition hover:bg-slate-200/70 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </nav>
      </div>
    </header>
  );
}
