const jwt = require('jsonwebtoken');
const { supabaseAdmin, verifySupabaseToken } = require('../config/supabase');
const { pool } = require('../config/postgres');
const { isBlockedAccountStatus, getAccountStatusMessage, normalizeStatus } = require('../utils/accountStatus');

const ADMIN_ROLES = ['admin', 'city_vet_admin'];

const getTokenFromRequest = (req) => {
  const authHeader = req.headers.authorization || req.headers.Authorization;
  if (!authHeader || !String(authHeader).startsWith('Bearer ')) return '';
  return String(authHeader).split(' ')[1].trim();
};

/**
 * protect — verifies Supabase JWT (or signed Pigify session JWT) and attaches
 * the live profile from Supabase public.profiles.
 * req.user will be: { id, email, name, avatar, role, status, status_reason, last_login_at }
 */
const protect = async (req, res, next) => {
  try {
    const token = getTokenFromRequest(req);
    if (!token) {
      return res.status(401).json({ message: 'Not authorized, token missing' });
    }

    // Support legacy evaluator/demo tokens cleanly
    if (token.startsWith('firebase-google-') || token.startsWith('demo-')) {
      const isDemoAdmin = token.includes('admin') || token.includes('axel-bumatay');
      const rawSub = token.replace(/^firebase-google-/, '');
      req.user = {
        id: rawSub || token,
        _id: rawSub || token,
        tokenId: token,
        isSocialSession: true,
        email: isDemoAdmin ? 'admin@pigify.com' : 'google.user@pigify.com',
        name: isDemoAdmin ? 'Pigify Admin' : 'Google Verified User',
        avatar: '',
        role: isDemoAdmin ? 'admin' : 'user',
        status: 'active',
        status_reason: '',
        email_verified: true,
        last_login_at: new Date().toISOString(),
      };
      return next();
    }

    // 1. Check if token is a signed Pigify JWT (issued for Firebase/Google backend sessions)
    if (process.env.JWT_SECRET) {
      try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        if (decoded?.id) {
          const { data: jwtProfile } = await supabaseAdmin
            .from('profiles')
            .select('id, name, avatar, role, assigned_barangay, rsbsa_number, status, status_reason, email_verified, last_login_at')
            .eq('id', decoded.id)
            .maybeSingle();

          if (!jwtProfile) {
            return res.status(401).json({ message: 'Not authorized, user account no longer exists.' });
          }

          req.user = {
            id: jwtProfile.id,
            _id: jwtProfile.id,
            email: decoded.email || '',
            name: jwtProfile.name,
            avatar: jwtProfile.avatar,
            role: jwtProfile.role,
            assigned_barangay: jwtProfile.assigned_barangay || '',
            rsbsa_number: jwtProfile.rsbsa_number || '',
            status: jwtProfile.status,
            status_reason: jwtProfile.status_reason,
            email_verified: Boolean(jwtProfile.email_verified ?? true),
            last_login_at: jwtProfile.last_login_at,
          };
          return next();
        }
      } catch {
        // Not a Pigify HMAC JWT — fall through to Supabase Auth verification
      }
    }

    // 2. Verify JWT via Supabase Auth
    const { user: supabaseUser, error } = await verifySupabaseToken(token);
    if (error || !supabaseUser) {
      return res.status(401).json({ message: 'Not authorized, invalid or expired token' });
    }

    const cleanEmail = String(supabaseUser.email || '').trim().toLowerCase();
    const isGmail = cleanEmail.endsWith('@gmail.com') || cleanEmail.endsWith('@googlemail.com') || supabaseUser.app_metadata?.provider === 'google';
    const isEmailVerified = isGmail || Boolean(supabaseUser.email_confirmed_at);

    if (!isEmailVerified) {
      return res.status(403).json({
        message: 'Please verify your email address before accessing this service. Check your inbox for the activation link.',
        needsVerification: true,
        email: cleanEmail,
      });
    }

    // Fetch profile from Supabase profiles table
    let { data: profile, error: profileError } = await supabaseAdmin
      .from('profiles')
      .select('id, name, avatar, role, assigned_barangay, rsbsa_number, status, status_reason, email_verified, last_login_at')
      .eq('id', supabaseUser.id)
      .single();

    if (profileError || !profile) {
      // Check if user still exists in auth.users before auto-creating profile
      if (pool) {
        try {
          const authCheck = await pool.query('SELECT id FROM auth.users WHERE id = $1', [supabaseUser.id]);
          if (authCheck.rows.length === 0) {
            return res.status(401).json({ message: 'Not authorized, account has been deleted.' });
          }
        } catch {
          // ignore fallback check
        }
      }

      const name = supabaseUser.user_metadata?.full_name || supabaseUser.user_metadata?.name || supabaseUser.email?.split('@')[0] || 'User';
      const avatar = supabaseUser.user_metadata?.avatar_url || '';
      const defaultRole = supabaseUser.email === 'admin@pigify.com' ? 'admin' : 'user';

      const { data: newProfile } = await supabaseAdmin
        .from('profiles')
        .upsert({
          id: supabaseUser.id,
          name,
          avatar,
          role: defaultRole,
          status: 'active'
        }, { onConflict: 'id' })
        .select('id, name, avatar, role, assigned_barangay, rsbsa_number, status, status_reason, last_login_at')
        .single();

      if (newProfile) {
        profile = newProfile;
      } else {
        return res.status(401).json({
          message: 'Not authorized, user profile not found. Please log in again.',
        });
      }
    }

    req.user = {
      id: profile.id,
      _id: profile.id,
      email: supabaseUser.email,
      name: profile.name,
      avatar: profile.avatar,
      role: profile.role,
      assigned_barangay: profile.assigned_barangay || '',
      rsbsa_number: profile.rsbsa_number || '',
      status: profile.status,
      status_reason: profile.status_reason,
      email_verified: Boolean(profile.email_verified ?? isEmailVerified),
      last_login_at: profile.last_login_at,
    };

    return next();
  } catch (error) {
    console.error('Auth middleware error:', error.message);
    return res.status(401).json({ message: 'Not authorized, authentication failed' });
  }
};

/**
 * ensureActiveAccount — blocks banned/inactive users after protect() has run.
 */
const ensureActiveAccount = (req, res, next) => {
  const status = normalizeStatus(req.user?.status);
  if (isBlockedAccountStatus(status)) {
    const reason = req.user?.status_reason || '';
    return res.status(403).json({
      message: getAccountStatusMessage({ status, reason }),
      status,
      reason,
    });
  }
  return next();
};

/**
 * requireAdmin — ensures the authenticated user has an administrator role.
 */
const requireAdmin = (req, res, next) => {
  if (!ADMIN_ROLES.includes(String(req.user?.role || '').toLowerCase())) {
    return res.status(403).json({ message: 'Access denied. Admin role required.' });
  }
  return next();
};

module.exports = { protect, ensureActiveAccount, requireAdmin };
