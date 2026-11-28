import { useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  BookOpen,
  Copy,
  Users,
  ArrowLeftRight,
  CalendarClock,
  Library,
  X,
  LogOut,
} from 'lucide-react';
import { useAuth } from '../context/authContext';
import StatusBadge from './StatusBadge';
import { getInitials } from '../utils/format';

function getNavGroups(role) {
  const isStaff = role === 'Admin' || role === 'Librarian';

  const groups = [
    {
      section: 'Overview',
      items: [{ path: '/', label: 'Dashboard', icon: LayoutDashboard }],
    },
    {
      section: 'Catalog',
      items: [
        { path: '/books', label: 'Books & Catalog', icon: BookOpen },
        ...(isStaff
          ? [{ path: '/book-copies', label: 'Book Copies', icon: Copy }]
          : []),
      ],
    },
    {
      section: 'Circulation',
      items: [
        {
          path: '/book-issues',
          label: isStaff ? 'Issue & Return' : 'My Loans',
          icon: ArrowLeftRight,
        },
        {
          path: '/reservations',
          label: isStaff ? 'Reservations' : 'My Reservations',
          icon: CalendarClock,
        },
      ],
    },
  ];

  if (isStaff) {
    groups.push({
      section: 'Community',
      items: [{ path: '/members', label: 'Users & Members', icon: Users }],
    });
  }

  return groups;
}

function SidebarContent({ onNavigate, onClose }) {
  const { user, logout } = useAuth();
  const navGroups = getNavGroups(user?.role);

  return (
    <div className="h-full flex flex-col bg-slate-900/95 backdrop-blur-xl border-r border-slate-800/90 text-slate-100">
      {/* Brand header */}
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800/80 shrink-0">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-indigo-500/15 border border-indigo-400/30 rounded-xl text-indigo-400 shadow-inner">
            <Library className="w-5 h-5" />
          </div>
          <div>
            <span className="font-bold text-base tracking-tight text-white block leading-tight">
              LibraryMS
            </span>
            <span className="text-[11px] text-slate-400 block leading-tight">
              {user?.role ? `${user.role} Portal` : 'Circulation & Catalog'}
            </span>
          </div>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            aria-label="Close navigation menu"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Navigation groups */}
      <nav className="flex-1 px-3 py-5 space-y-6 overflow-y-auto">
        {navGroups.map((group) => (
          <div key={group.section}>
            <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              {group.section}
            </p>
            <div className="space-y-1">
              {group.items.map(({ path, label, icon: Icon }) => (
                <NavLink
                  key={path}
                  to={path}
                  end={path === '/'}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    `group flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                      isActive
                        ? 'bg-indigo-600/20 text-indigo-200 border border-indigo-500/40 shadow-sm'
                        : 'text-slate-400 border border-transparent hover:bg-slate-800/60 hover:text-slate-100'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <Icon
                        className={`w-[18px] h-[18px] shrink-0 transition-colors ${
                          isActive
                            ? 'text-indigo-400'
                            : 'text-slate-500 group-hover:text-slate-300'
                        }`}
                      />
                      <span className="truncate">{label}</span>
                    </>
                  )}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      {/* Signed-in user footer */}
      <div className="p-4 border-t border-slate-800/80 shrink-0 space-y-2.5">
        <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-slate-950/60 border border-slate-800/80">
          <div className="w-8 h-8 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-indigo-300 text-xs font-semibold flex items-center justify-center shrink-0">
            {getInitials(user?.name)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-slate-100 truncate">
              {user?.name || 'User'}
            </p>
            <p className="text-[11px] text-slate-400 truncate">
              {user?.email || 'Authenticated'}
            </p>
          </div>
          {user?.role && <StatusBadge status={user.role} />}
        </div>

        <button
          type="button"
          onClick={() => {
            onClose?.();
            logout();
          }}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-slate-300 hover:text-rose-200 bg-slate-950/50 hover:bg-rose-500/15 border border-slate-800 hover:border-rose-500/30 transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );
}

export default function Sidebar({ mobileOpen = false, onClose }) {
  useEffect(() => {
    if (!mobileOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [mobileOpen, onClose]);

  return (
    <>
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        <SidebarContent />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm"
            onClick={onClose}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-[100dvh]">
            <SidebarContent onNavigate={onClose} onClose={onClose} />
          </aside>
        </div>
      )}
    </>
  );
}
