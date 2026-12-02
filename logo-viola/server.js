import express from 'express';
import path from 'node:path';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';
import bcrypt from 'bcryptjs';

const root = path.dirname(fileURLToPath(import.meta.url));
const hosted = root.includes(`${path.sep}hbuilds${path.sep}versions${path.sep}`);
const dataDir = process.env.DATA_DIR || (hosted ? path.resolve(root, '../../../../private-data') : path.join(root, 'data'));
const now = () => new Date().toISOString();
fs.mkdirSync(dataDir, { recursive: true });
const dbPath = process.env.DATABASE_PATH || path.join(dataDir, 'logo-questionnaire.sqlite');
fs.mkdirSync(path.dirname(dbPath), { recursive: true });
const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.exec(`
  CREATE TABLE IF NOT EXISTS admins (id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'admin', created_at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, admin_id INTEGER NOT NULL REFERENCES admins(id) ON DELETE CASCADE, expires_at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS submissions (id TEXT PRIMARY KEY, status TEXT NOT NULL DEFAULT 'new', payload TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT);
  CREATE TABLE IF NOT EXISTS notes (id INTEGER PRIMARY KEY AUTOINCREMENT, submission_id TEXT NOT NULL REFERENCES submissions(id) ON DELETE CASCADE, admin_id INTEGER NOT NULL REFERENCES admins(id), note TEXT NOT NULL, created_at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS share_links (token TEXT PRIMARY KEY, submission_id TEXT NOT NULL REFERENCES submissions(id) ON DELETE CASCADE, password_hash TEXT NOT NULL, expires_at TEXT, created_at TEXT NOT NULL, revoked_at TEXT);
  CREATE TABLE IF NOT EXISTS form_links (token TEXT PRIMARY KEY, slug TEXT UNIQUE, pin_hash TEXT NOT NULL, label TEXT NOT NULL DEFAULT 'Client form', created_at TEXT NOT NULL, revoked_at TEXT, pin_expires_at TEXT, link_expires_at TEXT);
  CREATE TABLE IF NOT EXISTS form_drafts (id TEXT PRIMARY KEY, form_token TEXT NOT NULL, payload TEXT NOT NULL, updated_at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS form_sessions (token_hash TEXT PRIMARY KEY, form_token TEXT NOT NULL, expires_at TEXT NOT NULL);
`);
const submissionColumns = new Set(db.prepare('PRAGMA table_info(submissions)').all().map(column => column.name));
if (!submissionColumns.has('workspace_client_id')) db.exec('ALTER TABLE submissions ADD COLUMN workspace_client_id INTEGER');
db.exec('CREATE INDEX IF NOT EXISTS submissions_workspace_client ON submissions(workspace_client_id)');
const linkColumns = new Set(db.prepare('PRAGMA table_info(form_links)').all().map((column) => column.name));
if (!linkColumns.has('slug')) db.exec('ALTER TABLE form_links ADD COLUMN slug TEXT');
if (!linkColumns.has('pin_expires_at')) db.exec('ALTER TABLE form_links ADD COLUMN pin_expires_at TEXT');
if (!linkColumns.has('link_expires_at')) db.exec('ALTER TABLE form_links ADD COLUMN link_expires_at TEXT');
db.exec('CREATE UNIQUE INDEX IF NOT EXISTS form_links_slug_unique ON form_links(slug) WHERE slug IS NOT NULL');
if (process.env.SEED_DEMO !== 'false' && db.prepare('SELECT COUNT(*) AS count FROM submissions').get().count === 0) {
  const demo = { brandNameEnglish: 'Demo Atelier', fullName: 'Demo Client', email: 'demo@example.com', industry: 'Branding', languages: ['English'], uploadedLogos: [], logoType: 'Combination Mark', logoStyle: ['Minimal'], aboutBusiness: 'Demo record for admin preview.', personalityTraits: ['Modern'], logoLikes: [], colorFeelings: ['Premium'], usagePlacements: ['Website'] };
  const timestamp = now();
  db.prepare('INSERT INTO submissions (id,status,payload,created_at,updated_at) VALUES (?, ?, ?, ?, ?)').run(crypto.randomUUID(), 'new', JSON.stringify(demo), timestamp, timestamp);
}

const app = express();
if (process.env.TRUST_PROXY === 'true') app.set('trust proxy', 'loopback');
const port = Number(process.env.PORT) || 3000;
const workspaceSessionUrl = process.env.WORKSPACE_SESSION_URL;
const dist = path.join(root, 'dist');
const gatewayKey = process.env.VIOLA_GATEWAY_KEY;
const publicOrigin = process.env.WORKSPACE_PUBLIC_ORIGIN;
if (gatewayKey && (!/^[a-f0-9]{64}$/i.test(gatewayKey) || !publicOrigin)) throw new Error('Invalid Workspace gateway configuration');
if (gatewayKey) app.use((request, response, next) => {
  const supplied = request.get('x-viola-workspace-key') || '';
  if (!/^[a-f0-9]{64}$/i.test(supplied) || !crypto.timingSafeEqual(Buffer.from(supplied), Buffer.from(gatewayKey))) return response.sendStatus(404);
  next();
});
app.use((_request, response, next) => {
  response.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});
const hash = (value) => crypto.createHash('sha256').update(value).digest('hex');
const activeLink = (link) => Boolean(link && !link.revoked_at && (!link.pin_expires_at || link.pin_expires_at > now()) && (!link.link_expires_at || link.link_expires_at > now()));
const deadline = (value) => {
  if (value == null || value === '') return null;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value) || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString() !== value || value <= now()) throw new Error('Choose a future date and time');
  return value;
};
const arrayFields = ['languages', 'personalityTraits', 'logoStyle', 'symbolsIncluded', 'colorFeelings', 'uploadedLogos', 'logoLikes', 'usagePlacements'];
const publicSubmission = (row) => {
  const data = JSON.parse(row.payload);
  for (const field of arrayFields) if (!Array.isArray(data[field])) data[field] = [];
  return { id: row.id, status: row.status, submittedAt: row.created_at, workspaceClientId: row.workspace_client_id ?? null, data };
};
app.use(express.json({ limit: '25mb' }));
app.use(express.urlencoded({ extended: false, limit: '25mb' }));
app.use((_request, response, next) => {
  response.setHeader('Access-Control-Allow-Credentials', 'true');
  next();
});
app.use('/api', (_request, response, next) => {
  response.setHeader('Cache-Control', 'no-store');
  next();
});

async function adminFromRequest(request) {
  if (workspaceSessionUrl) {
    try {
      const response = await fetch(workspaceSessionUrl, { headers: { cookie: request.headers.cookie || '', accept: 'application/json' }, redirect: 'error', signal: AbortSignal.timeout(5000) });
      if (!response.ok) return null;
      const { user } = await response.json();
      if (!user?.email) return null;
      const email = String(user.email).trim().toLowerCase();
      let admin = db.prepare('SELECT * FROM admins WHERE email=?').get(email);
      if (!admin) {
        db.prepare('INSERT INTO admins (email,password_hash,role,created_at) VALUES (?, ?, ?, ?)').run(email, bcrypt.hashSync(crypto.randomBytes(32).toString('hex'), 12), 'workspace', now());
        admin = db.prepare('SELECT * FROM admins WHERE email=?').get(email);
      }
      return { ...admin, workspace: true, readOnly: user.accountType !== 'super-admin', clientAccount: user.accountType === 'client', businessIds: Array.isArray(user.businessIds) ? user.businessIds.filter(id => Number.isSafeInteger(id) && id > 0) : [] };
    } catch { return null; }
  }
  const token = request.headers.cookie?.match(/viola_session=([^;]+)/)?.[1];
  if (!token) return null;
  const session = db.prepare('SELECT admins.* FROM sessions JOIN admins ON admins.id=sessions.admin_id WHERE token_hash=? AND expires_at>?').get(hash(token), now());
  return session || null;
}

function formAccessToken(request) {
  return request.headers.cookie?.match(/viola_form_access=([^;]+)/)?.[1];
}

function formLinkFromRequest(request, identifier) {
  const token = formAccessToken(request);
  if (!token) return null;
  const link = db.prepare('SELECT form_links.* FROM form_sessions JOIN form_links ON form_links.token=form_sessions.form_token WHERE form_sessions.token_hash=? AND form_sessions.expires_at>? AND form_links.revoked_at IS NULL').get(hash(token), now());
  return activeLink(link) && (!identifier || link.token === identifier || link.slug === identifier) ? link : null;
}

function findFormLink(identifier) {
  const link = db.prepare('SELECT * FROM form_links WHERE (token=? OR slug=?) AND revoked_at IS NULL').get(identifier, identifier);
  return activeLink(link) ? link : null;
}

async function requireAdmin(request, response, next) {
  if (workspaceSessionUrl && !['GET', 'HEAD', 'OPTIONS'].includes(request.method)) {
    const origin = request.get('origin');
    if (!origin || origin !== (publicOrigin || `${request.protocol}://${request.get('host')}`)) return response.status(403).json({ error: 'Invalid request origin' });
  }
  const admin = await adminFromRequest(request);
  if (!admin) return response.status(401).json({ error: 'Authentication required' });
  const clientQuestionnaire = admin.clientAccount && request.method === 'POST' && request.path === '/api/admin/submissions' && admin.businessIds.length === 1;
  if (admin.readOnly && !clientQuestionnaire && (!['GET', 'HEAD'].includes(request.method) || !/^\/api\/admin\/submissions(?:\/[^/]+)?$/.test(request.path))) return response.status(403).json({ error: 'Read-only brief access' });
  request.admin = admin;
  next();
}

app.get('/api/health', (_request, response) => response.json({ status: 'ok', database: db.prepare('SELECT 1 AS ok').get().ok === 1, timestamp: now() }));
app.post('/api/auth/login', (request, response) => {
  if (workspaceSessionUrl) return response.status(403).json({ error: 'Sign in through Viola Workspace' });
  const { email, password } = request.body || {};
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const admin = db.prepare("SELECT * FROM admins WHERE email=? OR (? IN ('admin', 'admin@violakrd.com') AND email IN ('admin', 'admin@violakrd.com')) LIMIT 1").get(normalizedEmail, normalizedEmail);
  const submittedPassword = String(password || '');
  const passwordMatches = admin && bcrypt.compareSync(submittedPassword, admin.password_hash);
  if (!passwordMatches) return response.status(401).json({ error: 'Invalid credentials' });
  const token = crypto.randomBytes(32).toString('hex');
  db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(hash(token), admin.id, new Date(Date.now() + 86400000).toISOString());
  response.setHeader('Set-Cookie', `viola_session=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=86400${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`);
  response.json({ admin: { id: admin.id, email: admin.email, role: admin.role } });
});
app.post('/api/auth/logout', (request, response) => {
  const token = request.headers.cookie?.match(/viola_session=([^;]+)/)?.[1];
  if (token) db.prepare('DELETE FROM sessions WHERE token_hash=?').run(hash(token));
  response.setHeader('Set-Cookie', 'viola_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0');
  response.json({ ok: true });
});
app.get('/api/auth/me', async (request, response) => {
  const admin = await adminFromRequest(request);
  response.status(admin ? 200 : 401).json(admin ? { admin: { id: admin.id, email: admin.email, role: admin.role } } : { error: 'Authentication required' });
});
app.get('/api/auth/session', async (request, response) => {
  const admin = await adminFromRequest(request);
  response.setHeader('Cache-Control', 'no-store');
  response.json({ admin: admin ? { id: admin.id, email: admin.email, role: admin.role, workspace: Boolean(admin.workspace), readOnly: Boolean(admin.readOnly), clientAccount: Boolean(admin.clientAccount) } : null, workspace: Boolean(workspaceSessionUrl) });
});
app.get('/api/form-access/:token', (request, response) => {
  const link = findFormLink(request.params.token);
  response.status(link ? 200 : 404).json(link ? { label: link.label } : { error: 'Form link not found' });
});
app.post('/api/form-access/:token/unlock', (request, response) => {
  const pin = String(request.body?.pin || '');
  const link = findFormLink(request.params.token);
  if (!link || !/^\d{6}$/.test(pin) || !bcrypt.compareSync(pin, link.pin_hash)) return response.status(401).json({ error: 'Invalid form link or PIN' });
  const token = crypto.randomBytes(32).toString('hex');
  db.prepare('INSERT INTO form_sessions (token_hash,form_token,expires_at) VALUES (?, ?, ?)').run(hash(token), link.token, new Date(Date.now() + 7 * 86400000).toISOString());
  response.setHeader('Set-Cookie', `viola_form_access=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=604800${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`);
  response.json({ ok: true });
});
app.get('/api/form-access/:token/status', (request, response) => {
  response.json({ unlocked: Boolean(formLinkFromRequest(request, request.params.token)) });
});
app.post('/api/form-access/:token/logout', (request, response) => {
  const token = formAccessToken(request);
  if (token) {
    const session = db.prepare('SELECT form_links.token, form_links.slug FROM form_sessions JOIN form_links ON form_links.token=form_sessions.form_token WHERE form_sessions.token_hash=?').get(hash(token));
    if (session && session.token !== request.params.token && session.slug !== request.params.token) return response.status(403).json({ error: 'Wrong form link' });
    db.prepare('DELETE FROM form_sessions WHERE token_hash=?').run(hash(token));
  }
  response.setHeader('Set-Cookie', `viola_form_access=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`);
  response.json({ ok: true });
});
app.get('/api/form-drafts/:token', (request, response) => {
  const link = formLinkFromRequest(request, request.params.token);
  if (!link) return response.status(403).json({ error: 'Form access required' });
  const draft = db.prepare('SELECT payload,updated_at FROM form_drafts WHERE form_token=?').get(link.token);
  response.json({ draft: draft ? JSON.parse(draft.payload) : null, updatedAt: draft?.updated_at || null });
});
app.put('/api/form-drafts/:token', (request, response) => {
  const link = formLinkFromRequest(request, request.params.token);
  if (!link) return response.status(403).json({ error: 'Form access required' });
  db.prepare('INSERT INTO form_drafts (id,form_token,payload,updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload,updated_at=excluded.updated_at').run(link.token, link.token, JSON.stringify(request.body?.data || {}), now());
  response.json({ ok: true, updatedAt: now() });
});
app.delete('/api/form-drafts/:token', (request, response) => {
  const link = formLinkFromRequest(request, request.params.token);
  if (!link) return response.status(403).json({ error: 'Form access required' });
  db.prepare('DELETE FROM form_drafts WHERE form_token=?').run(link.token);
  response.json({ ok: true });
});
app.get('/api/admin/form-links', requireAdmin, (_request, response) => {
  response.json({ links: db.prepare('SELECT token,slug,label,created_at,revoked_at,pin_expires_at,link_expires_at FROM form_links ORDER BY created_at DESC').all() });
});
app.post('/api/admin/form-links', requireAdmin, (request, response) => {
  const pin = String(request.body?.pin || '');
  if (!/^\d{6}$/.test(pin)) return response.status(422).json({ error: 'PIN must be exactly 6 digits' });
  const slug = String(request.body?.slug || '').trim().toLowerCase();
  if (slug && !/^[a-z0-9](?:[a-z0-9-]{0,48}[a-z0-9])?$/.test(slug)) return response.status(422).json({ error: 'Custom link must use 1-50 letters, numbers, or hyphens' });
  if (slug && db.prepare('SELECT 1 FROM form_links WHERE token=? OR slug=?').get(slug, slug)) return response.status(409).json({ error: 'Custom link already exists' });
  let pinExpiresAt, linkExpiresAt;
  try { pinExpiresAt = deadline(request.body?.pinExpiresAt); linkExpiresAt = deadline(request.body?.linkExpiresAt); }
  catch (error) { return response.status(422).json({ error: error.message }); }
  const token = crypto.randomBytes(18).toString('hex');
  try { db.prepare('INSERT INTO form_links (token,slug,pin_hash,label,created_at,pin_expires_at,link_expires_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(token, slug || null, bcrypt.hashSync(pin, 12), String(request.body?.label || 'Client form').trim() || 'Client form', now(), pinExpiresAt, linkExpiresAt); } catch { return response.status(409).json({ error: 'Custom link already exists' }); }
  response.status(201).json({ token, slug: slug || token, url: `${process.env.APP_URL || ''}/form/${slug || token}`, link: db.prepare('SELECT token,slug,label,created_at,revoked_at,pin_expires_at,link_expires_at FROM form_links WHERE token=?').get(token) });
});
app.patch('/api/admin/form-links/:token', requireAdmin, (request, response) => {
  const link = db.prepare('SELECT * FROM form_links WHERE token=?').get(request.params.token);
  if (!link) return response.status(404).json({ error: 'Link not found' });
  const label = String(request.body?.label ?? link.label).trim();
  const slug = String(request.body?.slug ?? link.slug ?? '').trim().toLowerCase();
  const pin = request.body?.pin == null || request.body.pin === '' ? null : String(request.body.pin);
  if (!label || label.length > 100 || (slug && !/^[a-z0-9](?:[a-z0-9-]{0,48}[a-z0-9])?$/.test(slug)) || (pin && !/^\d{6}$/.test(pin))) return response.status(422).json({ error: 'Check label, slug, and 6-digit PIN' });
  if (slug && db.prepare('SELECT 1 FROM form_links WHERE (token=? OR slug=?) AND token<>?').get(slug, slug, link.token)) return response.status(409).json({ error: 'Custom link already exists' });
  let pinExpiresAt, linkExpiresAt;
  try {
    pinExpiresAt = request.body?.pinExpiresAt === undefined || request.body.pinExpiresAt === link.pin_expires_at ? link.pin_expires_at : deadline(request.body.pinExpiresAt);
    linkExpiresAt = request.body?.linkExpiresAt === undefined || request.body.linkExpiresAt === link.link_expires_at ? link.link_expires_at : deadline(request.body.linkExpiresAt);
  } catch (error) { return response.status(422).json({ error: error.message }); }
  const pinHash = pin ? bcrypt.hashSync(pin, 12) : link.pin_hash;
  db.transaction(() => {
    db.prepare('UPDATE form_links SET label=?, slug=?, pin_hash=?, pin_expires_at=?, link_expires_at=? WHERE token=?').run(label, slug || null, pinHash, pinExpiresAt, linkExpiresAt, link.token);
    if (pin || pinExpiresAt !== link.pin_expires_at || linkExpiresAt !== link.link_expires_at) db.prepare('DELETE FROM form_sessions WHERE form_token=?').run(link.token);
  })();
  response.json({ link: db.prepare('SELECT token,slug,label,created_at,revoked_at,pin_expires_at,link_expires_at FROM form_links WHERE token=?').get(link.token) });
});
app.delete('/api/admin/form-links/:token', requireAdmin, (request, response) => {
  const result = db.prepare('UPDATE form_links SET revoked_at=? WHERE token=? AND revoked_at IS NULL').run(now(), request.params.token);
  if (!result.changes) return response.status(404).json({ error: 'Active link not found' });
  db.prepare('DELETE FROM form_sessions WHERE form_token=?').run(request.params.token);
  response.json({ ok: true });
});
app.delete('/api/admin/form-links/:token/permanent', requireAdmin, (request, response) => {
  const link = db.prepare('SELECT token FROM form_links WHERE token=?').get(request.params.token);
  if (!link) return response.status(404).json({ error: 'Link not found' });
  db.transaction(() => {
    db.prepare('DELETE FROM form_sessions WHERE form_token=?').run(link.token);
    db.prepare('DELETE FROM form_drafts WHERE form_token=?').run(link.token);
    db.prepare('DELETE FROM form_links WHERE token=?').run(link.token);
  })();
  response.json({ ok: true });
});

function createSubmission(request, response) {
  const data = request.body?.data;
  if (!data?.brandNameEnglish || !data?.fullName || !data?.email) return response.status(422).json({ error: 'Brand name, name, and email are required' });
  if (data.audienceGender && !['Male', 'Female', 'Both'].includes(data.audienceGender)) return response.status(422).json({ error: 'Choose Male, Female, or Both for audience gender' });
  const id = crypto.randomUUID();
  const timestamp = now();
  db.prepare('INSERT INTO submissions (id,status,payload,created_at,updated_at) VALUES (?, ?, ?, ?, ?)').run(id, 'new', JSON.stringify(data), timestamp, timestamp);
  if (request.admin?.clientAccount) db.prepare('UPDATE submissions SET workspace_client_id=? WHERE id=?').run(request.admin.businessIds[0], id);
  const link = formLinkFromRequest(request);
  if (link) db.prepare('DELETE FROM form_drafts WHERE form_token=?').run(link.token);
  response.status(201).json({ submission: { id, status: 'new', submittedAt: timestamp, data } });
}
app.post('/api/submissions', (request, response) => {
  if (!formLinkFromRequest(request)) return response.status(403).json({ error: 'A valid client form link is required' });
  return createSubmission(request, response);
});
app.post('/api/admin/submissions', requireAdmin, createSubmission);
app.get('/api/admin/submissions', requireAdmin, (request, response) => {
  const search = `%${String(request.query.search || '').toLowerCase()}%`;
  const rows = db.prepare("SELECT * FROM submissions WHERE deleted_at IS NULL AND lower(payload) LIKE ? ORDER BY created_at DESC").all(search);
  const visible = request.admin.clientAccount ? rows.filter(row => request.admin.businessIds.includes(row.workspace_client_id)) : rows;
  response.json({ submissions: visible.map(row => ({ ...publicSubmission(row), workspaceClientId: row.workspace_client_id })), total: visible.length });
});
app.get('/api/admin/submissions/:id', requireAdmin, (request, response) => {
  const row = db.prepare('SELECT * FROM submissions WHERE id=? AND deleted_at IS NULL').get(request.params.id);
  if (!row || (request.admin.clientAccount && !request.admin.businessIds.includes(row.workspace_client_id))) return response.status(404).json({ error: 'Submission not found' });
  const notes = db.prepare('SELECT notes.*, admins.email FROM notes JOIN admins ON admins.id=notes.admin_id WHERE submission_id=? ORDER BY notes.created_at DESC').all(row.id);
  response.json({ submission: { ...publicSubmission(row), workspaceClientId: row.workspace_client_id }, notes: request.admin.clientAccount ? [] : notes });
});
app.put('/api/admin/submissions/:id/business', requireAdmin, async (request, response) => {
  const id = request.body?.client_id;
  if (id !== null && (!Number.isSafeInteger(id) || id < 1)) return response.status(422).json({ error: 'Select a valid business' });
  if (id !== null && !request.admin.businessIds?.includes(id)) return response.status(422).json({ error: 'Unknown or inactive business' });
  const result = db.prepare('UPDATE submissions SET workspace_client_id=?, updated_at=? WHERE id=? AND deleted_at IS NULL').run(id, now(), request.params.id);
  if (!result.changes) return response.status(404).json({ error: 'Submission not found' });
  response.json({ ok: true });
});
app.get('/api/admin/businesses', requireAdmin, async (request, response) => {
  if (!workspaceSessionUrl) return response.json({ clients: [] });
  try {
    const upstream = await fetch(new URL('./clients', workspaceSessionUrl), { headers: { cookie: request.headers.cookie || '', accept: 'application/json' }, redirect: 'error', signal: AbortSignal.timeout(5000) });
    if (!upstream.ok) return response.status(502).json({ error: 'Business directory unavailable' });
    const data = await upstream.json();
    response.json({ clients: data.clients || [] });
  } catch { response.status(502).json({ error: 'Business directory unavailable' }); }
});
app.patch('/api/admin/submissions/:id/status', requireAdmin, (request, response) => {
  const allowed = ['new', 'reviewing', 'contacted', 'in_progress', 'awaiting_client', 'approved', 'completed', 'archived', 'rejected'];
  if (!allowed.includes(request.body?.status)) return response.status(422).json({ error: 'Invalid status' });
  db.prepare('UPDATE submissions SET status=?, updated_at=? WHERE id=? AND deleted_at IS NULL').run(request.body.status, now(), request.params.id);
  const row = db.prepare('SELECT * FROM submissions WHERE id=?').get(request.params.id);
  if (!row) return response.status(404).json({ error: 'Submission not found' });
  response.json({ submission: publicSubmission(row) });
});
app.post('/api/admin/submissions/:id/notes', requireAdmin, (request, response) => {
  if (!String(request.body?.note || '').trim()) return response.status(422).json({ error: 'Note is required' });
  const result = db.prepare('INSERT INTO notes (submission_id,admin_id,note,created_at) VALUES (?, ?, ?, ?)').run(request.params.id, request.admin.id, String(request.body.note).trim(), now());
  response.status(201).json({ id: result.lastInsertRowid });
});
app.delete('/api/admin/submissions/:id', requireAdmin, (request, response) => {
  db.prepare('UPDATE submissions SET deleted_at=?, updated_at=? WHERE id=?').run(now(), now(), request.params.id);
  response.json({ ok: true });
});
app.post('/api/admin/submissions/:id/share-link', requireAdmin, (request, response) => {
  const password = String(request.body?.password || '');
  if (password.length < 8) return response.status(422).json({ error: 'Share password must be at least 8 characters' });
  const token = crypto.randomBytes(24).toString('hex');
  db.prepare('INSERT INTO share_links (token,submission_id,password_hash,created_at) VALUES (?, ?, ?, ?)').run(token, request.params.id, bcrypt.hashSync(password, 12), now());
  response.status(201).json({ url: `${process.env.APP_URL || ''}/share/${token}` });
});
app.delete('/api/admin/share-links/:token', requireAdmin, (request, response) => {
  db.prepare('UPDATE share_links SET revoked_at=? WHERE token=?').run(now(), request.params.token);
  response.json({ ok: true });
});
app.get('/api/share/:token', (request, response) => response.status(401).json({ error: 'Password required', token: request.params.token }));
app.post('/api/share/:token', (request, response) => {
  const link = db.prepare('SELECT * FROM share_links WHERE token=? AND revoked_at IS NULL').get(request.params.token);
  if (!link || (link.expires_at && link.expires_at < now()) || !bcrypt.compareSync(String(request.body?.password || ''), link.password_hash)) return response.status(403).json({ error: 'Invalid share link or password' });
  const row = db.prepare('SELECT * FROM submissions WHERE id=? AND deleted_at IS NULL').get(link.submission_id);
  if (!row) return response.status(404).json({ error: 'Submission not found' });
  response.json({ submission: publicSubmission(row) });
});

app.use('/assets', express.static(path.join(dist, 'assets'), { maxAge: '1y', immutable: true }));
app.use(express.static(dist, { etag: true, maxAge: 0 }));
app.get('*', (_request, response) => {
  response.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  response.sendFile(path.join(dist, 'index.html'));
});
app.listen(port, process.env.HOST || '127.0.0.1', () => console.log(`Logo questionnaire listening on ${port}`));
