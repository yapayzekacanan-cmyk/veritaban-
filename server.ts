import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production' || path.basename(__dirname) === 'dist';
const ADMIN_USERNAME = (process.env.ADMIN_USERNAME || 'burak').trim().toLowerCase();
const ADMIN_ENV_PASSCODE = (process.env.ADMIN_PASSCODE || '').trim();

const ROOT_DIR = path.basename(__dirname) === 'dist' ? path.resolve(__dirname, '..') : __dirname;
const DATA_DIR = path.resolve(ROOT_DIR, 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'portal_store.json');
const UPLOAD_DIR = path.resolve(DATA_DIR, 'uploads');

const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

interface StoredUser {
  id: string;
  username: string;
  display_username: string;
  password_hash: string;
  role: 'admin' | 'student';
  total_active_seconds: number;
  last_seen_at: string | null;
  created_at: string;
}

interface StoredSession {
  token: string;
  user_id: string;
  created_at: number;
  expires_at: number;
}

interface StoredMessage {
  id: string;
  sender_id: string;
  recipient_id: string;
  content: string;
  file_name: string | null;
  file_type: string | null;
  file_size: number | null;
  file_url: string | null;
  is_read: boolean;
  created_at: string;
}

interface StoredAssignment {
  id: string;
  created_by: string | null;
  title: string;
  subject: string;
  description: string;
  reminder_note: string;
  week_number: number;
  due_at: string | null;
  is_active: boolean;
  file_name: string | null;
  file_type: string | null;
  file_size: number | null;
  file_url: string | null;
  created_at: string;
}

interface StoredSubmission {
  id: string;
  assignment_id: string;
  student_id: string;
  text_response: string;
  file_name: string | null;
  file_type: string | null;
  file_size: number | null;
  file_url: string | null;
  score: number | null;
  teacher_feedback: string;
  submitted_at: string;
  graded_at: string | null;
}

interface StoreFile {
  users: StoredUser[];
  sessions: StoredSession[];
  portalData: Record<string, unknown> | null;
  messages: StoredMessage[];
  assignments: StoredAssignment[];
  submissions: StoredSubmission[];
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  if (!salt || !originalHex) return false;
  const candidate = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (candidate.length !== original.length) return false;
  return crypto.timingSafeEqual(candidate, original);
}

function loadStore(): StoreFile {
  try {
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<StoreFile>;
      return {
        users: Array.isArray(parsed.users) ? parsed.users : [],
        sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
        portalData: parsed.portalData && typeof parsed.portalData === 'object' ? parsed.portalData : null,
        messages: Array.isArray(parsed.messages) ? parsed.messages : [],
        assignments: Array.isArray(parsed.assignments) ? parsed.assignments : [],
        submissions: Array.isArray(parsed.submissions) ? parsed.submissions : [],
      };
    }
  } catch {
    // Re-initialize store cleanly if file is unreadable
  }
  return {
    users: [],
    sessions: [],
    portalData: null,
    messages: [],
    assignments: [],
    submissions: [],
  };
}

let store: StoreFile = loadStore();

function saveStore(): void {
  const tmpPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf-8');
  fs.renameSync(tmpPath, STORE_PATH);
}

function sanitizeUser(u: StoredUser) {
  return {
    id: u.id,
    username: u.username,
    display_username: u.display_username,
    role: u.role,
    total_active_seconds: u.total_active_seconds,
    last_seen_at: u.last_seen_at,
    created_at: u.created_at,
  };
}

function getAdminUser(): StoredUser | undefined {
  return store.users.find((u) => u.role === 'admin' && u.username === ADMIN_USERNAME);
}

function isAdminSetupRequired(): boolean {
  if (ADMIN_ENV_PASSCODE.length > 0) return false;
  return !getAdminUser();
}

function ensureEnvAdminRecord(): StoredUser | null {
  if (!ADMIN_ENV_PASSCODE) return getAdminUser() || null;
  let admin = getAdminUser();
  if (!admin) {
    admin = {
      id: crypto.randomUUID(),
      username: ADMIN_USERNAME,
      display_username: ADMIN_USERNAME,
      password_hash: hashPassword(ADMIN_ENV_PASSCODE),
      role: 'admin',
      total_active_seconds: 0,
      last_seen_at: null,
      created_at: new Date().toISOString(),
    };
    store.users.push(admin);
    saveStore();
  }
  return admin;
}

function extractToken(req: Request): string | null {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return null;
  return auth.slice(7).trim() || null;
}

function resolveUser(req: Request): StoredUser | null {
  const token = extractToken(req);
  if (!token) return null;
  const now = Date.now();
  const sess = store.sessions.find((s) => s.token === token && s.expires_at > now);
  if (!sess) return null;
  return store.users.find((u) => u.id === sess.user_id) || null;
}

function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const user = resolveUser(req);
  if (!user) {
    res.status(401).json({ ok: false, error: 'Oturum geçersiz veya süresi dolmuş.' });
    return;
  }
  (req as Request & { authUser: StoredUser }).authUser = user;
  next();
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const user = resolveUser(req);
  if (!user || user.role !== 'admin') {
    res.status(403).json({ ok: false, error: 'Bu işlem için öğretmen yetkisi gereklidir.' });
    return;
  }
  (req as Request & { authUser: StoredUser }).authUser = user;
  next();
}

function enrichMessage(m: StoredMessage) {
  const sender = store.users.find((u) => u.id === m.sender_id);
  const recipient = store.users.find((u) => u.id === m.recipient_id);
  return {
    id: m.id,
    sender_id: m.sender_id,
    sender_username: sender?.username || 'silinmis',
    sender_display: sender?.display_username || 'Silinmiş',
    sender_role: sender?.role || 'student',
    recipient_id: m.recipient_id,
    recipient_username: recipient?.username || 'silinmis',
    recipient_display: recipient?.display_username || 'Silinmiş',
    recipient_role: recipient?.role || 'student',
    content: m.content,
    file_name: m.file_name,
    file_type: m.file_type,
    file_size: m.file_size,
    file_url: m.file_url,
    file_data: null,
    is_read: m.is_read,
    created_at: m.created_at,
  };
}

function enrichSubmission(s: StoredSubmission) {
  const stu = store.users.find((u) => u.id === s.student_id);
  return {
    id: s.id,
    assignment_id: s.assignment_id,
    student_id: s.student_id,
    student_username: stu?.username || 'silinmis',
    student_display: stu?.display_username || 'Silinmiş',
    text_response: s.text_response,
    file_name: s.file_name,
    file_type: s.file_type,
    file_size: s.file_size,
    file_url: s.file_url,
    file_data: null,
    score: s.score,
    teacher_feedback: s.teacher_feedback,
    submitted_at: s.submitted_at,
    graded_at: s.graded_at,
  };
}

function createSessionForUser(user: StoredUser): string {
  const now = Date.now();
  store.sessions = store.sessions.filter((s) => s.expires_at > now);
  const token = crypto.randomBytes(32).toString('hex');
  store.sessions.push({
    token,
    user_id: user.id,
    created_at: now,
    expires_at: now + SESSION_TTL_MS,
  });
  user.last_seen_at = new Date().toISOString();
  saveStore();
  return token;
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '12mb' }));

// Security headers for iframe-compatible app
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
});

// ==================== AUTH ROUTES ====================
app.get('/api/auth/status', (_req, res) => {
  res.json({
    ok: true,
    adminUsername: ADMIN_USERNAME,
    adminSetupRequired: isAdminSetupRequired(),
  });
});

app.post('/api/auth/setup-admin', (req, res) => {
  if (!isAdminSetupRequired()) {
    res.status(409).json({ ok: false, error: 'Öğretmen parolası zaten tanımlanmış.' });
    return;
  }
  const username = String(req.body?.username || ADMIN_USERNAME).trim().toLowerCase();
  const password = String(req.body?.password || '');

  if (username !== ADMIN_USERNAME) {
    res.status(400).json({ ok: false, error: `Öğretmen kullanıcı adı "${ADMIN_USERNAME}" olmalıdır.` });
    return;
  }
  if (password.length < 4) {
    res.status(400).json({ ok: false, error: 'Parola en az 4 karakter olmalıdır.' });
    return;
  }

  const admin: StoredUser = {
    id: crypto.randomUUID(),
    username: ADMIN_USERNAME,
    display_username: ADMIN_USERNAME,
    password_hash: hashPassword(password),
    role: 'admin',
    total_active_seconds: 0,
    last_seen_at: new Date().toISOString(),
    created_at: new Date().toISOString(),
  };
  store.users.push(admin);
  const token = createSessionForUser(admin);
  res.json({ ok: true, token, user: sanitizeUser(admin) });
});

app.post('/api/auth/register', (req, res) => {
  const display = String(req.body?.username || '').trim();
  const norm = display.toLowerCase();
  const password = String(req.body?.password || '');

  if (norm.length < 3 || norm.length > 32) {
    res.status(400).json({ ok: false, error: 'Kullanıcı adı 3 ile 32 karakter arasında olmalıdır.' });
    return;
  }
  if (/\s/.test(norm)) {
    res.status(400).json({ ok: false, error: 'Kullanıcı adı boşluk içeremez.' });
    return;
  }
  if (password.length < 4) {
    res.status(400).json({ ok: false, error: 'Parola en az 4 karakter olmalıdır.' });
    return;
  }
  if (norm === ADMIN_USERNAME) {
    res.status(400).json({ ok: false, error: 'Bu kullanıcı adı ayrılmıştır.' });
    return;
  }
  if (store.users.some((u) => u.username === norm)) {
    res.status(409).json({ ok: false, error: 'Bu kullanıcı adı zaten kayıtlı. Lütfen giriş yapın.' });
    return;
  }

  const student: StoredUser = {
    id: crypto.randomUUID(),
    username: norm,
    display_username: display,
    password_hash: hashPassword(password),
    role: 'student',
    total_active_seconds: 0,
    last_seen_at: null,
    created_at: new Date().toISOString(),
  };
  store.users.push(student);
  saveStore();
  res.json({
    ok: true,
    username: display,
    message: 'Kaydınız oluşturuldu. Şimdi kullanıcı adı ve parolanızla giriş yapabilirsiniz.',
  });
});

app.post('/api/auth/login', (req, res) => {
  const norm = String(req.body?.username || '').trim().toLowerCase();
  const password = String(req.body?.password || '');

  if (!norm || !password) {
    res.status(400).json({ ok: false, error: 'Kullanıcı adı ve parola gereklidir.' });
    return;
  }

  // Admin login via environment passcode takes priority if configured
  if (norm === ADMIN_USERNAME && ADMIN_ENV_PASSCODE.length > 0) {
    const envBuf = Buffer.from(ADMIN_ENV_PASSCODE, 'utf-8');
    const inBuf = Buffer.from(password, 'utf-8');
    const match = envBuf.length === inBuf.length && crypto.timingSafeEqual(envBuf, inBuf);
    if (!match) {
      res.status(401).json({ ok: false, error: 'Kullanıcı adı veya parola hatalı.' });
      return;
    }
    const admin = ensureEnvAdminRecord();
    if (!admin) {
      res.status(500).json({ ok: false, error: 'Yönetici hesabı başlatılamadı.' });
      return;
    }
    const token = createSessionForUser(admin);
    res.json({ ok: true, token, user: sanitizeUser(admin) });
    return;
  }

  const user = store.users.find((u) => u.username === norm);
  if (!user || !verifyPassword(password, user.password_hash)) {
    res.status(401).json({ ok: false, error: 'Kullanıcı adı veya parola hatalı.' });
    return;
  }

  const token = createSessionForUser(user);
  res.json({ ok: true, token, user: sanitizeUser(user) });
});

app.post('/api/auth/logout', (req, res) => {
  const token = extractToken(req);
  if (token) {
    store.sessions = store.sessions.filter((s) => s.token !== token);
    saveStore();
  }
  res.json({ ok: true });
});

app.post('/api/auth/heartbeat', requireAuth, (req, res) => {
  const user = (req as Request & { authUser: StoredUser }).authUser;
  const rawSec = Number(req.body?.seconds) || 0;
  const clamped = Math.max(0, Math.min(120, Math.round(rawSec)));
  user.total_active_seconds = (user.total_active_seconds || 0) + clamped;
  user.last_seen_at = new Date().toISOString();
  saveStore();
  res.json({
    ok: true,
    total_active_seconds: user.total_active_seconds,
    last_seen_at: user.last_seen_at,
  });
});

// ==================== PORTAL STATE ====================
app.get('/api/portal', requireAuth, (_req, res) => {
  res.json({ ok: true, data: store.portalData });
});

app.put('/api/portal', requireAdmin, (req, res) => {
  const data = req.body?.data;
  if (!data || typeof data !== 'object') {
    res.status(400).json({ ok: false, error: 'Geçersiz portal verisi.' });
    return;
  }
  store.portalData = data as Record<string, unknown>;
  saveStore();
  res.json({ ok: true, updated_at: new Date().toISOString() });
});

// ==================== FILE UPLOAD & DOWNLOAD ====================
app.post('/api/upload', requireAuth, (req, res) => {
  const fileName = String(req.body?.fileName || 'dosya').trim();
  const fileType = String(req.body?.fileType || 'application/octet-stream').trim();
  const base64 = String(req.body?.dataBase64 || '');

  if (!base64) {
    res.status(400).json({ ok: false, error: 'Dosya içeriği boş.' });
    return;
  }

  const buffer = Buffer.from(base64, 'base64');
  if (buffer.length > MAX_UPLOAD_BYTES) {
    res.status(400).json({ ok: false, error: 'Dosya boyutu en fazla 8 MB olabilir.' });
    return;
  }

  const extMatch = fileName.match(/(\.[a-zA-Z0-9]{1,8})$/);
  const safeExt = extMatch ? extMatch[1].toLowerCase() : '.bin';
  const storedName = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}${safeExt}`;
  const targetPath = path.resolve(UPLOAD_DIR, storedName);

  if (!targetPath.startsWith(UPLOAD_DIR + path.sep)) {
    res.status(400).json({ ok: false, error: 'Geçersiz dosya yolu.' });
    return;
  }

  fs.writeFileSync(targetPath, buffer);
  res.json({
    ok: true,
    payload: {
      file_name: fileName.slice(0, 120),
      file_type: fileType,
      file_size: buffer.length,
      file_url: `/api/files/${encodeURIComponent(storedName)}?name=${encodeURIComponent(fileName.slice(0, 120))}`,
      file_data: null,
    },
  });
});

app.get('/api/files/:storedName', (req, res) => {
  const safeName = path.basename(String(req.params.storedName || ''));
  const targetPath = path.resolve(UPLOAD_DIR, safeName);
  if (!targetPath.startsWith(UPLOAD_DIR + path.sep) || !fs.existsSync(targetPath)) {
    res.status(404).json({ ok: false, error: 'Dosya bulunamadı.' });
    return;
  }
  const downloadName = String(req.query.name || safeName).replace(/["\r\n]/g, '_');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Disposition', `attachment; filename="${downloadName}"`);
  res.sendFile(targetPath);
});

// ==================== ASSIGNMENTS ====================
app.get('/api/assignments', requireAuth, (_req, res) => {
  const list = store.assignments
    .slice()
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map((a) => ({ ...a, file_data: null }));
  res.json({ ok: true, assignments: list });
});

app.post('/api/assignments', requireAdmin, (req, res) => {
  const admin = (req as Request & { authUser: StoredUser }).authUser;
  const title = String(req.body?.title || '').trim();
  if (!title) {
    res.status(400).json({ ok: false, error: 'Ödev başlığı boş bırakılamaz.' });
    return;
  }
  const hw: StoredAssignment = {
    id: crypto.randomUUID(),
    created_by: admin.id,
    title,
    subject: String(req.body?.subject || 'Genel').trim(),
    description: String(req.body?.description || '').trim(),
    reminder_note: String(req.body?.reminder_note || '').trim(),
    week_number: Math.max(1, Math.min(52, Number(req.body?.week_number) || 1)),
    due_at: req.body?.due_at ? String(req.body.due_at) : null,
    is_active: true,
    file_name: req.body?.file_name || null,
    file_type: req.body?.file_type || null,
    file_size: req.body?.file_size || null,
    file_url: req.body?.file_url || null,
    created_at: new Date().toISOString(),
  };
  store.assignments.unshift(hw);
  saveStore();
  res.json({ ok: true, assignment: { ...hw, file_data: null } });
});

app.patch('/api/assignments/:id', requireAdmin, (req, res) => {
  const hw = store.assignments.find((a) => a.id === req.params.id);
  if (!hw) {
    res.status(404).json({ ok: false, error: 'Ödev bulunamadı.' });
    return;
  }
  hw.is_active = Boolean(req.body?.is_active);
  saveStore();
  res.json({ ok: true });
});

app.delete('/api/assignments/:id', requireAdmin, (req, res) => {
  store.assignments = store.assignments.filter((a) => a.id !== req.params.id);
  store.submissions = store.submissions.filter((s) => s.assignment_id !== req.params.id);
  saveStore();
  res.json({ ok: true });
});

// ==================== SUBMISSIONS & GRADING ====================
app.get('/api/submissions', requireAuth, (req, res) => {
  const user = (req as Request & { authUser: StoredUser }).authUser;
  const rows =
    user.role === 'admin'
      ? store.submissions
      : store.submissions.filter((s) => s.student_id === user.id);
  const enriched = rows
    .slice()
    .sort((a, b) => b.submitted_at.localeCompare(a.submitted_at))
    .map(enrichSubmission);
  res.json({ ok: true, submissions: enriched });
});

app.post('/api/submissions', requireAuth, (req, res) => {
  const user = (req as Request & { authUser: StoredUser }).authUser;
  if (user.role !== 'student') {
    res.status(403).json({ ok: false, error: 'Ödev teslim etmek için öğrenci girişi yapmalısınız.' });
    return;
  }
  const assignmentId = String(req.body?.assignment_id || '');
  const hw = store.assignments.find((a) => a.id === assignmentId);
  if (!hw) {
    res.status(404).json({ ok: false, error: 'Ödev bulunamadı.' });
    return;
  }
  if (!hw.is_active || (hw.due_at && new Date(hw.due_at).getTime() <= Date.now())) {
    res.status(400).json({
      ok: false,
      error: 'Bu ödevin süresi dolduğu veya pasife alındığı için artık teslim yapılamaz.',
    });
    return;
  }
  const textResponse = String(req.body?.text_response || '').trim();
  const fileName = req.body?.file_name ? String(req.body.file_name) : null;
  if (!textResponse && !fileName) {
    res.status(400).json({ ok: false, error: 'Lütfen metin cevabı yazın veya dosya yükleyin.' });
    return;
  }

  let existing = store.submissions.find((s) => s.assignment_id === hw.id && s.student_id === user.id);
  if (existing) {
    existing.text_response = textResponse;
    if (fileName) {
      existing.file_name = fileName;
      existing.file_type = req.body?.file_type || null;
      existing.file_size = req.body?.file_size || null;
      existing.file_url = req.body?.file_url || null;
    }
    existing.submitted_at = new Date().toISOString();
  } else {
    existing = {
      id: crypto.randomUUID(),
      assignment_id: hw.id,
      student_id: user.id,
      text_response: textResponse,
      file_name: fileName,
      file_type: req.body?.file_type || null,
      file_size: req.body?.file_size || null,
      file_url: req.body?.file_url || null,
      score: null,
      teacher_feedback: '',
      submitted_at: new Date().toISOString(),
      graded_at: null,
    };
    store.submissions.push(existing);
  }
  saveStore();
  res.json({ ok: true, submission: enrichSubmission(existing) });
});

app.post('/api/submissions/:id/grade', requireAdmin, (req, res) => {
  const sub = store.submissions.find((s) => s.id === req.params.id);
  if (!sub) {
    res.status(404).json({ ok: false, error: 'Teslim kaydı bulunamadı.' });
    return;
  }
  const rawScore = req.body?.score;
  const score = rawScore === null || rawScore === undefined || rawScore === '' ? null : Number(rawScore);
  if (score !== null && (!Number.isFinite(score) || score < 0 || score > 100)) {
    res.status(400).json({ ok: false, error: 'Not 0 ile 100 arasında olmalıdır.' });
    return;
  }
  sub.score = score === null ? null : Math.round(score);
  sub.teacher_feedback = String(req.body?.feedback || '').trim();
  sub.graded_at = new Date().toISOString();
  saveStore();
  res.json({ ok: true, graded_at: sub.graded_at });
});

// ==================== MESSAGES ====================
app.get('/api/messages', requireAuth, (req, res) => {
  const user = (req as Request & { authUser: StoredUser }).authUser;
  const myMsgs = store.messages
    .filter((m) => m.sender_id === user.id || m.recipient_id === user.id)
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .map(enrichMessage);
  const allMsgs =
    user.role === 'admin'
      ? store.messages
          .slice()
          .sort((a, b) => a.created_at.localeCompare(b.created_at))
          .map(enrichMessage)
      : [];
  res.json({ ok: true, messages: myMsgs, allMessages: allMsgs });
});

app.post('/api/messages', requireAuth, (req, res) => {
  const sender = (req as Request & { authUser: StoredUser }).authUser;
  const recipientNorm = String(req.body?.recipient_username || '').trim().toLowerCase();
  const content = String(req.body?.content || '').trim();
  const fileName = req.body?.file_name ? String(req.body.file_name) : null;

  if (!content && !fileName) {
    res.status(400).json({ ok: false, error: 'Lütfen bir mesaj yazın veya dosya ekleyin.' });
    return;
  }
  const recipient = store.users.find((u) => u.username === recipientNorm);
  if (!recipient) {
    res.status(404).json({ ok: false, error: 'Bu kullanıcı adına sahip bir hesap bulunamadı.' });
    return;
  }
  if (recipient.id === sender.id) {
    res.status(400).json({ ok: false, error: 'Kendinize mesaj gönderemezsiniz.' });
    return;
  }

  const msg: StoredMessage = {
    id: crypto.randomUUID(),
    sender_id: sender.id,
    recipient_id: recipient.id,
    content,
    file_name: fileName,
    file_type: req.body?.file_type || null,
    file_size: req.body?.file_size || null,
    file_url: req.body?.file_url || null,
    is_read: false,
    created_at: new Date().toISOString(),
  };
  store.messages.push(msg);
  saveStore();
  res.json({ ok: true, message: enrichMessage(msg) });
});

app.post('/api/messages/read', requireAuth, (req, res) => {
  const user = (req as Request & { authUser: StoredUser }).authUser;
  const otherNorm = String(req.body?.other_username || '').trim().toLowerCase();
  const other = store.users.find((u) => u.username === otherNorm);
  if (other) {
    let changed = false;
    for (const m of store.messages) {
      if (m.recipient_id === user.id && m.sender_id === other.id && !m.is_read) {
        m.is_read = true;
        changed = true;
      }
    }
    if (changed) saveStore();
  }
  res.json({ ok: true });
});

// ==================== ADMIN STUDENT MONITORING ====================
app.get('/api/admin/students', requireAdmin, (req, res) => {
  const admin = (req as Request & { authUser: StoredUser }).authUser;
  const twoMinAgo = Date.now() - 2 * 60 * 1000;
  const list = store.users
    .filter((u) => u.role === 'student')
    .map((u) => ({
      id: u.id,
      username: u.username,
      display_username: u.display_username,
      total_active_seconds: u.total_active_seconds,
      last_seen_at: u.last_seen_at,
      created_at: u.created_at,
      is_online: Boolean(u.last_seen_at && new Date(u.last_seen_at).getTime() > twoMinAgo),
      submission_count: store.submissions.filter((s) => s.student_id === u.id).length,
      sent_message_count: store.messages.filter((m) => m.sender_id === u.id).length,
      unread_to_admin: store.messages.filter(
        (m) => m.sender_id === u.id && m.recipient_id === admin.id && !m.is_read
      ).length,
    }))
    .sort((a, b) => (b.last_seen_at || b.created_at).localeCompare(a.last_seen_at || a.created_at));
  res.json({ ok: true, students: list });
});

// ==================== VITE / STATIC SERVING ====================
async function startServer() {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, allowedHosts: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

void startServer();
