import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Users,
  ShieldCheck,
  Plus,
  Search,
  Pencil,
  Trash2,
  RefreshCw,
  Phone,
  MapPin,
  AlertCircle,
} from 'lucide-react';
import api from '../api/axios';
import SectionBanner from '../components/SectionBanner';
import ErrorBanner from '../components/ErrorBanner';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import StatusBadge from '../components/StatusBadge';
import communityMembersImg from '../assets/community-members.jpg';
import { useToast } from '../context/toastContext';
import { useAuth } from '../context/authContext';
import {
  addDaysISO,
  extractApiError,
  formatDate,
  getInitials,
  todayISO,
  toInputDate,
} from '../utils/format';

const USER_ROLES = ['Admin', 'Librarian', 'Member'];

export default function Members() {
  const toast = useToast();
  const { user: currentUser } = useAuth();
  const isAdmin = currentUser?.role === 'Admin';
  const [activeTab, setActiveTab] = useState('members'); // members | users

  const [members, setMembers] = useState([]);
  const [users, setUsers] = useState([]);
  const [issues, setIssues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [roleFilter, setRoleFilter] = useState('All');

  // Member modal
  const [memberModalOpen, setMemberModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState(null);
  const [memberMode, setMemberMode] = useState('new_user'); // new_user | existing_user
  const [memberForm, setMemberForm] = useState({
    name: '',
    email: '',
    password: '',
    user_id: '',
    phone: '',
    address: '',
    membershipDate: todayISO(),
    membershipExpiry: addDaysISO(365),
    status: 'Active',
  });

  // User modal
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [userForm, setUserForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'Member',
  });

  const [submitting, setSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null); // { type, id, label }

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
        const [membersRes, usersRes, issuesRes] = await Promise.all([
          api.get('/members'),
          api.get('/users'),
          api.get('/bookissues'),
        ]);
        if (cancelled) return;
        setMembers(Array.isArray(membersRes.data) ? membersRes.data : []);
        setUsers(Array.isArray(usersRes.data) ? usersRes.data : []);
        setIssues(Array.isArray(issuesRes.data) ? issuesRes.data : []);
        setError('');
      } catch (err) {
        if (!cancelled) {
          setError(extractApiError(err, 'Failed to load members and users'));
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

  const activeLoansByMember = useMemo(() => {
    const map = new Map();
    for (const issue of issues) {
      if (issue.Status !== 'Returned') {
        map.set(issue.MemberId, (map.get(issue.MemberId) || 0) + 1);
      }
    }
    return map;
  }, [issues]);

  const unlinkedUsers = useMemo(() => {
    const linkedIds = new Set(members.map((m) => m.user_id));
    return users.filter((u) => !linkedIds.has(u.user_id));
  }, [users, members]);

  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return members.filter((m) => {
      if (statusFilter !== 'All' && m.status !== statusFilter) return false;
      if (!q) return true;
      return (
        m.user?.name?.toLowerCase().includes(q) ||
        m.user?.email?.toLowerCase().includes(q) ||
        m.phone?.toLowerCase().includes(q) ||
        m.address?.toLowerCase().includes(q) ||
        String(m.member_id).includes(q)
      );
    });
  }, [members, search, statusFilter]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'All' && u.role !== roleFilter) return false;
      if (!q) return true;
      return (
        u.name?.toLowerCase().includes(q) ||
        u.email?.toLowerCase().includes(q) ||
        String(u.user_id).includes(q)
      );
    });
  }, [users, search, roleFilter]);

  // Member CRUD
  const openCreateMember = () => {
    setEditingMember(null);
    setMemberMode('new_user');
    setMemberForm({
      name: '',
      email: '',
      password: '',
      user_id: unlinkedUsers[0] ? String(unlinkedUsers[0].user_id) : '',
      phone: '',
      address: '',
      membershipDate: todayISO(),
      membershipExpiry: addDaysISO(365),
      status: 'Active',
    });
    setMemberModalOpen(true);
  };

  const openEditMember = (member) => {
    setEditingMember(member);
    setMemberForm({
      name: member.user?.name || '',
      email: member.user?.email || '',
      password: '',
      user_id: String(member.user_id),
      phone: member.phone || '',
      address: member.address || '',
      membershipDate: toInputDate(member.membershipDate),
      membershipExpiry: toInputDate(member.membershipExpiry),
      status: member.status || 'Active',
    });
    setMemberModalOpen(true);
  };

  const handleSaveMember = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (editingMember) {
        await api.patch(`/members/${editingMember.member_id}`, {
          phone: memberForm.phone.trim() || null,
          address: memberForm.address.trim() || null,
          membershipDate: memberForm.membershipDate || null,
          membershipExpiry: memberForm.membershipExpiry || null,
          status: memberForm.status,
        });
        toast.success('Member profile updated');
      } else {
        let targetUserId = Number(memberForm.user_id);
        if (memberMode === 'new_user') {
          if (!memberForm.name.trim() || !memberForm.password.trim()) {
            toast.error('Name and password are required for new member account');
            setSubmitting(false);
            return;
          }
          const userRes = await api.post('/users', {
            name: memberForm.name.trim(),
            email: memberForm.email.trim() || null,
            password: memberForm.password,
            role: 'Member',
          });
          targetUserId = userRes.data.user_id;
        } else if (!targetUserId) {
          toast.error('Please select an existing user');
          setSubmitting(false);
          return;
        }

        await api.post('/members', {
          user_id: targetUserId,
          phone: memberForm.phone.trim() || null,
          address: memberForm.address.trim() || null,
          membershipDate: memberForm.membershipDate || null,
          membershipExpiry: memberForm.membershipExpiry || null,
          status: memberForm.status,
        });
        toast.success('Member registered successfully');
      }
      setMemberModalOpen(false);
      await fetchData();
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to save member'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleMemberStatus = async (member) => {
    const nextStatus = member.status === 'Active' ? 'Inactive' : 'Active';
    try {
      await api.patch(`/members/${member.member_id}`, { status: nextStatus });
      toast.success(
        `${member.user?.name || `Member #${member.member_id}`} set to ${nextStatus}`
      );
      await fetchData();
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to update status'));
    }
  };

  // User CRUD
  const openCreateUser = () => {
    setEditingUser(null);
    setUserForm({
      name: '',
      email: '',
      password: '',
      role: 'Librarian',
    });
    setUserModalOpen(true);
  };

  const openEditUser = (user) => {
    setEditingUser(user);
    setUserForm({
      name: user.name || '',
      email: user.email || '',
      password: '',
      role: user.role || 'Member',
    });
    setUserModalOpen(true);
  };

  const handleSaveUser = async (e) => {
    e.preventDefault();
    if (!userForm.name.trim()) {
      toast.error('Name is required');
      return;
    }
    if (!editingUser && !userForm.password.trim()) {
      toast.error('Password is required when creating a user');
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        name: userForm.name.trim(),
        email: userForm.email.trim() || null,
        role: userForm.role,
      };
      if (userForm.password.trim()) {
        payload.password = userForm.password;
      }

      if (editingUser) {
        await api.patch(`/users/${editingUser.user_id}`, payload);
        toast.success('User updated');
      } else {
        await api.post('/users', payload);
        toast.success('User account created');
      }
      setUserModalOpen(false);
      await fetchData();
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to save user'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSubmitting(true);
    try {
      const endpoint =
        deleteTarget.type === 'member'
          ? `/members/${deleteTarget.id}`
          : `/users/${deleteTarget.id}`;
      await api.delete(endpoint);
      toast.success(`Deleted "${deleteTarget.label}"`);
      setDeleteTarget(null);
      await fetchData();
    } catch (err) {
      toast.error(
        extractApiError(
          err,
          'Cannot delete record (it may have active loans or linked records)'
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <SectionBanner
        image={communityMembersImg}
        imageAlt="Library members and digital profile cards network"
        eyebrow="Community & Access"
        title="Users & Members"
        subtitle="Manage library cardholders, membership validity, and staff system accounts."
        stats={[
          {
            label: 'Active Members',
            value: members.filter((m) => m.status === 'Active').length,
          },
          { label: 'Total Members', value: members.length },
          { label: 'System Accounts', value: users.length },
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
            {(activeTab === 'members' || isAdmin) && (
              <button
                type="button"
                onClick={
                  activeTab === 'members' ? openCreateMember : openCreateUser
                }
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-950/50 transition-colors"
              >
                <Plus className="w-4 h-4" />
                {activeTab === 'members' ? 'Register Member' : 'Create User'}
              </button>
            )}
          </>
        }
      />

      <ErrorBanner message={error} onRetry={fetchData} />

      {/* Segmented Tabs + Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-slate-900/75 border border-slate-800/90 p-3 rounded-2xl">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-950/70 border border-slate-800/80 self-start">
          <button
            type="button"
            onClick={() => {
              setActiveTab('members');
              setSearch('');
            }}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all ${
              activeTab === 'members'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Members</span>
            <span
              className={`px-1.5 py-0.5 rounded-md text-[11px] tabular-nums ${
                activeTab === 'members'
                  ? 'bg-indigo-500/50 text-white'
                  : 'bg-slate-800 text-slate-400'
              }`}
            >
              {members.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('users');
              setSearch('');
            }}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all ${
              activeTab === 'users'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>System Users</span>
            <span
              className={`px-1.5 py-0.5 rounded-md text-[11px] tabular-nums ${
                activeTab === 'users'
                  ? 'bg-indigo-500/50 text-white'
                  : 'bg-slate-800 text-slate-400'
              }`}
            >
              {users.length}
            </span>
          </button>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                activeTab === 'members'
                  ? 'Search name, email, phone...'
                  : 'Search user name or email...'
              }
              className="w-full pl-9 pr-3 py-2 rounded-xl text-sm bg-slate-950/70 border border-slate-700/80 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500"
            />
          </div>

          {activeTab === 'members' ? (
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full sm:w-auto px-3 py-2 rounded-xl text-sm bg-slate-950/70 border border-slate-700/80 text-slate-200 focus:outline-none focus:border-indigo-500"
            >
              <option value="All">All Statuses</option>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
          ) : (
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="w-full sm:w-auto px-3 py-2 rounded-xl text-sm bg-slate-950/70 border border-slate-700/80 text-slate-200 focus:outline-none focus:border-indigo-500"
            >
              <option value="All">All Roles</option>
              {USER_ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* MEMBERS TAB */}
      {activeTab === 'members' && (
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
          ) : filteredMembers.length === 0 ? (
            <EmptyState
              icon={Users}
              title={
                members.length === 0
                  ? 'No members registered yet'
                  : 'No matching members found'
              }
              description="Register library members so they can borrow books and reserve titles."
              action={
                members.length === 0 && (
                  <button
                    type="button"
                    onClick={openCreateMember}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium bg-indigo-600 hover:bg-indigo-500 text-white"
                  >
                    <Plus className="w-4 h-4" />
                    Register First Member
                  </button>
                )
              }
            />
          ) : (
            <>
              <div className="md:hidden divide-y divide-slate-800/70">
                {filteredMembers.map((member) => {
                  const name =
                    member.user?.name || `Member #${member.member_id}`;
                  const isExpired =
                    member.membershipExpiry &&
                    toInputDate(member.membershipExpiry) < todayISO();
                  const loans = activeLoansByMember.get(member.member_id) || 0;

                  return (
                    <div key={member.member_id} className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-full bg-indigo-500/20 border border-indigo-500/30 text-indigo-300 text-xs font-semibold flex items-center justify-center shrink-0">
                            {getInitials(name)}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-slate-100 truncate">
                              {name}
                            </p>
                            <p className="text-xs text-slate-400 truncate">
                              {member.user?.email || `ID #${member.member_id}`}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleToggleMemberStatus(member)}
                          title="Tap to toggle Active / Inactive"
                        >
                          <StatusBadge status={member.status} />
                        </button>
                      </div>

                      <div className="text-xs text-slate-300 space-y-1 bg-slate-950/50 border border-slate-800/80 rounded-xl p-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-slate-400">
                            {member.phone || 'No phone'}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-slate-800 text-slate-200 border border-slate-700 tabular-nums">
                            {loans} active loans
                          </span>
                        </div>
                        <p className="text-slate-400 tabular-nums">
                          {formatDate(member.membershipDate)} →{' '}
                          {formatDate(member.membershipExpiry)}
                        </p>
                        {isExpired && (
                          <span className="inline-flex items-center gap-1 text-[11px] text-amber-400">
                            <AlertCircle className="w-3 h-3" />
                            Membership expired
                          </span>
                        )}
                      </div>

                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditMember(member)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-slate-950/70 border border-slate-800 text-slate-200"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteTarget({
                              type: 'member',
                              id: member.member_id,
                              label: name,
                            })
                          }
                          className="p-2 rounded-xl text-slate-400 hover:text-rose-400 bg-slate-950/60 border border-slate-800"
                          title="Delete member"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800/80 text-[11px] font-semibold uppercase tracking-wider text-slate-400 bg-slate-950/40">
                      <th className="py-3.5 px-5">Member</th>
                      <th className="py-3.5 px-4">Contact</th>
                      <th className="py-3.5 px-4">Membership Term</th>
                      <th className="py-3.5 px-4">Active Loans</th>
                      <th className="py-3.5 px-4">Status</th>
                      <th className="py-3.5 px-5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70 text-sm">
                    {filteredMembers.map((member) => {
                      const name =
                        member.user?.name || `Member #${member.member_id}`;
                      const isExpired =
                        member.membershipExpiry &&
                        toInputDate(member.membershipExpiry) < todayISO();
                      const loans = activeLoansByMember.get(member.member_id) || 0;

                      return (
                        <tr
                          key={member.member_id}
                          className="hover:bg-slate-800/35 transition-colors"
                        >
                          <td className="py-3.5 px-5">
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 rounded-full bg-indigo-500/20 border border-indigo-500/30 text-indigo-300 text-xs font-semibold flex items-center justify-center shrink-0">
                                {getInitials(name)}
                              </div>
                              <div className="min-w-0">
                                <p className="font-medium text-slate-100 truncate">
                                  {name}
                                </p>
                                <p className="text-xs text-slate-400 truncate">
                                  {member.user?.email || `ID #${member.member_id}`}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-xs text-slate-300 space-y-1">
                            <div className="flex items-center gap-1.5">
                              <Phone className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                              <span>{member.phone || '—'}</span>
                            </div>
                            <div className="flex items-center gap-1.5 text-slate-400">
                              <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                              <span className="truncate max-w-[180px]">
                                {member.address || '—'}
                              </span>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-xs">
                            <p className="text-slate-300 tabular-nums">
                              {formatDate(member.membershipDate)} →{' '}
                              {formatDate(member.membershipExpiry)}
                            </p>
                            {isExpired && (
                              <span className="inline-flex items-center gap-1 text-[11px] text-amber-400 mt-0.5">
                                <AlertCircle className="w-3 h-3" />
                                Membership expired
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 tabular-nums">
                            <span className="px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-800 text-slate-200 border border-slate-700">
                              {loans} active
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            <button
                              type="button"
                              onClick={() => handleToggleMemberStatus(member)}
                              title="Click to toggle Active / Inactive"
                              className="hover:opacity-80 transition-opacity"
                            >
                              <StatusBadge status={member.status} />
                            </button>
                          </td>
                          <td className="py-3.5 px-5 text-right">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openEditMember(member)}
                                title="Edit member"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-300 hover:bg-slate-800"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setDeleteTarget({
                                    type: 'member',
                                    id: member.member_id,
                                    label: name,
                                  })
                                }
                                title="Delete member"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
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
      )}

      {/* SYSTEM USERS TAB */}
      {activeTab === 'users' && (
        <div className="rounded-2xl bg-slate-900/75 border border-slate-800/90 shadow-lg overflow-hidden">
          {filteredUsers.length === 0 ? (
            <EmptyState
              icon={ShieldCheck}
              title="No system users found"
              description="Create user accounts for Admins, Librarians, or Members."
              action={
                <button
                  type="button"
                  onClick={openCreateUser}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium bg-indigo-600 hover:bg-indigo-500 text-white"
                >
                  <Plus className="w-4 h-4" />
                  Create User
                </button>
              }
            />
          ) : (
            <>
              <div className="md:hidden divide-y divide-slate-800/70">
                {filteredUsers.map((user) => (
                  <div key={user.user_id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-8 h-8 rounded-full bg-slate-800 border border-slate-700 text-slate-200 text-xs font-semibold flex items-center justify-center shrink-0">
                          {getInitials(user.name)}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-100 truncate">
                            {user.name}
                          </p>
                          <p className="text-xs text-slate-400 truncate">
                            {user.email || `User #${user.user_id}`}
                          </p>
                        </div>
                      </div>
                      <StatusBadge status={user.role} />
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-400 pt-1">
                      <span className="tabular-nums">
                        Joined {formatDate(user.createdAt)}
                      </span>
                      {isAdmin ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditUser(user)}
                            className="p-2 rounded-xl text-slate-400 hover:text-indigo-300 bg-slate-950/60 border border-slate-800"
                            title="Edit user"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDeleteTarget({
                                type: 'user',
                                id: user.user_id,
                                label: user.name,
                              })
                            }
                            className="p-2 rounded-xl text-slate-400 hover:text-rose-400 bg-slate-950/60 border border-slate-800"
                            title="Delete user"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <span className="text-slate-500">Admin only</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800/80 text-[11px] font-semibold uppercase tracking-wider text-slate-400 bg-slate-950/40">
                      <th className="py-3.5 px-5">User</th>
                      <th className="py-3.5 px-4">Email</th>
                      <th className="py-3.5 px-4">Role</th>
                      <th className="py-3.5 px-4">Created</th>
                      <th className="py-3.5 px-5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70 text-sm">
                    {filteredUsers.map((user) => (
                      <tr
                        key={user.user_id}
                        className="hover:bg-slate-800/35 transition-colors"
                      >
                        <td className="py-3.5 px-5">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-slate-800 border border-slate-700 text-slate-200 text-xs font-semibold flex items-center justify-center shrink-0">
                              {getInitials(user.name)}
                            </div>
                            <div>
                              <p className="font-medium text-slate-100">
                                {user.name}
                              </p>
                              <p className="text-[11px] font-mono text-slate-500">
                                User #{user.user_id}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-slate-300">
                          {user.email || '—'}
                        </td>
                        <td className="py-3.5 px-4">
                          <StatusBadge status={user.role} />
                        </td>
                        <td className="py-3.5 px-4 text-slate-400 tabular-nums text-xs">
                          {formatDate(user.createdAt)}
                        </td>
                        <td className="py-3.5 px-5 text-right">
                          {isAdmin ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openEditUser(user)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-300 hover:bg-slate-800"
                                title="Edit user"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setDeleteTarget({
                                    type: 'user',
                                    id: user.user_id,
                                    label: user.name,
                                  })
                                }
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800"
                                title="Delete user"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs text-slate-500">
                              Admin only
                            </span>
                          )}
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

      {/* Member Modal */}
      <Modal
        open={memberModalOpen}
        onClose={() => setMemberModalOpen(false)}
        title={editingMember ? 'Edit Member Profile' : 'Register Library Member'}
        subtitle={
          editingMember
            ? `Editing membership for ${editingMember.user?.name || `Member #${editingMember.member_id}`}`
            : 'Create a member card linked to a user account'
        }
        size="lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => setMemberModalOpen(false)}
              className="px-4 py-2 rounded-xl text-sm font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="member-form"
              disabled={submitting}
              className="px-4 py-2 rounded-xl text-sm font-medium bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-50"
            >
              {submitting
                ? 'Saving...'
                : editingMember
                ? 'Save Changes'
                : 'Register Member'}
            </button>
          </>
        }
      >
        <form id="member-form" onSubmit={handleSaveMember} className="space-y-4">
          {!editingMember && (
            <>
              <div className="inline-flex p-1 rounded-xl bg-slate-950/70 border border-slate-800">
                <button
                  type="button"
                  onClick={() => setMemberMode('new_user')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    memberMode === 'new_user'
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  New Account + Member
                </button>
                <button
                  type="button"
                  onClick={() => setMemberMode('existing_user')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    memberMode === 'existing_user'
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Link Existing User ({unlinkedUsers.length})
                </button>
              </div>

              {memberMode === 'new_user' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-slate-950/50 border border-slate-800/80">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Full Name <span className="text-rose-400">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={memberForm.name}
                      onChange={(e) =>
                        setMemberForm((p) => ({ ...p, name: e.target.value }))
                      }
                      placeholder="e.g. Priya Sharma"
                      className="w-full px-3.5 py-2 rounded-xl text-sm bg-slate-900 border border-slate-700/80 text-white focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Email
                    </label>
                    <input
                      type="email"
                      value={memberForm.email}
                      onChange={(e) =>
                        setMemberForm((p) => ({ ...p, email: e.target.value }))
                      }
                      placeholder="priya@example.com"
                      className="w-full px-3.5 py-2 rounded-xl text-sm bg-slate-900 border border-slate-700/80 text-white focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Password <span className="text-rose-400">*</span>
                    </label>
                    <input
                      type="password"
                      required
                      value={memberForm.password}
                      onChange={(e) =>
                        setMemberForm((p) => ({
                          ...p,
                          password: e.target.value,
                        }))
                      }
                      placeholder="Initial account password"
                      className="w-full px-3.5 py-2 rounded-xl text-sm bg-slate-900 border border-slate-700/80 text-white focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Select Unlinked User <span className="text-rose-400">*</span>
                  </label>
                  <select
                    required
                    value={memberForm.user_id}
                    onChange={(e) =>
                      setMemberForm((p) => ({ ...p, user_id: e.target.value }))
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-950/70 border border-slate-700/80 text-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="">Choose user account...</option>
                    {unlinkedUsers.map((u) => (
                      <option key={u.user_id} value={String(u.user_id)}>
                        {u.name} ({u.email || u.role})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Phone
              </label>
              <input
                type="text"
                value={memberForm.phone}
                onChange={(e) =>
                  setMemberForm((p) => ({ ...p, phone: e.target.value }))
                }
                placeholder="+1 555-0142"
                className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-950/70 border border-slate-700/80 text-white focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Membership Status
              </label>
              <select
                value={memberForm.status}
                onChange={(e) =>
                  setMemberForm((p) => ({ ...p, status: e.target.value }))
                }
                className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-950/70 border border-slate-700/80 text-white focus:outline-none focus:border-indigo-500"
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Membership Start Date
              </label>
              <input
                type="date"
                value={memberForm.membershipDate}
                onChange={(e) =>
                  setMemberForm((p) => ({
                    ...p,
                    membershipDate: e.target.value,
                  }))
                }
                className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-950/70 border border-slate-700/80 text-white focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Membership Expiry Date
              </label>
              <input
                type="date"
                value={memberForm.membershipExpiry}
                onChange={(e) =>
                  setMemberForm((p) => ({
                    ...p,
                    membershipExpiry: e.target.value,
                  }))
                }
                className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-950/70 border border-slate-700/80 text-white focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Address
              </label>
              <input
                type="text"
                value={memberForm.address}
                onChange={(e) =>
                  setMemberForm((p) => ({ ...p, address: e.target.value }))
                }
                placeholder="Street, City, Postal Code"
                className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-950/70 border border-slate-700/80 text-white focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>
        </form>
      </Modal>

      {/* User Modal */}
      <Modal
        open={userModalOpen}
        onClose={() => setUserModalOpen(false)}
        title={editingUser ? 'Edit System User' : 'Create System User'}
        subtitle="Manage Admin, Librarian, and Member login accounts"
        size="md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setUserModalOpen(false)}
              className="px-4 py-2 rounded-xl text-sm font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="user-form"
              disabled={submitting}
              className="px-4 py-2 rounded-xl text-sm font-medium bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-50"
            >
              {submitting
                ? 'Saving...'
                : editingUser
                ? 'Save Changes'
                : 'Create User'}
            </button>
          </>
        }
      >
        <form id="user-form" onSubmit={handleSaveUser} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Name <span className="text-rose-400">*</span>
            </label>
            <input
              type="text"
              required
              value={userForm.name}
              onChange={(e) =>
                setUserForm((p) => ({ ...p, name: e.target.value }))
              }
              className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-950/70 border border-slate-700/80 text-white focus:outline-none focus:border-indigo-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Email
            </label>
            <input
              type="email"
              value={userForm.email}
              onChange={(e) =>
                setUserForm((p) => ({ ...p, email: e.target.value }))
              }
              className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-950/70 border border-slate-700/80 text-white focus:outline-none focus:border-indigo-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Role <span className="text-rose-400">*</span>
            </label>
            <select
              value={userForm.role}
              onChange={(e) =>
                setUserForm((p) => ({ ...p, role: e.target.value }))
              }
              className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-950/70 border border-slate-700/80 text-white focus:outline-none focus:border-indigo-500"
            >
              {USER_ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Password{' '}
              {editingUser ? (
                <span className="text-slate-500">(leave blank to keep)</span>
              ) : (
                <span className="text-rose-400">*</span>
              )}
            </label>
            <input
              type="password"
              required={!editingUser}
              value={userForm.password}
              onChange={(e) =>
                setUserForm((p) => ({ ...p, password: e.target.value }))
              }
              className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-950/70 border border-slate-700/80 text-white focus:outline-none focus:border-indigo-500"
            />
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={submitting}
        title={`Delete ${deleteTarget?.type === 'member' ? 'Member' : 'User'}`}
        message={`Are you sure you want to delete "${deleteTarget?.label}"?`}
      />
    </div>
  );
}
