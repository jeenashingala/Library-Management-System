import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  Copy,
  Users,
  ArrowLeftRight,
  CalendarClock,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  Check,
  X,
  Plus,
} from 'lucide-react';
import api from '../api/axios';
import SectionBanner from '../components/SectionBanner';
import ErrorBanner from '../components/ErrorBanner';
import StatusBadge from '../components/StatusBadge';
import EmptyState from '../components/EmptyState';
import dashboardHeroImg from '../assets/dashboard-hero.jpg';
import { useToast } from '../context/toastContext';
import { useAuth } from '../context/authContext';
import {
  daysOverdue,
  extractApiError,
  formatDate,
  isPastDue,
  todayISO,
} from '../utils/format';

export default function Dashboard() {
  const toast = useToast();
  const { user } = useAuth();
  const isStaff = user?.role === 'Admin' || user?.role === 'Librarian';
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [data, setData] = useState({
    books: [],
    copies: [],
    members: [],
    issues: [],
    reservations: [],
  });

  const [refreshTick, setRefreshTick] = useState(0);

  const fetchDashboard = useCallback(() => {
    setLoading(true);
    setError('');
    setRefreshTick((t) => t + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const [booksRes, copiesRes, membersRes, issuesRes, resRes] =
          await Promise.all([
            api.get('/books'),
            api.get('/bookcopies'),
            isStaff ? api.get('/members') : Promise.resolve({ data: [] }),
            api.get('/bookissues'),
            api.get('/reservations'),
          ]);
        if (cancelled) return;
        setData({
          books: Array.isArray(booksRes.data) ? booksRes.data : [],
          copies: Array.isArray(copiesRes.data) ? copiesRes.data : [],
          members: Array.isArray(membersRes.data) ? membersRes.data : [],
          issues: Array.isArray(issuesRes.data) ? issuesRes.data : [],
          reservations: Array.isArray(resRes.data) ? resRes.data : [],
        });
        setError('');
      } catch (err) {
        if (!cancelled) {
          setError(extractApiError(err, 'Failed to load dashboard overview'));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [refreshTick, isStaff]);

  const metrics = useMemo(() => {
    const { books, copies, members, issues, reservations } = data;
    const copyBreakdown = {
      Available: copies.filter((c) => c.Status === 'Available').length,
      Issued: copies.filter((c) => c.Status === 'Issued').length,
      Damaged: copies.filter((c) => c.Status === 'Damaged').length,
      Lost: copies.filter((c) => c.Status === 'Lost').length,
    };

    const activeMembers = members.filter((m) => m.status === 'Active').length;
    const openIssues = issues.filter((i) => i.Status !== 'Returned');
    const overdueCount = openIssues.filter(
      (i) => i.Status === 'Overdue' || isPastDue(i.DueDate, i.Status)
    ).length;
    const pendingReservations = reservations.filter(
      (r) => r.Status === 'Pending'
    );

    const sortedOpenIssues = [...openIssues].sort((a, b) => {
      const aOver = isPastDue(a.DueDate, a.Status) || a.Status === 'Overdue';
      const bOver = isPastDue(b.DueDate, b.Status) || b.Status === 'Overdue';
      if (aOver !== bOver) return aOver ? -1 : 1;
      return (b.IssueId || 0) - (a.IssueId || 0);
    });

    return {
      totalBooks: books.length,
      totalCopies: copies.length,
      copyBreakdown,
      totalMembers: members.length,
      activeMembers,
      activeIssuesCount: openIssues.length,
      overdueCount,
      pendingReservations,
      recentOpenIssues: sortedOpenIssues.slice(0, 6),
    };
  }, [data]);

  const handleQuickReturn = async (issue) => {
    setBusyId(`issue-${issue.IssueId}`);
    try {
      await api.patch(`/bookissues/${issue.IssueId}`, {
        Status: 'Returned',
        ReturnDate: todayISO(),
      });
      toast.success(
        `Returned "${issue.copy?.book?.title || `Copy #${issue.CopyId}`}"`
      );
      await fetchDashboard();
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to mark book returned'));
    } finally {
      setBusyId(null);
    }
  };

  const handleReservationStatus = async (reservation, nextStatus) => {
    setBusyId(`res-${reservation.ReservationId}`);
    try {
      await api.patch(`/reservations/${reservation.ReservationId}`, {
        Status: nextStatus,
      });
      toast.success(`Reservation #${reservation.ReservationId} ${nextStatus.toLowerCase()}`);
      await fetchDashboard();
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to update reservation'));
    } finally {
      setBusyId(null);
    }
  };

  const kpiCards = isStaff
    ? [
        {
          label: 'Catalog Titles',
          value: metrics.totalBooks,
          sub: 'Distinct books in catalog',
          icon: BookOpen,
          accent: 'text-indigo-400 bg-indigo-500/15 border-indigo-500/30',
          to: '/books',
        },
        {
          label: 'Physical Copies',
          value: metrics.totalCopies,
          sub: `${metrics.copyBreakdown.Available} available on shelf`,
          icon: Copy,
          accent: 'text-cyan-400 bg-cyan-500/15 border-cyan-500/30',
          to: '/book-copies',
        },
        {
          label: 'Active Members',
          value: metrics.activeMembers,
          sub: `${metrics.totalMembers} total registered`,
          icon: Users,
          accent: 'text-emerald-400 bg-emerald-500/15 border-emerald-500/30',
          to: '/members',
        },
        {
          label: 'Active Loans',
          value: metrics.activeIssuesCount,
          sub:
            metrics.overdueCount > 0
              ? `${metrics.overdueCount} overdue attention`
              : 'All loans on schedule',
          icon: ArrowLeftRight,
          accent:
            metrics.overdueCount > 0
              ? 'text-rose-400 bg-rose-500/15 border-rose-500/30'
              : 'text-amber-400 bg-amber-500/15 border-amber-500/30',
          to: '/book-issues',
        },
        {
          label: 'Pending Holds',
          value: metrics.pendingReservations.length,
          sub: 'Awaiting staff approval',
          icon: CalendarClock,
          accent: 'text-violet-400 bg-violet-500/15 border-violet-500/30',
          to: '/reservations',
        },
      ]
    : [
        {
          label: 'Catalog Titles',
          value: metrics.totalBooks,
          sub: 'Books available to explore',
          icon: BookOpen,
          accent: 'text-indigo-400 bg-indigo-500/15 border-indigo-500/30',
          to: '/books',
        },
        {
          label: 'Copies On Shelf',
          value: metrics.copyBreakdown.Available,
          sub: `${metrics.totalCopies} total library copies`,
          icon: Copy,
          accent: 'text-cyan-400 bg-cyan-500/15 border-cyan-500/30',
          to: '/books',
        },
        {
          label: 'My Active Loans',
          value: metrics.activeIssuesCount,
          sub:
            metrics.overdueCount > 0
              ? `${metrics.overdueCount} overdue return`
              : 'All loans on schedule',
          icon: ArrowLeftRight,
          accent:
            metrics.overdueCount > 0
              ? 'text-rose-400 bg-rose-500/15 border-rose-500/30'
              : 'text-amber-400 bg-amber-500/15 border-amber-500/30',
          to: '/book-issues',
        },
        {
          label: 'Overdue Items',
          value: metrics.overdueCount,
          sub: 'Return soon to stay clear',
          icon: AlertTriangle,
          accent: 'text-rose-400 bg-rose-500/15 border-rose-500/30',
          to: '/book-issues',
        },
        {
          label: 'My Pending Holds',
          value: metrics.pendingReservations.length,
          sub: 'Awaiting pickup approval',
          icon: CalendarClock,
          accent: 'text-violet-400 bg-violet-500/15 border-violet-500/30',
          to: '/reservations',
        },
      ];

  const totalCopyCount = Math.max(1, metrics.totalCopies);
  const healthSegments = [
    {
      label: 'Available',
      count: metrics.copyBreakdown.Available,
      bar: 'bg-emerald-500',
      dot: 'bg-emerald-400',
    },
    {
      label: 'Issued',
      count: metrics.copyBreakdown.Issued,
      bar: 'bg-indigo-500',
      dot: 'bg-indigo-400',
    },
    {
      label: 'Damaged',
      count: metrics.copyBreakdown.Damaged,
      bar: 'bg-amber-500',
      dot: 'bg-amber-400',
    },
    {
      label: 'Lost',
      count: metrics.copyBreakdown.Lost,
      bar: 'bg-rose-500',
      dot: 'bg-rose-400',
    },
  ];

  return (
    <div className="space-y-6">
      <SectionBanner
        variant="hero"
        image={dashboardHeroImg}
        imageAlt="Modern architectural library interior"
        eyebrow={isStaff ? 'Live Library Operations' : `${user?.role || 'Member'} Workspace`}
        title={isStaff ? 'Library Overview' : `Welcome back, ${user?.name || 'Reader'}`}
        subtitle={
          isStaff
            ? 'Real-time inventory, circulation status, and pending member requests across your branch.'
            : 'Explore the catalog, track your borrowed books, and manage your reservation holds.'
        }
        stats={[
          { label: 'Available Copies', value: metrics.copyBreakdown.Available },
          {
            label: isStaff ? 'Active Loans' : 'My Loans',
            value: metrics.activeIssuesCount,
          },
          {
            label: isStaff ? 'Pending Holds' : 'My Holds',
            value: metrics.pendingReservations.length,
          },
        ]}
        actions={
          <>
            <button
              type="button"
              onClick={fetchDashboard}
              disabled={loading}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-medium bg-slate-900/90 hover:bg-slate-800 text-slate-200 border border-slate-700/80 backdrop-blur-sm transition-colors disabled:opacity-60"
            >
              <RefreshCw
                className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`}
              />
              Refresh
            </button>
            <Link
              to="/books"
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-medium bg-slate-900/90 hover:bg-slate-800 text-slate-200 border border-slate-700/80 backdrop-blur-sm transition-colors"
            >
              <BookOpen className="w-4 h-4 text-indigo-400" />
              Browse Catalog
            </Link>
            {isStaff ? (
              <Link
                to="/book-issues"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-950/50 transition-colors"
              >
                <Plus className="w-4 h-4" />
                Issue Book
              </Link>
            ) : (
              <Link
                to="/reservations"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-950/50 transition-colors"
              >
                <CalendarClock className="w-4 h-4" />
                Reserve a Book
              </Link>
            )}
          </>
        }
      />

      <ErrorBanner message={error} onRetry={fetchDashboard} />

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        {kpiCards.map(({ label, value, sub, icon: Icon, accent, to }) => (
          <Link
            key={label}
            to={to}
            className="group p-5 rounded-2xl bg-slate-900/75 hover:bg-slate-900 border border-slate-800/90 hover:border-slate-700 shadow-lg transition-all flex flex-col justify-between"
          >
            <div className="flex items-center justify-between gap-3 mb-4">
              <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
                {label}
              </span>
              <div className={`p-2 rounded-xl border ${accent}`}>
                <Icon className="w-4 h-4" />
              </div>
            </div>
            <div>
              {loading ? (
                <div className="h-9 w-16 rounded-lg bg-slate-800 animate-pulse" />
              ) : (
                <p className="text-3xl font-bold text-white tabular-nums">
                  {value}
                </p>
              )}
              <p className="text-xs text-slate-400 mt-1.5 flex items-center justify-between">
                <span className="truncate">{sub}</span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-600 group-hover:text-indigo-400 group-hover:translate-x-0.5 transition-all shrink-0" />
              </p>
            </div>
          </Link>
        ))}
      </div>

      {/* Collection Inventory Health */}
      <div className="p-5 sm:p-6 rounded-2xl bg-slate-900/75 border border-slate-800/90 shadow-lg">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base font-semibold text-white">
              Collection Health &amp; Copy Distribution
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Status breakdown across {metrics.totalCopies} cataloged physical
              copies
            </p>
          </div>
          {isStaff && (
            <Link
              to="/book-copies"
              className="text-xs font-medium text-indigo-400 hover:text-indigo-300 inline-flex items-center gap-1"
            >
              Manage copies
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>

        <div className="h-3 w-full rounded-full bg-slate-800 overflow-hidden flex">
          {metrics.totalCopies > 0 ? (
            healthSegments.map((seg) =>
              seg.count > 0 ? (
                <div
                  key={seg.label}
                  style={{ width: `${(seg.count / totalCopyCount) * 100}%` }}
                  className={`${seg.bar} transition-all`}
                  title={`${seg.label}: ${seg.count}`}
                />
              ) : null
            )
          ) : (
            <div className="w-full bg-slate-800" />
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">
          {healthSegments.map((seg) => {
            const pct =
              metrics.totalCopies > 0
                ? Math.round((seg.count / metrics.totalCopies) * 100)
                : 0;
            return (
              <div
                key={seg.label}
                className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-950/60 border border-slate-800/80"
              >
                <div className="flex items-center gap-2 text-xs text-slate-300">
                  <span className={`w-2 h-2 rounded-full ${seg.dot}`} />
                  <span>{seg.label}</span>
                </div>
                <div className="text-xs font-semibold text-white tabular-nums">
                  {seg.count}{' '}
                  <span className="text-slate-500 font-normal">({pct}%)</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Main Activity Columns */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Active & Overdue Circulation */}
        <div className="xl:col-span-2 rounded-2xl bg-slate-900/75 border border-slate-800/90 shadow-lg overflow-hidden flex flex-col">
          <div className="px-6 py-4 border-b border-slate-800/90 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <h2 className="text-base font-semibold text-white">
                Active Circulation
              </h2>
              {metrics.overdueCount > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-rose-500/15 text-rose-300 border border-rose-500/30">
                  <AlertTriangle className="w-3 h-3" />
                  {metrics.overdueCount} Overdue
                </span>
              )}
            </div>
            <Link
              to="/book-issues"
              className="text-xs font-medium text-indigo-400 hover:text-indigo-300 inline-flex items-center gap-1"
            >
              View all
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-12 rounded-xl bg-slate-800/60 animate-pulse"
                />
              ))}
            </div>
          ) : metrics.recentOpenIssues.length === 0 ? (
            <EmptyState
              icon={CheckCircle2}
              title="No active loans"
              description="All issued copies have been returned. Issue a book from the circulation desk when a member checks out."
              action={
                <Link
                  to="/book-issues"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium bg-indigo-600 hover:bg-indigo-500 text-white transition-colors"
                >
                  Open Issue &amp; Return
                </Link>
              }
            />
          ) : (
            <>
              <div className="md:hidden divide-y divide-slate-800/70">
                {metrics.recentOpenIssues.map((issue) => {
                  const pastDue = isPastDue(issue.DueDate, issue.Status);
                  const lateDays = daysOverdue(issue.DueDate, issue.Status);
                  const displayStatus =
                    issue.Status === 'Overdue' || pastDue
                      ? 'Overdue'
                      : issue.Status;

                  return (
                    <div key={issue.IssueId} className="p-4 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-100 truncate">
                            {issue.copy?.book?.title || `Copy #${issue.CopyId}`}
                          </p>
                          <p className="text-xs text-slate-400 font-mono">
                            {issue.copy?.AccessionNumber ||
                              `ID #${issue.CopyId}`}
                          </p>
                        </div>
                        <StatusBadge status={displayStatus} />
                      </div>
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                        <span className="truncate">
                          {issue.member?.user?.name ||
                            `Member #${issue.MemberId}`}
                        </span>
                        <span
                          className={`tabular-nums shrink-0 ${
                            pastDue ? 'text-rose-300 font-medium' : ''
                          }`}
                        >
                          Due {formatDate(issue.DueDate)}
                          {lateDays > 0 ? ` (${lateDays}d late)` : ''}
                        </span>
                      </div>
                      {isStaff && (
                        <button
                          type="button"
                          disabled={busyId === `issue-${issue.IssueId}`}
                          onClick={() => handleQuickReturn(issue)}
                          className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 transition-colors disabled:opacity-50"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Mark Returned
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800/80 text-[11px] font-semibold uppercase tracking-wider text-slate-400 bg-slate-950/40">
                      <th className="py-3 px-5">Book &amp; Copy</th>
                      <th className="py-3 px-4">Member</th>
                      <th className="py-3 px-4">Due Date</th>
                      <th className="py-3 px-4">Status</th>
                      {isStaff && <th className="py-3 px-5 text-right">Action</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70 text-sm">
                    {metrics.recentOpenIssues.map((issue) => {
                      const pastDue = isPastDue(issue.DueDate, issue.Status);
                      const lateDays = daysOverdue(issue.DueDate, issue.Status);
                      const displayStatus =
                        issue.Status === 'Overdue' || pastDue
                          ? 'Overdue'
                          : issue.Status;

                      return (
                        <tr
                          key={issue.IssueId}
                          className="hover:bg-slate-800/35 transition-colors"
                        >
                          <td className="py-3.5 px-5">
                            <p className="font-medium text-slate-100 truncate max-w-[220px]">
                              {issue.copy?.book?.title ||
                                `Copy #${issue.CopyId}`}
                            </p>
                            <p className="text-xs text-slate-400 font-mono">
                              {issue.copy?.AccessionNumber ||
                                `ID #${issue.CopyId}`}
                            </p>
                          </td>
                          <td className="py-3.5 px-4">
                            <p className="text-slate-200 truncate max-w-[160px]">
                              {issue.member?.user?.name ||
                                `Member #${issue.MemberId}`}
                            </p>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span
                              className={`tabular-nums ${
                                pastDue ? 'text-rose-300 font-medium' : 'text-slate-300'
                              }`}
                            >
                              {formatDate(issue.DueDate)}
                            </span>
                            {lateDays > 0 && (
                              <span className="block text-[11px] text-rose-400">
                                {lateDays}d overdue
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4">
                            <StatusBadge status={displayStatus} />
                          </td>
                          {isStaff && (
                            <td className="py-3.5 px-5 text-right">
                              <button
                                type="button"
                                disabled={busyId === `issue-${issue.IssueId}`}
                                onClick={() => handleQuickReturn(issue)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 transition-colors disabled:opacity-50"
                              >
                                <Check className="w-3.5 h-3.5" />
                                Return
                              </button>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        {/* Pending Reservations Queue */}
        <div className="rounded-2xl bg-slate-900/75 border border-slate-800/90 shadow-lg overflow-hidden flex flex-col">
          <div className="px-6 py-4 border-b border-slate-800/90 flex items-center justify-between gap-4">
            <h2 className="text-base font-semibold text-white">
              Pending Reservations
            </h2>
            <Link
              to="/reservations"
              className="text-xs font-medium text-indigo-400 hover:text-indigo-300 inline-flex items-center gap-1"
            >
              View all
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-16 rounded-xl bg-slate-800/60 animate-pulse"
                />
              ))}
            </div>
          ) : metrics.pendingReservations.length === 0 ? (
            <EmptyState
              icon={CalendarClock}
              title="Queue is clear"
              description="No pending book reservations need review right now."
            />
          ) : (
            <div className="divide-y divide-slate-800/70">
              {metrics.pendingReservations.slice(0, 5).map((res) => {
                const isBusy = busyId === `res-${res.ReservationId}`;
                return (
                  <div
                    key={res.ReservationId}
                    className="p-4 hover:bg-slate-800/35 transition-colors flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-100 truncate">
                        {res.book?.title || `Book #${res.BookId}`}
                      </p>
                      <p className="text-xs text-slate-400 mt-0.5 truncate">
                        {res.member?.user?.name || `Member #${res.MemberId}`} ·{' '}
                        {formatDate(res.ReservationDate)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {isStaff ? (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              handleReservationStatus(res, 'Approved')
                            }
                            title="Approve reservation"
                            className="p-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 transition-colors disabled:opacity-50"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              handleReservationStatus(res, 'Cancelled')
                            }
                            title="Cancel reservation"
                            className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 transition-colors disabled:opacity-50"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </>
                      ) : (
                        <StatusBadge status={res.Status} />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
