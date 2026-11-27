import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import { createInitialData } from './src/data/initialData.ts';
import type {
  AppDataState,
  Branch,
  Expense,
  Payment,
  PublicUser,
  Room,
  Tenant,
  UserRole,
} from './src/types/kost.ts';
import {
  canAssignTenantToRoom,
  getRoomCompositeKey,
  isTenantOccupyingRoom,
  validateBackupPayload,
} from './src/utils/kostLogic.ts';

interface StoredUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  passwordHash: string;
  createdAt: string;
}

interface PersistedDatabase {
  users: StoredUser[];
  data: AppDataState;
}

const PORT = 3000;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'kost_hazet_db.json');

const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

const TOKEN_TTL_MS = 24 * 60 * 60 * 1000;

function createDefaultOwnerUser(): StoredUser {
  return {
    id: 'owner-salwa',
    name: 'Ibu Salwa',
    email: 'kosthazet.id',
    role: 'Pemilik',
    passwordHash: '',
    createdAt: new Date().toISOString(),
  };
}

function ensureDbFile(): PersistedDatabase {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE)) {
    const initial: PersistedDatabase = {
      users: [createDefaultOwnerUser()],
      data: createInitialData(),
    };
    writeDbAtomically(initial);
    return initial;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as PersistedDatabase;
    if (!parsed || !parsed.data || !Array.isArray(parsed.users)) {
      throw new Error('Invalid DB structure');
    }
    if (parsed.users.length === 0) {
      parsed.users = [createDefaultOwnerUser()];
      writeDbAtomically(parsed);
    }
    return parsed;
  } catch {
    const fallback: PersistedDatabase = {
      users: [createDefaultOwnerUser()],
      data: createInitialData(),
    };
    writeDbAtomically(fallback);
    return fallback;
  }
}

function writeDbAtomically(db: PersistedDatabase): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${DB_FILE}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpPath, DB_FILE);
}

let dbState: PersistedDatabase = ensureDbFile();

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const expectedBuf = Buffer.from(keyHex, 'hex');
  const actualBuf = crypto.scryptSync(password, salt, 64);
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

function timingSafeStringEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

interface TokenPayload {
  userId: string;
  email: string;
  name: string;
  role: UserRole;
  exp: number;
}

function signToken(payload: TokenPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as TokenPayload;
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function toPublicUser(u: StoredUser): PublicUser {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    createdAt: u.createdAt,
  };
}

interface AuthenticatedRequest extends Request {
  authUser?: TokenPayload;
}

function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Sesi tidak ditemukan. Silakan masuk terlebih dahulu.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  const payload = verifyToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Sesi sudah berakhir. Silakan masuk kembali.' });
    return;
  }
  req.authUser = payload;
  next();
}

function syncRoomStatusesForBranchRoom(
  data: AppDataState,
  branchId: string,
  roomNumber: string
): void {
  const targetKey = getRoomCompositeKey(branchId, roomNumber);
  const room = data.rooms.find(
    (r) => getRoomCompositeKey(r.branchId, r.roomNumber) === targetKey
  );
  if (!room) return;
  const occupied = data.tenants.some(
    (t) =>
      isTenantOccupyingRoom(t) &&
      getRoomCompositeKey(t.branchId, t.roomNumber) === targetKey
  );
  if (occupied) {
    room.status = 'Terisi';
  } else if (room.status === 'Terisi') {
    room.status = 'Kosong';
  }
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`;
}

function slugifyId(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Auth status (public: exposes only non-sensitive metadata)
  app.get('/api/auth/status', (_req, res) => {
    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
    if (dbState.users.length === 0) {
      dbState.users = [createDefaultOwnerUser()];
      writeDbAtomically(dbState);
    }
    res.json({
      initialized: true,
      hasEnvPasscode: envPasscode.length > 0,
      businessName: dbState.data.settings.businessName,
      operators:
        envPasscode.length > 0
          ? []
          : dbState.users.map((u) => ({ id: u.id, name: u.name, role: u.role })),
    });
  });

  // Direct entry without email/password (unless ADMIN_PASSCODE env var is configured)
  app.post('/api/auth/enter', (req, res) => {
    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
    if (envPasscode.length > 0) {
      const passcode = String(req.body?.password || '');
      if (!passcode || !timingSafeStringEqual(passcode, envPasscode)) {
        res.status(401).json({ error: 'Kode akses tidak sesuai.' });
        return;
      }
    }

    if (dbState.users.length === 0) {
      dbState.users = [createDefaultOwnerUser()];
      writeDbAtomically(dbState);
    }

    const requestedUserId = String(req.body?.userId || '').trim();
    const selectedUser =
      (requestedUserId
        ? dbState.users.find((u) => u.id === requestedUserId)
        : undefined) ??
      dbState.users.find((u) => u.role === 'Pemilik') ??
      dbState.users[0];

    const token = signToken({
      userId: selectedUser.id,
      email: selectedUser.email,
      name: selectedUser.name,
      role: selectedUser.role,
      exp: Date.now() + TOKEN_TTL_MS,
    });

    res.json({ token, user: toPublicUser(selectedUser) });
  });

  // First-run owner claim (kept for backwards compatibility)
  app.post('/api/auth/claim', (req, res) => {
    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
    if (envPasscode.length > 0 || dbState.users.length > 0) {
      res.status(403).json({
        error: 'Akun pemilik sudah diaktifkan. Silakan masuk dengan akun yang terdaftar.',
      });
      return;
    }

    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!name || !email || !email.includes('@')) {
      res.status(400).json({ error: 'Nama dan email yang valid wajib diisi.' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Kata sandi minimal 6 karakter.' });
      return;
    }

    const newOwner: StoredUser = {
      id: makeId('usr'),
      name,
      email,
      role: 'Pemilik',
      passwordHash: hashPassword(password),
      createdAt: new Date().toISOString(),
    };

    dbState.users.push(newOwner);
    writeDbAtomically(dbState);

    const token = signToken({
      userId: newOwner.id,
      email: newOwner.email,
      name: newOwner.name,
      role: newOwner.role,
      exp: Date.now() + TOKEN_TTL_MS,
    });

    res.status(201).json({ token, user: toPublicUser(newOwner) });
  });

  // Login route
  app.post('/api/auth/login', (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();

    if (!password) {
      res.status(400).json({ error: 'Kata sandi wajib diisi.' });
      return;
    }

    // Check ADMIN_PASSCODE override if configured
    if (envPasscode.length > 0 && timingSafeStringEqual(password, envPasscode)) {
      const existingOwner = dbState.users.find((u) => u.role === 'Pemilik');
      const ownerPayload: TokenPayload = {
        userId: existingOwner?.id ?? 'env-owner',
        email: existingOwner?.email ?? (email || 'pemilik@kosthazet.id'),
        name: existingOwner?.name ?? 'Pemilik Kost Hazet',
        role: 'Pemilik',
        exp: Date.now() + TOKEN_TTL_MS,
      };
      const token = signToken(ownerPayload);
      res.json({
        token,
        user: {
          id: ownerPayload.userId,
          name: ownerPayload.name,
          email: ownerPayload.email,
          role: ownerPayload.role,
          createdAt: existingOwner?.createdAt ?? new Date().toISOString(),
        },
      });
      return;
    }

    if (!email) {
      res.status(400).json({ error: 'Email wajib diisi.' });
      return;
    }

    const found = dbState.users.find((u) => u.email.toLowerCase() === email);
    if (!found || !verifyPassword(password, found.passwordHash)) {
      res.status(401).json({ error: 'Email atau kata sandi tidak sesuai.' });
      return;
    }

    const token = signToken({
      userId: found.id,
      email: found.email,
      name: found.name,
      role: found.role,
      exp: Date.now() + TOKEN_TTL_MS,
    });

    res.json({ token, user: toPublicUser(found) });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    res.json({
      user: {
        id: user.userId,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  });

  // Full application state
  app.get('/api/state', requireAuth, (_req, res) => {
    res.json({
      data: dbState.data,
      users: dbState.users.map(toPublicUser),
    });
  });

  // Branches CRUD
  app.post('/api/branches', requireAuth, (req, res) => {
    const name = String(req.body?.name || '').trim();
    const address = String(req.body?.address || '').trim();
    const phone = String(req.body?.phone || '').trim();
    const notes = String(req.body?.notes || '').trim();

    if (!name || !address) {
      res.status(400).json({ error: 'Nama cabang dan alamat wajib diisi.' });
      return;
    }

    let id = slugifyId(name) || makeId('cabang');
    if (dbState.data.branches.some((b) => b.id === id)) {
      id = `${id}-${crypto.randomBytes(2).toString('hex')}`;
    }

    const branch: Branch = { id, name, address, phone, notes, isDemo: false };
    dbState.data.branches.push(branch);
    writeDbAtomically(dbState);
    res.status(201).json({ branch });
  });

  app.put('/api/branches/:id', requireAuth, (req, res) => {
    const branch = dbState.data.branches.find((b) => b.id === req.params.id);
    if (!branch) {
      res.status(404).json({ error: 'Cabang tidak ditemukan.' });
      return;
    }
    const name = String(req.body?.name || '').trim();
    const address = String(req.body?.address || '').trim();
    if (!name || !address) {
      res.status(400).json({ error: 'Nama cabang dan alamat wajib diisi.' });
      return;
    }
    branch.name = name;
    branch.address = address;
    branch.phone = String(req.body?.phone || '').trim();
    branch.notes = String(req.body?.notes || '').trim();
    if (req.body?.isDemo === false) {
      branch.isDemo = false;
    }
    writeDbAtomically(dbState);
    res.json({ branch });
  });

  app.delete('/api/branches/:id', requireAuth, (req, res) => {
    const branchId = req.params.id;
    const hasRooms = dbState.data.rooms.some((r) => r.branchId === branchId);
    const hasTenants = dbState.data.tenants.some((t) => t.branchId === branchId);
    if (hasRooms || hasTenants) {
      res.status(400).json({
        error: 'Cabang masih memiliki data kamar atau penghuni. Hapus data terkait terlebih dahulu.',
      });
      return;
    }
    const before = dbState.data.branches.length;
    dbState.data.branches = dbState.data.branches.filter((b) => b.id !== branchId);
    if (dbState.data.branches.length === before) {
      res.status(404).json({ error: 'Cabang tidak ditemukan.' });
      return;
    }
    writeDbAtomically(dbState);
    res.json({ ok: true });
  });

  // Rooms CRUD
  app.post('/api/rooms', requireAuth, (req, res) => {
    const branchId = String(req.body?.branchId || '').trim();
    const roomNumber = String(req.body?.roomNumber || '').trim();
    const monthlyRate = Number(req.body?.monthlyRate);
    const status = req.body?.status || 'Kosong';
    const facilityCondition = String(req.body?.facilityCondition || 'Baik').trim();
    const damageNote = String(req.body?.damageNote || '').trim();

    if (!branchId || !roomNumber) {
      res.status(400).json({ error: 'Cabang dan nomor kamar wajib diisi.' });
      return;
    }
    if (!dbState.data.branches.some((b) => b.id === branchId)) {
      res.status(400).json({ error: 'Cabang tidak valid.' });
      return;
    }
    if (!Number.isFinite(monthlyRate) || monthlyRate <= 0) {
      res.status(400).json({ error: 'Tarif sewa harus lebih besar dari 0.' });
      return;
    }

    const compositeKey = getRoomCompositeKey(branchId, roomNumber);
    if (
      dbState.data.rooms.some(
        (r) => getRoomCompositeKey(r.branchId, r.roomNumber) === compositeKey
      )
    ) {
      res.status(409).json({
        error: `Kamar ${roomNumber} sudah terdaftar pada cabang ini.`,
      });
      return;
    }

    const room: Room = {
      id: makeId('room'),
      branchId,
      roomNumber,
      monthlyRate,
      status,
      facilityCondition,
      damageNote,
      isDemo: false,
    };
    dbState.data.rooms.push(room);
    writeDbAtomically(dbState);
    res.status(201).json({ room });
  });

  app.put('/api/rooms/:id', requireAuth, (req, res) => {
    const room = dbState.data.rooms.find((r) => r.id === req.params.id);
    if (!room) {
      res.status(404).json({ error: 'Kamar tidak ditemukan.' });
      return;
    }
    const branchId = String(req.body?.branchId || room.branchId).trim();
    const roomNumber = String(req.body?.roomNumber || room.roomNumber).trim();
    const monthlyRate = Number(req.body?.monthlyRate);

    if (!branchId || !roomNumber) {
      res.status(400).json({ error: 'Cabang dan nomor kamar wajib diisi.' });
      return;
    }
    if (!Number.isFinite(monthlyRate) || monthlyRate <= 0) {
      res.status(400).json({ error: 'Tarif sewa harus lebih besar dari 0.' });
      return;
    }

    const compositeKey = getRoomCompositeKey(branchId, roomNumber);
    const duplicate = dbState.data.rooms.find(
      (r) =>
        r.id !== room.id &&
        getRoomCompositeKey(r.branchId, r.roomNumber) === compositeKey
    );
    if (duplicate) {
      res.status(409).json({
        error: `Kamar ${roomNumber} sudah terdaftar pada cabang ini.`,
      });
      return;
    }

    room.branchId = branchId;
    room.roomNumber = roomNumber;
    room.monthlyRate = monthlyRate;
    if (req.body?.status) room.status = req.body.status;
    room.facilityCondition = String(req.body?.facilityCondition ?? room.facilityCondition).trim();
    room.damageNote = String(req.body?.damageNote ?? room.damageNote).trim();
    room.isDemo = false;

    writeDbAtomically(dbState);
    res.json({ room });
  });

  app.delete('/api/rooms/:id', requireAuth, (req, res) => {
    const room = dbState.data.rooms.find((r) => r.id === req.params.id);
    if (!room) {
      res.status(404).json({ error: 'Kamar tidak ditemukan.' });
      return;
    }
    const targetKey = getRoomCompositeKey(room.branchId, room.roomNumber);
    const occupied = dbState.data.tenants.some(
      (t) =>
        isTenantOccupyingRoom(t) &&
        getRoomCompositeKey(t.branchId, t.roomNumber) === targetKey
    );
    if (occupied) {
      res.status(400).json({
        error: 'Kamar sedang ditempati penghuni aktif dan tidak dapat dihapus.',
      });
      return;
    }
    dbState.data.rooms = dbState.data.rooms.filter((r) => r.id !== room.id);
    writeDbAtomically(dbState);
    res.json({ ok: true });
  });

  // Tenants CRUD
  app.post('/api/tenants', requireAuth, (req, res) => {
    const name = String(req.body?.name || '').trim();
    const phone = String(req.body?.phone || '').trim();
    const branchId = String(req.body?.branchId || '').trim();
    const roomNumber = String(req.body?.roomNumber || '').trim();
    const moveInDate = String(req.body?.moveInDate || '').trim();
    const leaseStartDate = String(req.body?.leaseStartDate || '').trim();
    const leaseEndDate = String(req.body?.leaseEndDate || '').trim();
    const monthlyRate = Number(req.body?.monthlyRate);
    const paymentStatus = req.body?.paymentStatus || 'Aktif';
    const notes = String(req.body?.notes || '').trim();

    if (!name || !phone || !branchId || !roomNumber || !moveInDate || !leaseStartDate || !leaseEndDate) {
      res.status(400).json({ error: 'Mohon lengkapi seluruh data wajib penghuni.' });
      return;
    }
    if (!Number.isFinite(monthlyRate) || monthlyRate <= 0) {
      res.status(400).json({ error: 'Tarif sewa bulanan harus lebih besar dari 0.' });
      return;
    }

    const roomExists = dbState.data.rooms.some(
      (r) =>
        getRoomCompositeKey(r.branchId, r.roomNumber) ===
        getRoomCompositeKey(branchId, roomNumber)
    );
    if (!roomExists) {
      res.status(400).json({
        error: `Kamar ${roomNumber} tidak ditemukan pada cabang yang dipilih.`,
      });
      return;
    }

    if (paymentStatus !== 'Masa Sewa Berakhir') {
      const check = canAssignTenantToRoom(dbState.data.tenants, branchId, roomNumber);
      if (!check.allowed) {
        res.status(409).json({ error: check.reason });
        return;
      }
    }

    const tenant: Tenant = {
      id: makeId('ten'),
      name,
      phone,
      branchId,
      roomNumber,
      moveInDate,
      leaseStartDate,
      leaseEndDate,
      monthlyRate,
      paymentStatus,
      notes,
      isDemo: false,
    };

    dbState.data.tenants.push(tenant);
    syncRoomStatusesForBranchRoom(dbState.data, branchId, roomNumber);
    writeDbAtomically(dbState);
    res.status(201).json({ tenant });
  });

  app.put('/api/tenants/:id', requireAuth, (req, res) => {
    const tenant = dbState.data.tenants.find((t) => t.id === req.params.id);
    if (!tenant) {
      res.status(404).json({ error: 'Penghuni tidak ditemukan.' });
      return;
    }

    const prevBranchId = tenant.branchId;
    const prevRoomNumber = tenant.roomNumber;

    const name = String(req.body?.name || '').trim();
    const phone = String(req.body?.phone || '').trim();
    const branchId = String(req.body?.branchId || '').trim();
    const roomNumber = String(req.body?.roomNumber || '').trim();
    const moveInDate = String(req.body?.moveInDate || '').trim();
    const leaseStartDate = String(req.body?.leaseStartDate || '').trim();
    const leaseEndDate = String(req.body?.leaseEndDate || '').trim();
    const monthlyRate = Number(req.body?.monthlyRate);
    const paymentStatus = req.body?.paymentStatus || tenant.paymentStatus;
    const notes = String(req.body?.notes ?? tenant.notes).trim();

    if (!name || !phone || !branchId || !roomNumber || !moveInDate || !leaseStartDate || !leaseEndDate) {
      res.status(400).json({ error: 'Mohon lengkapi seluruh data wajib penghuni.' });
      return;
    }
    if (!Number.isFinite(monthlyRate) || monthlyRate <= 0) {
      res.status(400).json({ error: 'Tarif sewa bulanan harus lebih besar dari 0.' });
      return;
    }

    if (paymentStatus !== 'Masa Sewa Berakhir') {
      const check = canAssignTenantToRoom(
        dbState.data.tenants,
        branchId,
        roomNumber,
        tenant.id
      );
      if (!check.allowed) {
        res.status(409).json({ error: check.reason });
        return;
      }
    }

    tenant.name = name;
    tenant.phone = phone;
    tenant.branchId = branchId;
    tenant.roomNumber = roomNumber;
    tenant.moveInDate = moveInDate;
    tenant.leaseStartDate = leaseStartDate;
    tenant.leaseEndDate = leaseEndDate;
    tenant.monthlyRate = monthlyRate;
    tenant.paymentStatus = paymentStatus;
    tenant.notes = notes;
    tenant.isDemo = false;

    syncRoomStatusesForBranchRoom(dbState.data, prevBranchId, prevRoomNumber);
    syncRoomStatusesForBranchRoom(dbState.data, branchId, roomNumber);
    writeDbAtomically(dbState);
    res.json({ tenant });
  });

  app.delete('/api/tenants/:id', requireAuth, (req, res) => {
    const tenant = dbState.data.tenants.find((t) => t.id === req.params.id);
    if (!tenant) {
      res.status(404).json({ error: 'Penghuni tidak ditemukan.' });
      return;
    }
    dbState.data.tenants = dbState.data.tenants.filter((t) => t.id !== tenant.id);
    syncRoomStatusesForBranchRoom(dbState.data, tenant.branchId, tenant.roomNumber);
    writeDbAtomically(dbState);
    res.json({ ok: true });
  });

  // Payments CRUD (syncs tenant paymentStatus when Sudah Bayar)
  app.post('/api/payments', requireAuth, (req, res) => {
    const tenantId = String(req.body?.tenantId || '').trim();
    const period = String(req.body?.period || '').trim();
    const paymentDate = String(req.body?.paymentDate || '').trim();
    const amount = Number(req.body?.amount);
    const method = req.body?.method || 'Transfer Bank';
    const status = req.body?.status || 'Sudah Bayar';
    const notes = String(req.body?.notes || '').trim();

    const tenant = dbState.data.tenants.find((t) => t.id === tenantId);
    if (!tenant) {
      res.status(400).json({ error: 'Penghuni wajib dipilih.' });
      return;
    }
    if (!/^\d{4}-\d{2}$/.test(period) || !/^\d{4}-\d{2}-\d{2}$/.test(paymentDate)) {
      res.status(400).json({ error: 'Periode atau tanggal pembayaran tidak valid.' });
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      res.status(400).json({ error: 'Nominal pembayaran harus lebih besar dari 0.' });
      return;
    }

    const payment: Payment = {
      id: makeId('pay'),
      tenantId: tenant.id,
      tenantName: tenant.name,
      branchId: tenant.branchId,
      roomNumber: tenant.roomNumber,
      period,
      paymentDate,
      amount,
      method,
      status,
      notes,
      isDemo: false,
    };

    dbState.data.payments.push(payment);

    if (status === 'Sudah Bayar') {
      tenant.paymentStatus = 'Aktif';
    } else if (status === 'Belum Bayar') {
      tenant.paymentStatus = 'Belum Bayar';
    } else if (status === 'Jatuh Tempo') {
      tenant.paymentStatus = 'Jatuh Tempo';
    }

    writeDbAtomically(dbState);
    res.status(201).json({ payment });
  });

  app.put('/api/payments/:id', requireAuth, (req, res) => {
    const payment = dbState.data.payments.find((p) => p.id === req.params.id);
    if (!payment) {
      res.status(404).json({ error: 'Data pembayaran tidak ditemukan.' });
      return;
    }

    const period = String(req.body?.period || payment.period).trim();
    const paymentDate = String(req.body?.paymentDate || payment.paymentDate).trim();
    const amount = Number(req.body?.amount);
    const method = req.body?.method || payment.method;
    const status = req.body?.status || payment.status;
    const notes = String(req.body?.notes ?? payment.notes).trim();

    if (!/^\d{4}-\d{2}$/.test(period) || !/^\d{4}-\d{2}-\d{2}$/.test(paymentDate)) {
      res.status(400).json({ error: 'Periode atau tanggal pembayaran tidak valid.' });
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      res.status(400).json({ error: 'Nominal pembayaran harus lebih besar dari 0.' });
      return;
    }

    payment.period = period;
    payment.paymentDate = paymentDate;
    payment.amount = amount;
    payment.method = method;
    payment.status = status;
    payment.notes = notes;
    payment.isDemo = false;

    const tenant = dbState.data.tenants.find((t) => t.id === payment.tenantId);
    if (tenant) {
      if (status === 'Sudah Bayar') tenant.paymentStatus = 'Aktif';
      else if (status === 'Belum Bayar') tenant.paymentStatus = 'Belum Bayar';
      else if (status === 'Jatuh Tempo') tenant.paymentStatus = 'Jatuh Tempo';
    }

    writeDbAtomically(dbState);
    res.json({ payment });
  });

  app.delete('/api/payments/:id', requireAuth, (req, res) => {
    const before = dbState.data.payments.length;
    dbState.data.payments = dbState.data.payments.filter(
      (p) => p.id !== req.params.id
    );
    if (dbState.data.payments.length === before) {
      res.status(404).json({ error: 'Data pembayaran tidak ditemukan.' });
      return;
    }
    writeDbAtomically(dbState);
    res.json({ ok: true });
  });

  // Expenses CRUD
  app.post('/api/expenses', requireAuth, (req, res) => {
    const date = String(req.body?.date || '').trim();
    const branchId = String(req.body?.branchId || '').trim();
    const category = req.body?.category;
    const description = String(req.body?.description || '').trim();
    const amount = Number(req.body?.amount);
    const method = req.body?.method || 'Transfer Bank';
    const notes = String(req.body?.notes || '').trim();

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !branchId || !category || !description) {
      res.status(400).json({ error: 'Tanggal, cabang, kategori, dan keterangan wajib diisi.' });
      return;
    }
    if (!dbState.data.branches.some((b) => b.id === branchId)) {
      res.status(400).json({ error: 'Cabang tidak valid.' });
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      res.status(400).json({ error: 'Nominal pengeluaran harus lebih besar dari 0.' });
      return;
    }

    const expense: Expense = {
      id: makeId('exp'),
      date,
      branchId,
      category,
      description,
      amount,
      method,
      notes,
      isDemo: false,
    };
    dbState.data.expenses.push(expense);
    writeDbAtomically(dbState);
    res.status(201).json({ expense });
  });

  app.put('/api/expenses/:id', requireAuth, (req, res) => {
    const expense = dbState.data.expenses.find((e) => e.id === req.params.id);
    if (!expense) {
      res.status(404).json({ error: 'Data pengeluaran tidak ditemukan.' });
      return;
    }
    const date = String(req.body?.date || '').trim();
    const branchId = String(req.body?.branchId || '').trim();
    const category = req.body?.category;
    const description = String(req.body?.description || '').trim();
    const amount = Number(req.body?.amount);
    const method = req.body?.method || expense.method;
    const notes = String(req.body?.notes ?? expense.notes).trim();

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !branchId || !category || !description) {
      res.status(400).json({ error: 'Tanggal, cabang, kategori, dan keterangan wajib diisi.' });
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      res.status(400).json({ error: 'Nominal pengeluaran harus lebih besar dari 0.' });
      return;
    }

    expense.date = date;
    expense.branchId = branchId;
    expense.category = category;
    expense.description = description;
    expense.amount = amount;
    expense.method = method;
    expense.notes = notes;
    expense.isDemo = false;

    writeDbAtomically(dbState);
    res.json({ expense });
  });

  app.delete('/api/expenses/:id', requireAuth, (req, res) => {
    const before = dbState.data.expenses.length;
    dbState.data.expenses = dbState.data.expenses.filter(
      (e) => e.id !== req.params.id
    );
    if (dbState.data.expenses.length === before) {
      res.status(404).json({ error: 'Data pengeluaran tidak ditemukan.' });
      return;
    }
    writeDbAtomically(dbState);
    res.json({ ok: true });
  });

  // Settings
  app.put('/api/settings', requireAuth, (req, res) => {
    const businessName = String(req.body?.businessName || '').trim();
    const defaultReportPeriodType =
      req.body?.defaultReportPeriodType === 'tahunan' ? 'tahunan' : 'bulanan';
    const defaultReportPeriod = String(
      req.body?.defaultReportPeriod || dbState.data.settings.defaultReportPeriod
    ).trim();
    const dueReminderDays = Number(req.body?.dueReminderDays ?? 7);
    const leaseEndingWarningDays = Number(req.body?.leaseEndingWarningDays ?? 14);

    if (!businessName) {
      res.status(400).json({ error: 'Nama usaha tidak boleh kosong.' });
      return;
    }

    dbState.data.settings = {
      businessName,
      defaultReportPeriodType,
      defaultReportPeriod,
      dueReminderDays:
        Number.isFinite(dueReminderDays) && dueReminderDays >= 1 ? dueReminderDays : 7,
      leaseEndingWarningDays:
        Number.isFinite(leaseEndingWarningDays) && leaseEndingWarningDays >= 1
          ? leaseEndingWarningDays
          : 14,
    };
    writeDbAtomically(dbState);
    res.json({ settings: dbState.data.settings });
  });

  // User account management (Pemilik only - name and role only, no password required)
  app.post('/api/users', requireAuth, (req: AuthenticatedRequest, res) => {
    if (req.authUser?.role !== 'Pemilik') {
      res.status(403).json({ error: 'Hanya pemilik yang dapat menambah pengelola.' });
      return;
    }
    const name = String(req.body?.name || '').trim();
    const rawEmail = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const role: UserRole =
      req.body?.role === 'Pemilik' ? 'Pemilik' : 'Pengelola Keluarga';

    if (!name) {
      res.status(400).json({ error: 'Nama pengelola wajib diisi.' });
      return;
    }

    const email = rawEmail || `${slugifyId(name) || 'pengelola'}@kosthazet.id`;
    const newUser: StoredUser = {
      id: makeId('usr'),
      name,
      email,
      role,
      passwordHash: password.length >= 6 ? hashPassword(password) : '',
      createdAt: new Date().toISOString(),
    };
    dbState.users.push(newUser);
    writeDbAtomically(dbState);
    res.status(201).json({ user: toPublicUser(newUser) });
  });

  app.delete('/api/users/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    if (req.authUser?.role !== 'Pemilik') {
      res.status(403).json({ error: 'Hanya pemilik yang dapat menghapus akun pengguna.' });
      return;
    }
    if (req.params.id === req.authUser.userId) {
      res.status(400).json({ error: 'Anda tidak dapat menghapus akun yang sedang aktif digunakan.' });
      return;
    }
    const before = dbState.users.length;
    dbState.users = dbState.users.filter((u) => u.id !== req.params.id);
    if (dbState.users.length === before) {
      res.status(404).json({ error: 'Akun pengguna tidak ditemukan.' });
      return;
    }
    writeDbAtomically(dbState);
    res.json({ ok: true });
  });

  app.post('/api/auth/change-password', requireAuth, (req: AuthenticatedRequest, res) => {
    const currentPassword = String(req.body?.currentPassword || '');
    const newPassword = String(req.body?.newPassword || '');
    if (newPassword.length < 6) {
      res.status(400).json({ error: 'Kata sandi baru minimal 6 karakter.' });
      return;
    }
    const user = dbState.users.find((u) => u.id === req.authUser?.userId);
    if (!user) {
      res.status(400).json({
        error: 'Kata sandi bawaan environment tidak dapat diubah dari halaman ini.',
      });
      return;
    }
    if (!verifyPassword(currentPassword, user.passwordHash)) {
      res.status(401).json({ error: 'Kata sandi saat ini tidak sesuai.' });
      return;
    }
    user.passwordHash = hashPassword(newPassword);
    writeDbAtomically(dbState);
    res.json({ ok: true });
  });

  // Backup & Restore
  app.get('/api/backup', requireAuth, (_req, res) => {
    res.json({
      version: 1,
      exportedAt: new Date().toISOString(),
      data: dbState.data,
    });
  });

  app.post('/api/restore', requireAuth, (req, res) => {
    const validation = validateBackupPayload(req.body);
    if (!validation.valid || !validation.data) {
      res.status(400).json({ error: validation.error || 'Cadangan tidak valid.' });
      return;
    }
    dbState.data = validation.data.data;
    writeDbAtomically(dbState);
    res.json({ data: dbState.data });
  });

  // Reset back to initial data
  app.post('/api/reset-demo', requireAuth, (_req, res) => {
    dbState.data = createInitialData();
    writeDbAtomically(dbState);
    res.json({ data: dbState.data });
  });

  // Mount Vite middleware in development or static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Kost Hazet server running on http://localhost:${PORT}`);
  });
}

startServer();
