import { DatabaseSync } from 'node:sqlite';
import { randomUUID, scryptSync, randomBytes } from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import { coordsFor, distanceKm, radiusBox } from '@/lib/utils/geo';
import { SAMPLE_PHOTOS, EXTRA_PROPERTIES, EXTRA_PROPERTIES_V3, type SampleProperty } from '@/lib/sample-data';
import { AD_SHOWN_DAYS } from '@/lib/utils/ads';
import { estimateAdStart, type AdQueueEstimate } from '@/lib/utils/ad-queue';
import { clearOpsCache } from '@/lib/ops/cache';

export const DATA_DIR = process.env.DATA_DIR || path.join(process.cwd(), '.data');
const DB_FILE = path.join(DATA_DIR, 'addis-balebet.db');

type Row = Record<string, any>;

export type DbProperty = Record<string, any> & {
  id: string;
  title: string;
  price: number;
  status: string;
  listing_type: string;
  property_type: string;
  images: string[];
  features: string[];
  featured: boolean;
};

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function open(): DatabaseSync {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  const db = new DatabaseSync(DB_FILE);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  return db;
}

const globalForDb = globalThis as unknown as { __abdDb?: DatabaseSync; __abdProxy?: DatabaseSync };

type SlowSample = { sql: string; ms: number; at: string };
const globalForMetrics = globalThis as unknown as {
  __abdQueryStats?: { total: number; slow: number; maxMs: number; samples: SlowSample[] };
};

function queryStats() {
  if (!globalForMetrics.__abdQueryStats) {
    globalForMetrics.__abdQueryStats = { total: 0, slow: 0, maxMs: 0, samples: [] };
  }
  return globalForMetrics.__abdQueryStats;
}

/** Time one query. Only the SQL shape is kept, never the bound values. */
function recordQuery(sql: string, ms: number) {
  const stats = queryStats();
  stats.total += 1;
  if (ms > stats.maxMs) stats.maxMs = ms;
  if (ms >= 25) {
    stats.slow += 1;
    stats.samples.unshift({
      sql: String(sql).replace(/\s+/g, ' ').trim().slice(0, 160),
      ms: Math.round(ms * 10) / 10,
      at: new Date().toISOString(),
    });
    if (stats.samples.length > 20) stats.samples.length = 20;
  }
}

/** Read-only summary of query timings for the database diagnostics panel. */
export function getQueryStats() {
  const s = queryStats();
  return { total: s.total, slow: s.slow, maxMs: Math.round(s.maxMs * 10) / 10, samples: s.samples };
}

function wrapStatement<T extends object>(stmt: T, sql: string): T {
  return new Proxy(stmt, {
    get(target, prop) {
      const value = Reflect.get(target, prop, target);
      if (typeof value === 'function') {
        if (prop === 'all' || prop === 'get' || prop === 'run' || prop === 'iterate' || prop === 'values') {
          return (...args: unknown[]) => {
            const start = performance.now();
            try {
              return (value as (...a: unknown[]) => unknown).apply(target, args);
            } finally {
              recordQuery(sql, performance.now() - start);
            }
          };
        }
        return value.bind(target);
      }
      return value;
    },
  });
}

function wrapDb(db: DatabaseSync): DatabaseSync {
  return new Proxy(db, {
    get(target, prop) {
      const value = Reflect.get(target, prop, target);
      if (prop === 'prepare' && typeof value === 'function') {
        return (sql: string) => wrapStatement((value as (s: string) => object).call(target, sql), sql);
      }
      if (prop === 'exec' && typeof value === 'function') {
        return (sql: string) => {
          const start = performance.now();
          try {
            return (value as (s: string) => unknown).call(target, sql);
          } finally {
            recordQuery(sql, performance.now() - start);
          }
        };
      }
      if (typeof value === 'function') return value.bind(target);
      return value;
    },
  }) as DatabaseSync;
}

export function getDb(): DatabaseSync {
  if (!globalForDb.__abdDb) {
    globalForDb.__abdDb = open();
    migrate(globalForDb.__abdDb);
  }
  if (!globalForDb.__abdProxy) {
    globalForDb.__abdProxy = wrapDb(globalForDb.__abdDb);
  }
  return globalForDb.__abdProxy;
}

function migrate(db: DatabaseSync) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      full_name TEXT NOT NULL,
      phone TEXT,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user',
      email_verified INTEGER NOT NULL DEFAULT 1,
      phone_verified INTEGER NOT NULL DEFAULT 1,
      agency TEXT,
      license_number TEXT,
      bio TEXT,
      avatar_url TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS properties (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      property_type TEXT NOT NULL,
      listing_type TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      price REAL NOT NULL,
      bedrooms INTEGER DEFAULT 0,
      bathrooms INTEGER DEFAULT 0,
      area_sqm REAL DEFAULT 0,
      address TEXT,
      sub_city TEXT,
      city TEXT DEFAULT 'Addis Ababa',
      latitude REAL,
      longitude REAL,
      features TEXT DEFAULT '[]',
      images TEXT DEFAULT '[]',
      tour_url TEXT,
      tour_rooms TEXT DEFAULT '[]',
      owner_id TEXT NOT NULL,
      agent_id TEXT,
      featured INTEGER DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS property_views (
      id TEXT PRIMARY KEY,
      property_id TEXT NOT NULL,
      viewer_id TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS inquiries (
      id TEXT PRIMARY KEY,
      property_id TEXT NOT NULL,
      agent_id TEXT,
      buyer_id TEXT,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT,
      message TEXT NOT NULL,
      kind TEXT NOT NULL DEFAULT 'contact',
      preferred_date TEXT,
      status TEXT NOT NULL DEFAULT 'new',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      inquiry_id TEXT NOT NULL,
      sender_id TEXT NOT NULL,
      body TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS forum_topics (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'general',
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      pinned INTEGER DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS forum_posts (
      id TEXT PRIMARY KEY,
      topic_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      body TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ads (
      id TEXT PRIMARY KEY,
      advertiser TEXT NOT NULL,
      title TEXT NOT NULL,
      body TEXT,
      image_url TEXT,
      link_url TEXT,
      slot TEXT NOT NULL DEFAULT 'sidebar',
      ad_type TEXT NOT NULL DEFAULT 'banner',
      price REAL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'pending',
      starts_at TEXT NOT NULL DEFAULT (datetime('now')),
      ends_at TEXT,
      shown_days INTEGER NOT NULL DEFAULT 0,
      days_shown INTEGER NOT NULL DEFAULT 0,
      last_shown_on TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS plans (
      code TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      price REAL NOT NULL,
      description TEXT,
      features TEXT DEFAULT '[]'
    );

    CREATE TABLE IF NOT EXISTS subscriptions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      plan_code TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      started_at TEXT NOT NULL DEFAULT (datetime('now')),
      current_period_end TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS payments (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      amount REAL NOT NULL,
      provider TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'completed',
      ref TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS saved_properties (
      user_id TEXT NOT NULL,
      property_id TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, property_id)
    );

    CREATE TABLE IF NOT EXISTS saved_searches (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      name TEXT NOT NULL,
      filters TEXT NOT NULL DEFAULT '{}',
      alerts_on INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      last_alert_at TEXT
    );

    CREATE TABLE IF NOT EXISTS alert_messages (
      id TEXT PRIMARY KEY,
      saved_search_id TEXT NOT NULL,
      property_id TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      emailed_at TEXT,
      UNIQUE (saved_search_id, property_id)
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      subject TEXT NOT NULL,
      body TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS email_codes (
      email TEXT PRIMARY KEY,
      code_hash TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      sent_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS phone_codes (
      phone TEXT PRIMARY KEY,
      code_hash TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      sent_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS agent_reviews (
      id TEXT PRIMARY KEY,
      agent_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      rating INTEGER NOT NULL,
      body TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (agent_id, user_id)
    );

    -- One log table for the admin logs box: kind 'system' = CRUD activity, kind 'server' = server events.
    CREATE TABLE IF NOT EXISTS activity_logs (
      id TEXT PRIMARY KEY,
      kind TEXT NOT NULL DEFAULT 'system',
      level TEXT NOT NULL DEFAULT 'info',
      actor_id TEXT,
      actor_name TEXT,
      actor_role TEXT,
      action TEXT NOT NULL,
      entity TEXT,
      entity_id TEXT,
      summary TEXT NOT NULL,
      detail TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_activity_logs_kind_created ON activity_logs (kind, created_at);
    CREATE INDEX IF NOT EXISTS idx_activity_logs_level_created ON activity_logs (level, created_at);
    CREATE INDEX IF NOT EXISTS idx_activity_logs_created ON activity_logs (created_at);

    -- Small key/value store for maintenance mode, feature flags and log retention.
    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY,
      value TEXT,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- Signed-in sessions, so admins can see active sessions and force a logout.
    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      last_seen TEXT NOT NULL DEFAULT (datetime('now')),
      expires_at TEXT NOT NULL,
      revoked INTEGER NOT NULL DEFAULT 0,
      ip TEXT,
      user_agent TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions (user_id);
    CREATE INDEX IF NOT EXISTS idx_sessions_last_seen ON sessions (last_seen);

    -- Background jobs: outgoing emails, ad scheduling and other server work.
    CREATE TABLE IF NOT EXISTS jobs (
      id TEXT PRIMARY KEY,
      kind TEXT NOT NULL DEFAULT 'email',
      title TEXT NOT NULL,
      payload TEXT,
      status TEXT NOT NULL DEFAULT 'pending',
      attempts INTEGER NOT NULL DEFAULT 0,
      error TEXT,
      result TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      started_at TEXT,
      finished_at TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_jobs_status_created ON jobs (status, created_at);

    -- Database backups kept on the data disk.
    CREATE TABLE IF NOT EXISTS backups (
      id TEXT PRIMARY KEY,
      filename TEXT NOT NULL,
      size_bytes INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'completed',
      kind TEXT NOT NULL DEFAULT 'manual',
      note TEXT,
      error TEXT,
      created_by TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- Email domains blocked by an admin. No new sign-up, login or email change can use them.
    CREATE TABLE IF NOT EXISTS email_domain_bans (
      id TEXT PRIMARY KEY,
      domain TEXT NOT NULL UNIQUE,
      reason TEXT,
      created_by TEXT,
      created_by_name TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_domain_bans_domain ON email_domain_bans (domain);
  `);

  // Added for Chapa payments: plan bought and the provider reference after verification.
  const paymentCols = (db.prepare('PRAGMA table_info(payments)').all() as Row[]).map((c) => String(c.name));
  if (!paymentCols.includes('plan_code')) db.exec('ALTER TABLE payments ADD COLUMN plan_code TEXT');
  if (!paymentCols.includes('chapa_ref')) db.exec('ALTER TABLE payments ADD COLUMN chapa_ref TEXT');
  // An ad booking is paid through the same payments table as a plan.
  if (!paymentCols.includes('kind')) db.exec("ALTER TABLE payments ADD COLUMN kind TEXT NOT NULL DEFAULT 'plan'");
  if (!paymentCols.includes('ad_id')) db.exec('ALTER TABLE payments ADD COLUMN ad_id TEXT');

  // Added so each ad request says which kind of ad the company wants.
  const adCols = (db.prepare('PRAGMA table_info(ads)').all() as Row[]).map((c) => String(c.name));
  if (!adCols.includes('ad_type')) db.exec("ALTER TABLE ads ADD COLUMN ad_type TEXT NOT NULL DEFAULT 'banner'");
  // The RS account that booked the ad, so it can pay and follow it in its dashboard.
  if (!adCols.includes('user_id')) db.exec('ALTER TABLE ads ADD COLUMN user_id TEXT');
  // Paid shown days: how many days the ad may show, how many it used, and the last day it showed.
  if (!adCols.includes('shown_days')) db.exec('ALTER TABLE ads ADD COLUMN shown_days INTEGER NOT NULL DEFAULT 0');
  if (!adCols.includes('days_shown')) db.exec('ALTER TABLE ads ADD COLUMN days_shown INTEGER NOT NULL DEFAULT 0');
  if (!adCols.includes('last_shown_on')) db.exec('ALTER TABLE ads ADD COLUMN last_shown_on TEXT');
  // Ads that were already live start with one paid month of shown days.
  db.exec(`UPDATE ads SET shown_days = ${AD_SHOWN_DAYS} WHERE status = 'active' AND shown_days = 0 AND days_shown = 0`);

  // Old accounts stay verified. Only new signups must confirm their email.
  const userCols = (db.prepare('PRAGMA table_info(users)').all() as Row[]).map((c) => String(c.name));
  if (!userCols.includes('email_verified')) db.exec('ALTER TABLE users ADD COLUMN email_verified INTEGER NOT NULL DEFAULT 1');
  // Old accounts stay checked. Only new signups must confirm their phone.
  if (!userCols.includes('phone_verified')) db.exec('ALTER TABLE users ADD COLUMN phone_verified INTEGER NOT NULL DEFAULT 1');

  // Added for the 3D walkthrough: one phone 360 photo for each room.
  const propertyCols = (db.prepare('PRAGMA table_info(properties)').all() as Row[]).map((c) => String(c.name));
  if (!propertyCols.includes('tour_rooms')) db.exec("ALTER TABLE properties ADD COLUMN tour_rooms TEXT DEFAULT '[]'");

  // Real Estate (RS) accounts: eligibility papers and company figures from sign up.
  for (const col of ['certificate_no', 'certificate_issuer', 'certificate_url', 'website', 'logo_url', 'cover_url']) {
    if (!userCols.includes(col)) db.exec(`ALTER TABLE users ADD COLUMN ${col} TEXT`);
  }
  for (const col of ['total_sites', 'active_sites', 'completed_sales', 'developing_sites']) {
    if (!userCols.includes(col)) db.exec(`ALTER TABLE users ADD COLUMN ${col} INTEGER NOT NULL DEFAULT 0`);
  }
  // An RS account waits for an admin before it can post ads or book ads.
  if (!userCols.includes('rs_status')) db.exec("ALTER TABLE users ADD COLUMN rs_status TEXT");
  db.exec("UPDATE users SET rs_status = 'pending' WHERE role = 'rs' AND rs_status IS NULL");
  // The admin's reason when an RS account or a listing is rejected, so the owner can read it.
  if (!userCols.includes('rs_reject_reason')) db.exec('ALTER TABLE users ADD COLUMN rs_reject_reason TEXT');
  if (!propertyCols.includes('reject_reason')) db.exec('ALTER TABLE properties ADD COLUMN reject_reason TEXT');
  // Super admins can open the Maintenance & Operations Center. Content admins cannot.
  if (!userCols.includes('is_super_admin')) db.exec('ALTER TABLE users ADD COLUMN is_super_admin INTEGER NOT NULL DEFAULT 0');

  const existing = db.prepare('SELECT COUNT(*) AS n FROM users').get() as Row;
  if (Number(existing.n) === 0) seed(db);

  // Add the extra sample homes and pictures one time to a database that already ran.
  ensureSampleData(db);
  ensureSampleDataV3(db);
  removeTestAccount(db);
  removeOldTestAccounts(db);
  ensureSuperAdmin(db);
}

/** One admin account must hold the Super Admin role. Runs only when none is set yet. */
function ensureSuperAdmin(db: DatabaseSync) {
  const hasSuper = db.prepare('SELECT id FROM users WHERE role = \'admin\' AND is_super_admin = 1 LIMIT 1').get() as Row | undefined;
  if (hasSuper) return;
  const preferred = db.prepare("SELECT id FROM users WHERE role = 'admin' AND email = 'admin@addisbalebet.com'").get() as Row | undefined;
  const firstAdmin = preferred || (db.prepare("SELECT id FROM users WHERE role = 'admin' ORDER BY created_at ASC, rowid ASC LIMIT 1").get() as Row | undefined);
  if (firstAdmin) db.prepare('UPDATE users SET is_super_admin = 1 WHERE id = ?').run(firstAdmin.id);
}

/**
 * Delete the test account that was made during a live sign-up test.
 * Runs one time per database. If the account is not there, it does nothing.
 */
function removeTestAccount(db: DatabaseSync) {
  deleteAccountsOnce(db, 'remove_test_account_1', ['opqdnqmc@guerrillamailblock.com']);
}

/** The other test accounts that were made while checking the live site. */
function removeOldTestAccounts(db: DatabaseSync) {
  deleteAccountsOnce(db, 'remove_test_account_2', [
    'kidusbiniyam707+live@gmail.com',
    'probe-check@addisbalebet.com',
    'diskcheck1@addisbalebet.com',
  ]);
}

/**
 * Delete accounts by email, one time per database. The homes they posted,
 * and their saved items and messages, go with them.
 */
function deleteAccountsOnce(db: DatabaseSync, flag: string, emails: string[]) {
  const done = db.prepare('SELECT value FROM app_meta WHERE key = ?').get(flag) as Row | undefined;
  if (done) return;

  for (const email of emails) {
    const user = db.prepare('SELECT id FROM users WHERE email = ?').get(email) as Row | undefined;
    if (!user) continue;
    const id = String(user.id);
    db.prepare('DELETE FROM properties WHERE owner_id = ? OR agent_id = ?').run(id, id);
    db.prepare('DELETE FROM messages WHERE sender_id = ?').run(id);
    db.prepare('DELETE FROM forum_posts WHERE user_id = ?').run(id);
    db.prepare('DELETE FROM forum_topics WHERE user_id = ?').run(id);
    db.prepare('DELETE FROM saved_properties WHERE user_id = ?').run(id);
    db.prepare('DELETE FROM saved_searches WHERE user_id = ?').run(id);
    db.prepare('DELETE FROM notifications WHERE user_id = ?').run(id);
    db.prepare('DELETE FROM agent_reviews WHERE user_id = ? OR agent_id = ?').run(id, id);
    db.prepare('DELETE FROM property_views WHERE viewer_id = ?').run(id);
    db.prepare('DELETE FROM subscriptions WHERE user_id = ?').run(id);
    db.prepare('DELETE FROM users WHERE id = ?').run(id);
  }

  db.prepare('INSERT INTO app_meta (key, value) VALUES (?, datetime(\'now\'))').run(flag);
}

/**
 * More sample homes and more pictures for the sample homes.
 * Runs one time per database. It never changes a home that a user posted.
 */
function ensureSampleData(db: DatabaseSync) {
  db.exec('CREATE TABLE IF NOT EXISTS app_meta (key TEXT PRIMARY KEY, value TEXT)');
  const done = db.prepare("SELECT value FROM app_meta WHERE key = 'sample_data_v2'").get() as Row | undefined;
  if (done) return;

  const addPhotos = db.prepare('UPDATE properties SET images = ? WHERE id = ?');
  for (const [title, images] of Object.entries(SAMPLE_PHOTOS)) {
    const row = db.prepare('SELECT id, images, owner_id FROM properties WHERE title = ?').get(title) as Row | undefined;
    if (!row || row.owner_id === null) continue;
    let current: string[] = [];
    try { current = JSON.parse(row.images || '[]'); } catch { current = []; }
    if (current.length >= images.length) continue;
    addPhotos.run(JSON.stringify(images), row.id);
  }

  insertSampleHomes(db, EXTRA_PROPERTIES);

  db.prepare("INSERT INTO app_meta (key, value) VALUES ('sample_data_v2', datetime('now'))").run();
}

/** Homes for the empty parts of the map. Runs one time per database. */
function ensureSampleDataV3(db: DatabaseSync) {
  const done = db.prepare("SELECT value FROM app_meta WHERE key = 'sample_data_v3'").get() as Row | undefined;
  if (done) return;
  insertSampleHomes(db, EXTRA_PROPERTIES_V3);
  db.prepare("INSERT INTO app_meta (key, value) VALUES ('sample_data_v3', datetime('now'))").run();
}

/** Add sample homes. A home with the same title stays as it is. */
function insertSampleHomes(db: DatabaseSync, homes: SampleProperty[]) {
  const insert = db.prepare(
    `INSERT INTO properties (id, title, description, property_type, listing_type, status, price, bedrooms, bathrooms,
       area_sqm, address, sub_city, latitude, longitude, features, images, tour_url, owner_id, agent_id, featured, created_at, city)
     VALUES (?,?,?,?,?,'available',?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,'Addis Ababa')`,
  );
  for (const home of homes) {
    const exists = db.prepare('SELECT id FROM properties WHERE title = ?').get(home.title) as Row | undefined;
    if (exists) continue;
    const agent = db.prepare('SELECT id FROM users WHERE email = ?').get(home.agent) as Row | undefined;
    const owner = agent || (db.prepare("SELECT id FROM users WHERE role = 'admin' ORDER BY created_at LIMIT 1").get() as Row | undefined);
    if (!owner) continue;
    const posted = new Date(Date.now() - home.daysAgo * 86400000).toISOString();
    insert.run(
      randomUUID(), home.title, home.description, home.property_type, home.listing_type,
      home.price, home.bedrooms, home.bathrooms, home.area_sqm, home.address, home.sub_city,
      home.lat, home.lng, JSON.stringify(home.features), JSON.stringify(home.images),
      home.tour_url ?? null, owner.id, owner.id, home.featured, posted,
    );
  }
}

function insertMany(db: DatabaseSync, sql: string, rows: unknown[][]) {
  const stmt = db.prepare(sql);
  for (const row of rows) stmt.run(...(row as any[]));
}

function seed(db: DatabaseSync) {
  const now = new Date();
  const iso = (d: Date) => d.toISOString();
  const daysAgo = (n: number) => iso(new Date(now.getTime() - n * 86400000));
  const daysAhead = (n: number) => iso(new Date(now.getTime() + n * 86400000));

  const ids = {
    admin: randomUUID(),
    buyer: randomUUID(),
    abebe: randomUUID(),
    sara: randomUUID(),
    daniel: randomUUID(),
    bethlehem: randomUUID(),
  };

  insertMany(
    db,
    `INSERT INTO users (id, email, full_name, phone, password_hash, role, agency, license_number, bio, avatar_url, created_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
    [
      [ids.admin, 'admin@addisbalebet.com', 'Platform Admin', '+251911000001', hashPassword('admin123'), 'admin', 'Addis Balebet', null, 'Runs platform operations, listing reviews and partner accounts.', null, daysAgo(120)],
      [ids.buyer, 'buyer@addisbalebet.com', 'Hanna Girma', '+251911000002', hashPassword('buyer123'), 'user', null, null, null, null, daysAgo(40)],
      [ids.abebe, 'abebe@addisbalebet.com', 'Abebe Kebede', '+251911234567', hashPassword('agent123'), 'agent', 'Ethiopian Homes Real Estate', 'LIC-4821', 'Eight years helping families buy and rent in Bole and around Addis Ababa.', 'https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=400&q=80', daysAgo(100)],
      [ids.sara, 'sara@addisbalebet.com', 'Sara Mohammed', '+251922345678', hashPassword('agent123'), 'agent', 'Addis Real Estate Solutions', 'LIC-3190', 'Commercial and investment property specialist with twelve years of market experience.', 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=400&q=80', daysAgo(95)],
      [ids.daniel, 'daniel@addisbalebet.com', 'Daniel Tesfaye', '+251933456789', hashPassword('agent123'), 'agent', 'Premium Properties Ethiopia', 'LIC-7752', 'Focuses on first time buyers and new developments across the city.', 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=400&q=80', daysAgo(70)],
      [ids.bethlehem, 'bethlehem@addisbalebet.com', 'Bethlehem Alemu', '+251944567890', hashPassword('agent123'), 'agent', 'Addis Prime Realty', 'LIC-1140', 'Veteran advisor for luxury homes, embassies and large investment portfolios.', 'https://images.unsplash.com/photo-1594744803329-e58b31de8bf5?auto=format&fit=crop&w=400&q=80', daysAgo(60)],
    ]
  );

  const props: unknown[][] = [
    ['Modern Apartment in Bole', 'Bright three bedroom apartment with an open living room, fitted kitchen and a balcony with city views. Walking distance to Bole Medhanialem and Friendship Park.', 'apartment', 'sale', 'available', 9500000, 3, 2, 128, 'Bole Road, near Friendship Hotel', 'Bole', 9.0022, 38.7803, ['Parking', 'Security', 'Elevator', 'Balcony'], ['https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=1200&q=80', 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1200&q=80'], null, ids.abebe, ids.abebe, 1, daysAgo(9)],
    ['Luxury Villa in CMC', 'Five bedroom villa on a 650 square metre plot. Large garden, staff quarters, two car garage and a private water tank.', 'villa', 'sale', 'available', 32000000, 5, 4, 420, 'CMC, behind Enkulal Fabrika', 'CMC', 9.0192, 38.8492, ['Garden', 'Parking', 'Security', 'Staff quarters'], ['https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=1200&q=80', 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1200&q=80'], 'https://www.youtube.com/embed/9No-FiEInLA', ids.bethlehem, ids.bethlehem, 1, daysAgo(14)],
    ['Two Bedroom Rental in Sarbet', 'Fully furnished two bedroom apartment ready to move in. Includes water tank, generator backup and parking.', 'apartment', 'rent', 'available', 38000, 2, 2, 95, 'Sarbet, near Atlas', 'Sarbet', 9.0091, 38.7431, ['Furnished', 'Parking', 'Water tank', 'Generator'], ['https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1200&q=80'], null, ids.abebe, ids.abebe, 0, daysAgo(5)],
    ['Commercial Space in Kazanchis', 'Ground floor commercial space with frontage on a main road. Suitable for a showroom, clinic or office.', 'commercial', 'rent', 'available', 150000, 0, 2, 210, 'Kazanchis, near Ministry of Trade', 'Kirkos', 9.0138, 38.7625, ['Parking', 'Road frontage', 'Generator'], ['https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1200&q=80'], null, ids.sara, ids.sara, 0, daysAgo(4)],
    ['Family House in Gerji', 'Four bedroom house with a separate guest room, paved compound and a small garden. Quiet residential street.', 'house', 'sale', 'available', 16500000, 4, 3, 260, 'Gerji, near Mebrat Hail', 'Bole', 9.0116, 38.8131, ['Garden', 'Parking', 'Guest room'], ['https://images.unsplash.com/photo-1570129477492-45c003edd2be?auto=format&fit=crop&w=1200&q=80'], null, ids.daniel, ids.daniel, 0, daysAgo(18)],
    ['Office Floor in Kazanchis Business District', 'Open plan office floor with lift access, backup power and meeting rooms. Ideal for a growing company.', 'commercial', 'sale', 'available', 24000000, 0, 3, 340, 'Kazanchis, Ras Mekonnen Avenue', 'Kirkos', 9.0142, 38.7651, ['Elevator', 'Generator', 'Security'], ['https://images.unsplash.com/photo-1497366811353-6870744d04b2?auto=format&fit=crop&w=1200&q=80'], null, ids.sara, ids.sara, 1, daysAgo(22)],
    ['Studio Apartment in Ayat', 'Compact studio with a kitchenette, good for a student or a single professional. Bus access on the main road.', 'apartment', 'rent', 'available', 15000, 1, 1, 45, 'Ayat, near Mickey Leyland', 'Yeka', 9.0331, 38.8652, ['Water tank', 'Security'], ['https://images.unsplash.com/photo-1502005229762-cf1b2da7c5d6?auto=format&fit=crop&w=1200&q=80'], null, ids.daniel, ids.daniel, 0, daysAgo(2)],
    ['Land for Sale in Legetafo', '500 square metre plot with a clean title deed and access road. Suitable for a private residence.', 'land', 'sale', 'available', 4800000, 0, 0, 500, 'Legetafo, off the main road', 'Yeka', 9.0700, 38.9500, ['Title deed', 'Access road'], ['https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1200&q=80'], null, ids.bethlehem, ids.bethlehem, 0, daysAgo(11)],
    ['Penthouse in Old Airport', 'Top floor penthouse with a roof terrace, four bedrooms and a private lift. Fully finished.', 'apartment', 'sale', 'available', 45000000, 4, 4, 310, 'Old Airport, near Dawn Hotel', 'Nifas Silk-Lafto', 8.9937, 38.7268, ['Roof terrace', 'Private lift', 'Parking'], ['https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=80'], 'https://www.youtube.com/embed/9No-FiEInLA', ids.bethlehem, ids.bethlehem, 1, daysAgo(7)],
    ['Three Bedroom Rental in CMC', 'Newly finished apartment with three bedrooms, a wide living room and two bathrooms. Family friendly area.', 'apartment', 'rent', 'available', 45000, 3, 2, 140, 'CMC, near St. Michael Church', 'CMC', 9.0204, 38.8421, ['Parking', 'Water tank', 'Security'], ['https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=1200&q=80'], null, ids.abebe, ids.abebe, 0, daysAgo(3)],
    ['G+1 House in Summit', 'Two storey house with four bedrooms, a separate kitchen and a large compound. Good for a big family.', 'house', 'sale', 'available', 21000000, 4, 4, 300, 'Summit, near the British Embassy School', 'Bole', 9.0230, 38.8545, ['Garden', 'Parking', 'Staff quarters'], ['https://images.unsplash.com/photo-1568605114967-8130f3a36994?auto=format&fit=crop&w=1200&q=80'], null, ids.daniel, ids.daniel, 0, daysAgo(25)],
    ['Retail Shop in Merkato', 'Small retail shop in a high foot traffic area. Water and electricity connected.', 'commercial', 'rent', 'pending', 25000, 0, 1, 60, 'Merkato, near Addis Ketema', 'Addis Ketema', 9.0340, 38.7410, ['Road frontage'], ['https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=1200&q=80'], null, ids.buyer, ids.sara, 0, daysAgo(1)],
  ];

  insertMany(
    db,
    `INSERT INTO properties (id, title, description, property_type, listing_type, status, price, bedrooms, bathrooms, area_sqm, address, sub_city, latitude, longitude, features, images, tour_url, owner_id, agent_id, featured, created_at, city)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,'Addis Ababa')`,
    props.map((p) => [
      randomUUID(),
      ...p.map((value, index) => (index === 13 || index === 14 ? JSON.stringify(value) : value)),
    ])
  );

  const propertyRows = db.prepare('SELECT id, owner_id, agent_id, price FROM properties ORDER BY created_at DESC').all() as Row[];
  const viewRows: unknown[][] = [];
  for (let i = 0; i < propertyRows.length; i++) {
    const p = propertyRows[i];
    const count = 12 + ((i * 7) % 45);
    for (let v = 0; v < count; v++) {
      viewRows.push([randomUUID(), p.id, null, daysAgo((v * 3 + i) % 30)]);
    }
  }
  insertMany(db, 'INSERT INTO property_views (id, property_id, viewer_id, created_at) VALUES (?,?,?,?)', viewRows);

  insertMany(
    db,
    `INSERT INTO plans (code, name, price, description, features) VALUES (?,?,?,?,?)`,
    [
      ['basic', 'Basic', 0, 'Free plan for owners and small agencies.', JSON.stringify(['3 active listings', 'Basic listing views', 'In-app messages', 'Community access'])],
      ['premium', 'Premium', 999, 'For active agents who need reach and insight.', JSON.stringify(['Unlimited listings', 'Featured listing slots', 'Listing analytics', 'Priority placement', 'Verified agent badge'])],
      ['business', 'Business', 2999, 'For agencies, developers and partners.', JSON.stringify(['Everything in Premium', 'Team seats and agency profile', 'Advertising credits', 'Market reports', 'Lead export', 'Dedicated support'])],
    ]
  );

  insertMany(
    db,
    `INSERT INTO ads (id, advertiser, title, body, image_url, link_url, slot, price, status, ends_at) VALUES (?,?,?,?,?,?,?,?,?,?)`,
    [
      [randomUUID(), 'Sheger Paints', 'Refresh your new home', 'Show this page at Sheger Paints and get 15% off interior paint for your first month.', 'https://images.unsplash.com/photo-1562259949-e8e7689d7828?auto=format&fit=crop&w=800&q=80', '/advertise', 'home', 12000, 'active', daysAhead(60)],
      [randomUUID(), 'Abay Insurance', 'Home insurance from 1,200 ETB a year', 'Protect your property and contents with a plan built for Ethiopian homes.', 'https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=800&q=80', '/advertise', 'sidebar', 6000, 'active', daysAhead(45)],
      [randomUUID(), 'Bole Furniture House', 'Furnish a full living room', 'Complete living room sets with delivery inside Addis Ababa.', 'https://images.unsplash.com/photo-1493663284031-b7e3aefcae8e?auto=format&fit=crop&w=800&q=80', '/advertise', 'list', 9000, 'active', daysAhead(30)],
    ]
  );

  const topicOne = randomUUID();
  const topicTwo = randomUUID();
  insertMany(
    db,
    `INSERT INTO forum_topics (id, user_id, category, title, body, pinned, created_at) VALUES (?,?,?,?,?,?,?)`,
    [
      [topicOne, ids.buyer, 'buying', 'What should I check before I sign a sale agreement?', 'I found a house in Gerji and the owner wants a deposit this week. Which documents should I verify first, and who should hold the money?', 1, daysAgo(6)],
      [topicTwo, ids.abebe, 'neighbourhoods', 'Bole or CMC for a family with two children?', 'We work in Kazanchis. Bole is closer but CMC looks quieter and cheaper per square metre. Any advice from people who live there?', 0, daysAgo(3)],
    ]
  );

  insertMany(
    db,
    `INSERT INTO forum_posts (id, topic_id, user_id, body, created_at) VALUES (?,?,?,?,?)`,
    [
      [randomUUID(), topicOne, ids.abebe, 'Ask for the title deed, a recent map from the sub city and the owner ID. Check the deed at the land office before any payment. Never pay a deposit without a written agreement.', daysAgo(5)],
      [randomUUID(), topicOne, ids.sara, 'Also confirm there is no bank loan on the property and that service charges are paid. Use a lawyer you chose yourself, not the seller agent.', daysAgo(4)],
      [randomUUID(), topicOne, ids.buyer, 'Thank you both. I will visit the land office this week before I pay anything.', daysAgo(2)],
      [randomUUID(), topicTwo, ids.daniel, 'For two children I would pick CMC. The schools are close, streets are calmer and you get more space for the budget. The drive to Kazanchis is about 30 minutes outside rush hour.', daysAgo(2)],
    ]
  );

  insertMany(
    db,
    `INSERT INTO inquiries (id, property_id, agent_id, buyer_id, name, email, phone, message, kind, preferred_date, status, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
    [
      [randomUUID(), propertyRows[0].id, propertyRows[0].agent_id, ids.buyer, 'Hanna Girma', 'buyer@addisbalebet.com', '+251911000002', 'Is the Bole apartment still available? I would like to see it this Saturday morning.', 'tour', daysAhead(3), 'new', daysAgo(2)],
    ]
  );

  db.prepare(`INSERT INTO subscriptions (id, user_id, plan_code, status, current_period_end) VALUES (?,?,?,?,?)`).run(
    randomUUID(), ids.abebe, 'premium', 'active', daysAhead(20)
  );
  db.prepare(`INSERT INTO payments (id, user_id, amount, provider, status, ref, created_at) VALUES (?,?,?,?,?,?,?)`).run(
    randomUUID(), ids.abebe, 999, 'chapa', 'completed', 'DEMO-1001', daysAgo(10)
  );

  insertMany(
    db,
    `INSERT INTO agent_reviews (id, agent_id, user_id, rating, body, created_at) VALUES (?,?,?,?,?,?)`,
    [
      [randomUUID(), ids.sara, ids.buyer, 5, 'Sara showed us four offices in one afternoon and was honest about the ones that did not fit. The paperwork went through without a delay.', daysAgo(12)],
      [randomUUID(), ids.sara, ids.admin, 4, 'Quick to answer and knows the commercial market well. The viewing was late by twenty minutes, but she called ahead.', daysAgo(30)],
      [randomUUID(), ids.daniel, ids.buyer, 4, 'Daniel helped me buy my first apartment. He explained each step and never pushed me to pay early.', daysAgo(8)],
      [randomUUID(), ids.abebe, ids.admin, 5, 'Clear answers on price and area, and the photos matched the house. I would call him again.', daysAgo(20)],
      [randomUUID(), ids.bethlehem, ids.buyer, 5, 'Bethlehem knew every house on our list and pointed out the problems we would have missed. Very patient.', daysAgo(15)],
    ]
  );
}

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

export type TourRoom = { name: string; url: string };

/** Read the room list of the 3D walkthrough. A bad value gives an empty list. */
function parseTourRooms(raw: unknown): TourRoom[] {
  try {
    const parsed = JSON.parse(String(raw || '[]'));
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((room) => room && room.url)
      .map((room) => ({ name: String(room.name || 'Room'), url: String(room.url) }));
  } catch {
    return [];
  }
}

function parseProperty(row: Row): DbProperty | null {
  if (!row) return null;
  return {
    ...row,
    features: JSON.parse(row.features || '[]'),
    images: JSON.parse(row.images || '[]'),
    tour_rooms: parseTourRooms(row.tour_rooms),
    featured: Boolean(row.featured),
  } as unknown as DbProperty;
}

export type PropertyFilter = {
  listingType?: string;
  q?: string;
  minPrice?: number;
  maxPrice?: number;
  bedrooms?: number;
  bathrooms?: number;
  propertyType?: string;
  subCity?: string;
  status?: string;
  ownerId?: string;
  agentId?: string;
  featured?: boolean;
  minLat?: number;
  maxLat?: number;
  minLng?: number;
  maxLng?: number;
  /** Radius search: keep listings within radiusKm of this point. */
  nearLat?: number;
  nearLng?: number;
  radiusKm?: number;
  sort?: string;
  limit?: number;
};

export function listProperties(filter: PropertyFilter = {}): DbProperty[] {
  const db = getDb();
  const where: string[] = [];
  const args: any[] = [];

  if (filter.status === 'all') {
    // no status filter
  } else if (filter.status) { where.push('p.status = ?'); args.push(filter.status); }
  else { where.push("p.status = 'available'"); }
  if (filter.listingType) { where.push('p.listing_type = ?'); args.push(filter.listingType); }
  if (filter.propertyType) { where.push('p.property_type = ?'); args.push(filter.propertyType); }
  if (filter.subCity) { where.push('p.sub_city = ?'); args.push(filter.subCity); }
  if (filter.minPrice) { where.push('p.price >= ?'); args.push(filter.minPrice); }
  if (filter.maxPrice) { where.push('p.price <= ?'); args.push(filter.maxPrice); }
  if (filter.bedrooms) { where.push('p.bedrooms >= ?'); args.push(filter.bedrooms); }
  if (filter.bathrooms) { where.push('p.bathrooms >= ?'); args.push(filter.bathrooms); }
  if (filter.ownerId) { where.push('p.owner_id = ?'); args.push(filter.ownerId); }
  if (filter.agentId) { where.push('p.agent_id = ?'); args.push(filter.agentId); }
  if (filter.featured) where.push('p.featured = 1');
  // Radius search: keep only listings inside the box that holds the circle.
  const hasRadius = filter.nearLat !== undefined && filter.nearLng !== undefined
    && filter.radiusKm !== undefined && filter.radiusKm > 0;
  const near = hasRadius ? { lat: filter.nearLat as number, lng: filter.nearLng as number } : null;
  if (near) {
    const box = radiusBox(near, filter.radiusKm as number);
    where.push('p.latitude >= ?'); args.push(box.minLat);
    where.push('p.latitude <= ?'); args.push(box.maxLat);
    where.push('p.longitude >= ?'); args.push(box.minLng);
    where.push('p.longitude <= ?'); args.push(box.maxLng);
  }
  // Area search from the map: keep only listings inside the box.
  if (filter.minLat !== undefined) { where.push('p.latitude >= ?'); args.push(filter.minLat); }
  if (filter.maxLat !== undefined) { where.push('p.latitude <= ?'); args.push(filter.maxLat); }
  if (filter.minLng !== undefined) { where.push('p.longitude >= ?'); args.push(filter.minLng); }
  if (filter.maxLng !== undefined) { where.push('p.longitude <= ?'); args.push(filter.maxLng); }
  if (filter.q) {
    where.push('(p.title LIKE ? OR p.description LIKE ? OR p.address LIKE ? OR p.sub_city LIKE ?)');
    const like = `%${filter.q}%`;
    args.push(like, like, like, like);
  }

  const order = filter.sort === 'price_asc' ? 'p.price ASC'
    : filter.sort === 'price_desc' ? 'p.price DESC'
    : filter.sort === 'beds' ? 'p.bedrooms DESC'
    : filter.sort === 'newest' ? 'p.created_at DESC'
    : 'p.featured DESC, p.created_at DESC';

  const sql = `
    SELECT p.*, u.full_name AS agent_name, u.avatar_url AS agent_avatar, u.phone AS agent_phone
    FROM properties p LEFT JOIN users u ON u.id = p.agent_id
    WHERE ${where.join(' AND ')}
    ORDER BY ${order}
    LIMIT ?`;
  // A radius search needs every listing in the box, so the circle can be cut after it.
  args.push(near ? 1000 : filter.limit ?? 60);
  const rows = (db.prepare(sql).all(...args) as Row[]).map(parseProperty) as DbProperty[];
  if (!near) return rows;

  const radius = filter.radiusKm as number;
  return rows
    .map((property) => ({ ...property, distance_km: distanceKm(near, coordsFor(property)) }))
    .filter((property) => property.distance_km <= radius)
    .sort((a, b) => a.distance_km - b.distance_km)
    .slice(0, filter.limit ?? 60);
}

export type AreaStats = {
  total: number;
  forSale: number;
  forRent: number;
  minPrice: number | null;
  maxPrice: number | null;
  /** The average asking price of one square metre for homes for sale. */
  perSqm: number | null;
  /** The average asking rent each month. */
  avgRent: number | null;
};

/** Live numbers for one sub city, from the listings we hold. */
export function areaStats(subCity?: string | null): AreaStats {
  const db = getDb();
  const rows = (subCity
    ? db.prepare("SELECT listing_type, price, area_sqm FROM properties WHERE status = 'available' AND sub_city = ?").all(subCity)
    : db.prepare("SELECT listing_type, price, area_sqm FROM properties WHERE status = 'available'").all()) as Row[];

  const sale = rows.filter((row) => row.listing_type === 'sale');
  const rent = rows.filter((row) => row.listing_type === 'rent');
  const prices = rows.map((row) => Number(row.price)).filter((price) => Number.isFinite(price) && price > 0);
  const perSqmRows = sale.filter((row) => Number(row.area_sqm) > 0 && Number(row.price) > 0);
  const rentRows = rent.filter((row) => Number(row.price) > 0);

  return {
    total: rows.length,
    forSale: sale.length,
    forRent: rent.length,
    minPrice: prices.length ? Math.min(...prices) : null,
    maxPrice: prices.length ? Math.max(...prices) : null,
    perSqm: perSqmRows.length
      ? Math.round(perSqmRows.reduce((sum, row) => sum + Number(row.price) / Number(row.area_sqm), 0) / perSqmRows.length)
      : null,
    avgRent: rentRows.length
      ? Math.round(rentRows.reduce((sum, row) => sum + Number(row.price), 0) / rentRows.length)
      : null,
  };
}

export function getProperty(id: string, opts: { track?: boolean; viewerId?: string | null } = {}): (DbProperty & { views: number }) | null {
  const db = getDb();
  const row = db.prepare(`
    SELECT p.*, u.full_name AS agent_name, u.avatar_url AS agent_avatar, u.logo_url AS agent_logo, u.phone AS agent_phone,
           u.email AS agent_email, u.agency AS agent_agency, u.license_number AS agent_license,
           u.bio AS agent_bio, u.id AS agent_user_id, u.role AS agent_role
    FROM properties p LEFT JOIN users u ON u.id = p.agent_id
    WHERE p.id = ?`).get(id) as Row | undefined;
  if (!row) return null;
  if (opts.track) {
    db.prepare('INSERT INTO property_views (id, property_id, viewer_id) VALUES (?,?,?)')
      .run(randomUUID(), id, opts.viewerId ?? null);
  }
  const views = db.prepare('SELECT COUNT(*) AS n FROM property_views WHERE property_id = ?').get(id) as Row;
  return { ...(parseProperty(row) as DbProperty), views: Number(views.n) };
}

export function createProperty(input: {
  title: string; description: string; property_type: string; listing_type: string;
  price: number; bedrooms?: number; bathrooms?: number; area_sqm?: number;
  address?: string; sub_city?: string; city?: string; features?: string[];
  images?: string[]; tour_url?: string; tour_rooms?: TourRoom[]; owner_id: string; featured?: boolean;
  latitude?: number; longitude?: number;
}) {
  const db = getDb();
  const id = randomUUID();
  const owner = db.prepare('SELECT id, role FROM users WHERE id = ?').get(input.owner_id) as Row | undefined;
  // A company account (rs) and an agent both show as the lister on the listing.
  const agentId = owner && (owner.role === 'agent' || owner.role === 'rs') ? owner.id : null;
  // Place the listing on the map: its own point, or the centre of its sub city.
  const point = coordsFor({
    id,
    latitude: input.latitude,
    longitude: input.longitude,
    sub_city: input.sub_city,
  });
  db.prepare(`INSERT INTO properties
    (id, title, description, property_type, listing_type, status, price, bedrooms, bathrooms, area_sqm, address, sub_city, city, features, images, tour_url, tour_rooms, owner_id, agent_id, featured, latitude, longitude)
    VALUES (?,?,?,?,?,'pending',?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
    id, input.title, input.description, input.property_type, input.listing_type, input.price,
    input.bedrooms ?? 0, input.bathrooms ?? 0, input.area_sqm ?? 0, input.address ?? '',
    input.sub_city ?? '', input.city ?? 'Addis Ababa', JSON.stringify(input.features ?? []),
    JSON.stringify(input.images ?? []), input.tour_url ?? null, JSON.stringify(input.tour_rooms ?? []),
    input.owner_id, agentId, input.featured ? 1 : 0,
    point.lat, point.lng
  );
  return getProperty(id);
}

export function setPropertyStatus(id: string, status: string, rejectReason?: string | null) {
  const db = getDb();
  if (status === 'rejected') {
    // Keep the admin's reason on the listing; any other status clears it.
    db.prepare("UPDATE properties SET status = ?, reject_reason = ?, updated_at = datetime('now') WHERE id = ?")
      .run(status, rejectReason ?? null, id);
  } else {
    db.prepare("UPDATE properties SET status = ?, reject_reason = NULL, updated_at = datetime('now') WHERE id = ?").run(status, id);
  }
  return getProperty(id);
}

/** Change the details of a listing. The owner and an admin may do this. */
export function updatePropertyFields(id: string, fields: {
  title?: string; description?: string; property_type?: string; listing_type?: string;
  price?: number; bedrooms?: number; bathrooms?: number; area_sqm?: number;
  address?: string; sub_city?: string; city?: string; features?: string[];
}) {
  const db = getDb();
  const sets: string[] = [];
  const args: any[] = [];
  const text = (key: 'title' | 'description' | 'property_type' | 'listing_type' | 'address' | 'sub_city' | 'city') => {
    if (fields[key] !== undefined) { sets.push(`${key} = ?`); args.push(fields[key]); }
  };
  const number = (key: 'price' | 'bedrooms' | 'bathrooms' | 'area_sqm') => {
    if (fields[key] !== undefined) { sets.push(`${key} = ?`); args.push(fields[key]); }
  };
  text('title'); text('description'); text('property_type'); text('listing_type');
  text('address'); text('sub_city'); text('city');
  number('price'); number('bedrooms'); number('bathrooms'); number('area_sqm');
  if (fields.features !== undefined) { sets.push('features = ?'); args.push(JSON.stringify(fields.features)); }
  if (!sets.length) return getProperty(id);
  sets.push("updated_at = datetime('now')");
  db.prepare(`UPDATE properties SET ${sets.join(', ')} WHERE id = ?`).run(...args, id);
  return getProperty(id);
}

export function listAgents() {
  const db = getDb();
  const rows = db.prepare(`
    SELECT u.id, u.full_name, u.email, u.phone, u.agency, u.bio, u.avatar_url, u.logo_url, u.cover_url, u.license_number, u.role,
           u.total_sites, u.active_sites, u.completed_sales, u.developing_sites,
           (SELECT COUNT(*) FROM properties p WHERE p.agent_id = u.id AND p.status = 'available') AS listings,
           (SELECT AVG(r.rating) FROM agent_reviews r WHERE r.agent_id = u.id) AS rating,
           (SELECT COUNT(*) FROM agent_reviews r WHERE r.agent_id = u.id) AS review_count
    FROM users u WHERE u.role = 'agent' OR (u.role = 'rs' AND u.rs_status = 'approved')
    ORDER BY (u.role = 'rs') DESC, listings DESC`).all() as Row[];
  return rows.map((row) => ({
    ...row,
    rating: row.rating === null ? null : Math.round(Number(row.rating) * 10) / 10,
    review_count: Number(row.review_count ?? 0),
  }));
}

/** One page of the public /agents list: agents only, or approved RS accounts only. */
export function listAgentsPaged(type: 'agent' | 'rs', page = 1, perPage = 12) {
  const db = getDb();
  const where = type === 'rs' ? "u.role = 'rs' AND u.rs_status = 'approved'" : "u.role = 'agent'";
  const count = (clause: string) => Number((db.prepare(`SELECT COUNT(*) AS c FROM users u WHERE ${clause}`).get() as Row).c);
  const total = count(where);
  const pages = Math.max(1, Math.ceil(total / perPage));
  const safePage = Math.min(Math.max(Math.trunc(page) || 1, 1), pages);
  const rows = db.prepare(`
    SELECT u.id, u.full_name, u.email, u.phone, u.agency, u.bio, u.avatar_url, u.logo_url, u.cover_url, u.license_number, u.role,
           u.total_sites, u.active_sites, u.completed_sales, u.developing_sites,
           (SELECT COUNT(*) FROM properties p WHERE p.agent_id = u.id AND p.status = 'available') AS listings,
           (SELECT AVG(r.rating) FROM agent_reviews r WHERE r.agent_id = u.id) AS rating,
           (SELECT COUNT(*) FROM agent_reviews r WHERE r.agent_id = u.id) AS review_count
    FROM users u WHERE ${where}
    ORDER BY listings DESC, u.full_name ASC
    LIMIT ? OFFSET ?`).all(perPage, (safePage - 1) * perPage) as Row[];
  return {
    items: rows.map((row) => ({
      ...row,
      rating: row.rating === null ? null : Math.round(Number(row.rating) * 10) / 10,
      review_count: Number(row.review_count ?? 0),
    })),
    total,
    page: safePage,
    pages,
    perPage,
    counts: {
      agent: count("u.role = 'agent'"),
      rs: count("u.role = 'rs' AND u.rs_status = 'approved'"),
    },
  };
}

export function getAgent(id: string): Record<string, any> | null {
  const db = getDb();
  const row = db.prepare(`
    SELECT u.id, u.full_name, u.email, u.phone, u.agency, u.bio, u.avatar_url, u.logo_url, u.cover_url, u.license_number, u.created_at, u.role,
      u.certificate_no, u.certificate_issuer, u.website, u.total_sites, u.active_sites, u.completed_sales, u.developing_sites,
      (SELECT COUNT(*) FROM properties p WHERE p.agent_id = u.id AND p.status = 'available') AS listings,
      (SELECT AVG(r.rating) FROM agent_reviews r WHERE r.agent_id = u.id) AS rating,
      (SELECT COUNT(*) FROM agent_reviews r WHERE r.agent_id = u.id) AS review_count
    FROM users u WHERE u.id = ? AND (u.role = 'agent' OR (u.role = 'rs' AND u.rs_status = 'approved'))`).get(id) as Row | undefined;
  if (!row) return null;
  return {
    ...row,
    rating: row.rating === null ? null : Math.round(Number(row.rating) * 10) / 10,
    review_count: Number(row.review_count ?? 0),
    reviews: listAgentReviews(id),
    properties: listProperties({ agentId: id }),
  };
}

export type AgentReview = {
  id: string;
  agent_id: string;
  user_id: string;
  rating: number;
  body: string;
  created_at: string;
  author_name: string;
};

/** Every review of one agent, newest first. */
export function listAgentReviews(agentId: string): AgentReview[] {
  const rows = getDb().prepare(`
    SELECT r.*, u.full_name AS author_name
    FROM agent_reviews r LEFT JOIN users u ON u.id = r.user_id
    WHERE r.agent_id = ? ORDER BY r.created_at DESC`).all(agentId) as Row[];
  return rows.map((row) => ({ ...row, rating: Number(row.rating) })) as AgentReview[];
}

/** Put a review on an agent or a Real Estate (RS) company. One person has one review for each profile. */
export function saveAgentReview(input: { agent_id: string; user_id: string; rating: number; body: string }) {
  const db = getDb();
  const agent = db.prepare("SELECT id FROM users WHERE id = ? AND role IN ('agent', 'rs')").get(input.agent_id) as Row | undefined;
  if (!agent) return { error: 'This agent does not exist.' } as const;
  if (input.agent_id === input.user_id) return { error: 'You cannot review your own profile.' } as const;

  const existing = db.prepare('SELECT id FROM agent_reviews WHERE agent_id = ? AND user_id = ?')
    .get(input.agent_id, input.user_id) as Row | undefined;
  if (existing) {
    db.prepare("UPDATE agent_reviews SET rating = ?, body = ?, created_at = datetime('now') WHERE id = ?")
      .run(input.rating, input.body, existing.id);
  } else {
    db.prepare('INSERT INTO agent_reviews (id, agent_id, user_id, rating, body) VALUES (?,?,?,?,?)')
      .run(randomUUID(), input.agent_id, input.user_id, input.rating, input.body);
  }
  const review = listAgentReviews(input.agent_id).find((item) => item.user_id === input.user_id) ?? null;
  return { review } as const;
}

export function createInquiry(input: {
  property_id: string; agent_id?: string | null; buyer_id?: string | null; name: string;
  email: string; phone?: string; message: string; kind?: string; preferred_date?: string;
}) {
  const db = getDb();
  const id = randomUUID();
  db.prepare(`INSERT INTO inquiries (id, property_id, agent_id, buyer_id, name, email, phone, message, kind, preferred_date, status)
    VALUES (?,?,?,?,?,?,?,?,?,?,'new')`).run(
    id, input.property_id, input.agent_id ?? null, input.buyer_id ?? null, input.name, input.email,
    input.phone ?? null, input.message, input.kind ?? 'contact', input.preferred_date ?? null
  );
  return id;
}

export function getInquiry(id: string): Record<string, any> | null {
  const db = getDb();
  const row = db.prepare(`
    SELECT i.*, p.title AS property_title, p.images AS property_images, p.owner_id,
           p.agent_id AS property_agent_id
    FROM inquiries i LEFT JOIN properties p ON p.id = i.property_id WHERE i.id = ?`).get(id) as Row | undefined;
  if (!row) return null;
  const messages = db.prepare(`
    SELECT m.*, u.full_name AS sender_name, u.role AS sender_role
    FROM messages m LEFT JOIN users u ON u.id = m.sender_id
    WHERE m.inquiry_id = ? ORDER BY m.created_at ASC`).all(id) as Row[];
  return { ...row, images: JSON.parse(row.property_images || '[]'), messages };
}

export function addMessage(inquiryId: string, senderId: string, body: string) {
  const db = getDb();
  db.prepare('INSERT INTO messages (id, inquiry_id, sender_id, body) VALUES (?,?,?,?)')
    .run(randomUUID(), inquiryId, senderId, body);
}

export function listInquiriesForUser(userId: string): Record<string, any>[] {
  const db = getDb();
  const rows = db.prepare(`
    SELECT i.*, p.title AS property_title, p.images AS property_images, p.owner_id,
           (SELECT COUNT(*) FROM messages m WHERE m.inquiry_id = i.id) AS message_count
    FROM inquiries i LEFT JOIN properties p ON p.id = i.property_id
    WHERE i.buyer_id = ? OR i.agent_id = ? OR p.owner_id = ?
    ORDER BY i.created_at DESC`).all(userId, userId, userId) as Row[];
  return rows.map((r) => ({ ...r, images: JSON.parse(r.property_images || '[]') }));
}

export function listInquiriesForAgent(agentId: string) {
  const db = getDb();
  const rows = db.prepare(`
    SELECT i.*, p.title AS property_title FROM inquiries i
    LEFT JOIN properties p ON p.id = i.property_id
    WHERE i.agent_id = ? ORDER BY i.created_at DESC`).all(agentId) as Row[];
  return rows;
}

export function canAccessInquiry(inquiryId: string, userId: string) {
  const inquiry = getInquiry(inquiryId);
  if (!inquiry) return false;
  return inquiry.buyer_id === userId || inquiry.agent_id === userId || inquiry.owner_id === userId;
}

export function listThreads() {
  return listInquiriesForUser;
}

export function listTopics(category?: string) {
  const db = getDb();
  const sql = `
    SELECT t.*, u.full_name AS author_name, u.avatar_url AS author_avatar,
      (SELECT COUNT(*) FROM forum_posts p WHERE p.topic_id = t.id) AS reply_count
    FROM forum_topics t LEFT JOIN users u ON u.id = t.user_id
    ${category && category !== 'all' ? 'WHERE t.category = ?' : ''}
    ORDER BY t.pinned DESC, t.created_at DESC`;
  const rows = (category && category !== 'all'
    ? db.prepare(sql).all(category)
    : db.prepare(sql).all()) as Row[];
  return rows;
}

export function getTopic(id: string): Record<string, any> | null {
  const db = getDb();
  const topic = db.prepare(`
    SELECT t.*, u.full_name AS author_name, u.avatar_url AS author_avatar, u.role AS author_role
    FROM forum_topics t LEFT JOIN users u ON u.id = t.user_id WHERE t.id = ?`).get(id) as Row | undefined;
  if (!topic) return null;
  const posts = db.prepare(`
    SELECT p.*, u.full_name AS author_name, u.avatar_url AS author_avatar, u.role AS author_role
    FROM forum_posts p LEFT JOIN users u ON u.id = p.user_id
    WHERE p.topic_id = ? ORDER BY p.created_at ASC`).all(id) as Row[];
  return { ...topic, posts };
}

export function createTopic(input: { user_id: string; title: string; body: string; category: string }) {
  const db = getDb();
  const id = randomUUID();
  db.prepare('INSERT INTO forum_topics (id, user_id, title, body, category) VALUES (?,?,?,?,?)')
    .run(id, input.user_id, input.title, input.body, input.category);
  return id;
}

export function createPost(input: { topic_id: string; user_id: string; body: string }) {
  const db = getDb();
  db.prepare('INSERT INTO forum_posts (id, topic_id, user_id, body) VALUES (?,?,?,?)')
    .run(randomUUID(), input.topic_id, input.user_id, input.body);
}

export function listAds(slot?: string) {
  const db = getDb();
  // rowid breaks ties when two ads were added in the same second, so the order is stable.
  const rows = (slot
    ? db.prepare("SELECT * FROM ads WHERE status = 'active' AND slot = ? ORDER BY created_at DESC, rowid DESC").all(slot)
    : db.prepare("SELECT * FROM ads WHERE status = 'active' ORDER BY created_at DESC, rowid DESC").all()) as Row[];
  return rows;
}

export function listAllAds() {
  return getDb().prepare(`
    SELECT a.*,
      (SELECT COUNT(*) FROM payments p WHERE p.ad_id = a.id AND p.status = 'completed') AS paid_count,
      (SELECT role FROM users u WHERE u.id = a.user_id) AS owner_role
    FROM ads a ORDER BY a.created_at DESC`).all() as Row[];
}

/** True when a paid Chapa payment is recorded for this ad. */
export function adHasCompletedPayment(adId: string) {
  const row = getDb().prepare("SELECT COUNT(*) AS n FROM payments WHERE ad_id = ? AND status = 'completed'").get(adId) as Row;
  return Number(row.n) > 0;
}

export function createAd(input: {
  advertiser: string; title: string; body?: string; image_url?: string; link_url?: string;
  slot: string; ad_type?: string; price?: number; userId?: string; status?: string;
}) {
  const db = getDb();
  const id = randomUUID();
  db.prepare(`INSERT INTO ads (id, advertiser, title, body, image_url, link_url, slot, ad_type, price, status, user_id)
    VALUES (?,?,?,?,?,?,?,?,?,?,?)`).run(
    id, input.advertiser, input.title, input.body ?? '', input.image_url ?? null,
    input.link_url ?? null, input.slot, input.ad_type ?? 'banner', input.price ?? 0,
    input.status ?? 'pending', input.userId ?? null,
  );
  clearOpsCache('query');
  return id;
}

export function getAd(id: string): Record<string, any> | null {
  return (getDb().prepare('SELECT * FROM ads WHERE id = ?').get(id) as Row | undefined) || null;
}

/** Every ad booked by one account, newest first. */
export function listAdsForUser(userId: string) {
  return getDb().prepare('SELECT * FROM ads WHERE user_id = ? ORDER BY created_at DESC').all(userId) as Row[];
}

/**
 * Pick the ad to show in one slot for today (UTC day).
 * Fair queue: ads with paid days left take turns. The ad with the fewest days
 * shown so far goes first; on a tie, the ad booked first goes first. The same
 * ad stays all day, and the turn is counted once. An ad that used all its
 * paid days becomes expired.
 */
export function pickAdForSlot(slot: string, now: Date = new Date()): Record<string, any> | null {
  const db = getDb();
  const today = now.toISOString().slice(0, 10);
  // Already had its turn today and still has paid days: show it again.
  const shownToday = db.prepare(
    "SELECT * FROM ads WHERE status = 'active' AND slot = ? AND last_shown_on = ? AND shown_days > 0 AND days_shown <= shown_days ORDER BY days_shown DESC, rowid DESC LIMIT 1"
  ).get(slot, today) as Row | undefined;
  if (shownToday) return shownToday;
  // Retire ads that used all their paid days.
  db.prepare("UPDATE ads SET status = 'expired' WHERE status = 'active' AND shown_days > 0 AND days_shown >= shown_days").run();
  // Next in line: fewest days shown first, then the ad booked first.
  const next = db.prepare(
    "SELECT * FROM ads WHERE status = 'active' AND slot = ? AND shown_days > days_shown ORDER BY days_shown ASC, created_at ASC, rowid ASC LIMIT 1"
  ).get(slot) as Row | undefined;
  if (!next) return null;
  db.prepare('UPDATE ads SET days_shown = days_shown + 1, last_shown_on = ? WHERE id = ?').run(today, next.id);
  return { ...next, days_shown: Number(next.days_shown) + 1, last_shown_on: today };
}

/** Queue position and first show day for a new ad booked now in one place. */
export function estimateQueueForSlot(slot: string, now: Date = new Date()): AdQueueEstimate {
  const rows = getDb().prepare(
    "SELECT id, days_shown, shown_days, created_at, rowid FROM ads WHERE status = 'active' AND slot = ?"
  ).all(slot) as Row[];
  return estimateAdStart(rows as any, now, AD_SHOWN_DAYS);
}

export function setAdStatus(id: string, status: string) {
  const db = getDb();
  if (status === 'active') {
    const ad = getAd(id);
    // First time live: give the ad its paid shown days and start the count from zero.
    if (ad && ad.status !== 'active') {
      db.prepare("UPDATE ads SET status = 'active', shown_days = ?, days_shown = 0, last_shown_on = NULL WHERE id = ?")
        .run(AD_SHOWN_DAYS, id);
      clearOpsCache('query');
      return;
    }
  }
  db.prepare('UPDATE ads SET status = ? WHERE id = ?').run(status, id);
  clearOpsCache('query');
}

export function listPlans() {
  const rows = getDb().prepare('SELECT * FROM plans ORDER BY price ASC').all() as Row[];
  return rows.map((r) => ({ ...r, features: JSON.parse(r.features || '[]') }));
}

/** Plans are off by default: every account gets all features for now. Set PLANS_ACTIVE=true to turn billing back on. */
export function plansActive() {
  return process.env.PLANS_ACTIVE === 'true';
}

export function getPlan(code: string): Record<string, any> | null {
  const row = getDb().prepare('SELECT * FROM plans WHERE code = ?').get(code) as Row | undefined;
  return row ? { ...row, features: JSON.parse(row.features || '[]') } : null;
}

export function mySubscription(userId: string): Record<string, any> | null {
  const row = getDb().prepare(`
    SELECT s.*, p.name AS plan_name, p.features FROM subscriptions s
    LEFT JOIN plans p ON p.code = s.plan_code
    WHERE s.user_id = ? AND s.status = 'active'
    ORDER BY s.started_at DESC LIMIT 1`).get(userId) as Row | undefined;
  return row ? { ...row, features: JSON.parse(row.features || '[]') } : null;
}

function activatePlan(userId: string, planCode: string) {
  const db = getDb();
  db.prepare("UPDATE subscriptions SET status = 'cancelled' WHERE user_id = ? AND status = 'active'").run(userId);
  const id = randomUUID();
  db.prepare(`INSERT INTO subscriptions (id, user_id, plan_code, status, current_period_end)
    VALUES (?,?,?,'active', datetime('now','+30 days'))`).run(id, userId, planCode);
  return mySubscription(userId);
}

/** Free plan: switch at once, no payment row needed. */
export function subscribe(userId: string, planCode: string, provider = 'chapa') {
  const plan = getPlan(planCode);
  if (!plan) return null;
  if (plan.price > 0) {
    getDb().prepare('INSERT INTO payments (id, user_id, amount, provider, status, ref, plan_code) VALUES (?,?,?,?,?,?,?)')
      .run(randomUUID(), userId, plan.price, provider, 'completed', `SUB-${Date.now()}`, planCode);
  }
  return activatePlan(userId, planCode);
}

export function createPendingPayment(userId: string, planCode: string) {
  const db = getDb();
  const plan = getPlan(planCode);
  if (!plan || plan.price <= 0) return null;
  const id = randomUUID();
  const ref = `AB-${planCode.toUpperCase()}-${Date.now()}-${randomBytes(3).toString('hex')}`;
  db.prepare('INSERT INTO payments (id, user_id, amount, provider, status, ref, plan_code) VALUES (?,?,?,?,?,?,?)')
    .run(id, userId, plan.price, 'chapa', 'pending', ref, planCode);
  return { id, ref, amount: plan.price, plan_code: planCode, status: 'pending' } as Row;
}

export function getPaymentByRef(ref: string) {
  return (getDb().prepare('SELECT * FROM payments WHERE ref = ?').get(ref) as Row | undefined) || null;
}

/** Start a payment for one ad booking. The ad stays hidden until the money arrives. */
export function createPendingAdPayment(userId: string, adId: string, amount: number) {
  const db = getDb();
  const id = randomUUID();
  const ref = `AB-AD-${Date.now()}-${randomBytes(3).toString('hex')}`;
  db.prepare("INSERT INTO payments (id, user_id, amount, provider, status, ref, kind, ad_id) VALUES (?,?,?,?,?,?,?,?)")
    .run(id, userId, amount, 'chapa', 'pending', ref, 'ad', adId);
  return { id, ref, amount, ad_id: adId, status: 'pending' } as Row;
}

export function markPaymentFailed(ref: string) {
  const db = getDb();
  const payment = getPaymentByRef(ref);
  db.prepare("UPDATE payments SET status = 'failed' WHERE ref = ? AND status = 'pending'").run(ref);
  if (payment && payment.kind === 'ad' && payment.ad_id) {
    db.prepare("UPDATE ads SET status = 'payment_failed' WHERE id = ? AND status = 'pending_payment'").run(payment.ad_id);
  }
}

/**
 * Turn a verified Chapa payment into an active plan, or mark the paid ad as
 * waiting for admin review. Safe to call more than once.
 */
export function completePayment(ref: string, chapaRef?: string) {
  const db = getDb();
  const payment = getPaymentByRef(ref);
  if (!payment) return { ok: false as const, reason: 'not_found' as const };
  const isAd = payment.kind === 'ad';
  const ad = () => (payment.ad_id ? getAd(payment.ad_id) : null);
  if (payment.status === 'completed') {
    return isAd
      ? { ok: true as const, ad: ad(), payment }
      : { ok: true as const, subscription: mySubscription(payment.user_id), payment };
  }
  if (payment.status !== 'pending') return { ok: false as const, reason: 'bad_status' as const };
  db.prepare("UPDATE payments SET status = 'completed', chapa_ref = ? WHERE ref = ?").run(chapaRef || null, ref);
  if (isAd) {
    if (payment.ad_id) {
      db.prepare("UPDATE ads SET status = 'pending' WHERE id = ? AND status IN ('pending_payment','payment_failed')")
        .run(payment.ad_id);
    }
    return { ok: true as const, ad: ad(), payment };
  }
  const subscription = activatePlan(payment.user_id, payment.plan_code);
  return { ok: true as const, subscription, payment };
}

export function analyticsFor(userId: string) {
  const db = getDb();
  const props = db.prepare(`
    SELECT p.id, p.title, p.price, p.status,
      (SELECT COUNT(*) FROM property_views v WHERE v.property_id = p.id) AS views,
      (SELECT COUNT(*) FROM inquiries i WHERE i.property_id = p.id) AS leads,
      (SELECT COUNT(*) FROM saved_properties s WHERE s.property_id = p.id) AS saves
    FROM properties p WHERE p.owner_id = ? OR p.agent_id = ?
    ORDER BY views DESC`).all(userId, userId) as Row[];

  const totals = props.reduce((acc, p) => ({
    views: acc.views + Number(p.views),
    leads: acc.leads + Number(p.leads),
    saves: acc.saves + Number(p.saves),
    listings: acc.listings + 1,
  }), { views: 0, leads: 0, saves: 0, listings: 0 });

  const daily = db.prepare(`
    SELECT date(v.created_at) AS day, COUNT(*) AS views
    FROM property_views v JOIN properties p ON p.id = v.property_id
    WHERE (p.owner_id = ? OR p.agent_id = ?) AND v.created_at >= datetime('now','-13 days')
    GROUP BY day ORDER BY day ASC`).all(userId, userId) as Row[];

  return { properties: props, totals, daily };
}

export function adminOverview() {
  const db = getDb();
  const pending = db.prepare(`
    SELECT p.*, u.full_name AS owner_name, u.email AS owner_email
    FROM properties p LEFT JOIN users u ON u.id = p.owner_id
    WHERE p.status = 'pending' ORDER BY p.created_at DESC`).all() as Row[];
  const users = db.prepare('SELECT id, email, full_name, phone, role, rs_status, email_verified, phone_verified, is_super_admin, created_at FROM users ORDER BY created_at DESC').all() as Row[];
  const rsAccounts = db.prepare(`
    SELECT id, email, full_name, phone, agency, bio, license_number, website, certificate_no, certificate_issuer,
           certificate_url, total_sites, active_sites, completed_sales, developing_sites, rs_status, created_at
    FROM users WHERE role = 'rs'
    ORDER BY (rs_status = 'pending') DESC, created_at DESC`).all() as Row[];
  const revenue = db.prepare("SELECT COALESCE(SUM(amount),0) AS total FROM payments WHERE status = 'completed'").get() as Row;
  const counts = db.prepare(`SELECT
      (SELECT COUNT(*) FROM properties) AS properties,
      (SELECT COUNT(*) FROM users) AS users,
      (SELECT COUNT(*) FROM forum_topics) AS topics,
      (SELECT COUNT(*) FROM inquiries) AS leads`).get() as Row;
  return {
    pending: pending.map(parseProperty),
    users,
    revenue: Number(revenue.total),
    counts,
    ads: listAllAds(),
    rsAccounts,
    domainBans: listDomainBans(),
  };
}

/** Add one entry to the activity log: the System log (CRUD activity) or the Server log. */
export function addLog(input: {
  kind: 'system' | 'server';
  level?: 'info' | 'warn' | 'error' | 'critical';
  actorId?: string | null;
  actorName?: string | null;
  actorRole?: string | null;
  action: string;
  entity?: string | null;
  entityId?: string | null;
  summary: string;
  detail?: string | null;
}) {
  try {
    getDb().prepare(`INSERT INTO activity_logs (id, kind, level, actor_id, actor_name, actor_role, action, entity, entity_id, summary, detail)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)`).run(
      randomUUID(), input.kind, input.level || 'info', input.actorId ?? null, input.actorName ?? null,
      input.actorRole ?? null, input.action, input.entity ?? null, input.entityId ?? null,
      String(input.summary).slice(0, 300), input.detail ? String(input.detail).slice(0, 1000) : null,
    );
  } catch {
    // A log entry must never break the action it records.
  }
}

/** Latest log entries of one kind, newest first. */
export function listLogs(kind: 'system' | 'server', limit = 50) {
  const safeLimit = Math.min(Math.max(Math.trunc(limit), 1), 200);
  return getDb()
    .prepare('SELECT * FROM activity_logs WHERE kind = ? ORDER BY created_at DESC, rowid DESC LIMIT ?')
    .all(kind, safeLimit) as Row[];
}

/** All log entries of one kind, newest first. Used for file downloads. */
export function listAllLogs(kind: 'system' | 'server') {
  return getDb()
    .prepare('SELECT * FROM activity_logs WHERE kind = ? ORDER BY created_at DESC, rowid DESC LIMIT 20000')
    .all(kind) as Row[];
}

export function deleteProperty(id: string) {
  const db = getDb();
  db.prepare('DELETE FROM property_views WHERE property_id = ?').run(id);
  db.prepare('DELETE FROM saved_properties WHERE property_id = ?').run(id);
  db.prepare('DELETE FROM properties WHERE id = ?').run(id);
}

/**
 * Remove a Real Estate (RS) account and everything it owns: its listings,
 * saved items, notices, reviews and saved searches. Admins only.
 */
export function deleteRsAccount(userId: string) {
  const db = getDb();
  const user = db.prepare('SELECT id, role FROM users WHERE id = ?').get(userId) as Row | undefined;
  if (!user || user.role !== 'rs') return false;

  const props = db.prepare('SELECT id FROM properties WHERE owner_id = ? OR agent_id = ?').all(userId, userId) as Row[];
  for (const p of props) {
    db.prepare('DELETE FROM property_views WHERE property_id = ?').run(p.id);
    db.prepare('DELETE FROM saved_properties WHERE property_id = ?').run(p.id);
    db.prepare('DELETE FROM alert_messages WHERE property_id = ?').run(p.id);
  }
  const searches = db.prepare('SELECT id FROM saved_searches WHERE user_id = ?').all(userId) as Row[];
  for (const s of searches) {
    db.prepare('DELETE FROM alert_messages WHERE saved_search_id = ?').run(s.id);
  }

  db.prepare('DELETE FROM properties WHERE owner_id = ? OR agent_id = ?').run(userId, userId);
  // Ad campaigns booked by this company go with it too.
  db.prepare('DELETE FROM ads WHERE user_id = ?').run(userId);
  db.prepare('DELETE FROM messages WHERE sender_id = ?').run(userId);
  db.prepare('DELETE FROM forum_posts WHERE user_id = ?').run(userId);
  db.prepare('DELETE FROM forum_topics WHERE user_id = ?').run(userId);
  db.prepare('DELETE FROM saved_properties WHERE user_id = ?').run(userId);
  db.prepare('DELETE FROM saved_searches WHERE user_id = ?').run(userId);
  db.prepare('DELETE FROM notifications WHERE user_id = ?').run(userId);
  db.prepare('DELETE FROM agent_reviews WHERE user_id = ? OR agent_id = ?').run(userId, userId);
  db.prepare('DELETE FROM property_views WHERE viewer_id = ?').run(userId);
  db.prepare('DELETE FROM subscriptions WHERE user_id = ?').run(userId);
  db.prepare('DELETE FROM users WHERE id = ?').run(userId);
  return true;
}

export function stats() {
  const db = getDb();
  return db.prepare(`SELECT
      (SELECT COUNT(*) FROM properties WHERE status='available') AS properties,
      (SELECT COUNT(*) FROM users WHERE role='agent') AS agents,
      (SELECT COUNT(*) FROM forum_topics) AS topics`).get() as Row;
}

/**
 * Market numbers, built from the listings we hold.
 * Sale prices and rents are kept apart, so the two do not mix.
 */
export function marketTrends() {
  const db = getDb();

  const areas = db.prepare(`
    SELECT sub_city,
      COUNT(*) AS total,
      SUM(CASE WHEN listing_type = 'sale' THEN 1 ELSE 0 END) AS for_sale,
      SUM(CASE WHEN listing_type = 'rent' THEN 1 ELSE 0 END) AS for_rent,
      AVG(CASE WHEN listing_type = 'sale' AND area_sqm > 0 THEN price / area_sqm END) AS per_sqm,
      AVG(CASE WHEN listing_type = 'rent' THEN price END) AS avg_rent,
      AVG(CASE WHEN listing_type = 'sale' THEN price END) AS avg_sale
    FROM properties WHERE status = 'available' AND sub_city <> ''
    GROUP BY sub_city ORDER BY total DESC`).all() as Row[];

  const types = db.prepare(`
    SELECT property_type,
      COUNT(*) AS total,
      AVG(CASE WHEN listing_type = 'sale' THEN price END) AS avg_sale,
      AVG(CASE WHEN listing_type = 'rent' THEN price END) AS avg_rent
    FROM properties WHERE status = 'available'
    GROUP BY property_type ORDER BY total DESC`).all() as Row[];

  const months = db.prepare(`
    SELECT strftime('%Y-%m', created_at) AS month,
      COUNT(*) AS total,
      SUM(CASE WHEN listing_type = 'sale' THEN 1 ELSE 0 END) AS for_sale,
      SUM(CASE WHEN listing_type = 'rent' THEN 1 ELSE 0 END) AS for_rent
    FROM properties WHERE status = 'available' AND created_at >= date('now', '-6 months')
    GROUP BY month ORDER BY month ASC`).all() as Row[];

  const totals = db.prepare(`
    SELECT
      COUNT(*) AS listings,
      AVG(CASE WHEN listing_type = 'sale' AND area_sqm > 0 THEN price / area_sqm END) AS per_sqm,
      AVG(CASE WHEN listing_type = 'rent' THEN price END) AS avg_rent,
      AVG(CASE WHEN listing_type = 'sale' THEN price END) AS avg_sale
    FROM properties WHERE status = 'available'`).get() as Row;

  const agents = db.prepare("SELECT COUNT(*) AS n FROM users WHERE role = 'agent'").get() as Row;

  const round = (value: unknown) => (value === null || value === undefined ? null : Math.round(Number(value)));
  return {
    totals: {
      listings: Number(totals.listings ?? 0),
      perSqm: round(totals.per_sqm),
      avgRent: round(totals.avg_rent),
      avgSale: round(totals.avg_sale),
      agents: Number(agents.n ?? 0),
    },
    areas: areas.map((row) => ({
      sub_city: String(row.sub_city),
      total: Number(row.total),
      for_sale: Number(row.for_sale),
      for_rent: Number(row.for_rent),
      per_sqm: round(row.per_sqm),
      avg_rent: round(row.avg_rent),
      avg_sale: round(row.avg_sale),
    })),
    types: types.map((row) => ({
      property_type: String(row.property_type),
      total: Number(row.total),
      avg_sale: round(row.avg_sale),
      avg_rent: round(row.avg_rent),
    })),
    months: months.map((row) => ({
      month: String(row.month),
      total: Number(row.total),
      for_sale: Number(row.for_sale),
      for_rent: Number(row.for_rent),
    })),
  };
}

export function findUserByEmail(email: string) {
  return getDb().prepare('SELECT * FROM users WHERE lower(email) = lower(?)').get(email) as Row | undefined;
}

export function findUserByPhone(phone: string) {
  return getDb().prepare('SELECT * FROM users WHERE phone = ?').get(phone) as Row | undefined;
}

export function findUserById(id: string) {
  const row = getDb().prepare('SELECT * FROM users WHERE id = ?').get(id) as Row | undefined;
  if (!row) return null;
  const { password_hash, ...safe } = row;
  return safe;
}

export function createUser(input: {
  email: string; full_name: string; password: string; phone?: string; role?: string;
  email_verified?: boolean; phone_verified?: boolean;
  agency?: string; license_number?: string; bio?: string; avatar_url?: string;
  logo_url?: string; cover_url?: string;
  certificate_no?: string; certificate_issuer?: string; certificate_url?: string; website?: string | null;
  total_sites?: number; active_sites?: number; completed_sales?: number; developing_sites?: number;
}) {
  const db = getDb();
  const id = randomUUID();
  const role = input.role ?? 'user';
  db.prepare(`INSERT INTO users
    (id, email, full_name, phone, password_hash, role, email_verified, phone_verified, avatar_url,
     agency, license_number, bio, website, certificate_no, certificate_issuer, certificate_url,
     total_sites, active_sites, completed_sales, developing_sites, rs_status, logo_url, cover_url)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .run(
      id, input.email.toLowerCase(), input.full_name, input.phone ?? null, hashPassword(input.password),
      role, input.email_verified === false ? 0 : 1, input.phone_verified === false ? 0 : 1, input.avatar_url ?? null,
      input.agency ?? null, input.license_number ?? null, input.bio ?? null, input.website ?? null,
      input.certificate_no ?? null, input.certificate_issuer ?? null, input.certificate_url ?? null,
      input.total_sites ?? 0, input.active_sites ?? 0, input.completed_sales ?? 0, input.developing_sites ?? 0,
      role === 'rs' ? 'pending' : null, input.logo_url ?? null, input.cover_url ?? null,
    );
  return findUserById(id);
}

/** Create an admin account that is not a Super Admin. */
export function createStandardAdminAccount(input: { email: string; full_name: string; password: string }) {
  const user = createUser({ email: input.email, full_name: input.full_name, password: input.password, role: 'admin' });
  if (!user) return null;
  getDb().prepare('UPDATE users SET is_super_admin = 0 WHERE id = ?').run(user.id);
  return findUserById(user.id);
}

/** Admin accounts for the Operations Center. Password data is never returned. */
export function listAdminAccounts() {
  return getDb()
    .prepare("SELECT id, full_name, email, is_super_admin, created_at FROM users WHERE role = 'admin' ORDER BY is_super_admin DESC, created_at ASC, rowid ASC")
    .all() as Row[];
}

export function getEmailDomain(email: string) {
  const clean = String(email || '').trim().toLowerCase();
  const at = clean.lastIndexOf('@');
  return at > 0 ? clean.slice(at + 1) : '';
}

/** Email domains blocked by an admin. */
export function listDomainBans() {
  return getDb().prepare('SELECT * FROM email_domain_bans ORDER BY created_at DESC, rowid DESC').all() as Row[];
}

export function getDomainBan(domain: string) {
  const clean = String(domain || '').trim().toLowerCase();
  if (!clean) return null;
  return (getDb().prepare('SELECT * FROM email_domain_bans WHERE domain = ?').get(clean) as Row | undefined) || null;
}

export function getDomainBanById(id: string) {
  return (getDb().prepare('SELECT * FROM email_domain_bans WHERE id = ?').get(id) as Row | undefined) || null;
}

export function isEmailDomainBanned(email: string) {
  const domain = getEmailDomain(email);
  return domain ? Boolean(getDomainBan(domain)) : false;
}

export function createDomainBan(input: { domain: string; reason: string; createdBy?: string | null; createdByName?: string | null }) {
  const id = randomUUID();
  const domain = String(input.domain || '').trim().toLowerCase();
  getDb()
    .prepare('INSERT INTO email_domain_bans (id, domain, reason, created_by, created_by_name) VALUES (?,?,?,?,?)')
    .run(id, domain, String(input.reason || '').slice(0, 300), input.createdBy ?? null, input.createdByName ?? null);
  return getDomainBanById(id);
}

export function deleteDomainBan(id: string) {
  const row = getDomainBanById(id);
  if (!row) return null;
  getDb().prepare('DELETE FROM email_domain_bans WHERE id = ?').run(id);
  return row;
}

/** Change a user's email after an admin correction. The new address must be checked before login. */
export function updateUserEmail(userId: string, email: string) {
  const clean = String(email || '').trim().toLowerCase();
  getDb().prepare('UPDATE users SET email = ?, email_verified = 0 WHERE id = ?').run(clean, userId);
  revokeSessionsForUser(userId);
}

/** End every active login for one account. */
export function revokeSessionsForUser(userId: string) {
  return Number((getDb().prepare('UPDATE sessions SET revoked = 1 WHERE revoked = 0 AND user_id = ?').run(userId) as { changes?: number }).changes || 0);
}

/** End every active login for accounts on a banned email domain. */
export function revokeSessionsForDomain(domain: string) {
  const clean = String(domain || '').trim().toLowerCase();
  const users = getDb().prepare("SELECT id FROM users WHERE lower(substr(email, instr(email, '@') + 1)) = ?").all(clean) as Row[];
  let total = 0;
  for (const u of users) total += revokeSessionsForUser(String(u.id));
  return { users: users.length, sessions: total };
}

/** Delete an account and every row it owns. Admin accounts are refused here. */
export function deleteUserAccount(userId: string) {
  const db = getDb();
  const user = db.prepare('SELECT id, role, email FROM users WHERE id = ?').get(userId) as Row | undefined;
  if (!user || user.role === 'admin') return false;

  const props = db.prepare('SELECT id FROM properties WHERE owner_id = ? OR agent_id = ?').all(userId, userId) as Row[];
  for (const p of props) {
    db.prepare('DELETE FROM property_views WHERE property_id = ?').run(p.id);
    db.prepare('DELETE FROM saved_properties WHERE property_id = ?').run(p.id);
    db.prepare('DELETE FROM alert_messages WHERE property_id = ?').run(p.id);
  }
  const searches = db.prepare('SELECT id FROM saved_searches WHERE user_id = ?').all(userId) as Row[];
  for (const s of searches) db.prepare('DELETE FROM alert_messages WHERE saved_search_id = ?').run(s.id);

  db.prepare('DELETE FROM properties WHERE owner_id = ? OR agent_id = ?').run(userId, userId);
  db.prepare('DELETE FROM ads WHERE user_id = ?').run(userId);
  db.prepare('DELETE FROM messages WHERE sender_id = ?').run(userId);
  db.prepare('DELETE FROM forum_posts WHERE user_id = ?').run(userId);
  db.prepare('DELETE FROM forum_topics WHERE user_id = ?').run(userId);
  db.prepare('DELETE FROM saved_properties WHERE user_id = ?').run(userId);
  db.prepare('DELETE FROM saved_searches WHERE user_id = ?').run(userId);
  db.prepare('DELETE FROM notifications WHERE user_id = ?').run(userId);
  db.prepare('DELETE FROM agent_reviews WHERE user_id = ? OR agent_id = ?').run(userId, userId);
  db.prepare('DELETE FROM property_views WHERE viewer_id = ?').run(userId);
  db.prepare('DELETE FROM subscriptions WHERE user_id = ?').run(userId);
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
  if (user.email) db.prepare('DELETE FROM email_codes WHERE email = ?').run(String(user.email).toLowerCase());
  db.prepare('DELETE FROM users WHERE id = ?').run(userId);
  return true;
}

/** An admin approves or rejects a Real Estate (RS) account. A rejection keeps the admin's reason. */
export function setRsStatus(userId: string, status: 'pending' | 'approved' | 'rejected', rejectReason?: string | null) {
  getDb()
    .prepare('UPDATE users SET rs_status = ?, rs_reject_reason = ? WHERE id = ?')
    .run(status, status === 'rejected' ? rejectReason ?? null : null, userId);
}

export function updateUserPhone(userId: string, phone: string) {
  getDb().prepare('UPDATE users SET phone = ? WHERE id = ?').run(phone, userId);
}

/** Change the company details or the figures of a Real Estate (RS) account. */
export function updateUserFields(userId: string, fields: Record<string, string | number | null>) {
  const allowed = [
    'full_name', 'phone', 'avatar_url', 'agency', 'license_number', 'bio', 'website', 'logo_url', 'cover_url',
    'certificate_no', 'certificate_issuer', 'certificate_url',
    'total_sites', 'active_sites', 'completed_sales', 'developing_sites',
  ];
  const keys = Object.keys(fields).filter((key) => allowed.includes(key));
  if (!keys.length) return;
  getDb().prepare(`UPDATE users SET ${keys.map((key) => `${key} = ?`).join(', ')} WHERE id = ?`)
    .run(...keys.map((key) => fields[key]), userId);
}

export function updateUserPassword(userId: string, password: string) {
  getDb().prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(password), userId);
}

export function markEmailVerified(userId: string) {
  getDb().prepare('UPDATE users SET email_verified = 1 WHERE id = ?').run(userId);
}

/** The code came to the phone and the mail, so both contacts are checked now. */
export function markPhoneVerified(userId: string) {
  getDb().prepare('UPDATE users SET phone_verified = 1, email_verified = 1 WHERE id = ?').run(userId);
}

export function deleteUser(userId: string) {
  getDb().prepare('DELETE FROM users WHERE id = ?').run(userId);
}

export function saveEmailCode(email: string, codeHash: string, minutes: number) {
  getDb().prepare(
    `INSERT INTO email_codes (email, code_hash, expires_at, attempts, sent_at)
     VALUES (?, ?, datetime('now', ?), 0, datetime('now'))
     ON CONFLICT(email) DO UPDATE SET code_hash = excluded.code_hash, expires_at = excluded.expires_at, attempts = 0, sent_at = datetime('now')`
  ).run(email.toLowerCase(), codeHash, `+${minutes} minutes`);
}

export function readEmailCode(email: string) {
  return getDb().prepare("SELECT *, (expires_at > datetime('now')) AS still_valid FROM email_codes WHERE email = ?")
    .get(email.toLowerCase()) as Row | undefined;
}

export function bumpEmailCodeAttempts(email: string) {
  getDb().prepare('UPDATE email_codes SET attempts = attempts + 1 WHERE email = ?').run(email.toLowerCase());
}

export function clearEmailCode(email: string) {
  getDb().prepare('DELETE FROM email_codes WHERE email = ?').run(email.toLowerCase());
}

export function savePhoneCode(phone: string, codeHash: string, minutes: number) {
  getDb().prepare(
    `INSERT INTO phone_codes (phone, code_hash, expires_at, attempts, sent_at)
     VALUES (?, ?, datetime('now', ?), 0, datetime('now'))
     ON CONFLICT(phone) DO UPDATE SET code_hash = excluded.code_hash, expires_at = excluded.expires_at, attempts = 0, sent_at = datetime('now')`
  ).run(phone, codeHash, `+${minutes} minutes`);
}

export function readPhoneCode(phone: string) {
  return getDb().prepare("SELECT *, (expires_at > datetime('now')) AS still_valid FROM phone_codes WHERE phone = ?")
    .get(phone) as Row | undefined;
}

export function bumpPhoneCodeAttempts(phone: string) {
  getDb().prepare('UPDATE phone_codes SET attempts = attempts + 1 WHERE phone = ?').run(phone);
}

export function clearPhoneCode(phone: string) {
  getDb().prepare('DELETE FROM phone_codes WHERE phone = ?').run(phone);
}

export function verifyPassword(hash: string, password: string) {
  const [salt, stored] = String(hash).split(':');
  if (!salt || !stored) return false;
  const check = scryptSync(password, salt, 64).toString('hex');
  return check === stored;
}

export function toggleSaved(userId: string, propertyId: string) {
  const db = getDb();
  const existing = db.prepare('SELECT 1 FROM saved_properties WHERE user_id = ? AND property_id = ?').get(userId, propertyId);
  if (existing) {
    db.prepare('DELETE FROM saved_properties WHERE user_id = ? AND property_id = ?').run(userId, propertyId);
    return false;
  }
  db.prepare('INSERT INTO saved_properties (user_id, property_id) VALUES (?,?)').run(userId, propertyId);
  return true;
}

export function listSaved(userId: string) {
  const db = getDb();
  const rows = db.prepare(`
    SELECT p.* FROM saved_properties s JOIN properties p ON p.id = s.property_id
    WHERE s.user_id = ? ORDER BY s.created_at DESC`).all(userId) as Row[];
  return rows.map(parseProperty);
}

/* ------------------------------------------------------------------ */
/* Saved searches and alerts                                           */
/* ------------------------------------------------------------------ */

export type SavedSearchFilters = {
  listing_type?: string;
  sub_city?: string;
  property_type?: string;
  min_price?: number;
  max_price?: number;
  bedrooms?: number;
  bathrooms?: number;
  q?: string;
  min_lat?: number;
  max_lat?: number;
  min_lng?: number;
  max_lng?: number;
  near_lat?: number;
  near_lng?: number;
  radius_km?: number;
};

export type SavedSearch = {
  id: string;
  user_id: string;
  name: string;
  filters: SavedSearchFilters;
  alerts_on: boolean;
  created_at: string;
  last_alert_at: string | null;
  new_matches: number;
};

function parseSavedSearch(row: Row): SavedSearch {
  return {
    id: row.id,
    user_id: row.user_id,
    name: row.name,
    filters: JSON.parse(row.filters || '{}'),
    alerts_on: Boolean(row.alerts_on),
    created_at: row.created_at,
    last_alert_at: row.last_alert_at ?? null,
    new_matches: Number(row.new_matches ?? 0),
  };
}

/** Turn the saved search filters into the arguments that listProperties takes. */
export function propertyFilterFor(filters: SavedSearchFilters): PropertyFilter {
  return {
    listingType: filters.listing_type === 'rent' ? 'rent' : filters.listing_type === 'buy' ? 'sale' : undefined,
    subCity: filters.sub_city || undefined,
    propertyType: filters.property_type || undefined,
    q: filters.q || undefined,
    minPrice: filters.min_price,
    maxPrice: filters.max_price,
    bedrooms: filters.bedrooms,
    bathrooms: filters.bathrooms,
    minLat: filters.min_lat,
    maxLat: filters.max_lat,
    minLng: filters.min_lng,
    maxLng: filters.max_lng,
    nearLat: filters.near_lat,
    nearLng: filters.near_lng,
    radiusKm: filters.radius_km,
    limit: 500,
  };
}

export function createSavedSearch(userId: string, name: string, filters: SavedSearchFilters) {
  const db = getDb();
  const id = randomUUID();
  db.prepare('INSERT INTO saved_searches (id, user_id, name, filters) VALUES (?,?,?,?)')
    .run(id, userId, name.slice(0, 120), JSON.stringify(filters));
  return listSavedSearches(userId).find((search) => search.id === id) ?? null;
}

export function listSavedSearches(userId: string): SavedSearch[] {
  const db = getDb();
  const rows = db.prepare(`
    SELECT s.*, (SELECT COUNT(*) FROM alert_messages a WHERE a.saved_search_id = s.id) AS new_matches
    FROM saved_searches s WHERE s.user_id = ? ORDER BY s.created_at DESC`).all(userId) as Row[];
  return rows.map(parseSavedSearch);
}

export function deleteSavedSearch(userId: string, id: string) {
  const db = getDb();
  const row = db.prepare('SELECT id FROM saved_searches WHERE id = ? AND user_id = ?').get(id, userId);
  if (!row) return false;
  db.prepare('DELETE FROM alert_messages WHERE saved_search_id = ?').run(id);
  db.prepare('DELETE FROM saved_searches WHERE id = ?').run(id);
  return true;
}

export function setSavedSearchAlerts(userId: string, id: string, alertsOn: boolean) {
  const db = getDb();
  const row = db.prepare('SELECT id FROM saved_searches WHERE id = ? AND user_id = ?').get(id, userId);
  if (!row) return false;
  db.prepare('UPDATE saved_searches SET alerts_on = ? WHERE id = ?').run(alertsOn ? 1 : 0, id);
  return true;
}

/**
 * Look for saved searches that match a listing and record one alert for each.
 * Safe to call again: a search never gets the same listing twice.
 */
export function recordAlertsForProperty(propertyId: string) {
  const db = getDb();
  const property = getProperty(propertyId);
  if (!property || property.status !== 'available') return [];

  const searches = db.prepare('SELECT * FROM saved_searches WHERE alerts_on = 1').all() as Row[];
  const created: Array<{
    id: string;
    search_name: string;
    user_id: string;
    user_email: string;
    user_name: string;
    property_title: string;
    property_id: string;
    property_price: number;
    sub_city: string;
  }> = [];

  for (const row of searches) {
    const search = parseSavedSearch(row);
    if (search.user_id === property.owner_id) continue;

    const found = listProperties(propertyFilterFor(search.filters)).some((item) => item.id === propertyId);
    if (!found) continue;

    const id = randomUUID();
    const result = db.prepare('INSERT OR IGNORE INTO alert_messages (id, saved_search_id, property_id) VALUES (?,?,?)')
      .run(id, search.id, propertyId);

    let alertId: string = id;
    if (Number(result.changes) === 0) {
      // The match was recorded on an earlier run. Send it again only when the
      // earlier mail did not go out, so a failed send is not lost.
      const existing = db.prepare('SELECT id, emailed_at FROM alert_messages WHERE saved_search_id = ? AND property_id = ?')
        .get(search.id, propertyId) as Row | undefined;
      if (!existing || existing.emailed_at) continue;
      alertId = String(existing.id);
    } else {
      db.prepare("UPDATE saved_searches SET last_alert_at = datetime('now') WHERE id = ?").run(search.id);
    }
    const owner = findUserById(search.user_id);
    if (!owner) continue;
    created.push({
      id: alertId,
      search_name: search.name,
      user_id: search.user_id,
      user_email: String(owner.email),
      user_name: String(owner.full_name),
      property_title: String(property.title),
      property_id: propertyId,
      property_price: Number(property.price),
      sub_city: String(property.sub_city || ''),
    });
  }

  return created;
}

export function markAlertEmailed(id: string) {
  getDb().prepare("UPDATE alert_messages SET emailed_at = datetime('now') WHERE id = ?").run(id);
}

export function listAlertsForUser(userId: string, limit = 20) {
  const db = getDb();
  return db.prepare(`
    SELECT a.id, a.created_at, a.emailed_at, s.name AS search_name, p.id AS property_id,
           p.title, p.price, p.sub_city, p.listing_type, p.images
    FROM alert_messages a
    JOIN saved_searches s ON s.id = a.saved_search_id
    JOIN properties p ON p.id = a.property_id
    WHERE s.user_id = ?
    ORDER BY a.created_at DESC LIMIT ?`).all(userId, limit) as Row[];
}

/** Listings that went live recently, used by the alert run. */
export function recentlyAvailableProperties(days = 30) {
  const db = getDb();
  return db.prepare(`
    SELECT id FROM properties
    WHERE status = 'available' AND created_at >= datetime('now', ?)
    ORDER BY created_at DESC`).all(`-${days} days`) as Row[];
}

/* ------------------------------------------------------------------ */
/* Notices                                                              */
/* ------------------------------------------------------------------ */

export function createNotification(input: { userId: string; kind: string; subject: string; body: string }) {
  const db = getDb();
  const id = randomUUID();
  db.prepare('INSERT INTO notifications (id, user_id, kind, subject, body) VALUES (?,?,?,?,?)')
    .run(id, input.userId, input.kind, input.subject, input.body);
  return id;
}

export function listNotifications(userId: string, limit = 20) {
  return getDb()
    .prepare('SELECT id, kind, subject, body, created_at FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT ?')
    .all(userId, limit) as Row[];
}

/* ------------------------------------------------------------------ */
/* Operations center: settings, sessions, jobs, backups, log search    */
/* ------------------------------------------------------------------ */

export function getAppSetting(key: string): string | null {
  const row = getDb().prepare('SELECT value FROM app_settings WHERE key = ?').get(key) as Row | undefined;
  return row && row.value !== null && row.value !== undefined ? String(row.value) : null;
}

export function setAppSetting(key: string, value: string) {
  getDb()
    .prepare("INSERT INTO app_settings (key, value, updated_at) VALUES (?, ?, datetime('now')) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')")
    .run(key, value);
}

/** Start a signed-in session and return its id, which is kept inside the login cookie. */
export function createSession(userId: string, days = 7, meta?: { ip?: string | null; userAgent?: string | null }) {
  const id = randomUUID();
  getDb()
    .prepare("INSERT INTO sessions (id, user_id, expires_at, ip, user_agent) VALUES (?, ?, datetime('now', ?), ?, ?)")
    .run(id, userId, `+${Math.max(1, Math.trunc(days))} days`, meta?.ip ? String(meta.ip).slice(0, 80) : null, meta?.userAgent ? String(meta.userAgent).slice(0, 200) : null);
  return id;
}

export function sessionIsActive(id: string): boolean {
  if (!id) return false;
  const row = getDb()
    .prepare("SELECT id FROM sessions WHERE id = ? AND revoked = 0 AND expires_at > datetime('now')")
    .get(id) as Row | undefined;
  return Boolean(row);
}

/** Keep the last-seen time fresh, at most once every 30 seconds for each session. */
export function touchSession(id: string) {
  getDb()
    .prepare("UPDATE sessions SET last_seen = datetime('now') WHERE id = ? AND last_seen < datetime('now', '-30 seconds')")
    .run(id);
}

export function revokeSession(id: string) {
  if (!id) return;
  getDb().prepare('UPDATE sessions SET revoked = 1 WHERE id = ?').run(id);
}

/** Force every login on the platform to end. */
export function revokeAllSessions() {
  return Number((getDb().prepare('UPDATE sessions SET revoked = 1 WHERE revoked = 0').run() as { changes?: number }).changes || 0);
}

/** Sessions that were used in the last few minutes and are still valid. */
export function countActiveSessions(minutes = 15) {
  const row = getDb()
    .prepare("SELECT COUNT(*) AS n FROM sessions WHERE revoked = 0 AND expires_at > datetime('now') AND last_seen >= datetime('now', ?)")
    .get(`-${Math.max(1, Math.trunc(minutes))} minutes`) as Row;
  return Number(row?.n || 0);
}

/** Remove old ended or expired session rows. */
export function pruneSessions() {
  getDb().prepare("DELETE FROM sessions WHERE expires_at <= datetime('now', '-7 days')").run();
}

export function createJob(input: {
  kind: string;
  title: string;
  payload?: string | null;
  status?: 'pending' | 'completed' | 'failed' | 'cancelled';
  attempts?: number;
  error?: string | null;
  result?: string | null;
}) {
  const id = randomUUID();
  const status = input.status || 'pending';
  const done = status !== 'pending';
  getDb()
    .prepare(`INSERT INTO jobs (id, kind, title, payload, status, attempts, error, result, started_at, finished_at)
      VALUES (?,?,?,?,?,?,?,?, ${done ? "datetime('now')" : 'NULL'}, ${done ? "datetime('now')" : 'NULL'})`)
    .run(
      id, input.kind, String(input.title).slice(0, 200), input.payload ?? null, status,
      Math.max(0, Math.trunc(input.attempts || 0)), input.error ? String(input.error).slice(0, 500) : null,
      input.result ? String(input.result).slice(0, 500) : null,
    );
  return id;
}

export function getJob(id: string) {
  return (getDb().prepare('SELECT * FROM jobs WHERE id = ?').get(id) as Row | undefined) || null;
}

export function listJobs(limit = 100) {
  const safe = Math.min(Math.max(Math.trunc(limit), 1), 200);
  return getDb().prepare('SELECT * FROM jobs ORDER BY created_at DESC, rowid DESC LIMIT ?').all(safe) as Row[];
}

export function jobStatusCounts() {
  const rows = getDb().prepare('SELECT status, COUNT(*) AS n FROM jobs GROUP BY status').all() as Row[];
  const counts: Record<string, number> = { pending: 0, completed: 0, failed: 0, cancelled: 0 };
  for (const r of rows) counts[String(r.status)] = Number(r.n);
  return counts;
}

export function markJobCompleted(id: string, result?: string | null) {
  getDb()
    .prepare("UPDATE jobs SET status = 'completed', error = NULL, result = ?, attempts = attempts + 1, started_at = COALESCE(started_at, datetime('now')), finished_at = datetime('now') WHERE id = ?")
    .run(result ? String(result).slice(0, 500) : null, id);
}

export function markJobFailed(id: string, error: string) {
  getDb()
    .prepare("UPDATE jobs SET status = 'failed', error = ?, attempts = attempts + 1, started_at = COALESCE(started_at, datetime('now')), finished_at = datetime('now') WHERE id = ?")
    .run(String(error).slice(0, 500), id);
}

export function markJobPending(id: string) {
  return Number((getDb()
    .prepare("UPDATE jobs SET status = 'pending', error = NULL, result = NULL, started_at = datetime('now'), finished_at = NULL WHERE id = ?")
    .run(id) as { changes?: number }).changes || 0);
}

export function cancelJobRow(id: string) {
  return Number((getDb()
    .prepare("UPDATE jobs SET status = 'cancelled', finished_at = datetime('now') WHERE id = ? AND status IN ('pending', 'failed', 'running')")
    .run(id) as { changes?: number }).changes || 0);
}

export function pruneJobs(keepDays = 7) {
  getDb()
    .prepare("DELETE FROM jobs WHERE status IN ('completed', 'cancelled') AND created_at < datetime('now', ?)")
    .run(`-${Math.max(1, Math.trunc(keepDays))} days`);
}

/** Move active ads that used all their paid shown days to ended. Returns the number of ads changed. */
export function expireFinishedAds() {
  // An ad that used its last shown day today keeps showing until the UTC day ends.
  return Number((getDb()
    .prepare("UPDATE ads SET status = 'expired' WHERE status = 'active' AND shown_days > 0 AND days_shown >= shown_days AND (last_shown_on IS NULL OR last_shown_on < date('now'))")
    .run() as { changes?: number }).changes || 0);
}

export function insertBackup(input: {
  id?: string; filename: string; size_bytes?: number; status: string; kind: string;
  note?: string | null; error?: string | null; created_by?: string | null;
}) {
  const id = input.id || randomUUID();
  getDb()
    .prepare('INSERT INTO backups (id, filename, size_bytes, status, kind, note, error, created_by) VALUES (?,?,?,?,?,?,?,?)')
    .run(id, input.filename, Math.max(0, Math.trunc(input.size_bytes || 0)), input.status, input.kind, input.note ? String(input.note).slice(0, 300) : null, input.error ? String(input.error).slice(0, 500) : null, input.created_by ?? null);
  return id;
}

export function listBackups(limit = 25) {
  const safe = Math.min(Math.max(Math.trunc(limit), 1), 100);
  return getDb().prepare('SELECT * FROM backups ORDER BY created_at DESC, rowid DESC LIMIT ?').all(safe) as Row[];
}

export function getBackup(id: string) {
  return (getDb().prepare('SELECT * FROM backups WHERE id = ?').get(id) as Row | undefined) || null;
}

/** Delete older automatic backups from the history. Returns their filenames so the files can go too. */
export function pruneAutomaticBackups(keep = 10) {
  const rows = getDb()
    .prepare("SELECT id, filename FROM backups WHERE kind = 'automatic' ORDER BY created_at DESC, rowid DESC LIMIT -1 OFFSET ?")
    .all(Math.max(1, Math.trunc(keep))) as Row[];
  for (const row of rows) getDb().prepare('DELETE FROM backups WHERE id = ?').run(row.id);
  return rows.map((row) => String(row.filename));
}

export type LogQuery = {
  kind?: 'system' | 'server' | 'all';
  level?: string;
  from?: string;
  to?: string;
  actor?: string;
  module?: string;
  q?: string;
  limit?: number;
};

export function logWhere(filters: LogQuery): { where: string; params: string[] } {
  const clauses: string[] = [];
  const params: string[] = [];
  const kind = filters.kind === 'server' ? 'server' : filters.kind === 'system' ? 'system' : 'all';
  if (kind !== 'all') { clauses.push('kind = ?'); params.push(kind); }
  const level = String(filters.level || '').toLowerCase();
  if (['info', 'warn', 'error', 'critical'].includes(level)) { clauses.push('level = ?'); params.push(level); }
  if (filters.from && /^\d{4}-\d{2}-\d{2}$/.test(filters.from)) { clauses.push('date(created_at) >= ?'); params.push(filters.from); }
  if (filters.to && /^\d{4}-\d{2}-\d{2}$/.test(filters.to)) { clauses.push('date(created_at) <= ?'); params.push(filters.to); }
  const actor = String(filters.actor || '').trim().slice(0, 120);
  if (actor) {
    clauses.push('(actor_name LIKE ? OR actor_role LIKE ? OR actor_id LIKE ?)');
    const like = `%${actor}%`;
    params.push(like, like, like);
  }
  const actionFilter = String(filters.module || '').trim().slice(0, 120);
  if (actionFilter) {
    clauses.push('(action LIKE ? OR entity LIKE ?)');
    params.push(`%${actionFilter}%`, `%${actionFilter}%`);
  }
  const q = String(filters.q || '').trim().slice(0, 120);
  if (q) {
    clauses.push('(summary LIKE ? OR detail LIKE ? OR entity_id LIKE ?)');
    const like = `%${q}%`;
    params.push(like, like, like);
  }
  return { where: clauses.length ? `WHERE ${clauses.join(' AND ')}` : '', params };
}

/** Log entries that match the admin filter, newest first. */
export function queryLogs(filters: LogQuery) {
  const safeLimit = Math.min(Math.max(Math.trunc(filters.limit || 100), 1), 500);
  const { where, params } = logWhere(filters);
  return getDb()
    .prepare(`SELECT * FROM activity_logs ${where} ORDER BY created_at DESC, rowid DESC LIMIT ?`)
    .all(...params, safeLimit) as Row[];
}

/** Log entries for a file export, newest first, capped for safety. */
export function exportLogs(filters: LogQuery, max = 20000) {
  const { where, params } = logWhere(filters);
  return getDb()
    .prepare(`SELECT * FROM activity_logs ${where} ORDER BY created_at DESC, rowid DESC LIMIT ?`)
    .all(...params, Math.min(Math.max(Math.trunc(max), 1), 50000)) as Row[];
}

export function listLogsBefore(cutoff: string, limit = 50000) {
  const safe = Math.min(Math.max(Math.trunc(limit), 1), 50000);
  return getDb()
    .prepare('SELECT * FROM activity_logs WHERE created_at < ? ORDER BY created_at ASC, rowid ASC LIMIT ?')
    .all(cutoff, safe) as Row[];
}

export function deleteLogsBefore(cutoff: string, limit = 5000) {
  const rows = getDb()
    .prepare('SELECT id FROM activity_logs WHERE created_at < ? ORDER BY created_at ASC LIMIT ?')
    .all(cutoff, limit) as Row[];
  for (const row of rows) getDb().prepare('DELETE FROM activity_logs WHERE id = ?').run(row.id);
  return rows.length;
}

/** Table row counts for the read-only diagnostics panel. */
export function tableRowCounts() {
  const db = getDb();
  const tables = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all() as Row[];
  return tables.map((t) => {
    const name = String(t.name);
    const count = db.prepare(`SELECT COUNT(*) AS n FROM "${name.replace(/"/g, '""')}"`).get() as Row;
    return { table: name, rows: Number(count.n) };
  });
}

/** Read-only database size and page numbers for the diagnostics panel. */
export function databaseStats() {
  const db = getDb();
  const fileSize = (file: string) => { try { return fs.statSync(file).size; } catch { return 0; } };
  const pageCount = Number((db.prepare('PRAGMA page_count').get() as Row)?.page_count || 0);
  const pageSize = Number((db.prepare('PRAGMA page_size').get() as Row)?.page_size || 0);
  const freelist = Number((db.prepare('PRAGMA freelist_count').get() as Row)?.freelist_count || 0);
  const journal = (db.prepare('PRAGMA journal_mode').get() as Row)?.journal_mode || 'unknown';
  return {
    dbBytes: fileSize(DB_FILE),
    walBytes: fileSize(DB_FILE + '-wal'),
    pageCount,
    pageSize,
    freelistPages: freelist,
    journalMode: String(journal),
    connections: 1,
    driver: 'SQLite (node:sqlite)',
  };
}
