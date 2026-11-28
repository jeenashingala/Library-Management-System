import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  BookOpen,
  ArrowLeftRight,
  CalendarClock,
  Menu,
} from 'lucide-react';
import { useAuth } from '../context/authContext';

export default function MobileBottomNav({ onOpenMenu }) {
  const { user } = useAuth();
  const isStaff = user?.role === 'Admin' || user?.role === 'Librarian';

  const items = [
    { path: '/', label: 'Home', icon: LayoutDashboard, end: true },
    { path: '/books', label: 'Catalog', icon: BookOpen },
    {
      path: '/book-issues',
      label: isStaff ? 'Issue' : 'Loans',
      icon: ArrowLeftRight,
    },
    { path: '/reservations', label: 'Holds', icon: CalendarClock },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-slate-900/95 backdrop-blur-xl border-t border-slate-800/90 px-2 py-1.5"
    >
      <div className="grid grid-cols-5 gap-1 max-w-md mx-auto">
        {items.map(({ path, label, icon: Icon, end }) => (
          <NavLink
            key={path}
            to={path}
            end={end}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl text-[11px] font-medium transition-colors ${
                isActive
                  ? 'text-indigo-300 bg-indigo-500/15'
                  : 'text-slate-400 hover:text-slate-200'
              }`
            }
          >
            <Icon className="w-4 h-4" />
            <span className="truncate">{label}</span>
          </NavLink>
        ))}

        <button
          type="button"
          onClick={onOpenMenu}
          className="flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl text-[11px] font-medium text-slate-400 hover:text-slate-200 transition-colors"
        >
          <Menu className="w-4 h-4" />
          <span>More</span>
        </button>
      </div>
    </nav>
  );
}
