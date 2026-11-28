import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Library,
  Mail,
  Lock,
  User,
  Shield,
  Eye,
  EyeOff,
  ArrowRight,
  Sparkles,
  Phone,
  MapPin,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../context/authContext';
import { useToast } from '../context/toastContext';
import { extractApiError } from '../utils/format';
import dashboardHeroImg from '../assets/dashboard-hero.jpg';

const ROLE_OPTIONS = [
  {
    value: 'Admin',
    label: 'Admin',
    hint: 'Full system access, staff & user management, catalog & circulation',
  },
  {
    value: 'Librarian',
    label: 'Librarian',
    hint: 'Manage catalog, physical copies, members, loans & reservations',
  },
  {
    value: 'Member',
    label: 'Member',
    hint: 'Browse catalog, view borrowed books, and place reservations',
  },
];

export default function AuthPage({ mode = 'login' }) {
  const navigate = useNavigate();
  const toast = useToast();
  const { initialized, statusError, login, register, retryBootstrap } =
    useAuth();

  const isFirstTimeSetup = initialized === false;
  const activeMode = isFirstTimeSetup ? 'register' : mode;

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [selectedRole, setSelectedRole] = useState(null);
  const role = selectedRole ?? (isFirstTimeSetup ? 'Admin' : 'Member');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (activeMode === 'register') {
      if (!name.trim()) {
        setFormError('Full name is required.');
        return;
      }
      if (password.length < 6) {
        setFormError('Password must be at least 6 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setFormError('Passwords do not match.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (activeMode === 'login') {
        const loggedIn = await login({ email, password });
        toast.success(`Welcome back, ${loggedIn.name}!`);
      } else {
        const registered = await register({
          name: name.trim(),
          email: email.trim(),
          password,
          role,
          phone: role === 'Member' ? phone.trim() : undefined,
          address: role === 'Member' ? address.trim() : undefined,
        });
        toast.success(
          isFirstTimeSetup
            ? `System initialized! Welcome, ${registered.name}.`
            : `Account created! Welcome, ${registered.name}.`
        );
      }
      navigate('/', { replace: true });
    } catch (err) {
      setFormError(
        extractApiError(
          err,
          activeMode === 'login'
            ? 'Unable to sign in. Please check your credentials.'
            : 'Unable to complete registration.'
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-slate-950 text-slate-100 grid grid-cols-1 lg:grid-cols-12">
      {/* Left Architectural Showcase */}
      <div className="relative hidden lg:flex lg:col-span-6 xl:col-span-7 flex-col justify-between p-10 xl:p-14 overflow-hidden border-r border-slate-800/80">
        <img
          src={dashboardHeroImg}
          alt="Modern architectural library interior"
          className="absolute inset-0 w-full h-full object-cover opacity-80"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-br from-slate-950/90 via-slate-950/75 to-indigo-950/60"
        />

        <div className="relative z-10 flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-indigo-500/20 border border-indigo-400/30 text-indigo-300 backdrop-blur-sm">
            <Library className="w-6 h-6" />
          </div>
          <div>
            <span className="text-lg font-bold tracking-tight text-white block leading-tight">
              LibraryMS
            </span>
            <span className="text-xs text-slate-400 block">
              Modern Circulation &amp; Catalog Platform
            </span>
          </div>
        </div>

        <div className="relative z-10 max-w-xl space-y-5">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium bg-indigo-500/15 text-indigo-300 border border-indigo-400/30 backdrop-blur-sm">
            <Sparkles className="w-3.5 h-3.5" />
            Role-Based Access Control
          </span>
          <h2 className="text-3xl xl:text-4xl font-bold tracking-tight text-white leading-tight">
            {isFirstTimeSetup
              ? 'Set up your library workspace in under a minute.'
              : 'Welcome back to your library command center.'}
          </h2>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            Unified catalog management, accession tracking, member circulation,
            and reservation workflows with dedicated workspaces for Admins,
            Librarians, and Members.
          </p>

          <div className="grid grid-cols-3 gap-3 pt-2">
            {ROLE_OPTIONS.map((item) => (
              <div
                key={item.value}
                className="p-3.5 rounded-xl bg-slate-950/75 border border-slate-800/90 backdrop-blur-md"
              >
                <p className="text-xs font-semibold text-indigo-300">
                  {item.label}
                </p>
                <p className="text-[11px] text-slate-400 mt-1 leading-snug">
                  {item.hint}
                </p>
              </div>
            ))}
          </div>
        </div>

        <p className="relative z-10 text-xs text-slate-400">
          Secured with token authentication &amp; salted scrypt credentials.
        </p>
      </div>

      {/* Right Auth Form Panel */}
      <div className="lg:col-span-6 xl:col-span-5 flex flex-col justify-center p-5 sm:p-10">
        <div className="w-full max-w-md mx-auto space-y-5 sm:space-y-6">
          {/* Mobile Brand Hero Strip */}
          <div className="lg:hidden relative overflow-hidden rounded-2xl border border-slate-800/90 p-4 flex items-center gap-3">
            <img
              src={dashboardHeroImg}
              alt="LibraryMS interior"
              className="absolute inset-0 w-full h-full object-cover opacity-55"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-r from-slate-950 via-slate-950/85 to-slate-950/40"
            />
            <div className="relative z-10 p-2 rounded-xl bg-indigo-500/20 border border-indigo-400/30 text-indigo-300 backdrop-blur-sm">
              <Library className="w-5 h-5" />
            </div>
            <div className="relative z-10">
              <span className="text-base font-bold text-white block leading-tight">
                LibraryMS
              </span>
              <span className="text-xs text-slate-300 block">
                Library Management System
              </span>
            </div>
          </div>

          {statusError && (
            <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-xs flex items-center justify-between gap-3">
              <span>{statusError}</span>
              <button
                type="button"
                onClick={retryBootstrap}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-100 font-medium shrink-0"
              >
                <RefreshCw className="w-3 h-3" />
                Retry
              </button>
            </div>
          )}

          {isFirstTimeSetup && (
            <div className="p-4 rounded-2xl bg-indigo-500/10 border border-indigo-400/30 text-indigo-100">
              <p className="text-xs font-semibold uppercase tracking-wider text-indigo-300">
                First-Time Setup
              </p>
              <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                No users exist in the system yet. Register your first account to
                initialize LibraryMS, then sign in anytime on future visits.
              </p>
            </div>
          )}

          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">
              {activeMode === 'login'
                ? 'Sign in to LibraryMS'
                : isFirstTimeSetup
                ? 'Create Initial Account'
                : 'Create Your Account'}
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              {activeMode === 'login'
                ? 'Enter your credentials to access your role workspace.'
                : 'Register with your email, password, and role.'}
            </p>
          </div>

          {formError && (
            <div className="px-4 py-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-sm text-rose-200">
              {formError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {activeMode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Full Name <span className="text-rose-400">*</span>
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Aarav Mehta"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl text-sm bg-slate-900 border border-slate-700/80 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Email Address <span className="text-rose-400">*</span>
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@library.org"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl text-sm bg-slate-900 border border-slate-700/80 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Password <span className="text-rose-400">*</span>
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={
                    activeMode === 'register'
                      ? 'Minimum 6 characters'
                      : 'Enter your password'
                  }
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl text-sm bg-slate-900 border border-slate-700/80 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {activeMode === 'register' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Confirm Password <span className="text-rose-400">*</span>
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl text-sm bg-slate-900 border border-slate-700/80 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Account Role <span className="text-rose-400">*</span>
                  </label>
                  <div className="relative">
                    <Shield className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <select
                      value={role}
                      onChange={(e) => setSelectedRole(e.target.value)}
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl text-sm bg-slate-900 border border-slate-700/80 text-white focus:outline-none focus:border-indigo-500"
                    >
                      {ROLE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1.5">
                    {ROLE_OPTIONS.find((r) => r.value === role)?.hint}
                  </p>
                </div>

                {role === 'Member' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-900/70 border border-slate-800">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-400 mb-1">
                        Phone (optional)
                      </label>
                      <div className="relative">
                        <Phone className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="+1 555-0199"
                          className="w-full pl-8 pr-2.5 py-2 rounded-lg text-xs bg-slate-950 border border-slate-700/80 text-white focus:outline-none focus:border-indigo-500"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-400 mb-1">
                        Address (optional)
                      </label>
                      <div className="relative">
                        <MapPin className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={address}
                          onChange={(e) => setAddress(e.target.value)}
                          placeholder="City / Street"
                          className="w-full pl-8 pr-2.5 py-2 rounded-lg text-xs bg-slate-950 border border-slate-700/80 text-white focus:outline-none focus:border-indigo-500"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-950/50 transition-colors disabled:opacity-50"
            >
              <span>
                {submitting
                  ? activeMode === 'login'
                    ? 'Signing in...'
                    : 'Creating account...'
                  : activeMode === 'login'
                  ? 'Sign In'
                  : isFirstTimeSetup
                  ? 'Complete Setup & Enter LMS'
                  : 'Create Account'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {!isFirstTimeSetup && (
            <div className="pt-4 border-t border-slate-800/80 text-center text-sm text-slate-400">
              {activeMode === 'login' ? (
                <>
                  New to LibraryMS?{' '}
                  <Link
                    to="/register"
                    onClick={() => {
                      setFormError('');
                      setSelectedRole(null);
                    }}
                    className="font-medium text-indigo-400 hover:text-indigo-300"
                  >
                    Register an account
                  </Link>
                </>
              ) : (
                <>
                  Already have an account?{' '}
                  <Link
                    to="/login"
                    onClick={() => {
                      setFormError('');
                      setSelectedRole(null);
                    }}
                    className="font-medium text-indigo-400 hover:text-indigo-300"
                  >
                    Sign in instead
                  </Link>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
