import React, { useEffect, useMemo, useState, useCallback } from 'react';
import toast from 'react-hot-toast';
import {
  Search,
  Users,
  Shield,
  UserCheck,
  UserX,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  X,
  Stethoscope,
  KeyRound,
  ShieldAlert,
  ArrowUpDown,
  Lock,
  Unlock,
} from 'lucide-react';
import { API_BASE_URL } from '../../config/api';
import { supabase } from '../../utils/supabase';
import './Admin.css';

const statusReasonOptions = {
  inactive: [
    'Deactivated by administrator',
    'Requested by smallholder',
    'No recent pen activity',
    'Pending farm verification',
    'Temporary biosecurity hold',
  ],
  banned: [
    'Suspended by administrator',
    'Suspected fraudulent swine data',
    'Biosecurity protocol violation',
    'Harassment or abuse in community',
    'Unauthorized commercial advertising',
  ],
};

const roles = [
  { value: 'admin', label: 'System Admin', badgeClass: 'admin-badge-grade-b' },
  { value: 'city_vet_admin', label: 'City Vet / DA Admin', badgeClass: 'admin-badge-grade-b' },
  { value: 'veterinarian', label: 'Veterinary Officer', badgeClass: 'admin-badge-grade-c' },
  { value: 'barangay_official', label: 'Barangay Biosecurity Officer', badgeClass: 'admin-badge-grade-b' },
  { value: 'moderator', label: 'Field Researcher', badgeClass: 'admin-badge-grade-d' },
  { value: 'farm_owner', label: 'Registered Farm Owner', badgeClass: 'admin-badge-grade-a' },
  { value: 'user', label: 'Backyard Farmer', badgeClass: 'admin-badge-grade-a' },
  { value: 'viewer', label: 'Observer / Viewer', badgeClass: 'admin-badge-grade-c' },
];

/**
 * Robustly acquire the active authentication headers
 */
const getAuthHeaders = async () => {
  let token = '';

  // 1. Try localStorage user token first (supports backend-signed JWT & social sessions)
  try {
    const userStr = localStorage.getItem('user');
    if (userStr) {
      const parsed = JSON.parse(userStr);
      token = parsed.token || parsed.supabaseToken || parsed.accessToken || '';
    }
  } catch {
    // Ignore malformed storage JSON
  }

  // 2. Fallback to active Supabase Client session
  if (!token) {
    try {
      const { data } = await supabase.auth.getSession();
      if (data?.session?.access_token) {
        token = data.session.access_token;
      }
    } catch {
      // Ignore Supabase session lookup notice
    }
  }

  // 3. Fallback: check sb-*-auth-token keys in localStorage
  if (!token) {
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith('sb-') && key.endsWith('-auth-token')) {
          const item = JSON.parse(localStorage.getItem(key));
          if (item?.access_token) {
            token = item.access_token;
            break;
          }
        }
      }
    } catch {
      // Ignore localStorage scan error
    }
  }

  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

const UserManagement = () => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);
  const [total, setTotal] = useState(0);
  const [summaryCounts, setSummaryCounts] = useState(null);
  const [users, setUsers] = useState([]);
  const [savingUserId, setSavingUserId] = useState(null);

  // Current logged in admin ID to prevent self-deletion or self-demotion
  const [currentAdminId, setCurrentAdminId] = useState('');

  // Modals state
  const [deleteModalUser, setDeleteModalUser] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [disableModalUser, setDisableModalUser] = useState(null);
  const [disableStatusType, setDisableStatusType] = useState('inactive'); // 'inactive' or 'banned'
  const [disableReason, setDisableReason] = useState('');
  const [customReason, setCustomReason] = useState('');
  const [disabling, setDisabling] = useState(false);

  // Get current user ID on mount
  useEffect(() => {
    try {
      const userStr = localStorage.getItem('user');
      if (userStr) {
        const parsed = JSON.parse(userStr);
        setCurrentAdminId(parsed.id || parsed._id || '');
      }
    } catch {
      // Ignore parse error
    }

    supabase.auth.getUser().then(({ data }) => {
      if (data?.user?.id) setCurrentAdminId(data.user.id);
    }).catch(() => {});
  }, []);

  const totalPages = useMemo(() => Math.max(1, Math.ceil(total / pageSize)), [total, pageSize]);

  // Fetch users from backend with server-side filters
  const loadUsers = useCallback(async (targetPage = page) => {
    setLoading(true);
    setError('');

    try {
      const headers = await getAuthHeaders();
      const params = new URLSearchParams({
        page: String(targetPage),
        limit: pageSize.toString(),
        search: query.trim(),
        role: roleFilter,
        status: statusFilter,
      });

      const res = await fetch(`${API_BASE_URL}/api/users?${params}`, {
        method: 'GET',
        headers,
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch users');

      setUsers(data.users || []);
      setTotal(data.totalUsers || 0);
      if (data.summary) setSummaryCounts(data.summary);
    } catch (e) {
      console.error('loadUsers error:', e);
      setError(e?.message || 'Failed to load users');
      setUsers([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, query, roleFilter, statusFilter]);

  // Reset to page 1 when search/filters change
  useEffect(() => {
    const handle = setTimeout(() => {
      loadUsers(page);
    }, query ? 260 : 0);
    return () => clearTimeout(handle);
  }, [loadUsers, page, query]);

  // Update user helper (role, status, reason)
  const handleUpdateUser = async (userId, patch, successMsg) => {
    setSavingUserId(userId);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`${API_BASE_URL}/api/users/${userId}`, {
        method: 'PUT',
        headers,
        body: JSON.stringify(patch),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to update user');

      setUsers((prev) => prev.map((u) => (u.id === userId || u._id === userId ? { ...u, ...data } : u)));
      toast.success(successMsg || 'Operator record updated successfully');
      // Re-sync table & KPI counters when filtering by role or status
      loadUsers(page);
      return data;
    } catch (e) {
      toast.error(e?.message || 'Failed to update user');
      throw e;
    } finally {
      setSavingUserId(null);
    }
  };

  // Undisable / Re-enable login immediately
  const handleUndisableUser = async (user) => {
    try {
      await handleUpdateUser(
        user.id || user._id,
        { status: 'active', status_reason: '' },
        `Login access restored for ${user.name || user.email}`
      );
    } catch {
      // toast already handled in handleUpdateUser
    }
  };

  // Open disable modal
  const openDisableModal = (user, type = 'inactive') => {
    setDisableModalUser(user);
    setDisableStatusType(type);
    const presets = statusReasonOptions[type] || [];
    setDisableReason(presets[0] || '');
    setCustomReason('');
  };

  // Submit disable
  const submitDisable = async () => {
    if (!disableModalUser) return;
    setDisabling(true);
    const finalReason = customReason.trim() || disableReason;

    try {
      await handleUpdateUser(
        disableModalUser.id || disableModalUser._id,
        {
          status: disableStatusType,
          status_reason: finalReason,
        },
        `Account login disabled (${disableStatusType}) for ${disableModalUser.name || disableModalUser.email}`
      );
      setDisableModalUser(null);
    } catch {
      // toast shown in handleUpdateUser
    } finally {
      setDisabling(false);
    }
  };

  // Change Role toggle (Backyard Farmer <-> System Admin)
  const toggleUserRole = async (user) => {
    const userId = user.id || user._id;
    if (currentAdminId && userId === currentAdminId) {
      toast.error('You cannot demote your own active administrator account.');
      return;
    }
    const currentRole = (user.role || 'user').toLowerCase();
    const nextRole = ['admin', 'city_vet_admin'].includes(currentRole) ? 'user' : 'admin';
    const label = nextRole === 'admin' ? 'System Administrator' : 'Backyard Farmer';

    try {
      await handleUpdateUser(
        userId,
        { role: nextRole },
        `Role changed to ${label} for ${user.name || user.email}`
      );
    } catch {
      // toast shown in handleUpdateUser
    }
  };

  // Handle User Deletion
  const confirmDeleteUser = async () => {
    if (!deleteModalUser) return;
    setDeleting(true);

    try {
      const targetId = deleteModalUser.id || deleteModalUser._id;
      const headers = await getAuthHeaders();
      const res = await fetch(`${API_BASE_URL}/api/users/${targetId}`, {
        method: 'DELETE',
        headers,
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to delete user');

      toast.success(`User ${deleteModalUser.email || deleteModalUser.name} permanently deleted.`);
      setDeleteModalUser(null);

      const nextTotal = Math.max(0, total - 1);
      const nextPage = users.length <= 1 && page > 1 ? page - 1 : page;
      setTotal(nextTotal);
      if (nextPage !== page) {
        setPage(nextPage);
      } else {
        await loadUsers(nextPage);
      }
    } catch (e) {
      toast.error(e?.message || 'Failed to delete user');
    } finally {
      setDeleting(false);
    }
  };

  // Client view matches server-filtered rows
  const displayedUsers = users;

  // Summary counts
  const stats = useMemo(() => {
    if (summaryCounts) {
      return {
        total: summaryCounts.total ?? total,
        active: summaryCounts.active ?? 0,
        blocked: summaryCounts.blocked ?? 0,
        admins: summaryCounts.admins ?? 0,
      };
    }
    const activeCount = users.filter((u) => (u.status || 'active').toLowerCase() === 'active').length;
    const blockedCount = users.filter((u) => ['inactive', 'banned'].includes((u.status || '').toLowerCase())).length;
    const adminCount = users.filter((u) => ['admin', 'city_vet_admin'].includes((u.role || '').toLowerCase())).length;
    return {
      total: total || users.length,
      active: activeCount,
      blocked: blockedCount,
      admins: adminCount,
    };
  }, [summaryCounts, users, total]);

  const formatLastLogin = (iso) => {
    if (!iso) return 'Never logged in';
    try {
      const d = new Date(iso);
      return d.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return '-';
    }
  };

  return (
    <div className="admin-shell-page">
      {/* Hero Header */}
      <section className="admin-hero">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
            <span className="admin-hero-badge">OPERATOR DIRECTORY</span>
            <span className="admin-meta-tag">
              <span className="telemetry-pulse" />
              SUPABASE AUTH & PROFILES REGISTRY
            </span>
          </div>
          <h1 className="admin-hero-title">
            <Users size={28} color="#34d399" />
            Farm Operators & Veterinary Directory
          </h1>
          <p className="admin-hero-sub">
            Manage smallholder swine raisers, veterinarians, study researchers, and system administrators with database synchronization.
          </p>
        </div>

        <button
          onClick={loadUsers}
          className="admin-btn-secondary"
          style={{ alignSelf: 'flex-start' }}
          title="Refresh operator list from Supabase"
        >
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
          Sync Registry
        </button>
      </section>

      {/* KPI Overview Grid */}
      <div className="admin-kpi-grid" style={{ marginBottom: '24px' }}>
        <div className="admin-kpi-card">
          <div className="admin-kpi-header">
            <span className="admin-kpi-label">Registered In Supabase</span>
            <div className="admin-kpi-icon" style={{ backgroundColor: 'rgba(16, 185, 129, 0.15)', color: '#34d399' }}>
              <Users size={22} />
            </div>
          </div>
          <div className="admin-kpi-val">{stats.total}</div>
          <div className="admin-kpi-sub">Total smallholder & admin accounts</div>
        </div>

        <div className="admin-kpi-card">
          <div className="admin-kpi-header">
            <span className="admin-kpi-label">Login Enabled (Active)</span>
            <div className="admin-kpi-icon" style={{ backgroundColor: '#eff6ff', color: '#0284c7', border: '1px solid #bfdbfe' }}>
              <UserCheck size={22} />
            </div>
          </div>
          <div className="admin-kpi-val" style={{ color: '#059669' }}>{stats.active}</div>
          <div className="admin-kpi-sub">Authorized for app &amp; scan uploads</div>
        </div>

        <div className="admin-kpi-card">
          <div className="admin-kpi-header">
            <span className="admin-kpi-label">Login Disabled / Suspended</span>
            <div className="admin-kpi-icon" style={{ backgroundColor: '#fef2f2', color: '#dc2626', border: '1px solid #fecaca' }}>
              <UserX size={22} />
            </div>
          </div>
          <div className="admin-kpi-val" style={{ color: stats.blocked > 0 ? '#dc2626' : '#64748b' }}>
            {stats.blocked}
          </div>
          <div className="admin-kpi-sub">Blocked from logging into Pigify</div>
        </div>

        <div className="admin-kpi-card">
          <div className="admin-kpi-header">
            <span className="admin-kpi-label">System Administrators</span>
            <div className="admin-kpi-icon" style={{ backgroundColor: '#fef9c3', color: '#854d0e', border: '1px solid #fde047' }}>
              <Shield size={22} />
            </div>
          </div>
          <div className="admin-kpi-val" style={{ color: '#854d0e' }}>{stats.admins}</div>
          <div className="admin-kpi-sub">Full access to admin command center</div>
        </div>
      </div>

      {/* Error notification banner if any */}
      {error && (
        <div style={{
          marginBottom: '20px',
          backgroundColor: '#fef2f2',
          border: '1px solid #fecaca',
          color: '#dc2626',
          padding: '14px 18px',
          borderRadius: '12px',
          fontSize: '0.9rem',
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
        }}>
          <AlertTriangle size={20} />
          <span>{error}</span>
          <button
            onClick={loadUsers}
            className="admin-btn-secondary"
            style={{ marginLeft: 'auto', padding: '4px 10px', fontSize: '0.78rem' }}
          >
            Retry Connection
          </button>
        </div>
      )}

      {/* Main Table Card */}
      <div className="admin-card" style={{ padding: 0, overflow: 'hidden' }}>
        {/* Filter / Search Bar */}
        <div style={{
          padding: '18px 24px',
          borderBottom: '1px solid var(--admin-border-subtle)',
          display: 'flex',
          gap: '14px',
          alignItems: 'center',
          flexWrap: 'wrap',
          backgroundColor: '#f4f7f4'
        }}>
          {/* Search Box */}
          <div style={{ position: 'relative', flex: 1, minWidth: '260px' }}>
            <Search
              size={16}
              style={{
                position: 'absolute',
                left: '12px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: '#64748b'
              }}
            />
            <input
              type="text"
              placeholder="Search by farm operator name, email, or ID..."
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              style={{
                width: '100%',
                padding: '9px 12px 9px 38px',
                border: '1px solid var(--admin-border-subtle)',
                borderRadius: '8px',
                backgroundColor: '#ffffff',
                color: '#0f172a',
                outline: 'none',
                fontSize: '0.88rem',
                boxSizing: 'border-box'
              }}
            />
          </div>

          {/* Role Filter */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '0.8rem', color: '#475569', fontWeight: 600 }}>Role:</span>
            <select
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value);
                setPage(1);
              }}
              style={{
                padding: '8px 12px',
                borderRadius: '8px',
                border: '1px solid var(--admin-border-subtle)',
                backgroundColor: '#ffffff',
                color: '#0f172a',
                fontSize: '0.84rem',
                outline: 'none',
                cursor: 'pointer'
              }}
            >
              <option value="all">All Roles</option>
              {roles.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>

          {/* Status Filter */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '0.8rem', color: '#475569', fontWeight: 600 }}>Login Status:</span>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              style={{
                padding: '8px 12px',
                borderRadius: '8px',
                border: '1px solid var(--admin-border-subtle)',
                backgroundColor: '#ffffff',
                color: '#0f172a',
                fontSize: '0.84rem',
                outline: 'none',
                cursor: 'pointer'
              }}
            >
              <option value="all">All Statuses</option>
              <option value="active">Active (Login Allowed)</option>
              <option value="inactive">Deactivated (Disabled)</option>
              <option value="banned">Suspended (Blocked)</option>
            </select>
          </div>
        </div>

        {/* Telemetry Table */}
        <div className="admin-table-shell" style={{ border: 'none', borderRadius: 0 }}>
          <table className="admin-table">
            <thead>
              <tr>
                <th>Operator & Identity</th>
                <th>Role & Access</th>
                <th>Login Access & Status</th>
                <th>Status Reason</th>
                <th>Last Active</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {displayedUsers.map((user) => {
                const userId = user.id || user._id;
                const isSelf = currentAdminId && userId === currentAdminId;
                const currentStatus = (user.status || 'active').toLowerCase();
                const isBlocked = ['inactive', 'banned'].includes(currentStatus);
                const currentRole = (user.role || 'user').toLowerCase();
                const isUserAdmin = ['admin', 'city_vet_admin'].includes(currentRole);
                const isSaving = savingUserId === userId;

                return (
                  <tr key={userId} style={{ opacity: isSaving ? 0.6 : 1 }}>
                    {/* Operator & Identity */}
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <div style={{
                          width: '40px',
                          height: '40px',
                          borderRadius: '10px',
                          backgroundColor: isUserAdmin ? '#fef9c3' : '#e8f5e9',
                          border: `1px solid ${isUserAdmin ? '#fdb813' : '#a5d6a7'}`,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: isUserAdmin ? '#854d0e' : '#1b5e20',
                          fontWeight: 'bold',
                          fontSize: '0.95rem',
                          flexShrink: 0
                        }}>
                          {user.avatar ? (
                            <img
                              src={user.avatar}
                              alt=""
                              loading="lazy"
                              decoding="async"
                              referrerPolicy="no-referrer"
                              style={{ width: '100%', height: '100%', borderRadius: '10px', objectFit: 'cover' }}
                            />
                          ) : (
                            (user.name || user.email || 'U').toString().charAt(0).toUpperCase()
                          )}
                        </div>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span style={{ fontWeight: 600, color: '#0f172a', fontSize: '0.92rem' }}>
                              {user.name || 'Backyard Raiser'}
                            </span>
                            {isSelf && (
                              <span style={{
                                fontSize: '0.7rem',
                                padding: '2px 6px',
                                borderRadius: '4px',
                                backgroundColor: '#e8f5e9',
                                border: '1px solid #a5d6a7',
                                color: '#1b5e20',
                                fontWeight: 700
                              }}>
                                YOU
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: '0.8rem', color: '#475569' }}>
                            {user.email || 'No email registered'}
                          </div>
                          <div style={{ fontSize: '0.7rem', color: '#64748b', fontFamily: 'var(--admin-font-mono)', marginTop: '2px' }}>
                            ID: {userId.substring(0, 12)}…
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Role & Access (Change role across operator tiers) */}
                    <td>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <select
                            aria-label={`Role for ${user.name || user.email || userId}`}
                            value={currentRole}
                            onChange={(e) => {
                              const nextRole = e.target.value;
                              const label = roles.find((r) => r.value === nextRole)?.label || nextRole;
                              handleUpdateUser(userId, { role: nextRole }, `Role changed to ${label} for ${user.name || user.email}`);
                            }}
                            disabled={isSaving || isSelf}
                            title={isSelf ? 'Cannot modify your own active admin role' : 'Change operator role'}
                            style={{
                              padding: '6px 10px',
                              borderRadius: '7px',
                              border: '1px solid var(--admin-border-subtle)',
                              backgroundColor: isUserAdmin ? '#fef9c3' : '#ffffff',
                              color: isUserAdmin ? '#854d0e' : '#1b5e20',
                              fontWeight: 700,
                              fontSize: '0.82rem',
                              cursor: isSelf ? 'not-allowed' : 'pointer',
                              outline: 'none'
                            }}
                          >
                            {roles.map((r) => (
                              <option key={r.value} value={r.value}>
                                {r.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* Quick role toggle button: user <-> admin */}
                        <div>
                          <button
                            onClick={() => toggleUserRole(user)}
                            disabled={isSaving || isSelf}
                            style={{
                              background: 'transparent',
                              border: 'none',
                              color: isSelf ? '#94a3b8' : isUserAdmin ? '#b45309' : '#0038a8',
                              fontSize: '0.74rem',
                              fontWeight: 600,
                              cursor: isSelf ? 'not-allowed' : 'pointer',
                              padding: '2px 0',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              textDecoration: isSelf ? 'none' : 'underline'
                            }}
                            title={isSelf ? 'Cannot change your own active admin role' : isUserAdmin ? 'Demote admin to user' : 'Promote user to administrator'}
                          >
                            <ArrowUpDown size={12} />
                            {isUserAdmin ? 'Demote to User' : 'Make Admin'}
                          </button>
                        </div>
                      </div>
                    </td>

                    {/* Login Access & Status (Disable / Undisable) */}
                    <td>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span
                            className={
                              currentStatus === 'active'
                                ? 'admin-badge-grade-a'
                                : currentStatus === 'inactive'
                                  ? 'admin-badge-grade-c'
                                  : 'admin-badge-grade-e'
                            }
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '5px',
                              padding: '3px 8px',
                              borderRadius: '6px',
                              fontSize: '0.78rem',
                              fontWeight: 700,
                              textTransform: 'uppercase'
                            }}
                          >
                            {currentStatus === 'active' ? (
                              <>
                                <span className="telemetry-pulse" style={{ width: '6px', height: '6px' }} />
                                Active
                              </>
                            ) : currentStatus === 'inactive' ? (
                              'Deactivated'
                            ) : (
                              'Suspended'
                            )}
                          </span>

                          {/* Instant Undisable / Enable Login button */}
                          {isBlocked ? (
                            <button
                              onClick={() => handleUndisableUser(user)}
                              disabled={isSaving}
                              className="admin-btn-success"
                              style={{ padding: '4px 10px', fontSize: '0.76rem', borderRadius: '6px' }}
                              title="Enable login access for this operator"
                            >
                              <Unlock size={12} />
                              Undisable Login
                            </button>
                          ) : (
                            <button
                              onClick={() => openDisableModal(user, 'inactive')}
                              disabled={isSaving || isSelf}
                              style={{
                                background: '#fef2f2',
                                border: '1px solid #fecaca',
                                color: '#dc2626',
                                padding: '4px 9px',
                                borderRadius: '6px',
                                fontSize: '0.76rem',
                                fontWeight: 600,
                                cursor: isSelf ? 'not-allowed' : 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px'
                              }}
                              title={isSelf ? 'Cannot disable your own active account' : 'Disable operator from logging in'}
                            >
                              <Lock size={12} />
                              Disable Login
                            </button>
                          )}
                        </div>

                        {/* Status dropdown fallback */}
                        <div>
                          <select
                            value={currentStatus}
                            onChange={(e) => {
                              const nextStatus = e.target.value;
                              if (nextStatus === 'active') {
                                handleUndisableUser(user);
                              } else {
                                openDisableModal(user, nextStatus);
                              }
                            }}
                            disabled={isSaving || (isSelf && currentStatus === 'active')}
                            style={{
                              padding: '3px 8px',
                              borderRadius: '5px',
                              border: '1px solid var(--admin-border-subtle)',
                              backgroundColor: '#ffffff',
                              color: '#475569',
                              fontSize: '0.74rem',
                              outline: 'none',
                              cursor: 'pointer'
                            }}
                          >
                            <option value="active">Status: Active</option>
                            <option value="inactive">Status: Deactivated</option>
                            <option value="banned">Status: Suspended</option>
                          </select>
                        </div>
                      </div>
                    </td>

                    {/* Status Reason */}
                    <td>
                      {currentStatus === 'active' ? (
                        <span style={{ color: '#475569', fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: '5px' }}>
                          <CheckCircle2 size={13} color="#059669" />
                          Normal Operation
                        </span>
                      ) : (
                        <div style={{ maxWidth: '240px' }}>
                          <span style={{
                            color: currentStatus === 'banned' ? '#dc2626' : '#b45309',
                            fontSize: '0.8rem',
                            fontWeight: 600,
                            display: 'block'
                          }}>
                            {user.status_reason || (currentStatus === 'banned' ? 'Suspended by admin' : 'Deactivated by admin')}
                          </span>
                        </div>
                      )}
                    </td>

                    {/* Last Active */}
                    <td>
                      <span style={{ fontSize: '0.82rem', color: '#475569', fontFamily: 'var(--admin-font-mono)' }}>
                        {formatLastLogin(user.last_login_at || user.createdAt)}
                      </span>
                    </td>

                    {/* Actions: Delete Operator */}
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                        <button
                          onClick={() => setDeleteModalUser(user)}
                          disabled={isSaving || isSelf}
                          className="admin-icon-btn danger"
                          title={isSelf ? 'Cannot delete your own logged-in account' : 'Permanently delete this user/admin'}
                          style={{ opacity: isSelf ? 0.35 : 1, cursor: isSelf ? 'not-allowed' : 'pointer' }}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {!loading && displayedUsers.length === 0 && (
                <tr>
                  <td colSpan={6} style={{ padding: '44px 20px', color: '#64748b', textAlign: 'center' }}>
                    <div style={{ marginBottom: '8px', color: '#0f172a', fontWeight: 600 }}>
                      No registered smallholder farm operators match current filters.
                    </div>
                    <div style={{ fontSize: '0.82rem' }}>
                      Try adjusting your search keywords or role/status filters above.
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Table Footer & Pagination */}
        <div style={{
          padding: '16px 24px',
          borderTop: '1px solid var(--admin-border-subtle)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          color: '#475569',
          fontSize: '0.82rem',
          flexWrap: 'wrap',
          gap: '12px'
        }}>
          <div>
            {loading
              ? 'Synchronizing registry with Supabase...'
              : `Showing ${displayedUsers.length} of ${total} registered operators`}
          </div>

          <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
            <button
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="admin-btn-secondary"
              style={{ padding: '5px 12px', fontSize: '0.78rem' }}
            >
              Previous
            </button>
            <span style={{
              display: 'inline-flex',
              alignItems: 'center',
              padding: '0 12px',
              height: '30px',
              borderRadius: '6px',
              backgroundColor: '#facc15',
              border: '1px solid #eab308',
              color: '#0f172a',
              fontWeight: 800,
              fontSize: '0.78rem'
            }}>
              Page {page} of {totalPages}
            </span>
            <button
              disabled={page >= totalPages || loading}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="admin-btn-secondary"
              style={{ padding: '5px 12px', fontSize: '0.78rem' }}
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* ── MODAL: DISABLE LOGIN ────────────────────────────────────────── */}
      {disableModalUser && (
        <div className="admin-modal-overlay">
          <div className="admin-modal-container">
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">
                <Lock size={18} color="#dc2626" />
                Disable Operator Login Access
              </h3>
              <button
                onClick={() => setDisableModalUser(null)}
                className="admin-icon-btn"
                style={{ padding: '4px' }}
              >
                <X size={16} />
              </button>
            </div>

            <div className="admin-modal-body">
              <p style={{ color: '#334155', fontSize: '0.9rem', marginBottom: '16px' }}>
                You are about to block <strong>{disableModalUser.name || disableModalUser.email}</strong> from logging into Pigify. Their active session will be invalidated immediately.
              </p>

              {/* Status Type Selection */}
              <div style={{ marginBottom: '16px' }}>
                <label style={{ display: 'block', fontSize: '0.8rem', color: '#475569', marginBottom: '6px', fontWeight: 600 }}>
                  Restriction Severity:
                </label>
                <div style={{ display: 'flex', gap: '10px' }}>
                  <label style={{
                    flex: 1,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '10px 14px',
                    borderRadius: '8px',
                    border: `1px solid ${disableStatusType === 'inactive' ? '#eab308' : 'var(--admin-border-subtle)'}`,
                    backgroundColor: disableStatusType === 'inactive' ? '#fef9c3' : '#fffdf5',
                    cursor: 'pointer',
                    color: '#0f172a',
                    fontSize: '0.85rem'
                  }}>
                    <input
                      type="radio"
                      name="disableStatus"
                      value="inactive"
                      checked={disableStatusType === 'inactive'}
                      onChange={() => {
                        setDisableStatusType('inactive');
                        setDisableReason(statusReasonOptions.inactive[0]);
                      }}
                    />
                    <div>
                      <div style={{ fontWeight: 700, color: '#854d0e' }}>Deactivate</div>
                      <div style={{ fontSize: '0.74rem', color: '#475569' }}>Temporary hold (can be re-enabled)</div>
                    </div>
                  </label>

                  <label style={{
                    flex: 1,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '10px 14px',
                    borderRadius: '8px',
                    border: `1px solid ${disableStatusType === 'banned' ? '#dc2626' : 'var(--admin-border-subtle)'}`,
                    backgroundColor: disableStatusType === 'banned' ? '#fef2f2' : '#fffdf5',
                    cursor: 'pointer',
                    color: '#0f172a',
                    fontSize: '0.85rem'
                  }}>
                    <input
                      type="radio"
                      name="disableStatus"
                      value="banned"
                      checked={disableStatusType === 'banned'}
                      onChange={() => {
                        setDisableStatusType('banned');
                        setDisableReason(statusReasonOptions.banned[0]);
                      }}
                    />
                    <div>
                      <div style={{ fontWeight: 700, color: '#dc2626' }}>Suspend</div>
                      <div style={{ fontSize: '0.74rem', color: '#475569' }}>Biosecurity or fraud violation</div>
                    </div>
                  </label>
                </div>
              </div>

              {/* Preset Reason Selection */}
              <div style={{ marginBottom: '16px' }}>
                <label style={{ display: 'block', fontSize: '0.8rem', color: '#475569', marginBottom: '6px', fontWeight: 600 }}>
                  Select Reason:
                </label>
                <select
                  value={disableReason}
                  onChange={(e) => setDisableReason(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: '8px',
                    border: '1px solid var(--admin-border-subtle)',
                    backgroundColor: '#ffffff',
                    color: '#0f172a',
                    fontSize: '0.85rem',
                    outline: 'none'
                  }}
                >
                  {(statusReasonOptions[disableStatusType] || []).map((reason) => (
                    <option key={reason} value={reason}>
                      {reason}
                    </option>
                  ))}
                </select>
              </div>

              {/* Custom Reason Input */}
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', color: '#475569', marginBottom: '6px', fontWeight: 600 }}>
                  Or Custom Administrative Note (Optional):
                </label>
                <input
                  type="text"
                  placeholder="e.g. Under observation for Pen #4 swine pox quarantine..."
                  value={customReason}
                  onChange={(e) => setCustomReason(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: '8px',
                    border: '1px solid var(--admin-border-subtle)',
                    backgroundColor: '#ffffff',
                    color: '#0f172a',
                    fontSize: '0.85rem',
                    outline: 'none',
                    boxSizing: 'border-box'
                  }}
                />
              </div>
            </div>

            <div className="admin-modal-footer">
              <button
                onClick={() => setDisableModalUser(null)}
                className="admin-btn-secondary"
                disabled={disabling}
              >
                Cancel
              </button>
              <button
                onClick={submitDisable}
                className="admin-btn-danger"
                disabled={disabling}
              >
                {disabling ? 'Applying Restriction...' : 'Confirm & Disable Login'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL: DELETE USER / ADMIN ──────────────────────────────────── */}
      {deleteModalUser && (
        <div className="admin-modal-overlay">
          <div className="admin-modal-container">
            <div className="admin-modal-header" style={{ borderColor: '#fecaca' }}>
              <h3 className="admin-modal-title" style={{ color: '#dc2626' }}>
                <AlertTriangle size={20} color="#dc2626" />
                Confirm Permanent Account Deletion
              </h3>
              <button
                onClick={() => setDeleteModalUser(null)}
                className="admin-icon-btn"
                style={{ padding: '4px' }}
              >
                <X size={16} />
              </button>
            </div>

            <div className="admin-modal-body">
              <div style={{
                backgroundColor: '#fef2f2',
                border: '1px solid #fecaca',
                padding: '14px 16px',
                borderRadius: '10px',
                marginBottom: '16px',
                color: '#991b1b',
                fontSize: '0.86rem',
                lineHeight: 1.5
              }}>
                <strong>Warning:</strong> This will permanently delete the operator account from both <strong>Supabase Auth</strong> and the <strong>Pigify Database</strong>. This action cannot be undone.
              </div>

              <div style={{
                padding: '14px 16px',
                backgroundColor: '#fffdf5',
                borderRadius: '8px',
                border: '1px solid var(--admin-border-subtle)',
                marginBottom: '10px'
              }}>
                <div style={{ fontSize: '0.78rem', color: '#475569', textTransform: 'uppercase', fontWeight: 700, marginBottom: '6px' }}>
                  Target Operator Details:
                </div>
                <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '0.95rem' }}>
                  {deleteModalUser.name || 'Unnamed Operator'}
                </div>
                <div style={{ fontSize: '0.84rem', color: '#475569' }}>
                  Email: {deleteModalUser.email || '-'}
                </div>
                <div style={{ fontSize: '0.84rem', color: '#475569' }}>
                  Role: <span style={{ textTransform: 'capitalize', color: '#854d0e', fontWeight: 700 }}>{deleteModalUser.role || 'User'}</span>
                </div>
                <div style={{ fontSize: '0.75rem', color: '#64748b', fontFamily: 'var(--admin-font-mono)', marginTop: '4px' }}>
                  ID: {deleteModalUser.id || deleteModalUser._id}
                </div>
              </div>
            </div>

            <div className="admin-modal-footer">
              <button
                onClick={() => setDeleteModalUser(null)}
                className="admin-btn-secondary"
                disabled={deleting}
              >
                Cancel
              </button>
              <button
                onClick={confirmDeleteUser}
                className="admin-btn-danger"
                disabled={deleting}
              >
                {deleting ? 'Deleting Account...' : 'Permanently Delete Operator'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default UserManagement;
