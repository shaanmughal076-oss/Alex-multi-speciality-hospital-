import 'dotenv/config';
import express from 'express';
import cookieParser from 'cookie-parser';
import multer from 'multer';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Persistent local directories for uploaded hospital photos & videos (max 30 MB)
const DATA_DIR = path.resolve(__dirname, 'data');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const MANIFEST_PATH = path.join(DATA_DIR, 'manifest.json');
const MAX_UPLOAD_BYTES = 30 * 1024 * 1024; // 30 MB

const UPLOADED_ENTRANCE_PHOTO =
  '/assets/aistudio/798018699_1061638856468838_7123495480613902750_n_ce2e316e.jpg';
const UPLOADED_BUILDING_PHOTO =
  '/assets/aistudio/797035404_1076038531580303_6239859802111946566_n_b67ec998.jpg';
const UPLOADED_DR_MUJASSIM_PHOTO =
  '/assets/aistudio/Meta_AI_dr_mujassim_20261218_213723_39128db4.jpg';
const UPLOADED_DR_WAHID_PHOTO =
  '/assets/aistudio/Meta_AI_975352001_1468978982072654_6358649011957126931_n_20261220_132508_13e8dee1.webp';

const SLOT_TO_ROOM_CATEGORY: Record<string, string> = {
  gate: 'gate',
  hero: 'gate',
  room_reception: 'reception',
  room_emergency: 'emergency',
  room_pharmacy: 'pharmacy',
  room_lab: 'lab',
  room_operation: 'operation',
  room_icu: 'icu',
  room_doctor: 'doctors',
  doctor_wahid: 'doctors',
  doctor_mujassim: 'doctors',
};

const VALID_SINGLE_SLOTS = new Set([
  'logo',
  'hero',
  'gate',
  'room_reception',
  'room_emergency',
  'room_pharmacy',
  'room_doctor',
  'doctor_wahid',
  'doctor_mujassim',
  'room_lab',
  'room_operation',
  'room_icu',
]);

const ALLOWED_IMAGE_MIME = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

const ALLOWED_VIDEO_MIME = new Set(['video/mp4']);

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'video/mp4': '.mp4',
};

interface MediaAsset {
  id: string;
  url: string;
  type: 'image' | 'video';
  label?: string;
  roomCategory?: string;
  isDefault?: boolean;
  isUploaded?: boolean;
  uploadedAt?: string;
  fileSize?: number;
}

interface Manifest {
  slots: Record<string, MediaAsset>;
  gallery: MediaAsset[];
}

fs.mkdirSync(UPLOADS_DIR, { recursive: true });

// Track connected SSE clients so uploads/replacements/deletes appear immediately everywhere
const sseClients = new Set<express.Response>();

function broadcastManifest(manifest: Manifest): void {
  const payload = `data: ${JSON.stringify(manifest)}\n\n`;
  for (const client of sseClients) {
    try {
      client.write(payload);
    } catch {
      sseClients.delete(client);
    }
  }
}

function defaultManifest(): Manifest {
  return {
    slots: {
      hero: {
        id: 'default-hero',
        url: UPLOADED_BUILDING_PHOTO,
        type: 'image',
        roomCategory: 'gate',
        isDefault: true,
        isUploaded: false,
      },
      gate: {
        id: 'default-gate',
        url: UPLOADED_ENTRANCE_PHOTO,
        type: 'image',
        roomCategory: 'gate',
        isDefault: true,
        isUploaded: false,
      },
      doctor_wahid: {
        id: 'default-wahid',
        url: UPLOADED_DR_WAHID_PHOTO,
        type: 'image',
        roomCategory: 'doctors',
        isDefault: true,
        isUploaded: false,
      },
      doctor_mujassim: {
        id: 'default-mujassim',
        url: UPLOADED_DR_MUJASSIM_PHOTO,
        type: 'image',
        roomCategory: 'doctors',
        isDefault: true,
        isUploaded: false,
      },
    },
    gallery: [
      {
        id: 'default-gallery-1',
        url: UPLOADED_BUILDING_PHOTO,
        type: 'image',
        roomCategory: 'gate',
        isDefault: true,
        isUploaded: false,
      },
      {
        id: 'default-gallery-2',
        url: UPLOADED_ENTRANCE_PHOTO,
        type: 'image',
        roomCategory: 'emergency',
        isDefault: true,
        isUploaded: false,
      },
      {
        id: 'default-gallery-3',
        url: UPLOADED_DR_WAHID_PHOTO,
        type: 'image',
        roomCategory: 'doctors',
        isDefault: true,
        isUploaded: false,
      },
      {
        id: 'default-gallery-4',
        url: UPLOADED_DR_MUJASSIM_PHOTO,
        type: 'image',
        roomCategory: 'doctors',
        isDefault: true,
        isUploaded: false,
      },
    ],
  };
}

function readManifest(): Manifest {
  try {
    if (!fs.existsSync(MANIFEST_PATH)) {
      const initial = defaultManifest();
      writeManifest(initial);
      return initial;
    }
    const raw = fs.readFileSync(MANIFEST_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as Manifest;
    return {
      slots: parsed.slots && typeof parsed.slots === 'object' ? parsed.slots : {},
      gallery: Array.isArray(parsed.gallery) ? parsed.gallery : [],
    };
  } catch {
    const fallback = defaultManifest();
    writeManifest(fallback);
    return fallback;
  }
}

function writeManifest(manifest: Manifest): void {
  const tempPath = `${MANIFEST_PATH}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(manifest, null, 2), 'utf-8');
  fs.renameSync(tempPath, MANIFEST_PATH);
}

function safeRemoveUpload(assetUrl?: string): void {
  if (!assetUrl || !assetUrl.startsWith('/uploads/')) {
    return;
  }
  const filename = path.basename(assetUrl);
  const fullPath = path.resolve(UPLOADS_DIR, filename);
  if (fullPath.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(fullPath)) {
    try {
      fs.unlinkSync(fullPath);
    } catch {
      // ignore missing file cleanup race
    }
  }
}

// Server-side admin auth: ADMIN_PASSWORD env var always takes priority when configured.
// If unset, supports one-time first-run password setup and admin-email-only reset stored as scrypt hash.
const ADMIN_AUTH_PATH = path.join(DATA_DIR, 'admin-auth.json');
const ENV_ADMIN_PASSWORD = process.env.ADMIN_PASSWORD?.trim() || '';
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL?.trim() || '').toLowerCase();
const RESEND_API_KEY = process.env.RESEND_API_KEY?.trim() || '';
const RESET_FROM_EMAIL = process.env.RESET_FROM_EMAIL?.trim() || 'onboarding@resend.dev';
const SESSION_SECRET =
  process.env.ADMIN_SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');
const SESSION_COOKIE = 'alex_admin_session';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const RESET_OTP_TTL_MS = 10 * 60 * 1000;
const RESET_MAX_ATTEMPTS = 5;
const MIN_PASSWORD_LEN = 8;
const MAX_PASSWORD_LEN = 128;

interface StoredAdminAuth {
  passwordHash: string; // scrypt: saltHex:derivedHex
  updatedAt: string;
}

interface PendingResetOtp {
  codeHash: string; // scrypt: saltHex:derivedHex
  expiresAt: number;
  attempts: number;
}

let pendingResetOtp: PendingResetOtp | null = null;

// Simple in-memory rate limiter for auth endpoints
const rateLimitBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const bucket = rateLimitBuckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    rateLimitBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (bucket.count >= maxRequests) {
    return false;
  }
  bucket.count += 1;
  return true;
}

function getClientIp(req: express.Request): string {
  return (req.ip || req.socket.remoteAddress || 'unknown').slice(0, 64);
}

function createScryptHash(secret: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(secret, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyScryptHash(secret: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(secret, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function safeStringEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function readAdminAuth(): StoredAdminAuth | null {
  try {
    if (!fs.existsSync(ADMIN_AUTH_PATH)) return null;
    const raw = fs.readFileSync(ADMIN_AUTH_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<StoredAdminAuth>;
    if (typeof parsed.passwordHash === 'string' && parsed.passwordHash.includes(':')) {
      return {
        passwordHash: parsed.passwordHash,
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
      };
    }
    return null;
  } catch {
    return null;
  }
}

function writeAdminAuth(passwordHash: string): void {
  const tempPath = `${ADMIN_AUTH_PATH}.tmp`;
  const payload: StoredAdminAuth = {
    passwordHash,
    updatedAt: new Date().toISOString(),
  };
  fs.writeFileSync(tempPath, JSON.stringify(payload, null, 2), { encoding: 'utf-8', mode: 0o600 });
  fs.renameSync(tempPath, ADMIN_AUTH_PATH);
}

function writeInitialAdminAuth(passwordHash: string): boolean {
  const payload: StoredAdminAuth = {
    passwordHash,
    updatedAt: new Date().toISOString(),
  };
  try {
    fs.writeFileSync(ADMIN_AUTH_PATH, JSON.stringify(payload, null, 2), {
      encoding: 'utf-8',
      mode: 0o600,
      flag: 'wx',
    });
    return true;
  } catch (err) {
    if ((err as NodeJS.ErrnoException)?.code === 'EEXIST') {
      return false;
    }
    throw err;
  }
}

const envPasswordHash = ENV_ADMIN_PASSWORD ? createScryptHash(ENV_ADMIN_PASSWORD) : null;

function isSetupRequired(): boolean {
  return !envPasswordHash && !readAdminAuth();
}

function verifyAdminPassword(candidate: string): boolean {
  if (envPasswordHash) {
    return verifyScryptHash(candidate, envPasswordHash);
  }
  const stored = readAdminAuth();
  if (!stored) return false;
  return verifyScryptHash(candidate, stored.passwordHash);
}

function getAuthCapabilities() {
  return {
    setupRequired: isSetupRequired(),
    envPasswordConfigured: Boolean(envPasswordHash),
    adminEmailConfigured: Boolean(ADMIN_EMAIL),
    emailDeliveryConfigured: Boolean(ADMIN_EMAIL && RESEND_API_KEY),
  };
}

function isRequestHttps(req: express.Request): boolean {
  const forwardedProto = req.headers['x-forwarded-proto'];
  if (typeof forwardedProto === 'string' && forwardedProto.split(',')[0].trim() === 'https') {
    return true;
  }
  return Boolean(req.secure || IS_PROD);
}

function setSessionCookie(req: express.Request, res: express.Response, token: string): void {
  const maxAgeSec = Math.floor(SESSION_TTL_MS / 1000);
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    'Path=/',
    `Max-Age=${maxAgeSec}`,
    'HttpOnly',
  ];
  if (isRequestHttps(req)) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(req: express.Request, res: express.Response): void {
  const parts = [`${SESSION_COOKIE}=`, 'Path=/', 'Max-Age=0', 'HttpOnly'];
  if (isRequestHttps(req)) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function isSameOriginOrCustomHeader(req: express.Request): boolean {
  if (req.headers['x-requested-with'] === 'XMLHttpRequest') {
    return true;
  }
  const origin = req.headers.origin;
  if (!origin || typeof origin !== 'string') {
    return false;
  }
  const host = (req.headers['x-forwarded-host'] || req.headers.host || '').toString().split(',')[0].trim();
  if (!host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

function signSessionToken(): string {
  const payload = Buffer.from(
    JSON.stringify({ role: 'admin', exp: Date.now() + SESSION_TTL_MS })
  ).toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${signature}`;
}

function verifySessionToken(token: string | undefined): boolean {
  if (!token || typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return false;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return false;

  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as {
      role?: string;
      exp?: number;
    };
    return decoded.role === 'admin' && typeof decoded.exp === 'number' && decoded.exp > Date.now();
  } catch {
    return false;
  }
}

function extractAdminAuth(req: express.Request): { token?: string; viaCookie: boolean } {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return { token: authHeader.slice(7).trim(), viaCookie: false };
  }
  const cookieToken = req.cookies?.[SESSION_COOKIE] as string | undefined;
  return { token: cookieToken, viaCookie: Boolean(cookieToken) };
}

function requireAdmin(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
): void {
  const { token, viaCookie } = extractAdminAuth(req);
  if (viaCookie && req.method !== 'GET' && req.method !== 'HEAD' && !isSameOriginOrCustomHeader(req)) {
    res.status(403).json({ error: 'Cross-origin request denied.' });
    return;
  }
  if (!verifySessionToken(token)) {
    res.status(401).json({ error: 'Unauthorized. Please log in to Admin Panel.' });
    return;
  }
  next();
}

// Configure multer disk storage with strict MIME validation & 30 MB limit
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, UPLOADS_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = MIME_TO_EXT[file.mimetype] || '.bin';
    cb(null, `${Date.now()}-${crypto.randomUUID()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: MAX_UPLOAD_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_IMAGE_MIME.has(file.mimetype) || ALLOWED_VIDEO_MIME.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(
        new Error('Unsupported format. Please upload JPG, PNG, WEBP images or MP4 video.')
      );
    }
  },
});

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

// Serve uploaded images & videos with HTTP 206 Range streaming support for mobile autoplay
app.use(
  '/uploads',
  express.static(UPLOADS_DIR, {
    acceptRanges: true,
    maxAge: '7d',
    dotfiles: 'deny',
    index: false,
  })
);

// Public media manifest
app.get('/api/media', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json(readManifest());
});

// Real-time Server-Sent Events stream for instant updates across all visitors & devices
app.get('/api/media/events', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  // Immediately emit current manifest
  res.write(`data: ${JSON.stringify(readManifest())}\n\n`);
  sseClients.add(res);

  const heartbeat = setInterval(() => {
    try {
      res.write(': keep-alive\n\n');
    } catch {
      clearInterval(heartbeat);
      sseClients.delete(res);
    }
  }, 25000);

  req.on('close', () => {
    clearInterval(heartbeat);
    sseClients.delete(res);
  });
});

// Admin auth endpoints
app.post('/api/admin/setup', (req, res) => {
  if (!isSameOriginOrCustomHeader(req)) {
    res.status(403).json({ error: 'Cross-origin request denied.' });
    return;
  }
  if (!checkRateLimit(`setup:${getClientIp(req)}`, 8, 15 * 60 * 1000)) {
    res.status(429).json({ error: 'Too many attempts. Please wait and try again.' });
    return;
  }
  if (!isSetupRequired()) {
    res.status(403).json({ error: 'Admin password is already configured.' });
    return;
  }

  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
  if (newPassword.length < MIN_PASSWORD_LEN || newPassword.length > MAX_PASSWORD_LEN) {
    res.status(400).json({
      error: `Password must be between ${MIN_PASSWORD_LEN} and ${MAX_PASSWORD_LEN} characters.`,
    });
    return;
  }

  const created = writeInitialAdminAuth(createScryptHash(newPassword));
  if (!created) {
    res.status(403).json({ error: 'Admin password is already configured.' });
    return;
  }
  const token = signSessionToken();
  setSessionCookie(req, res, token);
  res.json({ authenticated: true, token, ...getAuthCapabilities() });
});

app.post('/api/admin/login', (req, res) => {
  if (!isSameOriginOrCustomHeader(req)) {
    res.status(403).json({ error: 'Cross-origin request denied.' });
    return;
  }
  if (!checkRateLimit(`login:${getClientIp(req)}`, 10, 15 * 60 * 1000)) {
    res.status(429).json({ error: 'Too many login attempts. Please wait 15 minutes.' });
    return;
  }
  if (isSetupRequired()) {
    res.status(409).json({
      error: 'Admin password has not been configured yet. Complete initial setup first.',
      setupRequired: true,
    });
    return;
  }

  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!password) {
    res.status(400).json({ error: 'Password is required.' });
    return;
  }
  if (!verifyAdminPassword(password)) {
    res.status(401).json({ error: 'Incorrect password.' });
    return;
  }

  const token = signSessionToken();
  setSessionCookie(req, res, token);
  res.json({ authenticated: true, token, ...getAuthCapabilities() });
});

app.post('/api/admin/forgot-password', async (req, res) => {
  if (!isSameOriginOrCustomHeader(req)) {
    res.status(403).json({ error: 'Cross-origin request denied.' });
    return;
  }
  if (!checkRateLimit(`forgot:${getClientIp(req)}`, 5, 15 * 60 * 1000)) {
    res.status(429).json({ error: 'Too many reset requests. Please wait 15 minutes.' });
    return;
  }
  if (envPasswordHash) {
    res.status(400).json({
      error:
        'Password is managed by the ADMIN_PASSWORD environment variable. Update ADMIN_PASSWORD in Vercel Settings → Environment Variables and redeploy.',
    });
    return;
  }
  if (!ADMIN_EMAIL || !RESEND_API_KEY) {
    res.status(400).json({
      error:
        'Email password reset is not configured on this server. Set ADMIN_EMAIL and RESEND_API_KEY, or update ADMIN_PASSWORD in Vercel Environment Variables.',
    });
    return;
  }

  const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (!rawEmail || !rawEmail.includes('@') || rawEmail.length > 254) {
    res.status(400).json({ error: 'Please enter a valid admin email address.' });
    return;
  }

  const genericMessage =
    'If this email matches the registered admin email, a 6-digit reset code has been sent.';

  if (!safeStringEqual(rawEmail, ADMIN_EMAIL)) {
    res.json({ ok: true, message: genericMessage });
    return;
  }

  const code = crypto.randomInt(100000, 999999).toString();
  pendingResetOtp = {
    codeHash: createScryptHash(code),
    expiresAt: Date.now() + RESET_OTP_TTL_MS,
    attempts: 0,
  };

  try {
    const emailRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: RESET_FROM_EMAIL,
        to: [ADMIN_EMAIL],
        subject: 'Alex Multi-Speciality Hospital — Admin Password Reset Code',
        text: `Your admin password reset code is: ${code}\n\nThis code expires in 10 minutes. If you did not request this reset, you can ignore this email.`,
      }),
    });
    if (!emailRes.ok) {
      pendingResetOtp = null;
      res.status(502).json({ error: 'Could not send reset email. Please try again later.' });
      return;
    }
  } catch {
    pendingResetOtp = null;
    res.status(502).json({ error: 'Could not reach email service. Please try again later.' });
    return;
  }

  res.json({ ok: true, message: genericMessage });
});

app.post('/api/admin/reset-password', (req, res) => {
  if (!isSameOriginOrCustomHeader(req)) {
    res.status(403).json({ error: 'Cross-origin request denied.' });
    return;
  }
  if (!checkRateLimit(`reset:${getClientIp(req)}`, 8, 15 * 60 * 1000)) {
    res.status(429).json({ error: 'Too many attempts. Please wait 15 minutes.' });
    return;
  }
  if (envPasswordHash) {
    res.status(403).json({
      error:
        'Password is managed by the ADMIN_PASSWORD environment variable. Update it in Vercel Environment Variables and redeploy.',
    });
    return;
  }
  if (!ADMIN_EMAIL || !pendingResetOtp) {
    res.status(400).json({ error: 'No active reset request. Please request a new code.' });
    return;
  }

  const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

  if (!/^\d{6}$/.test(code)) {
    res.status(400).json({ error: 'Enter the 6-digit code sent to your admin email.' });
    return;
  }
  if (newPassword.length < MIN_PASSWORD_LEN || newPassword.length > MAX_PASSWORD_LEN) {
    res.status(400).json({
      error: `New password must be between ${MIN_PASSWORD_LEN} and ${MAX_PASSWORD_LEN} characters.`,
    });
    return;
  }
  if (Date.now() > pendingResetOtp.expiresAt || pendingResetOtp.attempts >= RESET_MAX_ATTEMPTS) {
    pendingResetOtp = null;
    res.status(400).json({ error: 'Reset code expired. Please request a new code.' });
    return;
  }

  const emailOk = safeStringEqual(rawEmail, ADMIN_EMAIL);
  const codeOk = verifyScryptHash(code, pendingResetOtp.codeHash);
  if (!emailOk || !codeOk) {
    pendingResetOtp.attempts += 1;
    if (pendingResetOtp.attempts >= RESET_MAX_ATTEMPTS) {
      pendingResetOtp = null;
    }
    res.status(401).json({ error: 'Invalid email or reset code.' });
    return;
  }

  pendingResetOtp = null;
  writeAdminAuth(createScryptHash(newPassword));
  const token = signSessionToken();
  setSessionCookie(req, res, token);
  res.json({ authenticated: true, token, ...getAuthCapabilities() });
});

app.post('/api/admin/logout', (req, res) => {
  clearSessionCookie(req, res);
  res.json({ authenticated: false });
});

app.get('/api/admin/session', (req, res) => {
  const { token } = extractAdminAuth(req);
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    authenticated: verifySessionToken(token),
    ...getAuthCapabilities(),
  });
});

// Upload or replace media for a single slot or append to gallery
app.post('/api/admin/upload', requireAdmin, (req, res) => {
  upload.single('file')(req, res, (err: unknown) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        res.status(413).json({ error: 'File exceeds the 30 MB maximum upload limit.' });
        return;
      }
      res.status(400).json({ error: err.message });
      return;
    }
    if (err instanceof Error) {
      res.status(400).json({ error: err.message });
      return;
    }

    const file = req.file;
    if (!file) {
      res.status(400).json({ error: 'Please select a photo or video file to upload.' });
      return;
    }

    const slot = typeof req.body?.slot === 'string' ? req.body.slot.trim() : '';
    const rawLabel = typeof req.body?.label === 'string' ? req.body.label.trim() : '';
    const label = rawLabel.slice(0, 120);
    const mediaType: 'image' | 'video' = ALLOWED_VIDEO_MIME.has(file.mimetype)
      ? 'video'
      : 'image';

    if (slot !== 'gallery' && !VALID_SINGLE_SLOTS.has(slot)) {
      safeRemoveUpload(`/uploads/${file.filename}`);
      res.status(400).json({ error: 'Invalid target room/section.' });
      return;
    }

    const manifest = readManifest();
    const derivedRoomCategory =
      slot === 'gallery'
        ? (typeof req.body?.roomCategory === 'string' ? req.body.roomCategory.trim() : undefined)
        : SLOT_TO_ROOM_CATEGORY[slot];

    const asset: MediaAsset = {
      id: crypto.randomUUID(),
      url: `/uploads/${file.filename}`,
      type: mediaType,
      ...(label ? { label } : {}),
      ...(derivedRoomCategory ? { roomCategory: derivedRoomCategory } : {}),
      isDefault: false,
      isUploaded: true,
      uploadedAt: new Date().toISOString(),
      fileSize: file.size,
    };

    if (slot === 'gallery') {
      manifest.gallery.unshift(asset);
    } else {
      const previous = manifest.slots[slot];
      if (previous?.isUploaded) {
        safeRemoveUpload(previous.url);
      }
      manifest.slots[slot] = asset;
    }

    writeManifest(manifest);
    broadcastManifest(manifest);
    res.json({ asset, manifest });
  });
});

// Delete media from a single slot
app.delete('/api/admin/media/:slot', requireAdmin, (req, res) => {
  const slot = req.params.slot;
  if (!VALID_SINGLE_SLOTS.has(slot)) {
    res.status(400).json({ error: 'Invalid room/section slot.' });
    return;
  }

  const manifest = readManifest();
  const existing = manifest.slots[slot];
  if (existing?.isUploaded) {
    safeRemoveUpload(existing.url);
  }
  delete manifest.slots[slot];
  writeManifest(manifest);
  broadcastManifest(manifest);
  res.json({ manifest });
});

// Delete item from gallery
app.delete('/api/admin/gallery/:id', requireAdmin, (req, res) => {
  const id = req.params.id;
  const manifest = readManifest();
  const index = manifest.gallery.findIndex((item) => item.id === id);
  if (index === -1) {
    res.status(404).json({ error: 'Gallery item not found.' });
    return;
  }
  const [removed] = manifest.gallery.splice(index, 1);
  if (removed?.isUploaded) {
    safeRemoveUpload(removed.url);
  }
  writeManifest(manifest);
  broadcastManifest(manifest);
  res.json({ manifest });
});

async function startServer(): Promise<void> {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) {
        next();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Alex Multi-Speciality Hospital server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
