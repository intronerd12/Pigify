const { supabaseAdmin } = require('../config/supabase');
const { cloudinary } = require('../config/cloudinary');
const fs = require('fs');
const { pool } = require('../config/postgres');
const { normalizeStatus } = require('../utils/accountStatus');

const ALLOWED_USER_ROLES = [
  'admin',
  'user',
  'veterinarian',
  'moderator',
  'viewer',
  'farm_owner',
  'barangay_official',
  'city_vet_admin',
];
const ADMIN_ROLES = ['admin', 'city_vet_admin'];

// @desc    Get all users (registered in Supabase auth + profiles table)
// @route   GET /api/users
// @access  Private/Admin
const getUsers = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, parseInt(req.query.limit, 10) || 10);
    const search = (req.query.search || '').trim();
    const roleFilter = String(req.query.role || 'all').trim().toLowerCase();
    const statusFilter = String(req.query.status || 'all').trim().toLowerCase();
    const offset = (page - 1) * limit;

    // Direct Postgres pool query ensures 100% of registered auth.users are fetched
    if (pool) {
      try {
        // 1. Auto-sync any users in auth.users that don't have a profile yet
        await pool.query(`
          INSERT INTO public.profiles (id, name, avatar, role, status)
          SELECT 
            u.id, 
            COALESCE(u.raw_user_meta_data->>'full_name', split_part(u.email, '@', 1), 'Backyard Raiser'),
            COALESCE(u.raw_user_meta_data->>'avatar_url', ''),
            CASE WHEN u.email = 'admin@pigify.com' THEN 'admin' ELSE 'user' END,
            'active'
          FROM auth.users u
          LEFT JOIN public.profiles p ON u.id = p.id
          WHERE p.id IS NULL
          ON CONFLICT (id) DO NOTHING;
        `);

        const filterWhere = `
          WHERE ($1::text IS NULL OR $1 = '' OR p.name ILIKE '%' || $1 || '%' OR u.email ILIKE '%' || $1 || '%' OR u.id::text ILIKE '%' || $1 || '%')
            AND ($2::text = 'all' OR LOWER(COALESCE(p.role, 'user')) = $2)
            AND ($3::text = 'all' OR LOWER(COALESCE(p.status, 'active')) = $3)
        `;

        // 2. Count total users matching filters
        const countRes = await pool.query(
          `
          SELECT COUNT(*)
          FROM auth.users u
          LEFT JOIN public.profiles p ON u.id = p.id
          ${filterWhere}
        `,
          [search, roleFilter, statusFilter]
        );

        const totalUsers = parseInt(countRes.rows[0]?.count || 0, 10);

        // 3. Fetch paginated users + role counts summary across directory
        const [rowsRes, summaryRes] = await Promise.all([
          pool.query(
            `
            SELECT 
              u.id,
              u.email,
              COALESCE(p.name, u.raw_user_meta_data->>'full_name', split_part(u.email, '@', 1), 'Backyard Raiser') AS name,
              COALESCE(p.avatar, u.raw_user_meta_data->>'avatar_url', '') AS avatar,
              COALESCE(p.role, 'user') AS role,
              COALESCE(p.assigned_barangay, '') AS assigned_barangay,
              COALESCE(p.rsbsa_number, '') AS rsbsa_number,
              COALESCE(p.status, 'active') AS status,
              COALESCE(p.status_reason, '') AS status_reason,
              COALESCE(p.last_login_at, u.last_sign_in_at) AS last_login_at,
              COALESCE(p.created_at, u.created_at) AS created_at
            FROM auth.users u
            LEFT JOIN public.profiles p ON u.id = p.id
            ${filterWhere}
            ORDER BY COALESCE(p.created_at, u.created_at) DESC
            LIMIT $4 OFFSET $5
          `,
            [search, roleFilter, statusFilter, limit, offset]
          ),
          pool.query(`
            SELECT
              COUNT(*)::int AS total_all,
              COUNT(*) FILTER (WHERE LOWER(COALESCE(p.status, 'active')) = 'active')::int AS active_count,
              COUNT(*) FILTER (WHERE LOWER(COALESCE(p.status, 'active')) IN ('inactive', 'banned'))::int AS blocked_count,
              COUNT(*) FILTER (WHERE LOWER(COALESCE(p.role, 'user')) IN ('admin', 'city_vet_admin'))::int AS admin_count
            FROM auth.users u
            LEFT JOIN public.profiles p ON u.id = p.id
          `),
        ]);

        const users = rowsRes.rows.map((p) => ({
          _id: p.id,
          id: p.id,
          name: p.name,
          email: p.email || '',
          avatar: p.avatar,
          role: p.role,
          assigned_barangay: p.assigned_barangay || '',
          rsbsa_number: p.rsbsa_number || '',
          status: p.status,
          status_reason: p.status_reason,
          last_login_at: p.last_login_at,
          createdAt: p.created_at,
        }));

        const s = summaryRes.rows[0] || {};
        return res.json({
          users,
          totalPages: Math.ceil(totalUsers / limit) || 1,
          currentPage: page,
          totalUsers,
          summary: {
            total: s.total_all ?? totalUsers,
            active: s.active_count ?? 0,
            blocked: s.blocked_count ?? 0,
            admins: s.admin_count ?? 0,
          },
        });
      } catch (poolErr) {
        console.error('Postgres pool query error, falling back to Supabase PostgREST:', poolErr);
      }
    }

    // Fallback using Supabase Admin Auth API + PostgREST (works even without direct Postgres TCP pool)
    const [{ data: profiles, error }, authListRes] = await Promise.all([
      supabaseAdmin
        .from('profiles')
        .select('id, name, avatar, role, assigned_barangay, rsbsa_number, status, status_reason, last_login_at, created_at')
        .order('created_at', { ascending: false }),
      supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 }).catch(() => ({ data: { users: [] } })),
    ]);

    if (error) {
      console.error('Get Users Error:', error);
      return res.status(500).json({ message: 'Failed to fetch users' });
    }

    const authEmailMap = new Map();
    const authUserMap = new Map();
    for (const au of authListRes?.data?.users || []) {
      authEmailMap.set(au.id, au.email || '');
      authUserMap.set(au.id, au);
    }

    const allMerged = (profiles || []).map((p) => ({
      _id: p.id,
      id: p.id,
      name: p.name || authUserMap.get(p.id)?.user_metadata?.full_name || 'Backyard Raiser',
      email: authEmailMap.get(p.id) || '',
      avatar: p.avatar,
      role: p.role || 'user',
      assigned_barangay: p.assigned_barangay || '',
      rsbsa_number: p.rsbsa_number || '',
      status: p.status || 'active',
      status_reason: p.status_reason || '',
      last_login_at: p.last_login_at || authUserMap.get(p.id)?.last_sign_in_at || null,
      createdAt: p.created_at,
    }));

    const searchLower = search.toLowerCase();
    const filtered = allMerged.filter((u) => {
      const matchSearch =
        !searchLower ||
        String(u.name || '').toLowerCase().includes(searchLower) ||
        String(u.email || '').toLowerCase().includes(searchLower) ||
        String(u.id || '').toLowerCase().includes(searchLower);
      const matchRole = roleFilter === 'all' || String(u.role || 'user').toLowerCase() === roleFilter;
      const matchStatus = statusFilter === 'all' || String(u.status || 'active').toLowerCase() === statusFilter;
      return matchSearch && matchRole && matchStatus;
    });

    const pagedUsers = filtered.slice(offset, offset + limit);

    return res.json({
      users: pagedUsers,
      totalPages: Math.ceil(filtered.length / limit) || 1,
      currentPage: page,
      totalUsers: filtered.length,
      summary: {
        total: allMerged.length,
        active: allMerged.filter((u) => String(u.status || 'active').toLowerCase() === 'active').length,
        blocked: allMerged.filter((u) => ['inactive', 'banned'].includes(String(u.status || '').toLowerCase())).length,
        admins: allMerged.filter((u) => ADMIN_ROLES.includes(String(u.role || '').toLowerCase())).length,
      },
    });
  } catch (err) {
    console.error('Get Users Error:', err);
    return res.status(500).json({ message: 'Failed to fetch users' });
  }
};

const isUuid = (v) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    String(v || '').trim()
  );

// @desc    Update user (role, status, status_reason, name, avatar, assigned_barangay)
// @route   PUT /api/users/:id
// @access  Private/AdminOrSelf
const updateUser = async (req, res) => {
  try {
    let { id } = req.params;
    const isAdmin = ADMIN_ROLES.includes(String(req.user?.role || '').toLowerCase());
    const has = (key) => Object.prototype.hasOwnProperty.call(req.body, key);
    const updates = {};

    if (has('name')) updates.name = String(req.body.name || '').trim();
    if (has('avatar')) updates.avatar = req.body.avatar;

    // Resolve non-UUID social IDs by email if possible
    if (!isUuid(id) && pool && (req.body?.email || req.user?.email)) {
      try {
        const lookupEmail = String(req.body?.email || req.user?.email || '').trim().toLowerCase();
        const uLookup = await pool.query(
          'SELECT id FROM auth.users WHERE LOWER(email) = $1 LIMIT 1',
          [lookupEmail]
        );
        if (uLookup.rows[0]?.id) {
          id = uLookup.rows[0].id;
        }
      } catch {
        // ignore email lookup fallback error
      }
    }

    if (!isUuid(id)) {
      return res.json({
        _id: id,
        id,
        name: updates.name || req.body?.name || req.user?.name || 'Swine Operator',
        email: req.body?.email || req.user?.email || '',
        avatar: updates.avatar ?? req.body?.avatar ?? req.user?.avatar ?? '',
        farmName: req.body?.farmName,
        role: req.user?.role || 'user',
        status: 'active',
      });
    }

    // Best-effort sync of missing profile row when Postgres TCP pool is available
    if (pool) {
      try {
        await pool.query(
          `
          INSERT INTO public.profiles (id, name, avatar, role, status)
          SELECT
            u.id,
            COALESCE(u.raw_user_meta_data->>'full_name', split_part(u.email, '@', 1), 'Backyard Raiser'),
            COALESCE(u.raw_user_meta_data->>'avatar_url', ''),
            CASE WHEN u.email = 'admin@pigify.com' THEN 'admin' ELSE 'user' END,
            'active'
          FROM auth.users u
          WHERE u.id = $1
          ON CONFLICT (id) DO NOTHING
        `,
          [id]
        );
      } catch {
        // Fall through to Supabase Admin REST lookup below
      }
    }

    // Fetch current profile (and auto-seed from Supabase Auth Admin API if missing)
    let { data: currentProfile, error: fetchError } = await supabaseAdmin
      .from('profiles')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (!currentProfile) {
      try {
        const { data: authData } = await supabaseAdmin.auth.admin.getUserById(id);
        if (authData?.user?.id) {
          const au = authData.user;
          const defaultRole = String(au.email || '').toLowerCase() === 'admin@pigify.com' ? 'admin' : 'user';
          const { data: seeded } = await supabaseAdmin
            .from('profiles')
            .upsert(
              {
                id: au.id,
                name: au.user_metadata?.full_name || au.email?.split('@')[0] || 'Backyard Raiser',
                avatar: au.user_metadata?.avatar_url || '',
                role: defaultRole,
                status: 'active',
              },
              { onConflict: 'id' }
            )
            .select('*')
            .maybeSingle();
          if (seeded) currentProfile = seeded;
        }
      } catch {
        // Ignore admin lookup failure
      }
    }

    if (fetchError || !currentProfile) {
      return res.status(404).json({ message: 'Operator profile not found in Supabase.' });
    }

    if (isAdmin) {
      if (has('role')) {
        const nextRole = String(req.body.role || '').trim().toLowerCase();
        if (!ALLOWED_USER_ROLES.includes(nextRole)) {
          return res.status(400).json({
            message: `Invalid role "${nextRole}". Allowed roles: ${ALLOWED_USER_ROLES.join(', ')}`,
          });
        }

        // Guard against admin removing their own active admin privilege accidentally
        if (String(req.user?.id || '') === String(id) && !ADMIN_ROLES.includes(nextRole)) {
          return res.status(400).json({
            message: 'You cannot demote your own active administrator account.',
          });
        }
        updates.role = nextRole;
      }

      if (has('assigned_barangay')) {
        updates.assigned_barangay = String(req.body.assigned_barangay || '').trim();
      }
      if (has('rsbsa_number')) {
        updates.rsbsa_number = String(req.body.rsbsa_number || '').trim();
      }

      if (has('status')) {
        const nextStatus = normalizeStatus(req.body.status);
        if (String(req.user?.id || '') === String(id) && nextStatus !== 'active') {
          return res.status(400).json({
            message: 'You cannot deactivate or suspend your own active administrator account.',
          });
        }
        updates.status = nextStatus;

        if (nextStatus === 'active') {
          updates.status_reason = '';
        } else {
          const defaultReason =
            nextStatus === 'banned' ? 'Suspended by administrator' : 'Deactivated by administrator';
          const reason =
            String(req.body.status_reason || '').trim() || currentProfile.status_reason || defaultReason;
          updates.status_reason = reason;
        }
      } else if (has('status_reason')) {
        updates.status_reason = String(req.body.status_reason || '').trim();
      }
    }

    if (Object.keys(updates).length === 0) {
      return res.json({
        _id: currentProfile.id,
        id: currentProfile.id,
        name: currentProfile.name,
        email: req.body?.email || '',
        avatar: currentProfile.avatar,
        role: currentProfile.role,
        assigned_barangay: currentProfile.assigned_barangay || '',
        rsbsa_number: currentProfile.rsbsa_number || '',
        status: currentProfile.status,
        status_reason: currentProfile.status_reason,
        last_login_at: currentProfile.last_login_at,
      });
    }

    // Update via Supabase Admin PostgREST (authoritative DB mutation with constraint errors surfaced)
    const { data: updatedProfile, error: updateError } = await supabaseAdmin
      .from('profiles')
      .update(updates)
      .eq('id', id)
      .select('id, name, avatar, role, assigned_barangay, rsbsa_number, status, status_reason, last_login_at')
      .single();

    if (updateError || !updatedProfile) {
      console.error('Update User Error:', updateError);
      return res.status(500).json({
        message: updateError?.message || 'Failed to update user in Supabase.',
      });
    }

    // Sync Supabase Auth metadata role best-effort when role changes
    if (updates.role) {
      try {
        await supabaseAdmin.auth.admin.updateUserById(id, {
          app_metadata: { role: updates.role },
        });
      } catch {
        // Non-fatal metadata sync
      }
    }

    // Also update full_name in auth user_metadata if name changed
    if (has('name') && pool) {
      try {
        await pool.query(
          `UPDATE auth.users SET raw_user_meta_data = jsonb_set(COALESCE(raw_user_meta_data, '{}'::jsonb), '{full_name}', to_jsonb($1::text)) WHERE id = $2`,
          [req.body.name, id]
        );
      } catch {
        // Non-fatal metadata sync
      }
    }

    // Fetch user email (Postgres pool or Supabase Auth Admin fallback)
    let email = '';
    if (pool) {
      try {
        const uRes = await pool.query('SELECT email FROM auth.users WHERE id = $1', [id]);
        email = uRes.rows[0]?.email || '';
      } catch {
        // ignore lookup failure
      }
    }
    if (!email) {
      try {
        const { data: authData } = await supabaseAdmin.auth.admin.getUserById(id);
        email = authData?.user?.email || '';
      } catch {
        // ignore admin lookup failure
      }
    }

    return res.json({
      _id: updatedProfile.id,
      id: updatedProfile.id,
      name: updatedProfile.name,
      email,
      avatar: updatedProfile.avatar,
      role: updatedProfile.role,
      assigned_barangay: updatedProfile.assigned_barangay || '',
      rsbsa_number: updatedProfile.rsbsa_number || '',
      status: updatedProfile.status,
      status_reason: updatedProfile.status_reason,
      last_login_at: updatedProfile.last_login_at,
    });
  } catch (err) {
    console.error('Update User Error:', err);
    return res.status(500).json({ message: 'Failed to update user: ' + (err?.message || 'Server error') });
  }
};

// @desc    Upload user avatar
// @route   POST /api/users/:id/avatar
// @access  Private
const uploadAvatar = async (req, res) => {
  try {
    const rawBase64 = req.body?.imageBase64 || req.body?.avatarBase64 || req.body?.avatar;
    const uploadSource = req.file?.path || (typeof rawBase64 === 'string' && rawBase64.trim() ? rawBase64.trim() : null);

    if (!uploadSource) {
      return res.status(400).json({ message: 'Please upload a file' });
    }

    const { id } = req.params;

    // Upload to Cloudinary
    const result = await cloudinary.uploader.upload(uploadSource, {
      folder: 'pigify/avatars',
      width: 300,
      crop: 'scale',
    });

    // Remove local file
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }

    if (!isUuid(id)) {
      return res.json({
        _id: id,
        id,
        name: req.user?.name || 'Swine Operator',
        email: req.user?.email || '',
        avatar: result.secure_url,
        role: req.user?.role || 'user',
        status: 'active',
      });
    }

    // Direct Postgres pool update for consistency
    if (pool) {
      try {
        await pool.query('UPDATE public.profiles SET avatar = $1 WHERE id = $2', [result.secure_url, id]);
      } catch (poolErr) {
        console.error('Postgres pool avatar update error:', poolErr);
      }
    }

    // Update avatar in profile
    const { data: updatedProfile, error: updateError } = await supabaseAdmin
      .from('profiles')
      .update({ avatar: result.secure_url })
      .eq('id', id)
      .select('id, name, avatar, role, status')
      .single();

    if (updateError || !updatedProfile) {
      return res.json({
        _id: id,
        id,
        name: req.user?.name || 'Swine Operator',
        email: req.user?.email || '',
        avatar: result.secure_url,
        role: req.user?.role || 'user',
        status: 'active',
      });
    }

    return res.json({
      _id: updatedProfile.id,
      name: updatedProfile.name,
      email: '',
      avatar: updatedProfile.avatar,
      role: updatedProfile.role,
      status: updatedProfile.status,
    });
  } catch (err) {
    console.error('Upload Avatar Error:', err);
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    return res.status(500).json({ message: 'Failed to upload avatar' });
  }
};

// @desc    Delete user or admin
// @route   DELETE /api/users/:id
// @access  Private/Admin
const deleteUser = async (req, res) => {
  try {
    const id = String(req.params.id || '').trim();

    if (!isUuid(id)) {
      return res.status(400).json({ message: 'Invalid user ID format.' });
    }

    // Prevent admin from accidentally deleting their own logged-in account
    if (req.user && (String(req.user.id) === id || String(req.user._id) === id)) {
      return res.status(400).json({
        message: 'You cannot delete your own active administrator account. Ask another administrator or use a different account.',
      });
    }

    // Verify user exists via Postgres TCP pool or Supabase Admin REST/Auth fallback
    let existsInDb = false;
    let poolOperational = false;
    if (pool) {
      try {
        const checkRes = await pool.query(
          'SELECT (EXISTS(SELECT 1 FROM auth.users WHERE id = $1) OR EXISTS(SELECT 1 FROM public.profiles WHERE id = $1)) AS exists_flag',
          [id]
        );
        existsInDb = Boolean(checkRes.rows[0]?.exists_flag);
        poolOperational = true;
      } catch {
        poolOperational = false;
      }
    }

    if (!poolOperational) {
      const [{ data: prof }, authCheck] = await Promise.all([
        supabaseAdmin.from('profiles').select('id').eq('id', id).maybeSingle(),
        supabaseAdmin.auth.admin.getUserById(id).catch(() => ({ data: { user: null } })),
      ]);
      existsInDb = Boolean(prof?.id || authCheck?.data?.user?.id);
    }

    if (!existsInDb) {
      return res.status(404).json({ message: 'User account not found in database.' });
    }

    // 1. Delete via Supabase Admin Auth API first (clears auth sessions, identities, tokens)
    let authApiError = null;
    try {
      const { error: adminDelErr } = await supabaseAdmin.auth.admin.deleteUser(id);
      if (adminDelErr && !String(adminDelErr.message || '').toLowerCase().includes('not found')) {
        authApiError = adminDelErr.message;
      }
    } catch (err) {
      authApiError = err?.message || 'Supabase Admin API delete notice';
    }

    // 2. Delete profile row cleanly via PostgREST + Postgres verification when available
    const { error: profDelErr } = await supabaseAdmin.from('profiles').delete().eq('id', id);

    if (poolOperational && pool) {
      try {
        await pool.query('DELETE FROM public.profiles WHERE id = $1', [id]);
        await pool.query('DELETE FROM auth.users WHERE id = $1', [id]);

        const verifyRes = await pool.query(
          'SELECT (EXISTS(SELECT 1 FROM auth.users WHERE id = $1) OR EXISTS(SELECT 1 FROM public.profiles WHERE id = $1)) AS still_exists',
          [id]
        );
        if (verifyRes.rows[0]?.still_exists) {
          return res.status(500).json({
            message: authApiError || 'Failed to remove user record from PostgreSQL database.',
          });
        }
      } catch (poolErr) {
        if (profDelErr || authApiError) {
          return res.status(500).json({
            message: authApiError || profDelErr?.message || poolErr?.message || 'Failed to delete user record.',
          });
        }
      }
    } else {
      const [{ data: remainingProf }, remainingAuth] = await Promise.all([
        supabaseAdmin.from('profiles').select('id').eq('id', id).maybeSingle(),
        supabaseAdmin.auth.admin.getUserById(id).catch(() => ({ data: { user: null } })),
      ]);
      if (profDelErr || authApiError || remainingProf?.id || remainingAuth?.data?.user?.id) {
        return res.status(500).json({
          message: authApiError || profDelErr?.message || 'Failed to permanently remove user account from Supabase.',
        });
      }
    }

    return res.json({
      success: true,
      message: 'User account permanently deleted from Supabase Auth and Pigify database.',
      id,
    });
  } catch (err) {
    console.error('Delete User Error:', err);
    return res.status(500).json({ message: 'Failed to delete user: ' + (err?.message || 'Database error') });
  }
};

module.exports = { getUsers, updateUser, uploadAvatar, deleteUser };
