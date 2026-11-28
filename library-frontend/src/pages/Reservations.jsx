import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarClock,
  Plus,
  Search,
  Check,
  CheckCheck,
  X,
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
import reservationsBannerImg from '../assets/reservations-banner.jpg';
import { useToast } from '../context/toastContext';
import { useAuth } from '../context/authContext';
import { extractApiError, formatDate } from '../utils/format';

const RESERVATION_STATUSES = ['Pending', 'Approved', 'Completed', 'Cancelled'];

export default function Reservations() {
  const toast = useToast();
  const { user } = useAuth();
  const isStaff = user?.role === 'Admin' || user?.role === 'Librarian';
  const [reservations, setReservations] = useState([]);
  const [books, setBooks] = useState([]);
  const [copies, setCopies] = useState([]);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingReservation, setEditingReservation] = useState(null);
  const [form, setForm] = useState({
    BookId: '',
    MemberId: '',
    Status: 'Pending',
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
        const [resRes, booksRes, copiesRes, membersRes] = await Promise.all([
          api.get('/reservations'),
          api.get('/books'),
          api.get('/bookcopies'),
          isStaff ? api.get('/members') : Promise.resolve({ data: [] }),
        ]);
        if (cancelled) return;
        setReservations(Array.isArray(resRes.data) ? resRes.data : []);
        setBooks(Array.isArray(booksRes.data) ? booksRes.data : []);
        setCopies(Array.isArray(copiesRes.data) ? copiesRes.data : []);
        setMembers(Array.isArray(membersRes.data) ? membersRes.data : []);
        setError('');
      } catch (err) {
        if (!cancelled) {
          setError(extractApiError(err, 'Failed to load reservations'));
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

  const availableByBook = useMemo(() => {
    const map = new Map();
    for (const c of copies) {
      if (c.Status === 'Available') {
        map.set(c.bookId, (map.get(c.bookId) || 0) + 1);
      }
    }
    return map;
  }, [copies]);

  const statusCounts = useMemo(() => {
    const counts = {
      All: reservations.length,
      Pending: 0,
      Approved: 0,
      Completed: 0,
      Cancelled: 0,
    };
    for (const r of reservations) {
      if (counts[r.Status] !== undefined) counts[r.Status] += 1;
    }
    return counts;
  }, [reservations]);

  const filteredReservations = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...reservations]
      .sort((a, b) => (b.ReservationId || 0) - (a.ReservationId || 0))
      .filter((r) => {
        if (statusFilter !== 'All' && r.Status !== statusFilter) return false;
        if (!q) return true;
        return (
          r.book?.title?.toLowerCase().includes(q) ||
          r.member?.user?.name?.toLowerCase().includes(q) ||
          String(r.ReservationId).includes(q)
        );
      });
  }, [reservations, search, statusFilter]);

  const openCreateModal = () => {
    setEditingReservation(null);
    const activeMembers = members.filter((m) => m.status === 'Active');
    setForm({
      BookId: books[0] ? String(books[0].bookId) : '',
      MemberId: activeMembers[0] ? String(activeMembers[0].member_id) : '',
      Status: 'Pending',
    });
    setModalOpen(true);
  };

  const openEditModal = (res) => {
    setEditingReservation(res);
    setForm({
      BookId: String(res.BookId),
      MemberId: String(res.MemberId),
      Status: res.Status || 'Pending',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.BookId || (isStaff && !form.MemberId)) {
      toast.error(
        isStaff
          ? 'Please select both a book and a member'
          : 'Please select a book'
      );
      return;
    }
    setSubmitting(true);
    const payload = isStaff
      ? {
          BookId: Number(form.BookId),
          MemberId: Number(form.MemberId),
          Status: form.Status,
        }
      : {
          BookId: Number(form.BookId),
        };

    try {
      if (editingReservation) {
        await api.patch(
          `/reservations/${editingReservation.ReservationId}`,
          payload
        );
        toast.success(`Updated reservation #${editingReservation.ReservationId}`);
      } else {
        await api.post('/reservations', payload);
        toast.success('Reservation created');
      }
      setModalOpen(false);
      await fetchData();
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to save reservation'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusAction = async (res, nextStatus) => {
    setBusyId(res.ReservationId);
    try {
      await api.patch(`/reservations/${res.ReservationId}`, {
        Status: nextStatus,
      });
      toast.success(
        `Reservation #${res.ReservationId} marked ${nextStatus}`
      );
      await fetchData();
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to update reservation'));
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSubmitting(true);
    try {
      await api.delete(`/reservations/${deleteTarget.ReservationId}`);
      toast.success(`Deleted reservation #${deleteTarget.ReservationId}`);
      setDeleteTarget(null);
      await fetchData();
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to delete reservation'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <SectionBanner
        image={reservationsBannerImg}
        imageAlt="Minimalist reading desk with stacked books and brass lamp"
        eyebrow="Hold Requests"
        title={isStaff ? 'Reservations' : 'My Reservations'}
        subtitle={
          isStaff
            ? 'Review book hold requests, approve pickups, and track fulfillment.'
            : 'Place hold requests on library titles and monitor pickup approval.'
        }
        stats={[
          { label: 'Pending', value: statusCounts.Pending },
          { label: 'Approved', value: statusCounts.Approved },
          { label: 'Completed', value: statusCounts.Completed },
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
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-950/50 transition-colors"
            >
              <Plus className="w-4 h-4" />
              New Reservation
            </button>
          </>
        }
      />

      <ErrorBanner message={error} onRetry={fetchData} />

      {/* Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-slate-900/75 border border-slate-800/90 p-3 rounded-2xl">
        <div className="flex flex-wrap items-center gap-1.5">
          {['All', ...RESERVATION_STATUSES].map((status) => (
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
            placeholder="Search book, member, or #ID..."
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
        ) : filteredReservations.length === 0 ? (
          <EmptyState
            icon={CalendarClock}
            title={
              reservations.length === 0
                ? 'No reservations placed yet'
                : 'No reservations match your filter'
            }
            description={
              reservations.length === 0
                ? 'Create a reservation when a member requests to hold a title.'
                : 'Try switching status tabs or clearing your search.'
            }
            action={
              reservations.length === 0 && (
                <button
                  type="button"
                  onClick={openCreateModal}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium bg-indigo-600 hover:bg-indigo-500 text-white"
                >
                  <Plus className="w-4 h-4" />
                  New Reservation
                </button>
              )
            }
          />
        ) : (
          <>
            <div className="md:hidden divide-y divide-slate-800/70">
              {filteredReservations.map((res) => {
                const avail = availableByBook.get(res.BookId) || 0;
                const isBusy = busyId === res.ReservationId;
                return (
                  <div key={res.ReservationId} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-100">
                          {res.book?.title || `Book #${res.BookId}`}
                        </p>
                        <p className="text-xs text-slate-400 mt-0.5">
                          <span className="font-mono">#{res.ReservationId}</span>{' '}
                          · {res.member?.user?.name || `Member #${res.MemberId}`}
                        </p>
                      </div>
                      <StatusBadge status={res.Status} />
                    </div>

                    <div className="flex items-center justify-between text-xs text-slate-400">
                      <span className="tabular-nums">
                        Requested {formatDate(res.ReservationDate)}
                      </span>
                      <span
                        className={`font-medium ${
                          avail > 0 ? 'text-emerald-400' : 'text-slate-500'
                        }`}
                      >
                        {avail > 0 ? `${avail} copy avail` : 'None on shelf'}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex items-center gap-1.5 flex-1">
                        {isStaff && res.Status === 'Pending' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleStatusAction(res, 'Approved')}
                            className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl text-xs font-medium bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 border border-sky-500/30 disabled:opacity-50"
                          >
                            <Check className="w-3.5 h-3.5" />
                            Approve
                          </button>
                        )}
                        {isStaff && res.Status === 'Approved' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleStatusAction(res, 'Completed')}
                            className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl text-xs font-medium bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 disabled:opacity-50"
                          >
                            <CheckCheck className="w-3.5 h-3.5" />
                            Complete
                          </button>
                        )}
                        {(res.Status === 'Pending' ||
                          res.Status === 'Approved') && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleStatusAction(res, 'Cancelled')}
                            className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl text-xs font-medium bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 disabled:opacity-50"
                          >
                            <X className="w-3.5 h-3.5" />
                            Cancel
                          </button>
                        )}
                      </div>

                      {isStaff && (
                        <div className="inline-flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditModal(res)}
                            title="Edit reservation"
                            className="p-2 rounded-xl text-slate-400 hover:text-indigo-300 bg-slate-950/60 border border-slate-800"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(res)}
                            title="Delete reservation"
                            className="p-2 rounded-xl text-slate-400 hover:text-rose-400 bg-slate-950/60 border border-slate-800"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800/80 text-[11px] font-semibold uppercase tracking-wider text-slate-400 bg-slate-950/40">
                    <th className="py-3.5 px-5">Hold ID</th>
                    <th className="py-3.5 px-4">Book Title</th>
                    <th className="py-3.5 px-4">Member</th>
                    <th className="py-3.5 px-4">Requested Date</th>
                    <th className="py-3.5 px-4">Shelf Availability</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 text-sm">
                  {filteredReservations.map((res) => {
                    const avail = availableByBook.get(res.BookId) || 0;
                    const isBusy = busyId === res.ReservationId;
                    return (
                      <tr
                        key={res.ReservationId}
                        className="hover:bg-slate-800/35 transition-colors"
                      >
                        <td className="py-3.5 px-5 font-mono text-xs text-slate-400">
                          #{res.ReservationId}
                        </td>
                        <td className="py-3.5 px-4 font-medium text-slate-100">
                          {res.book?.title || `Book #${res.BookId}`}
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="text-slate-200">
                            {res.member?.user?.name || `Member #${res.MemberId}`}
                          </p>
                          {res.member?.user?.email && (
                            <p className="text-xs text-slate-400">
                              {res.member.user.email}
                            </p>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-300 tabular-nums">
                          {formatDate(res.ReservationDate)}
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`text-xs font-medium ${
                              avail > 0 ? 'text-emerald-400' : 'text-slate-500'
                            }`}
                          >
                            {avail > 0
                              ? `${avail} copy avail`
                              : 'None on shelf'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <StatusBadge status={res.Status} />
                        </td>
                        <td className="py-3.5 px-5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {isStaff && res.Status === 'Pending' && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  handleStatusAction(res, 'Approved')
                                }
                                title="Approve reservation"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 border border-sky-500/30 transition-colors disabled:opacity-50"
                              >
                                <Check className="w-3.5 h-3.5" />
                                Approve
                              </button>
                            )}
                            {isStaff && res.Status === 'Approved' && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  handleStatusAction(res, 'Completed')
                                }
                                title="Mark pickup completed"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 transition-colors disabled:opacity-50"
                              >
                                <CheckCheck className="w-3.5 h-3.5" />
                                Complete
                              </button>
                            )}
                            {(res.Status === 'Pending' ||
                              res.Status === 'Approved') && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  handleStatusAction(res, 'Cancelled')
                                }
                                title="Cancel reservation"
                                className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 transition-colors disabled:opacity-50"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {isStaff && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openEditModal(res)}
                                  title="Edit reservation"
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-300 hover:bg-slate-800"
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeleteTarget(res)}
                                  title="Delete reservation"
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          editingReservation
            ? `Edit Reservation #${editingReservation.ReservationId}`
            : 'New Book Reservation'
        }
        subtitle="Reserve a catalog title for a library member"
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
              form="reservation-form"
              disabled={submitting}
              className="px-4 py-2 rounded-xl text-sm font-medium bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-50"
            >
              {submitting
                ? 'Saving...'
                : editingReservation
                ? 'Save Changes'
                : 'Create Reservation'}
            </button>
          </>
        }
      >
        <form id="reservation-form" onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Book Title <span className="text-rose-400">*</span>
            </label>
            <select
              required
              value={form.BookId}
              onChange={(e) =>
                setForm((p) => ({ ...p, BookId: e.target.value }))
              }
              className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-950/70 border border-slate-700/80 text-white focus:outline-none focus:border-indigo-500"
            >
              <option value="">Select book...</option>
              {books.map((b) => {
                const avail = availableByBook.get(b.bookId) || 0;
                return (
                  <option key={b.bookId} value={String(b.bookId)}>
                    {b.title} ({avail} avail)
                  </option>
                );
              })}
            </select>
          </div>

          {isStaff && (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Member <span className="text-rose-400">*</span>
                </label>
                <select
                  required
                  value={form.MemberId}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, MemberId: e.target.value }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-950/70 border border-slate-700/80 text-white focus:outline-none focus:border-indigo-500"
                >
                  <option value="">Select member...</option>
                  {members.map((m) => (
                    <option key={m.member_id} value={String(m.member_id)}>
                      {m.user?.name || `Member #${m.member_id}`} ({m.status})
                    </option>
                  ))}
                </select>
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
                  {RESERVATION_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={submitting}
        title="Delete Reservation"
        message={`Delete reservation #${deleteTarget?.ReservationId}?`}
      />
    </div>
  );
}
