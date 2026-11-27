import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

export interface StoredUserRecord {
  id: string;
  username: string;
  usernameLower: string;
  email: string;
  passwordHash: string;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string;
  resetCodeHash?: string | null;
  resetExpiresAt?: number | null;
  resetAttempts?: number;
}

export interface PublicUserAccount {
  id: string;
  username: string;
  email: string;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string;
}

export class AuthStoreError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const DATA_DIR = process.env.NITRO_DATA_DIR
  ? path.resolve(process.env.NITRO_DATA_DIR)
  : path.resolve(process.cwd(), '.nitro-data');
const USERS_FILE = path.join(DATA_DIR, 'accounts.json');
const USERS_BACKUP_FILE = `${USERS_FILE}.bak`;
const SECRET_FILE = path.join(DATA_DIR, '.session-secret');
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 days

let cachedSecret: string | null = null;
let startupBackupDone = false;
let writeQueue: Promise<unknown> = Promise.resolve();
const progressQueues = new Map<string, Promise<unknown>>();

function enqueueGlobal<T>(fn: () => Promise<T>): Promise<T> {
  const next = writeQueue.then(fn, fn);
  writeQueue = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

function enqueueProgress<T>(userId: string, fn: () => Promise<T>): Promise<T> {
  const prev = progressQueues.get(userId) || Promise.resolve();
  const next = prev.then(fn, fn);
  progressQueues.set(
    userId,
    next.then(
      () => undefined,
      () => undefined
    )
  );
  return next;
}

async function createStartupBackupIfNeeded() {
  if (startupBackupDone) return;
  startupBackupDone = true;
  try {
    const entries = await fs.readdir(DATA_DIR);
    const toBackup = entries.filter(
      (name) => name === 'accounts.json' || (name.startsWith('progress_') && name.endsWith('.json'))
    );
    if (toBackup.length === 0) return;

    const backupsRoot = path.join(DATA_DIR, 'backups');
    await fs.mkdir(backupsRoot, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const targetDir = path.join(backupsRoot, `auto_${stamp}`);
    await fs.mkdir(targetDir, { recursive: true });
    await Promise.all(
      toBackup.map((name) =>
        fs.copyFile(path.join(DATA_DIR, name), path.join(targetDir, name)).catch(() => undefined)
      )
    );

    const backupDirs = (await fs.readdir(backupsRoot))
      .filter((name) => name.startsWith('auto_'))
      .sort();
    while (backupDirs.length > 5) {
      const oldest = backupDirs.shift();
      if (oldest) {
        await fs.rm(path.join(backupsRoot, oldest), { recursive: true, force: true }).catch(() => {});
      }
    }
  } catch {
    // Best-effort startup backup should never block boot
  }
}

async function ensureDataDir() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await createStartupBackupIfNeeded();
}

async function atomicWriteText(filePath: string, text: string) {
  await ensureDataDir();
  const tmpPath = `${filePath}.${crypto.randomUUID()}.tmp`;
  await fs.writeFile(tmpPath, text, { encoding: 'utf8', mode: 0o600 });
  await fs.rename(tmpPath, filePath);
}

async function atomicWriteJson(filePath: string, data: unknown, backupPath?: string) {
  await ensureDataDir();
  if (backupPath) {
    try {
      const existing = await fs.readFile(filePath, 'utf8');
      JSON.parse(existing);
      await atomicWriteText(backupPath, existing);
    } catch {
      // No valid previous file to back up yet
    }
  }
  await atomicWriteText(filePath, JSON.stringify(data, null, 2));
}

async function getSessionSecret(): Promise<string> {
  const envSecret = process.env.SESSION_SECRET?.trim() || process.env.AUTH_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) return envSecret;
  if (cachedSecret) return cachedSecret;
  await ensureDataDir();
  try {
    const existing = (await fs.readFile(SECRET_FILE, 'utf8')).trim();
    if (existing.length >= 32) {
      cachedSecret = existing;
      return existing;
    }
  } catch {
    // Generate persistent random secret on first boot
  }
  const generated = crypto.randomBytes(32).toString('hex');
  await atomicWriteText(SECRET_FILE, generated);
  cachedSecret = generated;
  return generated;
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split('$');
  if (parts.length !== 3) return false;
  const [algo, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;

  if (algo === 'scrypt') {
    const derivedBuf = crypto.scryptSync(password, salt, 64);
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    if (derivedBuf.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(derivedBuf, expectedBuf);
  }

  if (algo === 'pbkdf2') {
    if (!/^[0-9a-f]+$/i.test(salt) || !/^[0-9a-f]+$/i.test(expectedHex)) return false;
    const saltBuf = Buffer.from(salt, 'hex');
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    const derivedBuf = crypto.pbkdf2Sync(password, saltBuf, 100_000, expectedBuf.length, 'sha256');
    if (derivedBuf.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(derivedBuf, expectedBuf);
  }

  return false;
}

function hashResetCode(email: string, code: string): string {
  return crypto.createHash('sha256').update(`${email}:${code}`).digest('hex');
}

function toPublicUser(u: StoredUserRecord): PublicUserAccount {
  return {
    id: u.id,
    username: u.username,
    email: u.email,
    createdAt: u.createdAt,
    updatedAt: u.updatedAt,
    lastLoginAt: u.lastLoginAt,
  };
}

function normalizeUsernameKey(raw: string): string {
  return raw.trim().normalize('NFC').replace(/\s+/g, ' ').toLowerCase();
}

function normalizeEmailKey(raw: string): string {
  return raw.trim().normalize('NFC').toLowerCase();
}

function validateUsername(raw: unknown): string {
  if (typeof raw !== 'string') {
    throw new AuthStoreError(400, 'INVALID_USERNAME', 'Informe um nome de usuário válido.');
  }
  const clean = raw.trim().normalize('NFC').replace(/\s+/g, ' ');
  if (clean.length < 3 || clean.length > 28) {
    throw new AuthStoreError(
      400,
      'INVALID_USERNAME',
      'O nome de usuário deve ter entre 3 e 28 caracteres.'
    );
  }
  if (!/^[\p{L}\p{N}_.\-\s]+$/u.test(clean)) {
    throw new AuthStoreError(
      400,
      'INVALID_USERNAME',
      'O nome de usuário contém caracteres não permitidos.'
    );
  }
  return clean;
}

function validateEmail(raw: unknown): string {
  if (typeof raw !== 'string') {
    throw new AuthStoreError(400, 'INVALID_EMAIL', 'Informe um e-mail válido.');
  }
  const clean = raw.trim().normalize('NFC').toLowerCase();
  if (clean.length > 160 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean)) {
    throw new AuthStoreError(400, 'INVALID_EMAIL', 'Endereço de e-mail inválido.');
  }
  return clean;
}

function validatePassword(raw: unknown): string {
  if (typeof raw !== 'string' || raw.length < 6 || raw.length > 128) {
    throw new AuthStoreError(
      400,
      'INVALID_PASSWORD',
      'A senha deve ter entre 6 e 128 caracteres.'
    );
  }
  if (!/[A-Za-zÀ-ÿ]/.test(raw) || !/\d/.test(raw)) {
    throw new AuthStoreError(
      400,
      'WEAK_PASSWORD',
      'A senha deve conter pelo menos 1 letra e 1 número.'
    );
  }
  return raw;
}

async function readUsersFromFile(
  filePath: string
): Promise<{ missing: boolean; empty: boolean; users: StoredUserRecord[] | null }> {
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    if (raw.trim().length === 0) {
      return { missing: false, empty: true, users: null };
    }
    const parsed = JSON.parse(raw);
    return {
      missing: false,
      empty: false,
      users: Array.isArray(parsed) ? (parsed as StoredUserRecord[]) : null,
    };
  } catch (err) {
    const code = typeof err === 'object' && err !== null && 'code' in err ? (err as { code?: string }).code : undefined;
    if (code === 'ENOENT') {
      return { missing: true, empty: false, users: null };
    }
    return { missing: false, empty: false, users: null };
  }
}

async function readUsers(): Promise<StoredUserRecord[]> {
  await ensureDataDir();
  const primary = await readUsersFromFile(USERS_FILE);
  if (primary.users) {
    return primary.users;
  }
  const backup = await readUsersFromFile(USERS_BACKUP_FILE);
  if (backup.users) {
    await atomicWriteJson(USERS_FILE, backup.users);
    return backup.users;
  }
  if ((primary.missing || primary.empty) && (backup.missing || backup.empty)) {
    return [];
  }
  throw new AuthStoreError(500, 'ACCOUNT_STORAGE_CORRUPT', 'Falha ao ler arquivo de contas.');
}

async function writeUsers(users: StoredUserRecord[]) {
  await atomicWriteJson(USERS_FILE, users, USERS_BACKUP_FILE);
}

export async function signSessionToken(userId: string): Promise<string> {
  const secret = await getSessionSecret();
  const payload = {
    uid: userId,
    iat: Date.now(),
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export type SessionCheckReason =
  | 'ok'
  | 'missing_token'
  | 'malformed'
  | 'invalid_signature'
  | 'expired'
  | 'account_not_found';

export async function verifySessionTokenWithStatus(
  token: string | null | undefined
): Promise<{ user: PublicUserAccount | null; reason: SessionCheckReason; uid?: string }> {
  if (!token || typeof token !== 'string') return { user: null, reason: 'missing_token' };
  const parts = token.split('.');
  if (parts.length !== 2) return { user: null, reason: 'malformed' };
  const [encoded, sig] = parts;
  if (!encoded || !sig) return { user: null, reason: 'malformed' };

  let payload: { uid?: string; exp?: number };
  try {
    payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
      uid?: string;
      exp?: number;
    };
  } catch {
    return { user: null, reason: 'malformed' };
  }

  if (!payload.uid || typeof payload.exp !== 'number') {
    return { user: null, reason: 'malformed' };
  }
  if (Date.now() > payload.exp) {
    return { user: null, reason: 'expired', uid: payload.uid };
  }

  const secret = await getSessionSecret();
  const expectedSig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return { user: null, reason: 'invalid_signature', uid: payload.uid };
  }

  const users = await readUsers();
  const user = users.find((u) => u.id === payload.uid);
  if (!user) {
    return { user: null, reason: 'account_not_found', uid: payload.uid };
  }
  return { user: toPublicUser(user), reason: 'ok', uid: user.id };
}

export async function verifySessionToken(token: string | null | undefined): Promise<PublicUserAccount | null> {
  const res = await verifySessionTokenWithStatus(token);
  return res.user;
}

export async function registerUser(input: {
  username: unknown;
  email: unknown;
  password: unknown;
}): Promise<{ user: PublicUserAccount; token: string }> {
  const username = validateUsername(input.username);
  const email = validateEmail(input.email);
  const password = validatePassword(input.password);
  const usernameLower = normalizeUsernameKey(username);

  return enqueueGlobal(async () => {
    const users = await readUsers();
    if (users.some((u) => normalizeEmailKey(u.email) === email)) {
      throw new AuthStoreError(409, 'EMAIL_EXISTS', 'Este e-mail já está cadastrado.');
    }
    if (users.some((u) => normalizeUsernameKey(u.usernameLower || u.username) === usernameLower)) {
      throw new AuthStoreError(409, 'USERNAME_EXISTS', 'Este nome de usuário já está em uso.');
    }

    const now = new Date().toISOString();
    const record: StoredUserRecord = {
      id: `usr_${crypto.randomUUID()}`,
      username,
      usernameLower,
      email,
      passwordHash: hashPassword(password),
      createdAt: now,
      updatedAt: now,
      lastLoginAt: now,
      resetCodeHash: null,
      resetExpiresAt: null,
      resetAttempts: 0,
    };

    users.push(record);
    await writeUsers(users);
    const token = await signSessionToken(record.id);
    return { user: toPublicUser(record), token };
  });
}

export async function restoreUserFromVault(input: {
  id: unknown;
  username: unknown;
  email: unknown;
  passwordVerifier: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
  lastLoginAt?: unknown;
}): Promise<{ user: PublicUserAccount; token: string }> {
  if (typeof input.id !== 'string' || !/^(usr|local)_[a-zA-Z0-9_-]{4,80}$/.test(input.id)) {
    throw new AuthStoreError(400, 'INVALID_RESTORE_ID', 'Identificador de conta inválido.');
  }
  const username = validateUsername(input.username);
  const email = validateEmail(input.email);
  const usernameLower = normalizeUsernameKey(username);

  if (
    typeof input.passwordVerifier !== 'string' ||
    !/^pbkdf2\$[0-9a-f]{16,128}\$[0-9a-f]{32,128}$/i.test(input.passwordVerifier)
  ) {
    throw new AuthStoreError(400, 'INVALID_VERIFIER', 'Verificador criptográfico inválido.');
  }
  const passwordHash = input.passwordVerifier.toLowerCase();
  const safeId = input.id;

  return enqueueGlobal(async () => {
    const users = await readUsers();
    if (users.some((u) => u.id === safeId)) {
      throw new AuthStoreError(409, 'ACCOUNT_EXISTS', 'Esta conta já existe no servidor.');
    }
    if (users.some((u) => normalizeEmailKey(u.email) === email)) {
      throw new AuthStoreError(409, 'EMAIL_EXISTS', 'Este e-mail já está cadastrado no servidor.');
    }
    if (users.some((u) => normalizeUsernameKey(u.usernameLower || u.username) === usernameLower)) {
      throw new AuthStoreError(409, 'USERNAME_EXISTS', 'Este nome de usuário já está em uso no servidor.');
    }

    const now = new Date().toISOString();
    const record: StoredUserRecord = {
      id: safeId,
      username,
      usernameLower,
      email,
      passwordHash,
      createdAt: typeof input.createdAt === 'string' && input.createdAt ? input.createdAt : now,
      updatedAt: typeof input.updatedAt === 'string' && input.updatedAt ? input.updatedAt : now,
      lastLoginAt: now,
      resetCodeHash: null,
      resetExpiresAt: null,
      resetAttempts: 0,
    };

    users.push(record);
    await writeUsers(users);
    const token = await signSessionToken(record.id);
    return { user: toPublicUser(record), token };
  });
}

export async function loginUser(input: {
  identifier: unknown;
  password: unknown;
}): Promise<{ user: PublicUserAccount; token: string }> {
  if (typeof input.identifier !== 'string' || !input.identifier.trim()) {
    throw new AuthStoreError(400, 'INVALID_CREDENTIALS', 'Informe seu e-mail ou nome de usuário.');
  }
  if (typeof input.password !== 'string' || !input.password) {
    throw new AuthStoreError(400, 'INVALID_CREDENTIALS', 'Informe sua senha.');
  }
  const cleanEmailId = normalizeEmailKey(input.identifier);
  const cleanUserId = normalizeUsernameKey(input.identifier);
  const password = input.password;

  return enqueueGlobal(async () => {
    const users = await readUsers();
    const idx = users.findIndex((u) => {
      const storedEmail = normalizeEmailKey(u.email || '');
      const storedUser = normalizeUsernameKey(u.usernameLower || u.username || '');
      return storedEmail === cleanEmailId || storedUser === cleanUserId;
    });
    if (idx === -1) {
      throw new AuthStoreError(
        401,
        'ACCOUNT_NOT_FOUND',
        'Nenhuma conta encontrada com esse usuário ou e-mail. Verifique a digitação ou cadastre-se.'
      );
    }
    const user = users[idx];
    const passwordNfc = password.normalize('NFC');
    const matched =
      verifyPassword(password, user.passwordHash) ||
      (passwordNfc !== password && verifyPassword(passwordNfc, user.passwordHash));
    if (!matched) {
      throw new AuthStoreError(
        401,
        'WRONG_PASSWORD',
        'Senha incorreta para esta conta. Verifique e tente novamente ou clique em "Esqueci minha senha".'
      );
    }

    user.lastLoginAt = new Date().toISOString();
    users[idx] = user;
    await writeUsers(users);

    const token = await signSessionToken(user.id);
    return { user: toPublicUser(user), token };
  });
}

export async function requestPasswordRecovery(input: { email: unknown }): Promise<{
  ok: true;
  message: string;
  previewCode?: string;
}> {
  const email = validateEmail(input.email);

  return enqueueGlobal(async () => {
    const users = await readUsers();
    const idx = users.findIndex((u) => u.email === email);
    if (idx === -1) {
      throw new AuthStoreError(404, 'USER_NOT_FOUND', 'Nenhuma conta encontrada com este e-mail.');
    }

    const code = String(crypto.randomInt(100000, 999999));
    users[idx] = {
      ...users[idx],
      resetCodeHash: hashResetCode(email, code),
      resetExpiresAt: Date.now() + 15 * 60 * 1000,
      resetAttempts: 0,
    };
    await writeUsers(users);

    return {
      ok: true,
      message: 'Código de recuperação gerado com validade de 15 minutos.',
      previewCode: code,
    };
  });
}

export async function confirmPasswordRecovery(input: {
  email: unknown;
  code: unknown;
  newPassword: unknown;
}): Promise<{ ok: true; message: string }> {
  const email = validateEmail(input.email);
  const code = typeof input.code === 'string' ? input.code.trim() : '';
  if (!/^\d{6}$/.test(code)) {
    throw new AuthStoreError(400, 'INVALID_CODE', 'Informe o código numérico de 6 dígitos.');
  }
  const newPassword = validatePassword(input.newPassword);

  return enqueueGlobal(async () => {
    const users = await readUsers();
    const idx = users.findIndex((u) => u.email === email);
    if (idx === -1) {
      throw new AuthStoreError(404, 'USER_NOT_FOUND', 'Conta não encontrada.');
    }
    const user = users[idx];
    if (!user.resetCodeHash || !user.resetExpiresAt || Date.now() > user.resetExpiresAt) {
      throw new AuthStoreError(
        400,
        'RESET_EXPIRED',
        'Código expirado ou inexistente. Solicite um novo código.'
      );
    }
    const attempts = user.resetAttempts || 0;
    if (attempts >= 5) {
      throw new AuthStoreError(
        429,
        'TOO_MANY_ATTEMPTS',
        'Limite de tentativas excedido. Solicite um novo código de recuperação.'
      );
    }

    const expectedBuf = Buffer.from(user.resetCodeHash, 'hex');
    const actualBuf = Buffer.from(hashResetCode(email, code), 'hex');
    const matched =
      expectedBuf.length === actualBuf.length && crypto.timingSafeEqual(expectedBuf, actualBuf);

    if (!matched) {
      users[idx] = { ...user, resetAttempts: attempts + 1 };
      await writeUsers(users);
      throw new AuthStoreError(400, 'INVALID_CODE', 'Código de verificação incorreto.');
    }

    users[idx] = {
      ...user,
      passwordHash: hashPassword(newPassword),
      updatedAt: new Date().toISOString(),
      resetCodeHash: null,
      resetExpiresAt: null,
      resetAttempts: 0,
    };
    await writeUsers(users);

    return {
      ok: true,
      message: 'Senha redefinida com sucesso. Faça login com sua nova senha.',
    };
  });
}

export async function updateUserProfile(
  userId: string,
  input: {
    username?: unknown;
    email?: unknown;
    currentPassword?: unknown;
    newPassword?: unknown;
  }
): Promise<PublicUserAccount> {
  return enqueueGlobal(async () => {
    const users = await readUsers();
    const idx = users.findIndex((u) => u.id === userId);
    if (idx === -1) {
      throw new AuthStoreError(404, 'USER_NOT_FOUND', 'Conta não encontrada.');
    }

    const user = users[idx];
    const nextUsername =
      input.username !== undefined ? validateUsername(input.username) : user.username;
    const nextEmail = input.email !== undefined ? validateEmail(input.email) : user.email;
    const nextUsernameLower = normalizeUsernameKey(nextUsername);

    if (
      nextEmail !== normalizeEmailKey(user.email) &&
      users.some((u) => u.id !== userId && normalizeEmailKey(u.email) === nextEmail)
    ) {
      throw new AuthStoreError(409, 'EMAIL_EXISTS', 'Este e-mail já está em uso por outra conta.');
    }
    if (
      nextUsernameLower !== normalizeUsernameKey(user.usernameLower || user.username) &&
      users.some((u) => u.id !== userId && normalizeUsernameKey(u.usernameLower || u.username) === nextUsernameLower)
    ) {
      throw new AuthStoreError(
        409,
        'USERNAME_EXISTS',
        'Este nome de usuário já está em uso por outra conta.'
      );
    }

    let nextPasswordHash = user.passwordHash;
    const changingPassword = typeof input.newPassword === 'string' && input.newPassword.length > 0;
    const changingEmail = nextEmail !== user.email;

    if (changingPassword || changingEmail) {
      if (typeof input.currentPassword !== 'string' || !input.currentPassword) {
        throw new AuthStoreError(
          400,
          'CURRENT_PASSWORD_REQUIRED',
          'Informe sua senha atual para alterar e-mail ou senha.'
        );
      }
      if (!verifyPassword(input.currentPassword, user.passwordHash)) {
        throw new AuthStoreError(401, 'INVALID_PASSWORD', 'Senha atual incorreta.');
      }
    }

    if (changingPassword) {
      nextPasswordHash = hashPassword(validatePassword(input.newPassword));
    }

    const updated: StoredUserRecord = {
      ...user,
      username: nextUsername,
      usernameLower: nextUsernameLower,
      email: nextEmail,
      passwordHash: nextPasswordHash,
      updatedAt: new Date().toISOString(),
    };
    users[idx] = updated;
    await writeUsers(users);
    return toPublicUser(updated);
  });
}

export async function deleteUserAccount(userId: string, password: unknown): Promise<void> {
  if (typeof password !== 'string' || !password) {
    throw new AuthStoreError(400, 'PASSWORD_REQUIRED', 'Confirme sua senha para excluir a conta.');
  }

  await enqueueGlobal(async () => {
    const users = await readUsers();
    const idx = users.findIndex((u) => u.id === userId);
    if (idx === -1) {
      throw new AuthStoreError(404, 'USER_NOT_FOUND', 'Conta não encontrada.');
    }
    if (!verifyPassword(password, users[idx].passwordHash)) {
      throw new AuthStoreError(401, 'INVALID_PASSWORD', 'Senha incorreta. A conta não foi excluída.');
    }

    const filtered = users.filter((u) => u.id !== userId);
    await writeUsers(filtered);
  });

  await enqueueProgress(userId, async () => {
    const progressPath = getProgressFilePath(userId);
    try {
      await fs.unlink(progressPath);
    } catch {
      // File may not exist if account had no saved progress yet
    }
  });
}

function getProgressFilePath(userId: string): string {
  const safeId = userId.replace(/[^a-zA-Z0-9_-]/g, '');
  return path.join(DATA_DIR, `progress_${safeId}.json`);
}

export async function getAccountProgress(userId: string): Promise<Record<string, unknown> | null> {
  return enqueueProgress(userId, async () => {
    const progressPath = getProgressFilePath(userId);
    try {
      const raw = await fs.readFile(progressPath, 'utf8');
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
    } catch {
      try {
        const bakRaw = await fs.readFile(`${progressPath}.bak`, 'utf8');
        const parsedBak = JSON.parse(bakRaw);
        return parsedBak && typeof parsedBak === 'object' ? (parsedBak as Record<string, unknown>) : null;
      } catch {
        return null;
      }
    }
  });
}

export async function saveAccountProgress(
  userId: string,
  payload: Record<string, unknown>
): Promise<Record<string, unknown>> {
  return enqueueProgress(userId, async () => {
    const progressPath = getProgressFilePath(userId);
    const stamped = {
      ...payload,
      ownerUserId: userId,
      updatedAt:
        typeof payload.updatedAt === 'string' && payload.updatedAt
          ? payload.updatedAt
          : new Date().toISOString(),
    };
    await atomicWriteJson(progressPath, stamped, `${progressPath}.bak`);
    return stamped;
  });
}
