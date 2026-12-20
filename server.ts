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
  const fullPath = path.join(UPLOADS_DIR, filename);
  if (fullPath.startsWith(UPLOADS_DIR) && fs.existsSync(fullPath)) {
    try {
      fs.unlinkSync(fullPath);
    } catch {
      // ignore missing file cleanup race
    }
  }
}

// Server-side admin auth using timing-safe comparison and HMAC-signed session tokens
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD?.trim() || 'alexhospital115';
const SESSION_SECRET =
  process.env.ADMIN_SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');
const SESSION_COOKIE = 'alex_admin_session';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

const hashPassword = (input: string) =>
  crypto.createHash('sha256').update(input).digest();

const adminPasswordHash = hashPassword(ADMIN_PASSWORD);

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

function extractAdminToken(req: express.Request): string | undefined {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return req.cookies?.[SESSION_COOKIE] as string | undefined;
}

function requireAdmin(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
): void {
  if (!verifySessionToken(extractAdminToken(req))) {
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
app.post('/api/admin/login', (req, res) => {
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!password) {
    res.status(400).json({ error: 'Password is required.' });
    return;
  }
  const incomingHash = hashPassword(password);
  const match = crypto.timingSafeEqual(incomingHash, adminPasswordHash);
  if (!match) {
    res.status(401).json({ error: 'Incorrect password.' });
    return;
  }

  const token = signSessionToken();
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: SESSION_TTL_MS,
    path: '/',
  });
  res.json({ authenticated: true, token });
});

app.post('/api/admin/logout', (_req, res) => {
  res.clearCookie(SESSION_COOKIE, { path: '/' });
  res.json({ authenticated: false });
});

app.get('/api/admin/session', (req, res) => {
  res.json({ authenticated: verifySessionToken(extractAdminToken(req)) });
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
