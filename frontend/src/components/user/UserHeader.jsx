import React, { useState, useEffect } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard,
  ScanLine,
  BarChart3,
  SlidersHorizontal,
  MapPin,
  ThermometerSnowflake,
  Users2,
  Settings,
  LogOut,
  Bot,
  ShieldCheck,
} from 'lucide-react'
import BrandMark from '../BrandMark'
import { BRAND_NAME } from '../../config/brand'
import { supabase } from '../../utils/supabase'
import { getUserSettings } from '../../utils/userSettings'
import { ROLES, useRole } from '../../context/RoleContext'
import './UserHeader.css'

export const USER_NAV_ITEMS = [
  {
    path: '/home',
    label: 'Dashboard',
    shortLabel: 'Dashboard',
    icon: LayoutDashboard,
    description: 'Farm Dashboard',
  },
  {
    path: '/ai-analysis',
    label: 'AI Scanner',
    shortLabel: 'Scanner',
    icon: ScanLine,
    description: 'Pig Photo Symptom Scanner',
  },
  {
    path: '/overview',
    label: 'Herd Analytics',
    shortLabel: 'Analytics',
    icon: BarChart3,
    description: 'Herd Health History & Metrics',
  },
  {
    path: '/sorting-grading',
    label: 'Severity Grading',
    shortLabel: 'Grading',
    icon: SlidersHorizontal,
    description: 'Severity Levels & Records',
  },
  {
    path: '/disease-map',
    label: 'Disease Map & PVO',
    shortLabel: 'Disease Map',
    icon: MapPin,
    description: 'Disease Map & Farm Awareness',
  },
  {
    path: '/environment',
    label: 'Farm Environment',
    shortLabel: 'Environment',
    icon: ThermometerSnowflake,
    description: 'Temperature & Humidity',
  },
  {
    path: '/community',
    label: 'Community',
    shortLabel: 'Community',
    icon: Users2,
    description: 'Discussion & Tips',
  },
]

const PREFETCH_MAP = {
  '/home': () => import('../../pages/Home'),
  '/ai-analysis': () => import('../../pages/AiAnalysis'),
  '/overview': () => import('../../pages/Overview'),
  '/sorting-grading': () => import('../../pages/SortingGrading'),
  '/disease-map': () => import('../../pages/DiseaseMap'),
  '/environment': () => import('../../pages/Environment'),
  '/community': () => import('../../pages/CommunityForum'),
  '/chatbot': () => import('../../pages/ChatbotPage'),
  '/profile': () => import('../../pages/UserProfile'),
}

const prefetchTimers = {}
const prefetchRoute = (path) => {
  if (prefetchTimers[path]) return
  prefetchTimers[path] = setTimeout(() => {
    const loader = PREFETCH_MAP[path]
    if (loader) {
      try {
        loader().catch(() => {})
      } catch (_err) {
        void _err
      }
    }
  }, 160)
}

const cancelPrefetch = (path) => {
  if (prefetchTimers[path]) {
    clearTimeout(prefetchTimers[path])
    delete prefetchTimers[path]
  }
}

function UserHeader({ showDashboardLink = false, dashboardTo = '/home', rightSlot = null }) {
  const [currentUser, setCurrentUser] = useState(null)
  const [avatarError, setAvatarError] = useState(false)
  const [settings, setSettings] = useState(() => getUserSettings(null))
  const { activeRole, roleMeta, setActiveRole, setRoleMatrixOpen } = useRole()
  const navigate = useNavigate()

  useEffect(() => {
    setAvatarError(false)
  }, [currentUser?.avatar])

  useEffect(() => {
    const loadUser = () => {
      try {
        const u = localStorage.getItem('user')
        if (u) {
          const parsed = JSON.parse(u)
          if (!parsed.avatar) {
            const cached =
              (parsed.email ? localStorage.getItem(`@pigify_saved_avatar_${String(parsed.email).trim().toLowerCase()}`) : '') ||
              (parsed.id ? localStorage.getItem(`@pigify_saved_avatar_${parsed.id}`) : '') ||
              ''
            if (cached) parsed.avatar = cached
          }
          setCurrentUser(parsed)
          const userKey = parsed.id || parsed.userId || parsed.email
          setSettings(getUserSettings(userKey))
        } else {
          setCurrentUser(null)
        }
      } catch {}
    }

    loadUser()

    const handleSettingsUpdated = (e) => {
      if (e?.detail?.settings) {
        setSettings(e.detail.settings)
      }
    }

    const handleUserUpdated = (e) => {
      if (e?.detail?.user) {
        setCurrentUser(e.detail.user)
      } else {
        loadUser()
      }
    }

    window.addEventListener('pigify:settings-updated', handleSettingsUpdated)
    window.addEventListener('pigify:user-updated', handleUserUpdated)
    window.addEventListener('storage', loadUser)
    return () => {
      window.removeEventListener('pigify:settings-updated', handleSettingsUpdated)
      window.removeEventListener('pigify:user-updated', handleUserUpdated)
      window.removeEventListener('storage', loadUser)
    }
  }, [])

  const handleLogout = async () => {
    try {
      await supabase.auth.signOut()
    } catch {}
    localStorage.removeItem('user')
    navigate('/login')
  }

  const navMode = settings?.navDisplayMode || 'words'
  const brandMode = settings?.brandDisplayMode || 'both'
  const showAiBadge = settings?.showAiBadge !== false

  return (
    <header className={`user-header-shell${settings?.density === 'compact' ? ' density-compact' : ''}`}>
      <div className="user-header-inner">
        {/* Brand Lockup: Responsive to user setting (Both, Icon only, or Word only) */}
        <Link
          to="/home"
          className={`user-header-brand brand-mode-${brandMode}`}
          aria-label={`${BRAND_NAME} dashboard`}
          title={`${BRAND_NAME} Backyard Swine Health Monitoring Platform`}
          onMouseEnter={() => prefetchRoute('/home')}
          onMouseLeave={() => cancelPrefetch('/home')}
          onTouchStart={() => prefetchRoute('/home')}
        >
          {brandMode !== 'word' && (
            <div className="user-header-brand-icon-wrap">
              <BrandMark size={brandMode === 'icon' ? 32 : 28} />
            </div>
          )}
          {brandMode !== 'icon' && (
            <span className="user-header-brand-title">{BRAND_NAME}</span>
          )}
        </Link>

        <div className="user-header-divider" aria-hidden="true" />

        {/* Center Navigation Dock: Responsive to user setting (Words, Icons only, or Both) */}
        <nav
          className={`user-header-nav nav-mode-${navMode}`}
          aria-label="User navigation"
        >
          {USER_NAV_ITEMS.map((item) => {
            const IconComponent = item.icon
            const iconSize = navMode === 'icons' ? 20 : 14
            return (
              <NavLink
                key={item.path}
                to={item.path}
                title={`${item.label} • ${item.description}`}
                onMouseEnter={() => prefetchRoute(item.path)}
                onMouseLeave={() => cancelPrefetch(item.path)}
                onTouchStart={() => prefetchRoute(item.path)}
                className={({ isActive }) =>
                  `user-header-link${isActive ? ' active' : ''}${navMode === 'icons' ? ' icon-only' : ''}`
                }
              >
                {navMode !== 'words' && (
                  <IconComponent size={iconSize} className="user-header-nav-icon" />
                )}
                {navMode !== 'icons' && (
                  <span className="user-header-nav-text">
                    {item.shortLabel || item.label}
                  </span>
                )}
              </NavLink>
            )
          })}
        </nav>

        <div className="user-header-divider" aria-hidden="true" />

        {/* Right Utility & Profile Cluster */}
        <div className="user-header-actions">
          {/* Live 3-Role RBAC Preview Switcher + Role Matrix Trigger */}
          <div className="user-header-role-cluster">
            <select
              aria-label="Preview RBAC Role"
              value={activeRole}
              onChange={(e) => setActiveRole(e.target.value)}
              className="user-header-role-select"
              style={{
                borderColor: roleMeta.color,
                backgroundColor: roleMeta.bg,
                color: roleMeta.color,
              }}
              title="Switch active Defense Role Preview (Farm Owner / Barangay Official / City Vet Admin)"
            >
              <option value={ROLES.FARM_OWNER}>Farm Owner</option>
              <option value={ROLES.BARANGAY_OFFICIAL}>Barangay Official</option>
              <option value={ROLES.CITY_VET_ADMIN}>City Vet / DA Admin</option>
            </select>
            <button
              type="button"
              onClick={() => setRoleMatrixOpen(true)}
              className="user-header-rbac-btn"
              title="Open 3-Role Access Matrix (May Access ba ang Barangay?)"
            >
              <ShieldCheck size={12} />
              <span>RBAC</span>
            </button>
          </div>

          {/* Dr. Pigify AI Dedicated Page Link (with integrated live status dot) */}
          <Link
            to="/chatbot"
            className="user-header-ai-chat-btn"
            title="Open Dr. Pigify AI Research Assistant (Online)"
            aria-label="Open Dr. Pigify AI"
          >
            {showAiBadge && <span className="user-header-engine-dot" />}
            <Bot size={14} className="user-header-ai-icon" />
            <span className="user-header-ai-text">Dr. Pigify AI</span>
          </Link>

          {rightSlot ? (
            rightSlot
          ) : currentUser ? (
            <div className="user-header-profile-group">
              {/* Profile Pill linked to User Page / Settings */}
              <Link
                to="/profile"
                className="user-header-user-pill"
                title="Open Profile, Settings & Header Appearance"
                onMouseEnter={() => prefetchRoute('/profile')}
              >
                <div className="user-header-user-avatar">
                  {currentUser?.avatar && !avatarError ? (
                    <img
                      src={currentUser.avatar}
                      alt={currentUser?.name || 'User'}
                      referrerPolicy="no-referrer"
                      className="user-header-user-avatar-img"
                      onError={() => setAvatarError(true)}
                    />
                  ) : (
                    String(currentUser?.name || currentUser?.email || 'U').charAt(0).toUpperCase()
                  )}
                </div>
                <span className="user-header-user-name">
                  {currentUser.name ? currentUser.name.split(' ')[0] : 'Operator'}
                </span>
                <Settings size={12} className="user-header-settings-indicator" />
              </Link>

              <button
                type="button"
                onClick={handleLogout}
                className="user-header-logout-btn"
                title="Sign out of Pigify"
              >
                <LogOut size={12} />
                <span>Logout</span>
              </button>
            </div>
          ) : null}

          {showDashboardLink ? (
            <Link to={dashboardTo} className="user-header-dashboard-link">
              Dashboard
            </Link>
          ) : null}
        </div>
      </div>
    </header>
  )
}

export default UserHeader
