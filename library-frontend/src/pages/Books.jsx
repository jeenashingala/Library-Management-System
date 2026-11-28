import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  Plus,
  Search,
  Pencil,
  Trash2,
  Eye,
  LayoutGrid,
  List,
  UserPen,
  Tag,
  Copy,
  RefreshCw,
  CalendarClock,
} from 'lucide-react';
import api from '../api/axios';
import SectionBanner from '../components/SectionBanner';
import ErrorBanner from '../components/ErrorBanner';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import StatusBadge from '../components/StatusBadge';
import catalogEditorialImg from '../assets/catalog-editorial.jpg';
import catalogBannerImg from '../assets/catalog-banner.jpg';
import { useToast } from '../context/toastContext';
import { useAuth } from '../context/authContext';
import { extractApiError } from '../utils/format';

const EMPTY_BOOK_FORM = {
  title: '',
  isbn: '',
  authorId: '',
  categoryId: '',
  publisher: '',
  publicationYear: '',
  description: '',
};

const EMPTY_AUTHOR_FORM = { authorName: '' };
const EMPTY_CATEGORY_FORM = { categoryName: '', description: '' };

export default function Books() {
  const toast = useToast();
  const { user } = useAuth();
  const isStaff = user?.role === 'Admin' || user?.role === 'Librarian';
  const [activeTab, setActiveTab] = useState('books'); // books | authors | categories
  const [viewMode, setViewMode] = useState('table'); // table | grid

  const [books, setBooks] = useState([]);
  const [authors, setAuthors] = useState([]);
  const [categories, setCategories] = useState([]);
  const [copies, setCopies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [authorFilter, setAuthorFilter] = useState('');

  // Book modal
  const [bookModalOpen, setBookModalOpen] = useState(false);
  const [editingBook, setEditingBook] = useState(null);
  const [bookForm, setBookForm] = useState(EMPTY_BOOK_FORM);
  const [quickAuthorName, setQuickAuthorName] = useState('');
  const [showQuickAuthor, setShowQuickAuthor] = useState(false);
  const [quickCategoryName, setQuickCategoryName] = useState('');
  const [showQuickCategory, setShowQuickCategory] = useState(false);

  // Detail modal
  const [detailBook, setDetailBook] = useState(null);

  // Author modal
  const [authorModalOpen, setAuthorModalOpen] = useState(false);
  const [editingAuthor, setEditingAuthor] = useState(null);
  const [authorForm, setAuthorForm] = useState(EMPTY_AUTHOR_FORM);

  // Category modal
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [categoryForm, setCategoryForm] = useState(EMPTY_CATEGORY_FORM);

  // Confirm delete
  const [deleteTarget, setDeleteTarget] = useState(null); // { type, id, label }
  const [submitting, setSubmitting] = useState(false);

  const [refreshTick, setRefreshTick] = useState(0);

  const fetchAll = useCallback(() => {
    setLoading(true);
    setError('');
    setRefreshTick((t) => t + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const [booksRes, authorsRes, categoriesRes, copiesRes] =
          await Promise.all([
            api.get('/books'),
            api.get('/authors'),
            api.get('/categories'),
            api.get('/bookcopies'),
          ]);
        if (cancelled) return;
        setBooks(Array.isArray(booksRes.data) ? booksRes.data : []);
        setAuthors(Array.isArray(authorsRes.data) ? authorsRes.data : []);
        setCategories(Array.isArray(categoriesRes.data) ? categoriesRes.data : []);
        setCopies(Array.isArray(copiesRes.data) ? copiesRes.data : []);
        setError('');
      } catch (err) {
        if (!cancelled) {
          setError(extractApiError(err, 'Failed to load catalog data'));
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

  const copyStatsByBook = useMemo(() => {
    const map = new Map();
    for (const copy of copies) {
      const entry = map.get(copy.bookId) || { total: 0, available: 0, list: [] };
      entry.total += 1;
      if (copy.Status === 'Available') entry.available += 1;
      entry.list.push(copy);
      map.set(copy.bookId, entry);
    }
    return map;
  }, [copies]);

  const bookCountByAuthor = useMemo(() => {
    const map = new Map();
    for (const b of books) {
      if (b.authorId) map.set(b.authorId, (map.get(b.authorId) || 0) + 1);
    }
    return map;
  }, [books]);

  const bookCountByCategory = useMemo(() => {
    const map = new Map();
    for (const b of books) {
      if (b.categoryId) {
        map.set(b.categoryId, (map.get(b.categoryId) || 0) + 1);
      }
    }
    return map;
  }, [books]);

  const filteredBooks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return books.filter((b) => {
      if (categoryFilter && String(b.categoryId) !== categoryFilter) {
        return false;
      }
      if (authorFilter && String(b.authorId) !== authorFilter) {
        return false;
      }
      if (!q) return true;
      return (
        b.title?.toLowerCase().includes(q) ||
        b.isbn?.toLowerCase().includes(q) ||
        b.publisher?.toLowerCase().includes(q) ||
        b.author?.authorName?.toLowerCase().includes(q) ||
        b.category?.categoryName?.toLowerCase().includes(q)
      );
    });
  }, [books, search, categoryFilter, authorFilter]);

  const filteredAuthors = useMemo(() => {
    const q = search.trim().toLowerCase();
    return authors.filter((a) =>
      !q ? true : a.authorName?.toLowerCase().includes(q)
    );
  }, [authors, search]);

  const filteredCategories = useMemo(() => {
    const q = search.trim().toLowerCase();
    return categories.filter(
      (c) =>
        !q ||
        c.categoryName?.toLowerCase().includes(q) ||
        c.description?.toLowerCase().includes(q)
    );
  }, [categories, search]);

  // Book CRUD
  const openCreateBook = () => {
    setEditingBook(null);
    setBookForm(EMPTY_BOOK_FORM);
    setShowQuickAuthor(false);
    setShowQuickCategory(false);
    setQuickAuthorName('');
    setQuickCategoryName('');
    setBookModalOpen(true);
  };

  const openEditBook = (book) => {
    setEditingBook(book);
    setBookForm({
      title: book.title || '',
      isbn: book.isbn || '',
      authorId: book.authorId ? String(book.authorId) : '',
      categoryId: book.categoryId ? String(book.categoryId) : '',
      publisher: book.publisher || '',
      publicationYear: book.publicationYear ? String(book.publicationYear) : '',
      description: book.description || '',
    });
    setShowQuickAuthor(false);
    setShowQuickCategory(false);
    setBookModalOpen(true);
  };

  const handleQuickCreateAuthor = async () => {
    if (!quickAuthorName.trim()) return;
    try {
      const res = await api.post('/authors', {
        authorName: quickAuthorName.trim(),
      });
      const created = res.data;
      setAuthors((prev) => [...prev, created]);
      setBookForm((prev) => ({
        ...prev,
        authorId: String(created.authorId),
      }));
      setQuickAuthorName('');
      setShowQuickAuthor(false);
      toast.success(`Author "${created.authorName}" added`);
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to add author'));
    }
  };

  const handleQuickCreateCategory = async () => {
    if (!quickCategoryName.trim()) return;
    try {
      const res = await api.post('/categories', {
        categoryName: quickCategoryName.trim(),
      });
      const created = res.data;
      setCategories((prev) => [...prev, created]);
      setBookForm((prev) => ({
        ...prev,
        categoryId: String(created.categoryId),
      }));
      setQuickCategoryName('');
      setShowQuickCategory(false);
      toast.success(`Category "${created.categoryName}" added`);
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to add category'));
    }
  };

  const handleSaveBook = async (e) => {
    e.preventDefault();
    if (!bookForm.title.trim()) {
      toast.error('Book title is required');
      return;
    }

    setSubmitting(true);
    const payload = {
      title: bookForm.title.trim(),
      isbn: bookForm.isbn.trim() || null,
      authorId: bookForm.authorId ? Number(bookForm.authorId) : null,
      categoryId: bookForm.categoryId ? Number(bookForm.categoryId) : null,
      publisher: bookForm.publisher.trim() || null,
      publicationYear: bookForm.publicationYear
        ? Number(bookForm.publicationYear)
        : null,
      description: bookForm.description.trim() || null,
    };

    try {
      if (editingBook) {
        await api.patch(`/books/${editingBook.bookId}`, payload);
        toast.success(`Updated "${payload.title}"`);
      } else {
        await api.post('/books', payload);
        toast.success(`Added "${payload.title}" to catalog`);
      }
      setBookModalOpen(false);
      await fetchAll();
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to save book'));
    } finally {
      setSubmitting(false);
    }
  };

  // Author CRUD
  const openCreateAuthor = () => {
    setEditingAuthor(null);
    setAuthorForm(EMPTY_AUTHOR_FORM);
    setAuthorModalOpen(true);
  };

  const openEditAuthor = (author) => {
    setEditingAuthor(author);
    setAuthorForm({ authorName: author.authorName || '' });
    setAuthorModalOpen(true);
  };

  const handleSaveAuthor = async (e) => {
    e.preventDefault();
    if (!authorForm.authorName.trim()) {
      toast.error('Author name is required');
      return;
    }
    setSubmitting(true);
    try {
      if (editingAuthor) {
        await api.patch(`/authors/${editingAuthor.authorId}`, {
          authorName: authorForm.authorName.trim(),
        });
        toast.success('Author updated');
      } else {
        await api.post('/authors', {
          authorName: authorForm.authorName.trim(),
        });
        toast.success('Author created');
      }
      setAuthorModalOpen(false);
      await fetchAll();
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to save author'));
    } finally {
      setSubmitting(false);
    }
  };

  // Category CRUD
  const openCreateCategory = () => {
    setEditingCategory(null);
    setCategoryForm(EMPTY_CATEGORY_FORM);
    setCategoryModalOpen(true);
  };

  const openEditCategory = (cat) => {
    setEditingCategory(cat);
    setCategoryForm({
      categoryName: cat.categoryName || '',
      description: cat.description || '',
    });
    setCategoryModalOpen(true);
  };

  const handleSaveCategory = async (e) => {
    e.preventDefault();
    if (!categoryForm.categoryName.trim()) {
      toast.error('Category name is required');
      return;
    }
    setSubmitting(true);
    const payload = {
      categoryName: categoryForm.categoryName.trim(),
      description: categoryForm.description.trim() || null,
    };
    try {
      if (editingCategory) {
        await api.patch(`/categories/${editingCategory.categoryId}`, payload);
        toast.success('Category updated');
      } else {
        await api.post('/categories', payload);
        toast.success('Category created');
      }
      setCategoryModalOpen(false);
      await fetchAll();
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to save category'));
    } finally {
      setSubmitting(false);
    }
  };

  // Shared Delete
  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setSubmitting(true);
    try {
      const endpoint =
        deleteTarget.type === 'book'
          ? `/books/${deleteTarget.id}`
          : deleteTarget.type === 'author'
          ? `/authors/${deleteTarget.id}`
          : `/categories/${deleteTarget.id}`;

      await api.delete(endpoint);
      toast.success(`Deleted "${deleteTarget.label}"`);
      setDeleteTarget(null);
      await fetchAll();
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to delete item'));
    } finally {
      setSubmitting(false);
    }
  };

  const primaryActionLabel =
    activeTab === 'books'
      ? 'Add Book'
      : activeTab === 'authors'
      ? 'Add Author'
      : 'Add Category';

  const handlePrimaryAction = () => {
    if (activeTab === 'books') openCreateBook();
    else if (activeTab === 'authors') openCreateAuthor();
    else openCreateCategory();
  };

  const handleQuickReserve = async (book) => {
    setSubmitting(true);
    try {
      await api.post('/reservations', { BookId: book.bookId });
      toast.success(`Reserved "${book.title}". Track it in My Reservations.`);
    } catch (err) {
      toast.error(extractApiError(err, 'Unable to reserve this book'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <SectionBanner
        image={catalogEditorialImg}
        imageAlt="Modern curated hardcover books collection"
        eyebrow="Catalog & Metadata"
        title="Books & Catalog"
        subtitle="Manage catalog titles, authors, subject categories, and shelf availability."
        stats={[
          { label: 'Titles', value: books.length },
          { label: 'Authors', value: authors.length },
          { label: 'Categories', value: categories.length },
        ]}
        actions={
          <>
            <button
              type="button"
              onClick={fetchAll}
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
                onClick={handlePrimaryAction}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-950/50 transition-colors"
              >
                <Plus className="w-4 h-4" />
                {primaryActionLabel}
              </button>
            )}
          </>
        }
      />

      <ErrorBanner message={error} onRetry={fetchAll} />

      {/* Segmented Tabs + Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-slate-900/75 border border-slate-800/90 p-3 rounded-2xl">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-950/70 border border-slate-800/80 self-start">
          {[
            { id: 'books', label: 'Books', count: books.length, icon: BookOpen },
            ...(isStaff
              ? [
                  {
                    id: 'authors',
                    label: 'Authors',
                    count: authors.length,
                    icon: UserPen,
                  },
                  {
                    id: 'categories',
                    label: 'Categories',
                    count: categories.length,
                    icon: Tag,
                  },
                ]
              : []),
          ].map(({ id, label, count, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setActiveTab(id);
                setSearch('');
              }}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all ${
                activeTab === id
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{label}</span>
              <span
                className={`px-1.5 py-0.5 rounded-md text-[11px] tabular-nums ${
                  activeTab === id
                    ? 'bg-indigo-500/50 text-white'
                    : 'bg-slate-800 text-slate-400'
                }`}
              >
                {count}
              </span>
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 flex-1 lg:justify-end">
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                activeTab === 'books'
                  ? 'Search title, ISBN, author...'
                  : activeTab === 'authors'
                  ? 'Search authors...'
                  : 'Search categories...'
              }
              className="w-full pl-9 pr-3 py-2 rounded-xl text-sm bg-slate-950/70 border border-slate-700/80 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          {activeTab === 'books' && (
            <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 w-full sm:w-auto">
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="w-full sm:w-auto px-3 py-2 rounded-xl text-sm bg-slate-950/70 border border-slate-700/80 text-slate-200 focus:outline-none focus:border-indigo-500"
              >
                <option value="">All Categories</option>
                {categories.map((c) => (
                  <option key={c.categoryId} value={String(c.categoryId)}>
                    {c.categoryName}
                  </option>
                ))}
              </select>

              <select
                value={authorFilter}
                onChange={(e) => setAuthorFilter(e.target.value)}
                className="w-full sm:w-auto px-3 py-2 rounded-xl text-sm bg-slate-950/70 border border-slate-700/80 text-slate-200 focus:outline-none focus:border-indigo-500"
              >
                <option value="">All Authors</option>
                {authors.map((a) => (
                  <option key={a.authorId} value={String(a.authorId)}>
                    {a.authorName}
                  </option>
                ))}
              </select>

              <div className="hidden md:inline-flex items-center p-1 rounded-xl bg-slate-950/70 border border-slate-800">
                <button
                  type="button"
                  onClick={() => setViewMode('table')}
                  title="Table view"
                  className={`p-1.5 rounded-lg transition-colors ${
                    viewMode === 'table'
                      ? 'bg-slate-800 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <List className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  title="Grid view"
                  className={`p-1.5 rounded-lg transition-colors ${
                    viewMode === 'grid'
                      ? 'bg-slate-800 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* BOOKS TAB */}
      {activeTab === 'books' && (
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
          ) : filteredBooks.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title={
                books.length === 0
                  ? 'No books in catalog yet'
                  : 'No matching books found'
              }
              description={
                books.length === 0
                  ? 'Add your first book title to start tracking physical copies and circulation.'
                  : 'Try adjusting your search query or clearing active filters.'
              }
              action={
                books.length === 0 ? (
                  <button
                    type="button"
                    onClick={openCreateBook}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium bg-indigo-600 hover:bg-indigo-500 text-white transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    Add First Book
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setSearch('');
                      setCategoryFilter('');
                      setAuthorFilter('');
                    }}
                    className="px-4 py-2 rounded-xl text-sm font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors"
                  >
                    Clear Filters
                  </button>
                )
              }
            />
          ) : viewMode === 'table' ? (
            <>
              <div className="md:hidden divide-y divide-slate-800/70">
                {filteredBooks.map((book) => {
                  const stats = copyStatsByBook.get(book.bookId) || {
                    total: 0,
                    available: 0,
                  };
                  return (
                    <div key={book.bookId} className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => setDetailBook(book)}
                            className="text-sm font-semibold text-slate-100 hover:text-indigo-300 text-left"
                          >
                            {book.title}
                          </button>
                          <p className="text-xs text-slate-400 mt-0.5">
                            {book.author?.authorName || 'Unknown Author'}
                          </p>
                        </div>
                        <StatusBadge
                          status={stats.available > 0 ? 'Available' : 'Inactive'}
                          label={`${stats.available}/${stats.total} avail`}
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                        {book.category?.categoryName && (
                          <span className="px-2 py-0.5 rounded-md bg-slate-800 text-slate-200 border border-slate-700">
                            {book.category.categoryName}
                          </span>
                        )}
                        <span className="font-mono">
                          {book.isbn ? `ISBN ${book.isbn}` : 'No ISBN'}
                        </span>
                        {book.publicationYear && (
                          <span className="tabular-nums">
                            · {book.publicationYear}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setDetailBook(book)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-slate-950/70 border border-slate-800 text-slate-200"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Details
                        </button>
                        {isStaff ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditBook(book)}
                              className="p-2 rounded-xl text-slate-400 hover:text-indigo-300 bg-slate-950/60 border border-slate-800"
                              title="Edit book"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setDeleteTarget({
                                  type: 'book',
                                  id: book.bookId,
                                  label: book.title,
                                })
                              }
                              className="p-2 rounded-xl text-slate-400 hover:text-rose-400 bg-slate-950/60 border border-slate-800"
                              title="Delete book"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() => handleQuickReserve(book)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 border border-indigo-500/30 disabled:opacity-50"
                          >
                            <CalendarClock className="w-3.5 h-3.5" />
                            Reserve
                          </button>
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
                      <th className="py-3.5 px-5">Title &amp; ISBN</th>
                      <th className="py-3.5 px-4">Author</th>
                      <th className="py-3.5 px-4">Category</th>
                      <th className="py-3.5 px-4">Publisher &amp; Year</th>
                      <th className="py-3.5 px-4">Copies</th>
                      <th className="py-3.5 px-5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70 text-sm">
                    {filteredBooks.map((book) => {
                      const stats = copyStatsByBook.get(book.bookId) || {
                        total: 0,
                        available: 0,
                      };
                      return (
                        <tr
                          key={book.bookId}
                          className="hover:bg-slate-800/35 transition-colors"
                        >
                          <td className="py-3.5 px-5">
                            <button
                              type="button"
                              onClick={() => setDetailBook(book)}
                              className="font-medium text-slate-100 hover:text-indigo-300 text-left transition-colors"
                            >
                              {book.title}
                            </button>
                            <p className="text-xs text-slate-400 font-mono mt-0.5">
                              {book.isbn ? `ISBN ${book.isbn}` : 'No ISBN'}
                            </p>
                          </td>
                          <td className="py-3.5 px-4 text-slate-300">
                            {book.author?.authorName || (
                              <span className="text-slate-500">Unassigned</span>
                            )}
                          </td>
                          <td className="py-3.5 px-4">
                            {book.category?.categoryName ? (
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg text-xs font-medium bg-slate-800 text-slate-200 border border-slate-700">
                                {book.category.categoryName}
                              </span>
                            ) : (
                              <span className="text-slate-500 text-xs">
                                Uncategorized
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-slate-300">
                            <span className="block truncate max-w-[180px]">
                              {book.publisher || '—'}
                            </span>
                            {book.publicationYear && (
                              <span className="text-xs text-slate-500 tabular-nums">
                                {book.publicationYear}
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4">
                            <StatusBadge
                              status={stats.available > 0 ? 'Available' : 'Inactive'}
                              label={`${stats.available} / ${stats.total} avail`}
                            />
                          </td>
                          <td className="py-3.5 px-5 text-right">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => setDetailBook(book)}
                                title="View book details"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                              >
                                <Eye className="w-4 h-4" />
                              </button>
                              {isStaff ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => openEditBook(book)}
                                    title="Edit book"
                                    className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-300 hover:bg-slate-800 transition-colors"
                                  >
                                    <Pencil className="w-4 h-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setDeleteTarget({
                                        type: 'book',
                                        id: book.bookId,
                                        label: book.title,
                                      })
                                    }
                                    title="Delete book"
                                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition-colors"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  disabled={submitting}
                                  onClick={() => handleQuickReserve(book)}
                                  title="Reserve this book"
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 border border-indigo-500/30 transition-colors disabled:opacity-50"
                                >
                                  <CalendarClock className="w-3.5 h-3.5" />
                                  Reserve
                                </button>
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
          ) : (
            <div className="p-5 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredBooks.map((book, idx) => {
                const stats = copyStatsByBook.get(book.bookId) || {
                  total: 0,
                  available: 0,
                };
                const coverImg =
                  idx % 2 === 0 ? catalogBannerImg : catalogEditorialImg;
                return (
                  <div
                    key={book.bookId}
                    className="rounded-2xl bg-slate-950/60 border border-slate-800 hover:border-slate-700 transition-all overflow-hidden flex flex-col justify-between"
                  >
                    <div>
                      <div
                        onClick={() => setDetailBook(book)}
                        className="relative h-28 overflow-hidden cursor-pointer group border-b border-slate-800/80"
                      >
                        <img
                          src={coverImg}
                          alt=""
                          className="w-full h-full object-cover opacity-75 group-hover:scale-105 transition-transform duration-300"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/40 to-transparent" />
                        <div className="absolute top-3 left-3 right-3 flex items-start justify-between gap-2">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg text-[11px] font-medium bg-slate-950/85 text-indigo-300 border border-indigo-500/30 backdrop-blur-sm">
                            {book.category?.categoryName || 'Uncategorized'}
                          </span>
                          <StatusBadge
                            status={
                              stats.available > 0 ? 'Available' : 'Inactive'
                            }
                            label={`${stats.available}/${stats.total} avail`}
                            className="backdrop-blur-sm"
                          />
                        </div>
                      </div>

                      <div className="p-5 pb-3">
                        <h3
                          onClick={() => setDetailBook(book)}
                          className="text-base font-semibold text-white hover:text-indigo-300 cursor-pointer line-clamp-2"
                        >
                          {book.title}
                        </h3>
                        <p className="text-sm text-slate-400 mt-1">
                          {book.author?.authorName || 'Unknown Author'}
                        </p>
                        {book.description && (
                          <p className="text-xs text-slate-500 mt-2.5 line-clamp-2">
                            {book.description}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="mx-5 mb-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
                      <span className="font-mono truncate">
                        {book.isbn || 'No ISBN'}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setDetailBook(book)}
                          className="p-1.5 rounded-lg hover:bg-slate-800 hover:text-white transition-colors"
                          title="View details"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        {isStaff ? (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditBook(book)}
                              className="p-1.5 rounded-lg hover:bg-slate-800 hover:text-indigo-300 transition-colors"
                              title="Edit"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setDeleteTarget({
                                  type: 'book',
                                  id: book.bookId,
                                  label: book.title,
                                })
                              }
                              className="p-1.5 rounded-lg hover:bg-slate-800 hover:text-rose-400 transition-colors"
                              title="Delete"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() => handleQuickReserve(book)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 border border-indigo-500/30 transition-colors"
                            title="Reserve book"
                          >
                            <CalendarClock className="w-3 h-3" />
                            Reserve
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* AUTHORS TAB */}
      {activeTab === 'authors' && (
        <div className="rounded-2xl bg-slate-900/75 border border-slate-800/90 shadow-lg overflow-hidden">
          {filteredAuthors.length === 0 ? (
            <EmptyState
              icon={UserPen}
              title="No authors found"
              description="Add authors to link them cleanly across your catalog titles."
              action={
                <button
                  type="button"
                  onClick={openCreateAuthor}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium bg-indigo-600 hover:bg-indigo-500 text-white"
                >
                  <Plus className="w-4 h-4" />
                  Add Author
                </button>
              }
            />
          ) : (
            <>
              <div className="md:hidden divide-y divide-slate-800/70">
                {filteredAuthors.map((author) => (
                  <div
                    key={author.authorId}
                    className="p-4 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-100 truncate">
                        {author.authorName}
                      </p>
                      <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
                        #{author.authorId} ·{' '}
                        {bookCountByAuthor.get(author.authorId) || 0} books
                      </p>
                    </div>
                    <div className="inline-flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditAuthor(author)}
                        className="p-2 rounded-xl text-slate-400 hover:text-indigo-300 bg-slate-950/60 border border-slate-800"
                        title="Edit author"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDeleteTarget({
                            type: 'author',
                            id: author.authorId,
                            label: author.authorName,
                          })
                        }
                        className="p-2 rounded-xl text-slate-400 hover:text-rose-400 bg-slate-950/60 border border-slate-800"
                        title="Delete author"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800/80 text-[11px] font-semibold uppercase tracking-wider text-slate-400 bg-slate-950/40">
                      <th className="py-3.5 px-5">ID</th>
                      <th className="py-3.5 px-4">Author Name</th>
                      <th className="py-3.5 px-4">Cataloged Titles</th>
                      <th className="py-3.5 px-5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70 text-sm">
                    {filteredAuthors.map((author) => (
                      <tr
                        key={author.authorId}
                        className="hover:bg-slate-800/35 transition-colors"
                      >
                        <td className="py-3.5 px-5 font-mono text-xs text-slate-400">
                          #{author.authorId}
                        </td>
                        <td className="py-3.5 px-4 font-medium text-slate-100">
                          {author.authorName}
                        </td>
                        <td className="py-3.5 px-4 text-slate-300 tabular-nums">
                          {bookCountByAuthor.get(author.authorId) || 0} books
                        </td>
                        <td className="py-3.5 px-5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditAuthor(author)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-300 hover:bg-slate-800"
                              title="Edit author"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setDeleteTarget({
                                  type: 'author',
                                  id: author.authorId,
                                  label: author.authorName,
                                })
                              }
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800"
                              title="Delete author"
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
      )}

      {/* CATEGORIES TAB */}
      {activeTab === 'categories' && (
        <div className="rounded-2xl bg-slate-900/75 border border-slate-800/90 shadow-lg overflow-hidden">
          {filteredCategories.length === 0 ? (
            <EmptyState
              icon={Tag}
              title="No categories found"
              description="Organize your library collection with subject categories."
              action={
                <button
                  type="button"
                  onClick={openCreateCategory}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium bg-indigo-600 hover:bg-indigo-500 text-white"
                >
                  <Plus className="w-4 h-4" />
                  Add Category
                </button>
              }
            />
          ) : (
            <>
              <div className="md:hidden divide-y divide-slate-800/70">
                {filteredCategories.map((cat) => (
                  <div key={cat.categoryId} className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-100">
                          {cat.categoryName}
                        </p>
                        <p className="text-xs text-slate-400 mt-0.5 line-clamp-2">
                          {cat.description || 'No description'}
                        </p>
                      </div>
                      <span className="text-xs text-slate-300 tabular-nums shrink-0">
                        {bookCountByCategory.get(cat.categoryId) || 0} books
                      </span>
                    </div>
                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditCategory(cat)}
                        className="p-2 rounded-xl text-slate-400 hover:text-indigo-300 bg-slate-950/60 border border-slate-800"
                        title="Edit category"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDeleteTarget({
                            type: 'category',
                            id: cat.categoryId,
                            label: cat.categoryName,
                          })
                        }
                        className="p-2 rounded-xl text-slate-400 hover:text-rose-400 bg-slate-950/60 border border-slate-800"
                        title="Delete category"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800/80 text-[11px] font-semibold uppercase tracking-wider text-slate-400 bg-slate-950/40">
                      <th className="py-3.5 px-5">Category</th>
                      <th className="py-3.5 px-4">Description</th>
                      <th className="py-3.5 px-4">Books</th>
                      <th className="py-3.5 px-5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70 text-sm">
                    {filteredCategories.map((cat) => (
                      <tr
                        key={cat.categoryId}
                        className="hover:bg-slate-800/35 transition-colors"
                      >
                        <td className="py-3.5 px-5 font-medium text-slate-100">
                          {cat.categoryName}
                        </td>
                        <td className="py-3.5 px-4 text-slate-400 max-w-md truncate">
                          {cat.description || '—'}
                        </td>
                        <td className="py-3.5 px-4 text-slate-300 tabular-nums">
                          {bookCountByCategory.get(cat.categoryId) || 0} books
                        </td>
                        <td className="py-3.5 px-5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditCategory(cat)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-300 hover:bg-slate-800"
                              title="Edit category"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setDeleteTarget({
                                  type: 'category',
                                  id: cat.categoryId,
                                  label: cat.categoryName,
                                })
                              }
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800"
                              title="Delete category"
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
      )}

      {/* Book Add/Edit Modal */}
      <Modal
        open={bookModalOpen}
        onClose={() => setBookModalOpen(false)}
        title={editingBook ? 'Edit Book' : 'Add New Book'}
        subtitle="Catalog metadata synced directly with the library database"
        size="lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => setBookModalOpen(false)}
              className="px-4 py-2 rounded-xl text-sm font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="book-form"
              disabled={submitting}
              className="px-4 py-2 rounded-xl text-sm font-medium bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-50"
            >
              {submitting
                ? 'Saving...'
                : editingBook
                ? 'Save Changes'
                : 'Create Book'}
            </button>
          </>
        }
      >
        <form id="book-form" onSubmit={handleSaveBook} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Title <span className="text-rose-400">*</span>
              </label>
              <input
                type="text"
                required
                value={bookForm.title}
                onChange={(e) =>
                  setBookForm((p) => ({ ...p, title: e.target.value }))
                }
                placeholder="e.g. Clean Code"
                className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-950/70 border border-slate-700/80 text-white focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                ISBN
              </label>
              <input
                type="text"
                value={bookForm.isbn}
                onChange={(e) =>
                  setBookForm((p) => ({ ...p, isbn: e.target.value }))
                }
                placeholder="e.g. 978-0132350884"
                className="w-full px-3.5 py-2.5 rounded-xl text-sm font-mono bg-slate-950/70 border border-slate-700/80 text-white focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Publication Year
              </label>
              <input
                type="number"
                min="1450"
                max="2100"
                value={bookForm.publicationYear}
                onChange={(e) =>
                  setBookForm((p) => ({ ...p, publicationYear: e.target.value }))
                }
                placeholder="e.g. 2008"
                className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-950/70 border border-slate-700/80 text-white focus:outline-none focus:border-indigo-500"
              />
            </div>

            {/* Author select + quick add */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-slate-300">
                  Author
                </label>
                <button
                  type="button"
                  onClick={() => setShowQuickAuthor((v) => !v)}
                  className="text-[11px] font-medium text-indigo-400 hover:text-indigo-300"
                >
                  {showQuickAuthor ? 'Cancel' : '+ Quick add'}
                </button>
              </div>
              {showQuickAuthor ? (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={quickAuthorName}
                    onChange={(e) => setQuickAuthorName(e.target.value)}
                    placeholder="New author name"
                    className="flex-1 px-3 py-2 rounded-xl text-sm bg-slate-950/70 border border-slate-700/80 text-white focus:outline-none focus:border-indigo-500"
                  />
                  <button
                    type="button"
                    onClick={handleQuickCreateAuthor}
                    className="px-3 py-2 rounded-xl text-xs font-medium bg-indigo-600 hover:bg-indigo-500 text-white"
                  >
                    Add
                  </button>
                </div>
              ) : (
                <select
                  value={bookForm.authorId}
                  onChange={(e) =>
                    setBookForm((p) => ({ ...p, authorId: e.target.value }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-950/70 border border-slate-700/80 text-white focus:outline-none focus:border-indigo-500"
                >
                  <option value="">Select author...</option>
                  {authors.map((a) => (
                    <option key={a.authorId} value={String(a.authorId)}>
                      {a.authorName}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Category select + quick add */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-slate-300">
                  Category
                </label>
                <button
                  type="button"
                  onClick={() => setShowQuickCategory((v) => !v)}
                  className="text-[11px] font-medium text-indigo-400 hover:text-indigo-300"
                >
                  {showQuickCategory ? 'Cancel' : '+ Quick add'}
                </button>
              </div>
              {showQuickCategory ? (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={quickCategoryName}
                    onChange={(e) => setQuickCategoryName(e.target.value)}
                    placeholder="New category name"
                    className="flex-1 px-3 py-2 rounded-xl text-sm bg-slate-950/70 border border-slate-700/80 text-white focus:outline-none focus:border-indigo-500"
                  />
                  <button
                    type="button"
                    onClick={handleQuickCreateCategory}
                    className="px-3 py-2 rounded-xl text-xs font-medium bg-indigo-600 hover:bg-indigo-500 text-white"
                  >
                    Add
                  </button>
                </div>
              ) : (
                <select
                  value={bookForm.categoryId}
                  onChange={(e) =>
                    setBookForm((p) => ({ ...p, categoryId: e.target.value }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-950/70 border border-slate-700/80 text-white focus:outline-none focus:border-indigo-500"
                >
                  <option value="">Select category...</option>
                  {categories.map((c) => (
                    <option key={c.categoryId} value={String(c.categoryId)}>
                      {c.categoryName}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Publisher
              </label>
              <input
                type="text"
                value={bookForm.publisher}
                onChange={(e) =>
                  setBookForm((p) => ({ ...p, publisher: e.target.value }))
                }
                placeholder="e.g. Prentice Hall"
                className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-950/70 border border-slate-700/80 text-white focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Description
              </label>
              <textarea
                rows={3}
                value={bookForm.description}
                onChange={(e) =>
                  setBookForm((p) => ({ ...p, description: e.target.value }))
                }
                placeholder="Brief synopsis or edition notes..."
                className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-950/70 border border-slate-700/80 text-white focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>
        </form>
      </Modal>

      {/* Book Detail Modal */}
      <Modal
        open={Boolean(detailBook)}
        onClose={() => setDetailBook(null)}
        title={detailBook?.title || 'Book Details'}
        subtitle={
          detailBook?.author?.authorName
            ? `by ${detailBook.author.authorName}`
            : 'Catalog Record'
        }
        size="lg"
        footer={
          isStaff ? (
            <>
              <Link
                to="/book-copies"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
              >
                <Copy className="w-4 h-4" />
                Manage Copies
              </Link>
              <button
                type="button"
                onClick={() => {
                  const target = detailBook;
                  setDetailBook(null);
                  openEditBook(target);
                }}
                className="px-4 py-2 rounded-xl text-sm font-medium bg-indigo-600 hover:bg-indigo-500 text-white"
              >
                Edit Book
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={submitting}
              onClick={() => {
                const target = detailBook;
                setDetailBook(null);
                handleQuickReserve(target);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium bg-indigo-600 hover:bg-indigo-500 text-white"
            >
              <CalendarClock className="w-4 h-4" />
              Reserve This Book
            </button>
          )
        }
      >
        {detailBook && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
                <p className="text-[11px] text-slate-400 uppercase">ISBN</p>
                <p className="text-xs font-mono text-slate-100 mt-1 break-all">
                  {detailBook.isbn || '—'}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
                <p className="text-[11px] text-slate-400 uppercase">Category</p>
                <p className="text-xs font-medium text-slate-100 mt-1">
                  {detailBook.category?.categoryName || 'Uncategorized'}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
                <p className="text-[11px] text-slate-400 uppercase">Publisher</p>
                <p className="text-xs font-medium text-slate-100 mt-1">
                  {detailBook.publisher || '—'}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
                <p className="text-[11px] text-slate-400 uppercase">Year</p>
                <p className="text-xs font-medium text-slate-100 mt-1 tabular-nums">
                  {detailBook.publicationYear || '—'}
                </p>
              </div>
            </div>

            {detailBook.description && (
              <div>
                <p className="text-xs font-medium text-slate-400 mb-1.5">
                  Description
                </p>
                <p className="text-sm text-slate-300 leading-relaxed bg-slate-950/50 border border-slate-800/80 rounded-xl p-3.5">
                  {detailBook.description}
                </p>
              </div>
            )}

            <div>
              <p className="text-xs font-medium text-slate-400 mb-2">
                Physical Copies (
                {(copyStatsByBook.get(detailBook.bookId)?.list || []).length})
              </p>
              {(copyStatsByBook.get(detailBook.bookId)?.list || []).length ===
              0 ? (
                <p className="text-xs text-slate-500 italic">
                  No physical copies registered for this title yet.
                </p>
              ) : (
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {(copyStatsByBook.get(detailBook.bookId)?.list || []).map(
                    (copy) => (
                      <div
                        key={copy.CopyId}
                        className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-slate-800"
                      >
                        <div>
                          <span className="text-sm font-mono text-slate-100">
                            {copy.AccessionNumber}
                          </span>
                          <span className="text-xs text-slate-500 ml-2">
                            Copy #{copy.CopyId}
                          </span>
                        </div>
                        <StatusBadge status={copy.Status} />
                      </div>
                    )
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Author Modal */}
      <Modal
        open={authorModalOpen}
        onClose={() => setAuthorModalOpen(false)}
        title={editingAuthor ? 'Edit Author' : 'Add Author'}
        size="sm"
        footer={
          <>
            <button
              type="button"
              onClick={() => setAuthorModalOpen(false)}
              className="px-4 py-2 rounded-xl text-sm font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="author-form"
              disabled={submitting}
              className="px-4 py-2 rounded-xl text-sm font-medium bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-50"
            >
              {submitting ? 'Saving...' : 'Save Author'}
            </button>
          </>
        }
      >
        <form id="author-form" onSubmit={handleSaveAuthor}>
          <label className="block text-xs font-medium text-slate-300 mb-1.5">
            Author Name <span className="text-rose-400">*</span>
          </label>
          <input
            type="text"
            required
            value={authorForm.authorName}
            onChange={(e) => setAuthorForm({ authorName: e.target.value })}
            placeholder="e.g. Robert C. Martin"
            className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-950/70 border border-slate-700/80 text-white focus:outline-none focus:border-indigo-500"
          />
        </form>
      </Modal>

      {/* Category Modal */}
      <Modal
        open={categoryModalOpen}
        onClose={() => setCategoryModalOpen(false)}
        title={editingCategory ? 'Edit Category' : 'Add Category'}
        size="sm"
        footer={
          <>
            <button
              type="button"
              onClick={() => setCategoryModalOpen(false)}
              className="px-4 py-2 rounded-xl text-sm font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="category-form"
              disabled={submitting}
              className="px-4 py-2 rounded-xl text-sm font-medium bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-50"
            >
              {submitting ? 'Saving...' : 'Save Category'}
            </button>
          </>
        }
      >
        <form
          id="category-form"
          onSubmit={handleSaveCategory}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Category Name <span className="text-rose-400">*</span>
            </label>
            <input
              type="text"
              required
              value={categoryForm.categoryName}
              onChange={(e) =>
                setCategoryForm((p) => ({ ...p, categoryName: e.target.value }))
              }
              placeholder="e.g. Computer Science"
              className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-950/70 border border-slate-700/80 text-white focus:outline-none focus:border-indigo-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Description
            </label>
            <textarea
              rows={3}
              value={categoryForm.description}
              onChange={(e) =>
                setCategoryForm((p) => ({ ...p, description: e.target.value }))
              }
              placeholder="Optional description of books in this subject..."
              className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-950/70 border border-slate-700/80 text-white focus:outline-none focus:border-indigo-500"
            />
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={submitting}
        title={`Delete ${deleteTarget?.type || 'Item'}`}
        message={`Are you sure you want to delete "${deleteTarget?.label}"? Related records may be affected.`}
      />
    </div>
  );
}
