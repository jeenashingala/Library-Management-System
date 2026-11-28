import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Menu,
  ArrowLeftRight,
  Plus,
  RefreshCw,
  BookOpen,
  CalendarClock,
  LogOut,
} from 'lucide-react';
import api from '../api/axios';
import { useAuth } from '../context/authContext';
import StatusBadge from './StatusBadge';

export default function Navbar({ onOpenMenu }) {
  const location = useLocation();
  const { user, logout } = useAuth();
  const isStaff = user?.role === 'Admin' || user?.role === 'Librarian';

  const routeMeta = {
    '/': { title: 'Dashboard', section: 'Overview' },
    '/books': { title: 'Books & Catalog', section: 'Catalog' },
    '/book-copies': { title: 'Book Copies', section: 'Catalog' },
    '/book-issues': {
      title: isStaff ? 'Issue & Return' : 'My Loans',
      section: 'Circulation',
    },
    '/reservations': {
      title: isStaff ? 'Reservations' : 'My Reservations',
      section: 'Circulation',
    },
    '/members': { title: 'Users & Members', section: 'Community' },
  };

  const meta = routeMeta[location.pathname] || {
    title: 'Library Management',
    section: 'Workspace',
  };

  const [apiOnline, setApiOnline] = useState(null);
  const [checking, setChecking] = useState(false);
  const [checkTick, setCheckTick] = useState(0);

  const handleCheckHealth = () => {
    setChecking(true);
    setCheckTick((t) => t + 1);
  };

  useEffect(() => {
    let cancelled = false;
    api
      .get('/auth/status', { timeout: 4000 })
      .then(() => {
        if (!cancelled) setApiOnline(true);
      })
      .catch(() => {
        if (!cancelled) setApiOnline(false);
      })
      .finally(() => {
        if (!cancelled) setChecking(false);
      });
    return () => {
      cancelled = true;
    };
  }, [checkTick]);

  return (
    <header className="sticky top-0 z-30 h-15 sm:h-16 px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-2 sm:gap-4 bg-slate-950/90 backdrop-blur-md border-b border-slate-800/80">
      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMenu}
          className="lg:hidden p-2 rounded-xl text-slate-300 hover:text-white hover:bg-slate-800/80 border border-slate-800 transition-colors shrink-0"
          aria-label="Open navigation menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 text-sm min-w-0">
          <span className="hidden sm:inline text-slate-500">{meta.section}</span>
          <span className="hidden sm:inline text-slate-700">/</span>
          <span className="font-semibold text-slate-100 truncate">
            {meta.title}
          </span>
          <span
            title={
              apiOnline === true
                ? 'API Connected'
                : apiOnline === false
                ? 'API Offline'
                : 'Checking API'
            }
            className={`md:hidden w-2 h-2 rounded-full shrink-0 ${
              apiOnline === true
                ? 'bg-emerald-400'
                : apiOnline === false
                ? 'bg-rose-400'
                : 'bg-slate-400 animate-pulse'
            }`}
          />
        </div>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
        <button
          type="button"
          onClick={handleCheckHealth}
          title="Check backend API status"
          className={`hidden md:inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
            apiOnline === true
              ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/15'
              : apiOnline === false
              ? 'bg-rose-500/10 text-rose-300 border-rose-500/30 hover:bg-rose-500/15'
              : 'bg-slate-800/70 text-slate-400 border-slate-700'
          }`}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              apiOnline === true
                ? 'bg-emerald-400'
                : apiOnline === false
                ? 'bg-rose-400'
                : 'bg-slate-400 animate-pulse'
            }`}
          />
          {apiOnline === true
            ? 'API Connected'
            : apiOnline === false
            ? 'API Offline'
            : 'Checking API'}
          <RefreshCw className={`w-3 h-3 ${checking ? 'animate-spin' : ''}`} />
        </button>

        {user?.role && (
          <div className="hidden sm:flex items-center gap-2 pl-2 pr-1 py-1 rounded-full bg-slate-900 border border-slate-800">
            <span className="text-xs font-medium text-slate-300 max-w-[110px] truncate">
              {user.name}
            </span>
            <StatusBadge status={user.role} />
          </div>
        )}

        {isStaff ? (
          <>
            <Link
              to="/book-issues"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-slate-800/90 hover:bg-slate-700 text-slate-200 border border-slate-700/80 transition-colors"
            >
              <ArrowLeftRight className="w-3.5 h-3.5 text-indigo-400" />
              <span className="hidden md:inline">Circulation Desk</span>
              <span className="md:hidden">Issue</span>
            </Link>

            <Link
              to="/books"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Catalog</span>
            </Link>
          </>
        ) : (
          <>
            <Link
              to="/books"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-slate-800/90 hover:bg-slate-700 text-slate-200 border border-slate-700/80 transition-colors"
            >
              <BookOpen className="w-3.5 h-3.5 text-indigo-400" />
              <span className="hidden sm:inline">Browse Books</span>
            </Link>
            <Link
              to="/reservations"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm transition-colors"
            >
              <CalendarClock className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">My Holds</span>
            </Link>
          </>
        )}

        <button
          type="button"
          onClick={logout}
          title="Sign out"
          className="lg:hidden p-2 rounded-xl text-slate-400 hover:text-rose-300 hover:bg-slate-800 border border-slate-800 transition-colors"
          aria-label="Sign out"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
}
