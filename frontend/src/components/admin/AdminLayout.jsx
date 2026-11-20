import React, { useState, useEffect, Suspense } from 'react';
import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import PageLoader from '../PageLoader';
import {
  LayoutDashboard,
  Users,
  BarChart3,
  ScanLine,
  Activity,
  LogOut,
  AlertTriangle,
  Brain,
  Layers,
  CloudSun,
  ShieldCheck,
  PackageCheck,
  ChevronRight,
  Sparkles,
} from 'lucide-react';
import toast from 'react-hot-toast';
import BrandMark from '../BrandMark';
import { supabase } from '../../utils/supabase';
import { BRAND_NAME } from '../../config/brand';
import { useRole } from '../../context/RoleContext';
import '../../pages/admin/Admin.css';

const AdminLayout = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { roleMeta, setRoleMatrixOpen } = useRole();
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [adminAvatarError, setAdminAvatarError] = useState(false);
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const u = localStorage.getItem('user');
      if (!u) return null;
      const parsed = JSON.parse(u);
      if (!parsed.avatar) {
        const cached =
          (parsed.email ? localStorage.getItem(`@pigify_saved_avatar_${String(parsed.email).trim().toLowerCase()}`) : '') ||
          (parsed.id ? localStorage.getItem(`@pigify_saved_avatar_${parsed.id}`) : '') ||
          '';
        if (cached) parsed.avatar = cached;
      }
      return parsed;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    const handleUserUpdate = (e) => {
      if (e?.detail?.user) {
        setCurrentUser(e.detail.user);
      } else {
        try {
          const u = localStorage.getItem('user');
          if (u) {
            const parsed = JSON.parse(u);
            if (!parsed.avatar) {
              const cached =
                (parsed.email ? localStorage.getItem(`@pigify_saved_avatar_${String(parsed.email).trim().toLowerCase()}`) : '') ||
                (parsed.id ? localStorage.getItem(`@pigify_saved_avatar_${parsed.id}`) : '') ||
                '';
              if (cached) parsed.avatar = cached;
            }
            setCurrentUser(parsed);
          }
        } catch {}
      }
    };
    window.addEventListener('pigify:user-updated', handleUserUpdate);
    window.addEventListener('storage', handleUserUpdate);
    return () => {
      window.removeEventListener('pigify:user-updated', handleUserUpdate);
      window.removeEventListener('storage', handleUserUpdate);
    };
  }, []);

  // Pre-fetch critical admin modules in background idle time
  useEffect(() => {
    const idleFn = window.requestIdleCallback || ((cb) => setTimeout(cb, 1500));
    idleFn(() => {
      import('../../pages/admin/Dashboard').catch(() => {});
      import('../../pages/admin/UserManagement').catch(() => {});
      import('../../pages/admin/Analytics').catch(() => {});
      import('../../pages/admin/ScannedItems').catch(() => {});
      import('../../pages/admin/ApiMonitoring').catch(() => {});
      import('../../pages/admin/AdminAiAnalysis').catch(() => {});
    });
  }, []);

  const handleLogout = async () => {
    try {
      await supabase.auth.signOut();
    } catch (err) {
      console.error('Supabase signOut error:', err);
    }
    localStorage.removeItem('user');
    toast.success('Admin session ended');
    navigate('/');
  };

  const isActive = (path) => {
    if (path === '/admin') {
      return location.pathname === '/admin' || location.pathname === '/admin/';
    }
    return location.pathname.startsWith(path);
  };

  const navGroups = [
    {
      group: 'Core Operations',
      items: [
        { path: '/admin', icon: <LayoutDashboard size={18} />, label: 'Overview Dashboard' },
        { path: '/admin/scans', icon: <ScanLine size={18} />, label: 'Herd Scan Telemetry', badge: 'Live' },
        { path: '/admin/ai-analysis', icon: <Sparkles size={18} />, label: 'Diagnostic Lab' },
      ]
    },
    {
      group: 'DA & LGU Surveillance',
      items: [
        { path: '/admin/heatmap', icon: <Activity size={18} />, label: 'Free ASF Heatmap' },
        { path: '/admin/inventory', icon: <Users size={18} />, label: 'Owners & Pig Inventory' },
        { path: '/admin/barangays', icon: <Layers size={18} />, label: 'Barangay Piggery Stats' },
        { path: '/admin/dataset', icon: <PackageCheck size={18} />, label: 'Local DB & Annotations' },
      ]
    },
    {
      group: 'Study Framework',
      items: [
        { path: '/admin/features', icon: <Layers size={18} />, label: 'Pathology & System Tabs' },
        { path: '/admin/environment', icon: <CloudSun size={18} />, label: 'Pen Microclimate' },
        { path: '/admin/marketplace', icon: <ShieldCheck size={18} />, label: 'Biosecurity Dispensary' },
      ]
    },
    {
      group: 'Intelligence & Admin',
      items: [
        { path: '/admin/analytics', icon: <BarChart3 size={18} />, label: 'Epidemiological Trends' },
        { path: '/admin/users', icon: <Users size={18} />, label: 'Farm & User Directory' },
        { path: '/admin/api-health', icon: <Activity size={18} />, label: 'Inference & Node Health' },
      ]
    }
  ];

  return (
    <div style={{ display: 'flex', minHeight: '100vh', backgroundColor: '#f4f7f4', color: '#1e293b' }}>
      {/* Sidebar */}
      <aside style={{
        width: '270px',
        backgroundColor: '#ffffff',
        borderRight: '1px solid #d1dfd3',
        display: 'flex',
        flexDirection: 'column',
        boxShadow: '4px 0 24px rgba(27, 94, 32, 0.06)',
        position: 'fixed',
        top: 0,
        bottom: 0,
        left: 0,
        zIndex: 50,
      }}>
        {/* Brand Header */}
        <div style={{
          padding: '20px 18px',
          borderBottom: '2px solid #fdb813',
          background: 'linear-gradient(135deg, #1b5e20 0%, #2e7d32 100%)',
          color: '#ffffff',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <Link to="/admin" style={{ display: 'flex', alignItems: 'center', textDecoration: 'none', flexShrink: 0 }} title="Pigify DA Command">
              <BrandMark size={38} />
            </Link>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <h1 style={{ fontSize: '1.2rem', fontWeight: '800', letterSpacing: '-0.02em', margin: 0, color: '#ffffff' }}>
                  {BRAND_NAME}
                </h1>
                <span style={{
                  fontSize: '0.62rem',
                  fontWeight: 800,
                  textTransform: 'uppercase',
                  padding: '2px 6px',
                  borderRadius: '4px',
                  background: '#fdb813',
                  color: '#1e293b',
                  letterSpacing: '0.05em'
                }}>
                  DA • LGU
                </span>
              </div>
              <div style={{ fontSize: '0.7rem', color: '#dcfce7', marginTop: '2px' }}>
                Luna, La Union • Veterinary Command
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setRoleMatrixOpen(true)}
            style={{
              marginTop: '10px',
              width: '100%',
              padding: '6px 10px',
              borderRadius: '8px',
              border: '1px solid rgba(253, 184, 19, 0.7)',
              background: 'rgba(255, 255, 255, 0.14)',
              color: '#fef3c7',
              fontSize: '0.7rem',
              fontWeight: 800,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <span>Role: {roleMeta.badgeLabel}</span>
            <span style={{ textDecoration: 'underline' }}>Switch / Matrix</span>
          </button>
        </div>

        {/* Navigation Groups */}
        <nav
          className="admin-sidebar-nav"
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'stretch',
            justifyContent: 'flex-start',
            padding: '16px 12px',
            overflowY: 'auto',
            overflowX: 'hidden',
          }}
        >
          {navGroups.map((grp, gIdx) => (
            <div key={grp.group} style={{ width: '100%', marginBottom: gIdx !== navGroups.length - 1 ? '20px' : '0' }}>
              <div style={{
                fontSize: '0.68rem',
                fontWeight: 800,
                textTransform: 'uppercase',
                letterSpacing: '0.09em',
                color: '#64748b',
                padding: '0 12px 6px 12px',
              }}>
                {grp.group}
              </div>
              <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '3px' }}>
                {grp.items.map((item) => {
                  const active = isActive(item.path);
                  return (
                    <li key={item.path}>
                      <Link
                        to={item.path}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '10px 14px',
                          color: active ? '#ffffff' : '#334155',
                          backgroundColor: active ? '#1b5e20' : 'transparent',
                          border: active ? '1px solid #fdb813' : '1px solid transparent',
                          textDecoration: 'none',
                          fontWeight: active ? '700' : '500',
                          fontSize: '0.86rem',
                          borderRadius: '8px',
                          transition: 'all 0.15s ease',
                          gap: '10px',
                        }}
                        onMouseEnter={(e) => {
                          if (!active) {
                            e.currentTarget.style.backgroundColor = '#e8f5e9';
                            e.currentTarget.style.color = '#1b5e20';
                          }
                        }}
                        onMouseLeave={(e) => {
                          if (!active) {
                            e.currentTarget.style.backgroundColor = 'transparent';
                            e.currentTarget.style.color = '#334155';
                          }
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <span style={{ color: active ? '#fdb813' : '#64748b' }}>
                            {item.icon}
                          </span>
                          <span>{item.label}</span>
                        </div>
                        {item.badge ? (
                          <span style={{
                            fontSize: '0.65rem',
                            fontWeight: 700,
                            padding: '2px 6px',
                            borderRadius: '4px',
                            backgroundColor: '#e8f5e9',
                            color: '#1b5e20',
                            border: '1px solid #a5c4aa'
                          }}>
                            {item.badge}
                          </span>
                        ) : active ? (
                          <ChevronRight size={14} style={{ color: '#fdb813', opacity: 0.95 }} />
                        ) : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        {/* Admin Footer & Status */}
        <div style={{
          padding: '16px 14px',
          borderTop: '1px solid #fde68a',
          backgroundColor: '#fffdf5'
        }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '12px',
            padding: '8px 10px',
            borderRadius: '8px',
            backgroundColor: '#ecfdf5',
            border: '1px solid #a7f3d0'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span className="telemetry-pulse" />
              <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#047857' }}>
                YOLO Engine Live
              </span>
            </div>
            <span style={{ fontSize: '0.68rem', color: '#059669', fontFamily: 'var(--admin-font-mono)' }}>
              150ms
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
            <div style={{
              width: '36px',
              height: '36px',
              borderRadius: '9px',
              backgroundColor: '#fef9c3',
              border: '1px solid #fcd34d',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#854d0e',
              fontWeight: 800,
              fontSize: '0.85rem',
              flexShrink: 0,
              overflow: 'hidden',
              position: 'relative',
            }}>
              {currentUser?.avatar && !adminAvatarError ? (
                <img
                  src={currentUser.avatar}
                  alt={currentUser?.name || 'Admin'}
                  referrerPolicy="no-referrer"
                  style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '9px', display: 'block' }}
                  onError={() => setAdminAvatarError(true)}
                />
              ) : (
                (currentUser?.name || currentUser?.email || 'A').charAt(0).toUpperCase()
              )}
            </div>
            <div style={{ overflow: 'hidden' }}>
              <div style={{ fontSize: '0.82rem', fontWeight: '700', color: '#0f172a', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>
                {currentUser?.name || 'Veterinary Admin'}
              </div>
              <div style={{ fontSize: '0.7rem', color: '#64748b', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>
                {currentUser?.email || 'admin@pigify.com'}
              </div>
            </div>
          </div>

          <button
            onClick={() => setShowLogoutModal(true)}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#dc2626',
              border: '1px solid #fca5a5',
              width: '100%',
              cursor: 'pointer',
              gap: '8px',
              padding: '8px 12px',
              borderRadius: '7px',
              backgroundColor: '#fef2f2',
              fontSize: '0.82rem',
              fontWeight: 700,
              transition: 'all 0.2s ease'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = '#fee2e2';
              e.currentTarget.style.borderColor = '#ef4444';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = '#fef2f2';
              e.currentTarget.style.borderColor = '#fca5a5';
            }}
          >
            <LogOut size={14} />
            <span>End Session</span>
          </button>
        </div>
      </aside>

      {/* Main Content Viewport */}
      <main style={{
        flex: 1,
        padding: '30px 36px',
        marginLeft: '270px',
        backgroundColor: '#fffdf5',
        minHeight: '100vh',
        boxSizing: 'border-box'
      }}>
        <div style={{ maxWidth: '1440px', margin: '0 auto' }}>
          <Suspense fallback={<PageLoader label="Loading Admin Console..." />}>
            <Outlet />
          </Suspense>
        </div>
      </main>

      {/* Logout Confirmation Modal */}
      {showLogoutModal && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(15, 23, 42, 0.45)',
          backdropFilter: 'blur(6px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000
        }}>
          <div style={{
            backgroundColor: '#ffffff',
            borderRadius: '16px',
            padding: '32px',
            width: '100%',
            maxWidth: '420px',
            boxShadow: '0 25px 50px -12px rgba(15, 23, 42, 0.22)',
            textAlign: 'center',
            border: '1px solid #fde68a'
          }}>
            <div style={{
              width: '60px',
              height: '60px',
              backgroundColor: '#fef2f2',
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 20px auto',
              color: '#dc2626',
              border: '1px solid #fecaca'
            }}>
              <AlertTriangle size={30} />
            </div>

            <h3 style={{
              fontSize: '20px',
              fontWeight: '800',
              color: '#0f172a',
              marginBottom: '10px'
            }}>
              Exit Pigify Admin?
            </h3>

            <p style={{
              color: '#475569',
              marginBottom: '28px',
              fontSize: '0.9rem',
              lineHeight: '1.5'
            }}>
              You are about to log out of the Swine Disease Telemetry & Inference Command Center. Ongoing real-time alerts will require re-authentication.
            </p>

            <div style={{ display: 'flex', gap: '12px' }}>
              <button
                onClick={() => setShowLogoutModal(false)}
                style={{
                  flex: 1,
                  padding: '11px',
                  backgroundColor: '#fffdf5',
                  border: '1px solid #cbd5e1',
                  borderRadius: '9px',
                  color: '#334155',
                  fontWeight: '600',
                  cursor: 'pointer',
                  fontSize: '0.88rem'
                }}
              >
                Cancel
              </button>
              <button
                onClick={handleLogout}
                style={{
                  flex: 1,
                  padding: '11px',
                  backgroundColor: '#dc2626',
                  border: 'none',
                  borderRadius: '9px',
                  color: 'white',
                  fontWeight: '700',
                  cursor: 'pointer',
                  fontSize: '0.88rem',
                  boxShadow: '0 4px 14px rgba(220, 38, 38, 0.28)'
                }}
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminLayout;
