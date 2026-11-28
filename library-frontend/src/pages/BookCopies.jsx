import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Copy,
  Plus,
  Search,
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
import catalogBannerImg from '../assets/catalog-banner.jpg';
import { useToast } from '../context/toastContext';
import { extractApiError } from '../utils/format';

const COPY_STATUSES = ['Available', 'Issued', 'Damaged', 'Lost'];

const EMPTY_FORM = {
  bookId: '',
  AccessionNumber: '',
  Status: 'Available',
};

export default function BookCopies() {
  const toast = useToast();
  const [copies, setCopies] = useState([]);
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [bookFilter, setBookFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCopy, setEditingCopy] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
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
        const [copiesRes, booksRes] = await Promise.all([
          api.get('/bookcopies'),
          api.get('/books'),
        ]);
        if (cancelled) return;
        setCopies(Array.isArray(copiesRes.data) ? copiesRes.data : []);
        setBooks(Array.isArray(booksRes.data) ? booksRes.data : []);
        setError('');
      } catch (err) {
        if (!cancelled) {
          setError(extractApiError(err, 'Failed to load physical book copies'));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [refreshTick]);

  const statusCounts = useMemo(() => {
    const counts = { All: copies.length, Available: 0, Issued: 0, Damaged: 0, Lost: 0 };
    for (const c of copies) {
      if (counts[c.Status] !== undefined) counts[c.Status] += 1;
    }
    return counts;
  }, [copies]);

  const filteredCopies = useMemo(() => {
    const q = search.trim().toLowerCase();
    return copies.filter((c) => {
      if (statusFilter !== 'All' && c.Status !== statusFilter) return false;
      if (bookFilter && String(c.bookId) !== bookFilter) return false;
      if (!q) return true;
      return (
        c.AccessionNumber?.toLowerCase().includes(q) ||
        c.book?.title?.toLowerCase().includes(q) ||
        c.book?.isbn?.toLowerCase().includes(q) ||
        String(c.CopyId).includes(q)
      );
    });
  }, [copies, search, statusFilter, bookFilter]);

  const suggestAccessionNumber = () => {
    const nextNum =
      copies.reduce((max, c) => Math.max(max, Number(c.CopyId) || 0), 0) + 1;
    return `ACC-${String(nextNum).padStart(4, '0')}`;
  };

  const openCreateModal = () => {
    setEditingCopy(null);
    setForm({
      bookId: books[0] ? String(books[0].bookId) : '',
      AccessionNumber: suggestAccessionNumber(),
      Status: 'Available',
    });
    setModalOpen(true);
  };

  const openEditModal = (copy) => {
    setEditingCopy(copy);
    setForm({
      bookId: String(copy.bookId),
      AccessionNumber: copy.AccessionNumber || '',
      Status: copy.Status || 'Available',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.bookId) {
      toast.error('Please select a book');
      return;
    }
    if (!form.AccessionNumber.trim()) {
      toast.error('Accession number is required');
      return;
    }

    setSubmitting(true);
    const payload = {
      bookId: Number(form.bookId),
      AccessionNumber: form.AccessionNumber.trim(),
      Status: form.Status,
    };

    try {
      if (editingCopy) {
        await api.patch(`/bookcopies/${editingCopy.CopyId}`, payload);
        toast.success(`Updated copy ${payload.AccessionNumber}`);
      } else {
        await api.post('/bookcopies', payload);
        toast.success(`Added copy ${payload.AccessionNumber}`);
      }
      setModalOpen(false);
      await fetchData();
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to save book copy'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickStatusChange = async (copy, nextStatus) => {
    try {
      await api.patch(`/bookcopies/${copy.CopyId}`, { Status: nextStatus });
      toast.success(`${copy.AccessionNumber} marked as ${nextStatus}`);
      await fetchData();
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to update copy status'));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSubmitting(true);
    try {
      await api.delete(`/bookcopies/${deleteTarget.CopyId}`);
      toast.success(`Removed copy ${deleteTarget.AccessionNumber}`);
      setDeleteTarget(null);
      await fetchData();
    } catch (err) {
      toast.error(
        extractApiError(
          err,
          'Cannot delete copy (it may have active or historical loan records)'
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <SectionBanner
        image={catalogBannerImg}
        imageAlt="Physical hardcover book volumes on dark slate"
        eyebrow="Shelf Inventory"
        title="Book Copies"
        subtitle="Track individual shelf inventory, accession numbers, and physical copy condition."
        stats={[
          { label: 'Total Copies', value: statusCounts.All },
          { label: 'Available', value: statusCounts.Available },
          { label: 'Issued', value: statusCounts.Issued },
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
              Register Copy
            </button>
          </>
        }
      />

      <ErrorBanner message={error} onRetry={fetchData} />

      {/* Filter Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-slate-900/75 border border-slate-800/90 p-3 rounded-2xl">
        <div className="flex flex-wrap items-center gap-1.5">
          {['All', ...COPY_STATUSES].map((status) => (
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

        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Accession #, book title, ISBN..."
              className="w-full pl-9 pr-3 py-2 rounded-xl text-sm bg-slate-950/70 border border-slate-700/80 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <select
            value={bookFilter}
            onChange={(e) => setBookFilter(e.target.value)}
            className="w-full sm:w-auto sm:max-w-[220px] px-3 py-2 rounded-xl text-sm bg-slate-950/70 border border-slate-700/80 text-slate-200 focus:outline-none focus:border-indigo-500"
          >
            <option value="">All Book Titles</option>
            {books.map((b) => (
              <option key={b.bookId} value={String(b.bookId)}>
                {b.title}
              </option>
            ))}
          </select>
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
        ) : filteredCopies.length === 0 ? (
          <EmptyState
            icon={Copy}
            title={
              copies.length === 0
                ? 'No physical copies registered'
                : 'No copies match your filter'
            }
            description={
              copies.length === 0
                ? 'Register accessioned physical copies for books in your catalog so members can check them out.'
                : 'Try changing the status filter or search term.'
            }
            action={
              copies.length === 0 && (
                <button
                  type="button"
                  onClick={openCreateModal}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium bg-indigo-600 hover:bg-indigo-500 text-white"
                >
                  <Plus className="w-4 h-4" />
                  Register Copy
                </button>
              )
            }
          />
        ) : (
          <>
            <div className="md:hidden divide-y divide-slate-800/70">
              {filteredCopies.map((copy) => (
                <div key={copy.CopyId} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-mono text-sm font-semibold text-indigo-300">
                        {copy.AccessionNumber}
                      </span>
                      <p className="text-sm font-medium text-slate-100 mt-0.5">
                        {copy.book?.title || `Book #${copy.bookId}`}
                      </p>
                      <p className="text-xs font-mono text-slate-400 mt-0.5">
                        {copy.book?.isbn ? `ISBN ${copy.book.isbn}` : `Copy #${copy.CopyId}`}
                      </p>
                    </div>
                    <StatusBadge status={copy.Status} />
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <select
                      value={copy.Status}
                      onChange={(e) =>
                        handleQuickStatusChange(copy, e.target.value)
                      }
                      aria-label={`Change status for ${copy.AccessionNumber}`}
                      className="flex-1 px-3 py-2 rounded-xl text-xs bg-slate-950/80 border border-slate-700/80 text-slate-200 focus:outline-none focus:border-indigo-500"
                    >
                      {COPY_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                    <div className="inline-flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditModal(copy)}
                        title="Edit copy"
                        className="p-2 rounded-xl text-slate-400 hover:text-indigo-300 bg-slate-950/60 border border-slate-800"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(copy)}
                        title="Delete copy"
                        className="p-2 rounded-xl text-slate-400 hover:text-rose-400 bg-slate-950/60 border border-slate-800"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800/80 text-[11px] font-semibold uppercase tracking-wider text-slate-400 bg-slate-950/40">
                    <th className="py-3.5 px-5">Accession #</th>
                    <th className="py-3.5 px-4">Book Title</th>
                    <th className="py-3.5 px-4">ISBN</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4">Quick Update</th>
                    <th className="py-3.5 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 text-sm">
                  {filteredCopies.map((copy) => (
                    <tr
                      key={copy.CopyId}
                      className="hover:bg-slate-800/35 transition-colors"
                    >
                      <td className="py-3.5 px-5">
                        <span className="font-mono font-semibold text-indigo-300">
                          {copy.AccessionNumber}
                        </span>
                        <span className="block text-[11px] text-slate-500">
                          Copy ID #{copy.CopyId}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-medium text-slate-100">
                        {copy.book?.title || `Book #${copy.bookId}`}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-400">
                        {copy.book?.isbn || '—'}
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge status={copy.Status} />
                      </td>
                      <td className="py-3.5 px-4">
                        <select
                          value={copy.Status}
                          onChange={(e) =>
                            handleQuickStatusChange(copy, e.target.value)
                          }
                          aria-label={`Change status for ${copy.AccessionNumber}`}
                          className="px-2.5 py-1 rounded-lg text-xs bg-slate-950/80 border border-slate-700/80 text-slate-200 focus:outline-none focus:border-indigo-500"
                        >
                          {COPY_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(copy)}
                            title="Edit copy"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-300 hover:bg-slate-800"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(copy)}
                            title="Delete copy"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Add / Edit Copy Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingCopy ? 'Edit Book Copy' : 'Register Physical Copy'}
        subtitle="Assign a unique accession number to a catalog title"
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
              form="copy-form"
              disabled={submitting}
              className="px-4 py-2 rounded-xl text-sm font-medium bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-50"
            >
              {submitting
                ? 'Saving...'
                : editingCopy
                ? 'Save Changes'
                : 'Register Copy'}
            </button>
          </>
        }
      >
        <form id="copy-form" onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Catalog Book <span className="text-rose-400">*</span>
            </label>
            <select
              required
              value={form.bookId}
              onChange={(e) =>
                setForm((p) => ({ ...p, bookId: e.target.value }))
              }
              className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-950/70 border border-slate-700/80 text-white focus:outline-none focus:border-indigo-500"
            >
              <option value="">Select book title...</option>
              {books.map((b) => (
                <option key={b.bookId} value={String(b.bookId)}>
                  {b.title} {b.isbn ? `(${b.isbn})` : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Accession Number <span className="text-rose-400">*</span>
            </label>
            <input
              type="text"
              required
              value={form.AccessionNumber}
              onChange={(e) =>
                setForm((p) => ({ ...p, AccessionNumber: e.target.value }))
              }
              placeholder="e.g. ACC-0001"
              className="w-full px-3.5 py-2.5 rounded-xl text-sm font-mono bg-slate-950/70 border border-slate-700/80 text-white focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Shelf Status
            </label>
            <select
              value={form.Status}
              onChange={(e) =>
                setForm((p) => ({ ...p, Status: e.target.value }))
              }
              className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-950/70 border border-slate-700/80 text-white focus:outline-none focus:border-indigo-500"
            >
              {COPY_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={submitting}
        title="Delete Book Copy"
        message={`Remove physical copy "${deleteTarget?.AccessionNumber}" from inventory?`}
      />
    </div>
  );
}
