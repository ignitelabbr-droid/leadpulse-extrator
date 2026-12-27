const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(__dirname, '..', 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'leads.db');
const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;

  CREATE TABLE IF NOT EXISTS leads (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    dedup_key TEXT UNIQUE NOT NULL,
    place_id TEXT DEFAULT '',
    name TEXT NOT NULL,
    niche TEXT DEFAULT '',
    city TEXT DEFAULT '',
    search_query TEXT DEFAULT '',
    phone TEXT DEFAULT '',
    phone_digits TEXT DEFAULT '',
    is_whatsapp INTEGER DEFAULT 0,
    whatsapp_link TEXT DEFAULT '',
    instagram TEXT DEFAULT '',
    facebook TEXT DEFAULT '',
    tiktok TEXT DEFAULT '',
    address TEXT DEFAULT '',
    booking_link TEXT DEFAULT '',
    website TEXT DEFAULT '',
    maps_url TEXT DEFAULT '',
    created_at TEXT DEFAULT (datetime('now', 'localtime')),
    updated_at TEXT DEFAULT (datetime('now', 'localtime'))
  );

  CREATE INDEX IF NOT EXISTS idx_leads_phone_digits ON leads(phone_digits);
  CREATE INDEX IF NOT EXISTS idx_leads_place_id ON leads(place_id);
  CREATE INDEX IF NOT EXISTS idx_leads_niche ON leads(niche);
  CREATE INDEX IF NOT EXISTS idx_leads_city ON leads(city);

  CREATE TABLE IF NOT EXISTS jobs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    niche TEXT NOT NULL,
    city TEXT NOT NULL,
    query TEXT NOT NULL,
    max_results INTEGER DEFAULT 30,
    status TEXT DEFAULT 'running',
    found_count INTEGER DEFAULT 0,
    new_count INTEGER DEFAULT 0,
    duplicate_count INTEGER DEFAULT 0,
    error_message TEXT DEFAULT '',
    started_at TEXT DEFAULT (datetime('now', 'localtime')),
    finished_at TEXT DEFAULT ''
  );
`);

// Migração segura para bancos já criados anteriormente
const existingCols = new Set(
  db.prepare('PRAGMA table_info(leads)').all().map((col) => col.name)
);
if (!existingCols.has('facebook')) {
  db.exec("ALTER TABLE leads ADD COLUMN facebook TEXT DEFAULT ''");
}
if (!existingCols.has('tiktok')) {
  db.exec("ALTER TABLE leads ADD COLUMN tiktok TEXT DEFAULT ''");
}

function normalizeKeyText(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function buildDedupKey(lead) {
  if (lead.place_id) {
    return `place:${lead.place_id}`;
  }
  if (lead.phone_digits && lead.phone_digits.length >= 10) {
    return `phone:${lead.phone_digits}`;
  }
  return `name_addr:${normalizeKeyText(lead.name)}|${normalizeKeyText(lead.address)}`;
}

/**
 * Busca duplicado por place_id, phone_digits ou dedup_key.
 */
function findExistingLead(lead) {
  if (lead.place_id) {
    const byPlace = db.prepare('SELECT * FROM leads WHERE place_id = ? LIMIT 1').get(lead.place_id);
    if (byPlace) return byPlace;
  }
  if (lead.phone_digits && lead.phone_digits.length >= 10) {
    const byPhone = db.prepare('SELECT * FROM leads WHERE phone_digits = ? LIMIT 1').get(lead.phone_digits);
    if (byPhone) return byPhone;
  }
  const key = buildDedupKey(lead);
  const byKey = db.prepare('SELECT * FROM leads WHERE dedup_key = ? LIMIT 1').get(key);
  if (byKey) return byKey;

  // Fallback por nome + endereço normalizados
  const normName = normalizeKeyText(lead.name);
  const normAddr = normalizeKeyText(lead.address);
  if (normName && normAddr) {
    const altKey = `name_addr:${normName}|${normAddr}`;
    const byAlt = db.prepare('SELECT * FROM leads WHERE dedup_key = ? LIMIT 1').get(altKey);
    if (byAlt) return byAlt;
  }

  return null;
}

/**
 * Salva lead ou detecta duplicado (preenchendo campos vazios se o novo registro tiver mais dados).
 */
function upsertLead(lead) {
  const existing = findExistingLead(lead);

  if (existing) {
    // Enriquece campos que estavam vazios no registro existente
    const mergedPhone = existing.phone || lead.phone || '';
    const mergedDigits = existing.phone_digits || lead.phone_digits || '';
    const mergedIsWa = existing.is_whatsapp || (lead.is_whatsapp ? 1 : 0);
    const mergedWaLink = existing.whatsapp_link || lead.whatsapp_link || '';
    const mergedIg = existing.instagram || lead.instagram || '';
    const mergedFb = existing.facebook || lead.facebook || '';
    const mergedTt = existing.tiktok || lead.tiktok || '';
    const mergedBooking = existing.booking_link || lead.booking_link || '';
    const mergedWebsite = existing.website || lead.website || '';
    const mergedAddress = existing.address || lead.address || '';

    db.prepare(`
      UPDATE leads
      SET phone = ?,
          phone_digits = ?,
          is_whatsapp = ?,
          whatsapp_link = ?,
          instagram = ?,
          facebook = ?,
          tiktok = ?,
          booking_link = ?,
          website = ?,
          address = ?,
          updated_at = datetime('now', 'localtime')
      WHERE id = ?
    `).run(
      mergedPhone,
      mergedDigits,
      mergedIsWa,
      mergedWaLink,
      mergedIg,
      mergedFb,
      mergedTt,
      mergedBooking,
      mergedWebsite,
      mergedAddress,
      existing.id
    );

    const updated = db.prepare('SELECT * FROM leads WHERE id = ?').get(existing.id);
    return { isDuplicate: true, lead: updated };
  }

  const dedupKey = buildDedupKey(lead);
  const info = db.prepare(`
    INSERT INTO leads (
      dedup_key, place_id, name, niche, city, search_query,
      phone, phone_digits, is_whatsapp, whatsapp_link,
      instagram, facebook, tiktok, address, booking_link, website, maps_url
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    dedupKey,
    lead.place_id || '',
    lead.name || 'Sem nome',
    lead.niche || '',
    lead.city || '',
    lead.search_query || '',
    lead.phone || '',
    lead.phone_digits || '',
    lead.is_whatsapp ? 1 : 0,
    lead.whatsapp_link || '',
    lead.instagram || '',
    lead.facebook || '',
    lead.tiktok || '',
    lead.address || '',
    lead.booking_link || '',
    lead.website || '',
    lead.maps_url || ''
  );

  const inserted = db.prepare('SELECT * FROM leads WHERE id = ?').get(info.lastInsertRowid);
  return { isDuplicate: false, lead: inserted };
}

function queryLeads(filters = {}) {
  const where = [];
  const params = [];

  if (filters.niche && filters.niche !== 'all') {
    where.push('niche = ?');
    params.push(filters.niche);
  }
  if (filters.city && filters.city !== 'all') {
    where.push('city LIKE ?');
    params.push(`%${filters.city}%`);
  }
  if (filters.onlyWhatsapp === '1' || filters.onlyWhatsapp === true) {
    where.push('is_whatsapp = 1');
  }
  if (filters.onlyWithInstagram === '1' || filters.onlyWithInstagram === true) {
    where.push("instagram != ''");
  }
  if (filters.onlyWithBooking === '1' || filters.onlyWithBooking === true) {
    where.push("booking_link != ''");
  }
  if (filters.search) {
    where.push('(name LIKE ? OR phone LIKE ? OR address LIKE ? OR instagram LIKE ? OR city LIKE ?)');
    const q = `%${filters.search}%`;
    params.push(q, q, q, q, q);
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const sql = `SELECT * FROM leads ${whereSql} ORDER BY id DESC`;
  return db.prepare(sql).all(...params);
}

function getStats() {
  const totals = db.prepare(`
    SELECT
      COUNT(*) AS total,
      SUM(CASE WHEN is_whatsapp = 1 THEN 1 ELSE 0 END) AS with_whatsapp,
      SUM(CASE WHEN instagram != '' THEN 1 ELSE 0 END) AS with_instagram,
      SUM(CASE WHEN booking_link != '' THEN 1 ELSE 0 END) AS with_booking
    FROM leads
  `).get();

  const byNiche = db.prepare(`
    SELECT niche, COUNT(*) AS count
    FROM leads
    GROUP BY niche
    ORDER BY count DESC
  `).all();

  const cities = db.prepare(`
    SELECT DISTINCT city FROM leads WHERE city != '' ORDER BY city ASC
  `).all().map((r) => r.city);

  return {
    total: totals.total || 0,
    with_whatsapp: totals.with_whatsapp || 0,
    with_instagram: totals.with_instagram || 0,
    with_booking: totals.with_booking || 0,
    byNiche,
    cities
  };
}

function deleteLead(id) {
  return db.prepare('DELETE FROM leads WHERE id = ?').run(id);
}

function clearLeads() {
  return db.prepare('DELETE FROM leads').run();
}

function createJob({ niche, city, query, maxResults }) {
  const info = db.prepare(`
    INSERT INTO jobs (niche, city, query, max_results, status)
    VALUES (?, ?, ?, ?, 'running')
  `).run(niche, city, query, maxResults);
  return info.lastInsertRowid;
}

function updateJob(id, fields) {
  const sets = [];
  const params = [];
  for (const [k, v] of Object.entries(fields)) {
    sets.push(`${k} = ?`);
    params.push(v);
  }
  params.push(id);
  db.prepare(`UPDATE jobs SET ${sets.join(', ')} WHERE id = ?`).run(...params);
}

function listJobs(limit = 15) {
  return db.prepare('SELECT * FROM jobs ORDER BY id DESC LIMIT ?').all(limit);
}

module.exports = {
  db,
  DB_PATH,
  upsertLead,
  queryLeads,
  getStats,
  deleteLead,
  clearLeads,
  createJob,
  updateJob,
  listJobs
};
