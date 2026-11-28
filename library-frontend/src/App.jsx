import { useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Library } from 'lucide-react';
import Sidebar from './components/Sidebar';
import Navbar from './components/Navbar';
import MobileBottomNav from './components/MobileBottomNav';
import Dashboard from './pages/Dashboard';
import Books from './pages/Books';
import BookCopies from './pages/BookCopies';
import Members from './pages/Members';
import BookIssues from './pages/BookIssues';
import Reservations from './pages/Reservations';
import AuthPage from './pages/AuthPage';
import { ToastProvider } from './context/ToastProvider';
import { AuthProvider } from './context/AuthProvider';
import { useAuth } from './context/authContext';

function AppRoutes() {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const { user, initialized, authLoading } = useAuth();

  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center gap-4 p-6">
        <div className="p-3.5 rounded-2xl bg-indigo-500/15 border border-indigo-400/30 text-indigo-400 animate-pulse">
          <Library className="w-8 h-8" />
        </div>
        <div className="text-center space-y-1">
          <p className="text-base font-semibold text-white">LibraryMS</p>
          <p className="text-xs text-slate-400">
            Checking workspace &amp; session...
          </p>
        </div>
      </div>
    );
  }

  if (!user) {
    const unauthFallback = initialized === false ? '/register' : '/login';
    return (
      <Routes>
        <Route path="/register" element={<AuthPage mode="register" />} />
        <Route
          path="/login"
          element={
            initialized === false ? (
              <Navigate to="/register" replace />
            ) : (
              <AuthPage mode="login" />
            )
          }
        />
        <Route path="*" element={<Navigate to={unauthFallback} replace />} />
      </Routes>
    );
  }

  const isStaff = user.role === 'Admin' || user.role === 'Librarian';

  return (
    <div className="flex min-h-screen bg-slate-950 text-slate-100">
      <Sidebar
        mobileOpen={mobileNavOpen}
        onClose={() => setMobileNavOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <Navbar onOpenMenu={() => setMobileNavOpen(true)} />

        <main className="flex-1 p-4 pb-24 sm:p-6 sm:pb-24 lg:p-8 lg:pb-8 max-w-360 w-full mx-auto">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/books" element={<Books />} />
            <Route
              path="/book-copies"
              element={isStaff ? <BookCopies /> : <Navigate to="/" replace />}
            />
            <Route
              path="/members"
              element={isStaff ? <Members /> : <Navigate to="/" replace />}
            />
            <Route path="/book-issues" element={<BookIssues />} />
            <Route path="/reservations" element={<Reservations />} />
            <Route path="/login" element={<Navigate to="/" replace />} />
            <Route path="/register" element={<Navigate to="/" replace />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>

      <MobileBottomNav onOpenMenu={() => setMobileNavOpen(true)} />
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}
