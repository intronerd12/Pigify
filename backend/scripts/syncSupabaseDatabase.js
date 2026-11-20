/**
 * Applies supabase_migration.sql to PostgreSQL (via DATABASE_URL) and syncs
 * all farm owners, pig inventories, barangay checkpoints, and dataset annotations to Supabase.
 */
const fs = require('fs');
const path = require('path');

require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const { pool } = require('../config/postgres');
const surveillanceStore = require('../services/surveillanceStore');

async function main() {
  if (!pool) {
    throw new Error('DATABASE_URL is not configured in backend/.env');
  }

  const sqlPath = path.join(__dirname, 'supabase_migration.sql');
  const migrationSql = fs.readFileSync(sqlPath, 'utf8');

  console.log('1. Applying schema migration to Supabase Postgres...');
  await pool.query(migrationSql);
  console.log('   Migration SQL executed cleanly.');

  console.log('2. Syncing Pigify surveillance datasets to Supabase tables...');
  const syncResult = await surveillanceStore.syncAllToSupabase();
  console.log('   Sync summary:', JSON.stringify(syncResult));

  console.log('3. Verifying Supabase PostgreSQL table row counts...');
  const tables = [
    'profiles',
    'scans',
    'community_posts',
    'farm_owners',
    'pig_inventories',
    'barangay_checkpoints',
    'dataset_annotations',
  ];

  const counts = {};
  for (const tbl of tables) {
    const { rows } = await pool.query(`SELECT COUNT(*)::int AS cnt FROM public.${tbl}`);
    counts[tbl] = rows[0]?.cnt ?? 0;
  }

  console.log('   Live Supabase Row Counts:', JSON.stringify(counts));
  await pool.end();
}

main().catch(async (err) => {
  console.error('Supabase sync failed:', err?.message || err);
  if (pool) {
    try {
      await pool.end();
    } catch {
      // ignore pool close failure
    }
  }
  process.exit(1);
});
