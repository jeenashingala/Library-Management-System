import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Plus,
  Search,
  Check,
  AlertTriangle,
  Pencil,
  Trash2,
  RefreshCw,
} from 'lucide-react';
import api from '../api/axios';
import SectionBanner from '../components/SectionBanner';
import ErrorBanner from '../components/ErrorBanner';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import StatusBadge from '../components/StatusBadge';
import circulationDeskImg from '../assets/circulation-desk.jpg';
import circulationBannerImg from '../assets/circulation-banner.jpg';
import { useToast } from '../context/toastContext';
import { useAuth } from '../context/authContext';
import {
  addDaysISO,
  daysOverdue,
  extractApiError,
  formatDate,
  isPastDue,
  todayISO,
  toInputDate,
} from '../utils/format';

export default function BookIssues() {
  const toast = useToast();
  const { user } = useAuth();
  const isStaff = user?.role === 'Admin' || user?.role === 'Librarian';
  const [issues, setIssues] = useState([]);
  const [copies, setCopies] = useState([]);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingIssue, setEditingIssue] = useState(null);
  const [form, setForm] = useState({
    CopyId: '',
    MemberId: '',
    IssueDate: todayISO(),
    DueDate: addDaysISO(14),
    ReturnDate: '',
    Status: 'Issued',
  });

  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const [refreshTick, setRefreshTick] = useState(0);

  const fetchData = useCallback(() => {
    setLoading(true);
    setError('');
    setRefreshTick((t) => t + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const [issuesRes, copiesRes, membersRes] = await Promise.all([
          api.get('/bookissues'),
          isStaff ? api.get('/bookcopies') : Promise.resolve({ data: [] }),
          isStaff ? api.get('/members') : Promise.resolve({ data: [] }),
        ]);
        if (cancelled) return;
        setIssues(Array.isArray(issuesRes.data) ? issuesRes.data : []);
        setCopies(Array.isArray(copiesRes.data) ? copiesRes.data : []);
        setMembers(Array.isArray(membersRes.data) ? membersRes.data : []);
        setError('');
      } catch (err) {
        if (!cancelled) {
          setError(extractApiError(err, 'Failed to load circulation records'));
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

  const availableCopies = useMemo(
    () => copies.filter((c) => c.Status === 'Available'),
    [copies]
  );

  const activeMembers = useMemo(
    () => members.filter((m) => m.status === 'Active'),
    [members]
  );

  const statusCounts = useMemo(() => {
    const counts = { All: issues.length, Issued: 0, Overdue: 0, Returned: 0 };
    for (const issue of issues) {
      const effectiveStatus =
        issue.Status === 'Overdue' || isPastDue(issue.DueDate, issue.Status)
          ? 'Overdue'
          : issue.Status;
      if (counts[effectiveStatus] !== undefined) {
        counts[effectiveStatus] += 1;
      }
    }
    return counts;
  }, [issues]);

  const filteredIssues = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...issues]
      .sort((a, b) => (b.IssueId || 0) - (a.IssueId || 0))
      .filter((issue) => {
        const effectiveStatus =
          issue.Status === 'Overdue' || isPastDue(issue.DueDate, issue.Status)
            ? 'Overdue'
            : issue.Status;

        if (statusFilter !== 'All' && effectiveStatus !== statusFilter) {
          return false;
        }
        if (!q) return true;
        return (
          issue.copy?.book?.title?.toLowerCase().includes(q) ||
          issue.copy?.AccessionNumber?.toLowerCase().includes(q) ||
          issue.member?.user?.name?.toLowerCase().includes(q) ||
          String(issue.IssueId).includes(q)
        );
      });
  }, [issues, search, statusFilter]);

  const openIssueModal = () => {
    setEditingIssue(null);
    setForm({
      CopyId: availableCopies[0] ? String(availableCopies[0].CopyId) : '',
      MemberId: activeMembers[0] ? String(activeMembers[0].member_id) : '',
      IssueDate: todayISO(),
      DueDate: addDaysISO(14),
      ReturnDate: '',
      Status: 'Issued',
    });
    setModalOpen(true);
  };

  const openEditModal = (issue) => {
    setEditingIssue(issue);
    setForm({
      CopyId: String(issue.CopyId),
      MemberId: String(issue.MemberId),
      IssueDate: toInputDate(issue.IssueDate),
      DueDate: toInputDate(issue.DueDate),
      ReturnDate: toInputDate(issue.ReturnDate),
      Status: issue.Status || 'Issued',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.CopyId || !form.MemberId) {
      toast.error('Please select both an available copy and an active member');
      return;
    }

    setSubmitting(true);
    try {
      if (editingIssue) {
        await api.patch(`/bookissues/${editingIssue.IssueId}`, {
          IssueDate: form.IssueDate,
          DueDate: form.DueDate,
          ReturnDate: form.ReturnDate || null,
          Status: form.Status,
        });
        toast.success(`Updated loan #${editingIssue.IssueId}`);
      } else {
        await api.post('/bookissues', {
          CopyId: Number(form.CopyId),
          MemberId: Number(form.MemberId),
          IssueDate: form.IssueDate,
          DueDate: form.DueDate,
          Status: 'Issued',
        });
        toast.success('Book issued successfully');
      }
      setModalOpen(false);
      await fetchData();
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to save circulation record'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleReturnBook = async (issue) => {
    setBusyId(issue.IssueId);
    try {
      await api.patch(`/bookissues/${issue.IssueId}`, {
        Status: 'Returned',
        ReturnDate: todayISO(),
      });
      toast.success(
        `Returned "${issue.copy?.book?.title || `Copy #${issue.CopyId}`}"`
      );
      await fetchData();
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to return book'));
    } finally {
      setBusyId(null);
    }
  };

  const handleMarkOverdue = async (issue) => {
    setBusyId(issue.IssueId);
    try {
      await api.patch(`/bookissues/${issue.IssueId}`, { Status: 'Overdue' });
      toast.info(`Loan #${issue.IssueId} flagged as Overdue`);
      await fetchData();
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to mark overdue'));
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSubmitting(true);
    try {
      await api.delete(`/bookissues/${deleteTarget.IssueId}`);
      toast.success(`Deleted loan record #${deleteTarget.IssueId}`);
      setDeleteTarget(null);
      await fetchData();
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to delete issue record'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <SectionBanner
        image={circulationDeskImg}
        imageAlt="Modern digital library circulation desk"
        eyebrow={isStaff ? 'Circulation Desk' : 'Member Loans'}
        title={isStaff ? 'Issue & Return' : 'My Borrowed Books'}
        subtitle={
          isStaff
            ? 'Check out available copies to members, process returns, and monitor overdue loans.'
            : 'Track your active checkouts, due dates, and return history.'
        }
        stats={[
          { label: 'Active Loans', value: statusCounts.Issued },
          { label: 'Overdue', value: statusCounts.Overdue },
          { label: 'Returned', value: statusCounts.Returned },
        ]}
        actions={
          <>
            <button
              type="button"
              onClick={fetchData}
              disabled={loading}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-medium bg-slate-900/90 hover:bg-slate-800 text-slate-200 border border-slate-700/80 backdrop-blur-sm transition-colors disabled:opacity-60"
            >
              <RefreshCw
                className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`}
              />
              Refresh
            </button>
            {isStaff && (
              <button
                type="button"
                onClick={openIssueModal}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-950/50 transition-colors"
              >
                <Plus className="w-4 h-4" />
                Issue Book
              </button>
            )}
          </>
        }
      />

      <ErrorBanner message={error} onRetry={fetchData} />

      {/* Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-slate-900/75 border border-slate-800/90 p-3 rounded-2xl">
        <div className="flex flex-wrap items-center gap-1.5">
          {['All', 'Issued', 'Overdue', 'Returned'].map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-medium border transition-all ${
                statusFilter === status
                  ? 'bg-indigo-600 text-white border-indigo-500'
                  : 'bg-slate-950/60 text-slate-400 border-slate-800 hover:text-slate-200'
              }`}
            >
              <span>{status}</span>
              <span
                className={`px-1.5 py-0.5 rounded-md text-[11px] tabular-nums ${
                  statusFilter === status
                    ? 'bg-indigo-500/50 text-white'
                    : 'bg-slate-800 text-slate-400'
                }`}
              >
                {statusCounts[status]}
              </span>
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search book, accession #, member..."
            className="w-full pl-9 pr-3 py-2 rounded-xl text-sm bg-slate-950/70 border border-slate-700/80 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500"
          />
        </div>
      </div>

      {/* Table */}
      <div className="rounded-2xl bg-slate-900/75 border border-slate-800/90 shadow-lg overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-14 rounded-xl bg-slate-800/60 animate-pulse"
              />
            ))}
          </div>
        ) : filteredIssues.length === 0 ? (
          <EmptyState
            icon={ArrowLeftRight}
            image={circulationBannerImg}
            imageAlt="Smart circulation illustration"
            title={
              issues.length === 0
                ? 'No circulation records yet'
                : 'No matching loans found'
            }
            description={
              issues.length === 0
                ? 'Issue an available book copy to an active library member to begin tracking loans.'
                : 'Try adjusting your status tab or search term.'
            }
            action={
              isStaff &&
              issues.length === 0 && (
                <button
                  type="button"
                  onClick={openIssueModal}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium bg-indigo-600 hover:bg-indigo-500 text-white"
                >
                  <Plus className="w-4 h-4" />
                  Issue Book
                </button>
              )
            }
          />
        ) : (
          <>
            <div className="md:hidden divide-y divide-slate-800/70">
              {filteredIssues.map((issue) => {
                const pastDue = isPastDue(issue.DueDate, issue.Status);
                const lateDays = daysOverdue(issue.DueDate, issue.Status);
                const displayStatus =
                  issue.Status === 'Overdue' || pastDue
                    ? 'Overdue'
                    : issue.Status;

                return (
                  <div key={issue.IssueId} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-100">
                          {issue.copy?.book?.title || `Copy #${issue.CopyId}`}
                        </p>
                        <p className="text-xs font-mono text-indigo-300 mt-0.5">
                          #{issue.IssueId} ·{' '}
                          {issue.copy?.AccessionNumber || `Copy #${issue.CopyId}`}
                        </p>
                      </div>
                      <StatusBadge status={displayStatus} />
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs bg-slate-950/50 border border-slate-800/80 rounded-xl p-3">
                      <div>
                        <span className="text-slate-500 block">Member</span>
                        <span className="text-slate-200 truncate block">
                          {issue.member?.user?.name ||
                            `Member #${issue.MemberId}`}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Due Date</span>
                        <span
                          className={`tabular-nums block ${
                            pastDue ? 'text-rose-300 font-medium' : 'text-slate-200'
                          }`}
                        >
                          {formatDate(issue.DueDate)}
                          {lateDays > 0 ? ` (${lateDays}d late)` : ''}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Issued</span>
                        <span className="text-slate-300 tabular-nums">
                          {formatDate(issue.IssueDate)}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Returned</span>
                        <span className="text-slate-300 tabular-nums">
                          {formatDate(issue.ReturnDate)}
                        </span>
                      </div>
                    </div>

                    {isStaff && (
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 flex-1">
                          {issue.Status !== 'Returned' && (
                            <button
                              type="button"
                              disabled={busyId === issue.IssueId}
                              onClick={() => handleReturnBook(issue)}
                              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 disabled:opacity-50"
                            >
                              <Check className="w-3.5 h-3.5" />
                              Return
                            </button>
                          )}
                          {issue.Status === 'Issued' && pastDue && (
                            <button
                              type="button"
                              disabled={busyId === issue.IssueId}
                              onClick={() => handleMarkOverdue(issue)}
                              className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl text-xs font-medium bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 disabled:opacity-50"
                            >
                              <AlertTriangle className="w-3.5 h-3.5" />
                              Overdue
                            </button>
                          )}
                        </div>
                        <div className="inline-flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditModal(issue)}
                            title="Edit loan"
                            className="p-2 rounded-xl text-slate-400 hover:text-indigo-300 bg-slate-950/60 border border-slate-800"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(issue)}
                            title="Delete record"
                            className="p-2 rounded-xl text-slate-400 hover:text-rose-400 bg-slate-950/60 border border-slate-800"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800/80 text-[11px] font-semibold uppercase tracking-wider text-slate-400 bg-slate-950/40">
                    <th className="py-3.5 px-5">Loan ID</th>
                    <th className="py-3.5 px-4">Book &amp; Accession</th>
                    <th className="py-3.5 px-4">Member</th>
                    <th className="py-3.5 px-4">Issue / Due Date</th>
                    <th className="py-3.5 px-4">Return Date</th>
                    <th className="py-3.5 px-4">Status</th>
                    {isStaff && <th className="py-3.5 px-5 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 text-sm">
                  {filteredIssues.map((issue) => {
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
                        <td className="py-3.5 px-5 font-mono text-xs text-slate-400">
                          #{issue.IssueId}
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="font-medium text-slate-100">
                            {issue.copy?.book?.title || `Copy #${issue.CopyId}`}
                          </p>
                          <p className="text-xs font-mono text-indigo-300 mt-0.5">
                            {issue.copy?.AccessionNumber || `Copy #${issue.CopyId}`}
                          </p>
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="text-slate-200">
                            {issue.member?.user?.name ||
                              `Member #${issue.MemberId}`}
                          </p>
                          {issue.member?.user?.email && (
                            <p className="text-xs text-slate-400">
                              {issue.member.user.email}
                            </p>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-xs tabular-nums">
                          <p className="text-slate-300">
                            Out: {formatDate(issue.IssueDate)}
                          </p>
                          <p
                            className={
                              pastDue
                                ? 'text-rose-300 font-medium mt-0.5'
                                : 'text-slate-400 mt-0.5'
                            }
                          >
                            Due: {formatDate(issue.DueDate)}
                            {lateDays > 0 ? ` (${lateDays}d late)` : ''}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-300 tabular-nums">
                          {formatDate(issue.ReturnDate)}
                        </td>
                        <td className="py-3.5 px-4">
                          <StatusBadge status={displayStatus} />
                        </td>
                        {isStaff && (
                          <td className="py-3.5 px-5 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {issue.Status !== 'Returned' && (
                                <button
                                  type="button"
                                  disabled={busyId === issue.IssueId}
                                  onClick={() => handleReturnBook(issue)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 transition-colors disabled:opacity-50"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  Return
                                </button>
                              )}
                              {issue.Status === 'Issued' && pastDue && (
                                <button
                                  type="button"
                                  disabled={busyId === issue.IssueId}
                                  onClick={() => handleMarkOverdue(issue)}
                                  title="Flag as Overdue in database"
                                  className="p-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 transition-colors disabled:opacity-50"
                                >
                                  <AlertTriangle className="w-3.5 h-3.5" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => openEditModal(issue)}
                                title="Edit loan"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-300 hover:bg-slate-800"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(issue)}
                                title="Delete record"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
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

      {/* Issue / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingIssue ? `Edit Loan #${editingIssue.IssueId}` : 'Issue Book Copy'}
        subtitle={
          editingIssue
            ? 'Adjust loan dates or status'
            : 'Checkout automatically marks the selected physical copy as Issued'
        }
        size="md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-xl text-sm font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="issue-form"
              disabled={submitting}
              className="px-4 py-2 rounded-xl text-sm font-medium bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-50"
            >
              {submitting
                ? 'Processing...'
                : editingIssue
                ? 'Save Changes'
                : 'Confirm Issue'}
            </button>
          </>
        }
      >
        <form id="issue-form" onSubmit={handleSave} className="space-y-4">
          {!editingIssue ? (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Available Copy <span className="text-rose-400">*</span>
                </label>
                <select
                  required
                  value={form.CopyId}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, CopyId: e.target.value }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-950/70 border border-slate-700/80 text-white focus:outline-none focus:border-indigo-500"
                >
                  <option value="">
                    {availableCopies.length === 0
                      ? 'No available copies on shelf'
                      : 'Select available copy...'}
                  </option>
                  {availableCopies.map((c) => (
                    <option key={c.CopyId} value={String(c.CopyId)}>
                      {c.AccessionNumber} — {c.book?.title || `Book #${c.bookId}`}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Active Member <span className="text-rose-400">*</span>
                </label>
                <select
                  required
                  value={form.MemberId}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, MemberId: e.target.value }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-950/70 border border-slate-700/80 text-white focus:outline-none focus:border-indigo-500"
                >
                  <option value="">
                    {activeMembers.length === 0
                      ? 'No active members found'
                      : 'Select member...'}
                  </option>
                  {activeMembers.map((m) => (
                    <option key={m.member_id} value={String(m.member_id)}>
                      {m.user?.name || `Member #${m.member_id}`}{' '}
                      {m.user?.email ? `(${m.user.email})` : ''}
                    </option>
                  ))}
                </select>
              </div>
            </>
          ) : (
            <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 text-xs text-slate-300 space-y-1">
              <p>
                <span className="text-slate-500">Book:</span>{' '}
                <span className="font-medium text-white">
                  {editingIssue.copy?.book?.title || `Copy #${editingIssue.CopyId}`}
                </span>{' '}
                ({editingIssue.copy?.AccessionNumber})
              </p>
              <p>
                <span className="text-slate-500">Member:</span>{' '}
                {editingIssue.member?.user?.name ||
                  `Member #${editingIssue.MemberId}`}
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Issue Date <span className="text-rose-400">*</span>
              </label>
              <input
                type="date"
                required
                value={form.IssueDate}
                onChange={(e) =>
                  setForm((p) => ({ ...p, IssueDate: e.target.value }))
                }
                className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-950/70 border border-slate-700/80 text-white focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Due Date <span className="text-rose-400">*</span>
              </label>
              <input
                type="date"
                required
                value={form.DueDate}
                onChange={(e) =>
                  setForm((p) => ({ ...p, DueDate: e.target.value }))
                }
                className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-950/70 border border-slate-700/80 text-white focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          {editingIssue && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Return Date
                </label>
                <input
                  type="date"
                  value={form.ReturnDate}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, ReturnDate: e.target.value }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-950/70 border border-slate-700/80 text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Status
                </label>
                <select
                  value={form.Status}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, Status: e.target.value }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-950/70 border border-slate-700/80 text-white focus:outline-none focus:border-indigo-500"
                >
                  <option value="Issued">Issued</option>
                  <option value="Overdue">Overdue</option>
                  <option value="Returned">Returned</option>
                </select>
              </div>
            </div>
          )}
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={submitting}
        title="Delete Loan Record"
        message={`Delete loan record #${deleteTarget?.IssueId}?`}
      />
    </div>
  );
}
