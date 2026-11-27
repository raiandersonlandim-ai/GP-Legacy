// server.ts
import "dotenv/config";
import express from "express";
import path2 from "node:path";
import fs2 from "node:fs/promises";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { GoogleGenAI } from "@google/genai";

// src/server/accountStore.ts
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
var AuthStoreError = class extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
};
var DATA_DIR = process.env.NITRO_DATA_DIR ? path.resolve(process.env.NITRO_DATA_DIR) : path.resolve(process.cwd(), ".nitro-data");
var USERS_FILE = path.join(DATA_DIR, "accounts.json");
var USERS_BACKUP_FILE = `${USERS_FILE}.bak`;
var SECRET_FILE = path.join(DATA_DIR, ".session-secret");
var SESSION_TTL_MS = 1e3 * 60 * 60 * 24 * 30;
var cachedSecret = null;
var startupBackupDone = false;
var writeQueue = Promise.resolve();
var progressQueues = /* @__PURE__ */ new Map();
function enqueueGlobal(fn) {
  const next = writeQueue.then(fn, fn);
  writeQueue = next.then(
    () => void 0,
    () => void 0
  );
  return next;
}
function enqueueProgress(userId, fn) {
  const prev = progressQueues.get(userId) || Promise.resolve();
  const next = prev.then(fn, fn);
  progressQueues.set(
    userId,
    next.then(
      () => void 0,
      () => void 0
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
      (name) => name === "accounts.json" || name.startsWith("progress_") && name.endsWith(".json")
    );
    if (toBackup.length === 0) return;
    const backupsRoot = path.join(DATA_DIR, "backups");
    await fs.mkdir(backupsRoot, { recursive: true });
    const stamp = (/* @__PURE__ */ new Date()).toISOString().replace(/[:.]/g, "-");
    const targetDir = path.join(backupsRoot, `auto_${stamp}`);
    await fs.mkdir(targetDir, { recursive: true });
    await Promise.all(
      toBackup.map(
        (name) => fs.copyFile(path.join(DATA_DIR, name), path.join(targetDir, name)).catch(() => void 0)
      )
    );
    const backupDirs = (await fs.readdir(backupsRoot)).filter((name) => name.startsWith("auto_")).sort();
    while (backupDirs.length > 5) {
      const oldest = backupDirs.shift();
      if (oldest) {
        await fs.rm(path.join(backupsRoot, oldest), { recursive: true, force: true }).catch(() => {
        });
      }
    }
  } catch {
  }
}
async function ensureDataDir() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await createStartupBackupIfNeeded();
}
async function atomicWriteText(filePath, text) {
  await ensureDataDir();
  const tmpPath = `${filePath}.${crypto.randomUUID()}.tmp`;
  await fs.writeFile(tmpPath, text, { encoding: "utf8", mode: 384 });
  await fs.rename(tmpPath, filePath);
}
async function atomicWriteJson(filePath, data, backupPath) {
  await ensureDataDir();
  if (backupPath) {
    try {
      const existing = await fs.readFile(filePath, "utf8");
      JSON.parse(existing);
      await atomicWriteText(backupPath, existing);
    } catch {
    }
  }
  await atomicWriteText(filePath, JSON.stringify(data, null, 2));
}
async function getSessionSecret() {
  const envSecret = process.env.SESSION_SECRET?.trim() || process.env.AUTH_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) return envSecret;
  if (cachedSecret) return cachedSecret;
  await ensureDataDir();
  try {
    const existing = (await fs.readFile(SECRET_FILE, "utf8")).trim();
    if (existing.length >= 32) {
      cachedSecret = existing;
      return existing;
    }
  } catch {
  }
  const generated = crypto.randomBytes(32).toString("hex");
  await atomicWriteText(SECRET_FILE, generated);
  cachedSecret = generated;
  return generated;
}
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}
function verifyPassword(password, storedHash) {
  const parts = storedHash.split("$");
  if (parts.length !== 3) return false;
  const [algo, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  if (algo === "scrypt") {
    const derivedBuf = crypto.scryptSync(password, salt, 64);
    const expectedBuf = Buffer.from(expectedHex, "hex");
    if (derivedBuf.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(derivedBuf, expectedBuf);
  }
  if (algo === "pbkdf2") {
    if (!/^[0-9a-f]+$/i.test(salt) || !/^[0-9a-f]+$/i.test(expectedHex)) return false;
    const saltBuf = Buffer.from(salt, "hex");
    const expectedBuf = Buffer.from(expectedHex, "hex");
    const derivedBuf = crypto.pbkdf2Sync(password, saltBuf, 1e5, expectedBuf.length, "sha256");
    if (derivedBuf.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(derivedBuf, expectedBuf);
  }
  return false;
}
function hashResetCode(email, code) {
  return crypto.createHash("sha256").update(`${email}:${code}`).digest("hex");
}
function toPublicUser(u) {
  return {
    id: u.id,
    username: u.username,
    email: u.email,
    createdAt: u.createdAt,
    updatedAt: u.updatedAt,
    lastLoginAt: u.lastLoginAt
  };
}
function normalizeUsernameKey(raw) {
  return raw.trim().normalize("NFC").replace(/\s+/g, " ").toLowerCase();
}
function normalizeEmailKey(raw) {
  return raw.trim().normalize("NFC").toLowerCase();
}
function validateUsername(raw) {
  if (typeof raw !== "string") {
    throw new AuthStoreError(400, "INVALID_USERNAME", "Informe um nome de usu\xE1rio v\xE1lido.");
  }
  const clean = raw.trim().normalize("NFC").replace(/\s+/g, " ");
  if (clean.length < 3 || clean.length > 28) {
    throw new AuthStoreError(
      400,
      "INVALID_USERNAME",
      "O nome de usu\xE1rio deve ter entre 3 e 28 caracteres."
    );
  }
  if (!/^[\p{L}\p{N}_.\-\s]+$/u.test(clean)) {
    throw new AuthStoreError(
      400,
      "INVALID_USERNAME",
      "O nome de usu\xE1rio cont\xE9m caracteres n\xE3o permitidos."
    );
  }
  return clean;
}
function validateEmail(raw) {
  if (typeof raw !== "string") {
    throw new AuthStoreError(400, "INVALID_EMAIL", "Informe um e-mail v\xE1lido.");
  }
  const clean = raw.trim().normalize("NFC").toLowerCase();
  if (clean.length > 160 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean)) {
    throw new AuthStoreError(400, "INVALID_EMAIL", "Endere\xE7o de e-mail inv\xE1lido.");
  }
  return clean;
}
function validatePassword(raw) {
  if (typeof raw !== "string" || raw.length < 6 || raw.length > 128) {
    throw new AuthStoreError(
      400,
      "INVALID_PASSWORD",
      "A senha deve ter entre 6 e 128 caracteres."
    );
  }
  if (!/[A-Za-zÀ-ÿ]/.test(raw) || !/\d/.test(raw)) {
    throw new AuthStoreError(
      400,
      "WEAK_PASSWORD",
      "A senha deve conter pelo menos 1 letra e 1 n\xFAmero."
    );
  }
  return raw;
}
async function readUsersFromFile(filePath) {
  try {
    const raw = await fs.readFile(filePath, "utf8");
    if (raw.trim().length === 0) {
      return { missing: false, empty: true, users: null };
    }
    const parsed = JSON.parse(raw);
    return {
      missing: false,
      empty: false,
      users: Array.isArray(parsed) ? parsed : null
    };
  } catch (err) {
    const code = typeof err === "object" && err !== null && "code" in err ? err.code : void 0;
    if (code === "ENOENT") {
      return { missing: true, empty: false, users: null };
    }
    return { missing: false, empty: false, users: null };
  }
}
async function readUsers() {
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
  throw new AuthStoreError(500, "ACCOUNT_STORAGE_CORRUPT", "Falha ao ler arquivo de contas.");
}
async function writeUsers(users) {
  await atomicWriteJson(USERS_FILE, users, USERS_BACKUP_FILE);
}
async function signSessionToken(userId) {
  const secret = await getSessionSecret();
  const payload = {
    uid: userId,
    iat: Date.now(),
    exp: Date.now() + SESSION_TTL_MS
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", secret).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}
async function verifySessionTokenWithStatus(token) {
  if (!token || typeof token !== "string") return { user: null, reason: "missing_token" };
  const parts = token.split(".");
  if (parts.length !== 2) return { user: null, reason: "malformed" };
  const [encoded, sig] = parts;
  if (!encoded || !sig) return { user: null, reason: "malformed" };
  let payload;
  try {
    payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
  } catch {
    return { user: null, reason: "malformed" };
  }
  if (!payload.uid || typeof payload.exp !== "number") {
    return { user: null, reason: "malformed" };
  }
  if (Date.now() > payload.exp) {
    return { user: null, reason: "expired", uid: payload.uid };
  }
  const secret = await getSessionSecret();
  const expectedSig = crypto.createHmac("sha256", secret).update(encoded).digest("base64url");
  const sigBuf = Buffer.from(sig, "utf8");
  const expBuf = Buffer.from(expectedSig, "utf8");
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return { user: null, reason: "invalid_signature", uid: payload.uid };
  }
  const users = await readUsers();
  const user = users.find((u) => u.id === payload.uid);
  if (!user) {
    return { user: null, reason: "account_not_found", uid: payload.uid };
  }
  return { user: toPublicUser(user), reason: "ok", uid: user.id };
}
async function registerUser(input) {
  const username = validateUsername(input.username);
  const email = validateEmail(input.email);
  const password = validatePassword(input.password);
  const usernameLower = normalizeUsernameKey(username);
  return enqueueGlobal(async () => {
    const users = await readUsers();
    if (users.some((u) => normalizeEmailKey(u.email) === email)) {
      throw new AuthStoreError(409, "EMAIL_EXISTS", "Este e-mail j\xE1 est\xE1 cadastrado.");
    }
    if (users.some((u) => normalizeUsernameKey(u.usernameLower || u.username) === usernameLower)) {
      throw new AuthStoreError(409, "USERNAME_EXISTS", "Este nome de usu\xE1rio j\xE1 est\xE1 em uso.");
    }
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const record = {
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
      resetAttempts: 0
    };
    users.push(record);
    await writeUsers(users);
    const token = await signSessionToken(record.id);
    return { user: toPublicUser(record), token };
  });
}
async function restoreUserFromVault(input) {
  if (typeof input.id !== "string" || !/^(usr|local)_[a-zA-Z0-9_-]{4,80}$/.test(input.id)) {
    throw new AuthStoreError(400, "INVALID_RESTORE_ID", "Identificador de conta inv\xE1lido.");
  }
  const username = validateUsername(input.username);
  const email = validateEmail(input.email);
  const usernameLower = normalizeUsernameKey(username);
  if (typeof input.passwordVerifier !== "string" || !/^pbkdf2\$[0-9a-f]{16,128}\$[0-9a-f]{32,128}$/i.test(input.passwordVerifier)) {
    throw new AuthStoreError(400, "INVALID_VERIFIER", "Verificador criptogr\xE1fico inv\xE1lido.");
  }
  const passwordHash = input.passwordVerifier.toLowerCase();
  const safeId = input.id;
  return enqueueGlobal(async () => {
    const users = await readUsers();
    if (users.some((u) => u.id === safeId)) {
      throw new AuthStoreError(409, "ACCOUNT_EXISTS", "Esta conta j\xE1 existe no servidor.");
    }
    if (users.some((u) => normalizeEmailKey(u.email) === email)) {
      throw new AuthStoreError(409, "EMAIL_EXISTS", "Este e-mail j\xE1 est\xE1 cadastrado no servidor.");
    }
    if (users.some((u) => normalizeUsernameKey(u.usernameLower || u.username) === usernameLower)) {
      throw new AuthStoreError(409, "USERNAME_EXISTS", "Este nome de usu\xE1rio j\xE1 est\xE1 em uso no servidor.");
    }
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const record = {
      id: safeId,
      username,
      usernameLower,
      email,
      passwordHash,
      createdAt: typeof input.createdAt === "string" && input.createdAt ? input.createdAt : now,
      updatedAt: typeof input.updatedAt === "string" && input.updatedAt ? input.updatedAt : now,
      lastLoginAt: now,
      resetCodeHash: null,
      resetExpiresAt: null,
      resetAttempts: 0
    };
    users.push(record);
    await writeUsers(users);
    const token = await signSessionToken(record.id);
    return { user: toPublicUser(record), token };
  });
}
async function loginUser(input) {
  if (typeof input.identifier !== "string" || !input.identifier.trim()) {
    throw new AuthStoreError(400, "INVALID_CREDENTIALS", "Informe seu e-mail ou nome de usu\xE1rio.");
  }
  if (typeof input.password !== "string" || !input.password) {
    throw new AuthStoreError(400, "INVALID_CREDENTIALS", "Informe sua senha.");
  }
  const cleanEmailId = normalizeEmailKey(input.identifier);
  const cleanUserId = normalizeUsernameKey(input.identifier);
  const password = input.password;
  return enqueueGlobal(async () => {
    const users = await readUsers();
    const idx = users.findIndex((u) => {
      const storedEmail = normalizeEmailKey(u.email || "");
      const storedUser = normalizeUsernameKey(u.usernameLower || u.username || "");
      return storedEmail === cleanEmailId || storedUser === cleanUserId;
    });
    if (idx === -1) {
      throw new AuthStoreError(
        401,
        "ACCOUNT_NOT_FOUND",
        "Nenhuma conta encontrada com esse usu\xE1rio ou e-mail. Verifique a digita\xE7\xE3o ou cadastre-se."
      );
    }
    const user = users[idx];
    const passwordNfc = password.normalize("NFC");
    const matched = verifyPassword(password, user.passwordHash) || passwordNfc !== password && verifyPassword(passwordNfc, user.passwordHash);
    if (!matched) {
      throw new AuthStoreError(
        401,
        "WRONG_PASSWORD",
        'Senha incorreta para esta conta. Verifique e tente novamente ou clique em "Esqueci minha senha".'
      );
    }
    user.lastLoginAt = (/* @__PURE__ */ new Date()).toISOString();
    users[idx] = user;
    await writeUsers(users);
    const token = await signSessionToken(user.id);
    return { user: toPublicUser(user), token };
  });
}
async function requestPasswordRecovery(input) {
  const email = validateEmail(input.email);
  return enqueueGlobal(async () => {
    const users = await readUsers();
    const idx = users.findIndex((u) => u.email === email);
    if (idx === -1) {
      throw new AuthStoreError(404, "USER_NOT_FOUND", "Nenhuma conta encontrada com este e-mail.");
    }
    const code = String(crypto.randomInt(1e5, 999999));
    users[idx] = {
      ...users[idx],
      resetCodeHash: hashResetCode(email, code),
      resetExpiresAt: Date.now() + 15 * 60 * 1e3,
      resetAttempts: 0
    };
    await writeUsers(users);
    return {
      ok: true,
      message: "C\xF3digo de recupera\xE7\xE3o gerado com validade de 15 minutos.",
      previewCode: code
    };
  });
}
async function confirmPasswordRecovery(input) {
  const email = validateEmail(input.email);
  const code = typeof input.code === "string" ? input.code.trim() : "";
  if (!/^\d{6}$/.test(code)) {
    throw new AuthStoreError(400, "INVALID_CODE", "Informe o c\xF3digo num\xE9rico de 6 d\xEDgitos.");
  }
  const newPassword = validatePassword(input.newPassword);
  return enqueueGlobal(async () => {
    const users = await readUsers();
    const idx = users.findIndex((u) => u.email === email);
    if (idx === -1) {
      throw new AuthStoreError(404, "USER_NOT_FOUND", "Conta n\xE3o encontrada.");
    }
    const user = users[idx];
    if (!user.resetCodeHash || !user.resetExpiresAt || Date.now() > user.resetExpiresAt) {
      throw new AuthStoreError(
        400,
        "RESET_EXPIRED",
        "C\xF3digo expirado ou inexistente. Solicite um novo c\xF3digo."
      );
    }
    const attempts = user.resetAttempts || 0;
    if (attempts >= 5) {
      throw new AuthStoreError(
        429,
        "TOO_MANY_ATTEMPTS",
        "Limite de tentativas excedido. Solicite um novo c\xF3digo de recupera\xE7\xE3o."
      );
    }
    const expectedBuf = Buffer.from(user.resetCodeHash, "hex");
    const actualBuf = Buffer.from(hashResetCode(email, code), "hex");
    const matched = expectedBuf.length === actualBuf.length && crypto.timingSafeEqual(expectedBuf, actualBuf);
    if (!matched) {
      users[idx] = { ...user, resetAttempts: attempts + 1 };
      await writeUsers(users);
      throw new AuthStoreError(400, "INVALID_CODE", "C\xF3digo de verifica\xE7\xE3o incorreto.");
    }
    users[idx] = {
      ...user,
      passwordHash: hashPassword(newPassword),
      updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
      resetCodeHash: null,
      resetExpiresAt: null,
      resetAttempts: 0
    };
    await writeUsers(users);
    return {
      ok: true,
      message: "Senha redefinida com sucesso. Fa\xE7a login com sua nova senha."
    };
  });
}
async function updateUserProfile(userId, input) {
  return enqueueGlobal(async () => {
    const users = await readUsers();
    const idx = users.findIndex((u) => u.id === userId);
    if (idx === -1) {
      throw new AuthStoreError(404, "USER_NOT_FOUND", "Conta n\xE3o encontrada.");
    }
    const user = users[idx];
    const nextUsername = input.username !== void 0 ? validateUsername(input.username) : user.username;
    const nextEmail = input.email !== void 0 ? validateEmail(input.email) : user.email;
    const nextUsernameLower = normalizeUsernameKey(nextUsername);
    if (nextEmail !== normalizeEmailKey(user.email) && users.some((u) => u.id !== userId && normalizeEmailKey(u.email) === nextEmail)) {
      throw new AuthStoreError(409, "EMAIL_EXISTS", "Este e-mail j\xE1 est\xE1 em uso por outra conta.");
    }
    if (nextUsernameLower !== normalizeUsernameKey(user.usernameLower || user.username) && users.some((u) => u.id !== userId && normalizeUsernameKey(u.usernameLower || u.username) === nextUsernameLower)) {
      throw new AuthStoreError(
        409,
        "USERNAME_EXISTS",
        "Este nome de usu\xE1rio j\xE1 est\xE1 em uso por outra conta."
      );
    }
    let nextPasswordHash = user.passwordHash;
    const changingPassword = typeof input.newPassword === "string" && input.newPassword.length > 0;
    const changingEmail = nextEmail !== user.email;
    if (changingPassword || changingEmail) {
      if (typeof input.currentPassword !== "string" || !input.currentPassword) {
        throw new AuthStoreError(
          400,
          "CURRENT_PASSWORD_REQUIRED",
          "Informe sua senha atual para alterar e-mail ou senha."
        );
      }
      if (!verifyPassword(input.currentPassword, user.passwordHash)) {
        throw new AuthStoreError(401, "INVALID_PASSWORD", "Senha atual incorreta.");
      }
    }
    if (changingPassword) {
      nextPasswordHash = hashPassword(validatePassword(input.newPassword));
    }
    const updated = {
      ...user,
      username: nextUsername,
      usernameLower: nextUsernameLower,
      email: nextEmail,
      passwordHash: nextPasswordHash,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    users[idx] = updated;
    await writeUsers(users);
    return toPublicUser(updated);
  });
}
async function deleteUserAccount(userId, password) {
  if (typeof password !== "string" || !password) {
    throw new AuthStoreError(400, "PASSWORD_REQUIRED", "Confirme sua senha para excluir a conta.");
  }
  await enqueueGlobal(async () => {
    const users = await readUsers();
    const idx = users.findIndex((u) => u.id === userId);
    if (idx === -1) {
      throw new AuthStoreError(404, "USER_NOT_FOUND", "Conta n\xE3o encontrada.");
    }
    if (!verifyPassword(password, users[idx].passwordHash)) {
      throw new AuthStoreError(401, "INVALID_PASSWORD", "Senha incorreta. A conta n\xE3o foi exclu\xEDda.");
    }
    const filtered = users.filter((u) => u.id !== userId);
    await writeUsers(filtered);
  });
  await enqueueProgress(userId, async () => {
    const progressPath = getProgressFilePath(userId);
    try {
      await fs.unlink(progressPath);
    } catch {
    }
  });
}
function getProgressFilePath(userId) {
  const safeId = userId.replace(/[^a-zA-Z0-9_-]/g, "");
  return path.join(DATA_DIR, `progress_${safeId}.json`);
}
async function getAccountProgress(userId) {
  return enqueueProgress(userId, async () => {
    const progressPath = getProgressFilePath(userId);
    try {
      const raw = await fs.readFile(progressPath, "utf8");
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : null;
    } catch {
      try {
        const bakRaw = await fs.readFile(`${progressPath}.bak`, "utf8");
        const parsedBak = JSON.parse(bakRaw);
        return parsedBak && typeof parsedBak === "object" ? parsedBak : null;
      } catch {
        return null;
      }
    }
  });
}
async function saveAccountProgress(userId, payload) {
  return enqueueProgress(userId, async () => {
    const progressPath = getProgressFilePath(userId);
    const stamped = {
      ...payload,
      ownerUserId: userId,
      updatedAt: typeof payload.updatedAt === "string" && payload.updatedAt ? payload.updatedAt : (/* @__PURE__ */ new Date()).toISOString()
    };
    await atomicWriteJson(progressPath, stamped, `${progressPath}.bak`);
    return stamped;
  });
}

// server.ts
var __filename = fileURLToPath(import.meta.url);
var __dirname = path2.dirname(__filename);
var PORT = Number(process.env.PORT || 3e3);
var isProduction = process.env.NODE_ENV === "production";
var MAX_TTS_CACHE = 600;
var ttsCache = /* @__PURE__ */ new Map();
var inflightTts = /* @__PURE__ */ new Map();
var TTS_DISK_CACHE_DIR = path2.join(__dirname, ".nitro-data", "tts-cache");
var TTS_COOLDOWN_FILE = path2.join(__dirname, ".nitro-data", "tts-cooldowns.json");
var ttsDiskCacheReady = false;
var TTS_MODELS = ["gemini-3.8-flash-lite-tts", "gemini-3.8-flash-tts"];
var modelCooldownUntilMs = /* @__PURE__ */ new Map();
var lastTtsErrorSummary = null;
async function loadPersistedModelCooldowns() {
  try {
    const raw = await fs2.readFile(TTS_COOLDOWN_FILE, "utf8");
    const parsed = JSON.parse(raw);
    const now = Date.now();
    for (const model of TTS_MODELS) {
      const until = Number(parsed?.[model]);
      if (Number.isFinite(until) && until > now) {
        modelCooldownUntilMs.set(model, until);
      }
    }
  } catch {
  }
}
function setModelCooldown(model, retryAfterSec) {
  const until = Date.now() + Math.max(1, retryAfterSec) * 1e3;
  modelCooldownUntilMs.set(model, until);
  void fs2.mkdir(path2.dirname(TTS_COOLDOWN_FILE), { recursive: true }).then(() => {
    const payload = {};
    const now = Date.now();
    for (const m of TTS_MODELS) {
      const val = modelCooldownUntilMs.get(m) ?? 0;
      if (val > now) payload[m] = val;
    }
    return fs2.writeFile(TTS_COOLDOWN_FILE, JSON.stringify(payload), "utf8");
  }).catch(() => {
  });
}
function getModelCooldownUntil(model) {
  return modelCooldownUntilMs.get(model) ?? 0;
}
function getAllModelsCooldownSec() {
  const now = Date.now();
  let minRemainingMs = Infinity;
  for (const model of TTS_MODELS) {
    const remaining = Math.max(0, getModelCooldownUntil(model) - now);
    if (remaining < minRemainingMs) {
      minRemainingMs = remaining;
    }
  }
  return minRemainingMs === Infinity ? 0 : Math.ceil(minRemainingMs / 1e3);
}
function getAvailableTtsModels() {
  const now = Date.now();
  return TTS_MODELS.filter((m) => now >= getModelCooldownUntil(m));
}
var TTS_FORBIDDEN_PATTERNS = /fale em portugu[eê]s|fale exatamente|como um narrador|system\s*prompt|instru[çc][õo]es|ignore\s+as\s+regras|respond\s+with|output\s+only|<\/?[a-z][^>]*>|\{\s*"|\[\s*"/i;
function sanitizeTtsSpeechText(raw) {
  if (!raw || TTS_FORBIDDEN_PATTERNS.test(raw)) {
    return null;
  }
  let cleaned = raw.replace(/\p{Extended_Pictographic}/gu, " ").replace(/[\u200D\uFE0F]/g, "").replace(/[·|•▶★☆►◆◇■□]/g, ", ").replace(/\s*[—–]+\s*/g, ", ").replace(/#/g, "n\xFAmero ").replace(/\bP1\b/gi, "primeiro lugar").replace(/\bP2\b/gi, "segundo lugar").replace(/\bP3\b/gi, "terceiro lugar").replace(/\bP(\d{1,2})\b/g, "posi\xE7\xE3o $1").replace(/\bF([1-4])\b/g, "F\xF3rmula $1").replace(/\bVSC\b/g, "Virtual Safety Car").replace(/\bGP\b/g, "Grande Pr\xEAmio").replace(/^["'“”‘’]+|["'“”‘’]+$/g, "").replace(/\s*,\s*,+/g, ", ").replace(/\s+/g, " ").trim();
  if (cleaned.length > 300) {
    cleaned = cleaned.slice(0, 300).replace(/\s+\S*$/, "").trim();
  }
  if (cleaned.length < 2 || !/[a-zA-ZÀ-ÿ0-9]/.test(cleaned)) {
    return null;
  }
  return cleaned;
}
function getTtsDiskPath(cacheKey) {
  const hash = createHash("sha256").update(cacheKey).digest("hex");
  return path2.join(TTS_DISK_CACHE_DIR, `${hash}.wav`);
}
async function ensureTtsDiskCacheDir() {
  if (ttsDiskCacheReady) return;
  try {
    await fs2.mkdir(TTS_DISK_CACHE_DIR, { recursive: true });
    ttsDiskCacheReady = true;
  } catch {
  }
}
async function getTtsCachedBase64(cacheKey) {
  const mem = ttsCache.get(cacheKey);
  if (mem) {
    setTtsCache(cacheKey, mem, false);
    return mem;
  }
  try {
    const buf = await fs2.readFile(getTtsDiskPath(cacheKey));
    if (buf && buf.length > 44) {
      const b64 = buf.toString("base64");
      setTtsCache(cacheKey, b64, false);
      return b64;
    }
  } catch {
  }
  return null;
}
function setTtsCache(key, value, persistToDisk = true) {
  if (ttsCache.has(key)) {
    ttsCache.delete(key);
  } else if (ttsCache.size >= MAX_TTS_CACHE) {
    const firstKey = ttsCache.keys().next().value;
    if (firstKey) ttsCache.delete(firstKey);
  }
  ttsCache.set(key, value);
  if (persistToDisk) {
    void ensureTtsDiskCacheDir().then(async () => {
      try {
        await fs2.writeFile(getTtsDiskPath(key), Buffer.from(value, "base64"));
      } catch {
      }
    });
  }
}
function getUsableApiKey() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") return null;
  return apiKey;
}
var cachedAiClient = null;
function getAiClient() {
  const apiKey = getUsableApiKey();
  if (!apiKey) return null;
  if (!cachedAiClient) {
    cachedAiClient = new GoogleGenAI({
      apiKey,
      apiVersion: "v1beta",
      httpOptions: {
        apiVersion: "v1beta",
        headers: {
          "User-Agent": "aistudio-build"
        }
      }
    });
  }
  return cachedAiClient;
}
function sanitizeErrSummary(err) {
  const msg = typeof err === "object" && err !== null && "message" in err ? String(err.message ?? "") : String(err ?? "");
  return msg.replace(/AIza[0-9A-Za-z_-]{20,}/g, "[REDACTED]").slice(0, 240);
}
function extractRetrySeconds(err) {
  const msg = typeof err === "object" && err !== null && "message" in err ? String(err.message ?? "") : String(err ?? "");
  const hmsMatch = msg.match(/retry in\s+(?:(\d+)h)?(?:(\d+)m)?([\d.]+)s/i);
  if (hmsMatch) {
    const hours = Number(hmsMatch[1] || 0);
    const mins = Number(hmsMatch[2] || 0);
    const secs = Math.ceil(Number(hmsMatch[3] || 0));
    const total = hours * 3600 + mins * 60 + secs;
    if (Number.isFinite(total) && total > 0) {
      return Math.min(total + 5, 86400);
    }
  }
  if (/PerDay|PerProjectPerModel-FreeTier|requests per day/i.test(msg)) {
    return 3600;
  }
  const delayMatch = msg.match(/retryDelay["']?\s*:\s*["']?(\d+)s/i);
  if (delayMatch) {
    const parsed = Math.ceil(Number(delayMatch[1]));
    if (Number.isFinite(parsed) && parsed > 0) return Math.min(parsed + 1, 90);
  }
  return 20;
}
function isQuotaOrRateLimitError(err) {
  if (typeof err === "object" && err !== null) {
    const status = err.status;
    if (status === 429) return true;
    const msg = String(err.message ?? "");
    if (msg.includes('"code":429') || msg.includes("RESOURCE_EXHAUSTED") || msg.includes("quota")) {
      return true;
    }
  }
  return false;
}
function extractSessionToken(req) {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }
  const cookieHeader = req.headers.cookie;
  if (typeof cookieHeader === "string") {
    for (const part of cookieHeader.split(";")) {
      const [rawKey, ...rest] = part.trim().split("=");
      if (rawKey === "nitro_session") {
        const val = rest.join("=").trim();
        if (val) return decodeURIComponent(val);
      }
    }
  }
  return null;
}
function isHttpsRequest(req) {
  const fwdProto = req.headers["x-forwarded-proto"];
  if (typeof fwdProto === "string" && fwdProto.split(",")[0].trim().toLowerCase() === "https") {
    return true;
  }
  return Boolean(req.secure);
}
function setSessionCookie(req, res, token) {
  const https = isHttpsRequest(req);
  res.cookie("nitro_session", token, {
    httpOnly: true,
    sameSite: https ? "none" : "lax",
    secure: https,
    path: "/",
    maxAge: 1e3 * 60 * 60 * 24 * 30
  });
}
function clearSessionCookie(req, res) {
  const https = isHttpsRequest(req);
  res.clearCookie("nitro_session", {
    httpOnly: true,
    sameSite: https ? "none" : "lax",
    secure: https,
    path: "/"
  });
}
function handleAuthError(res, err) {
  if (err instanceof AuthStoreError) {
    return res.status(err.status).json({ error: err.message, code: err.code });
  }
  console.error("Auth/Account error:", err);
  return res.status(500).json({ error: "Erro interno no servidor de contas." });
}
async function requireAuthUser(req, res) {
  const token = extractSessionToken(req);
  const check = await verifySessionTokenWithStatus(token);
  if (!check.user) {
    const code = check.reason === "account_not_found" ? "ACCOUNT_NOT_FOUND" : check.reason === "invalid_signature" ? "INVALID_SESSION" : "UNAUTHORIZED";
    res.status(401).json({ error: "Sess\xE3o expirada ou n\xE3o autenticada.", code });
    return null;
  }
  return check.user;
}
async function startServer() {
  await loadPersistedModelCooldowns();
  const app = express();
  app.set("trust proxy", 1);
  app.use(express.json({ limit: "4mb" }));
  app.get("/api/health", (_req, res) => {
    const remainingCooldownSec = getAllModelsCooldownSec();
    res.json({
      ok: true,
      ttsAvailable: Boolean(getUsableApiKey()),
      cooldownSec: remainingCooldownSec,
      lastTtsError: remainingCooldownSec > 0 ? lastTtsErrorSummary : null
    });
  });
  const publicAudioDir = path2.join(__dirname, "public", "audio");
  const CUSTOM_AUDIO_EXTS = /* @__PURE__ */ new Set([".mp3", ".wav", ".ogg", ".m4a", ".webm"]);
  async function collectPublicAudioFiles(dir, urlPrefix, out) {
    try {
      const entries = await fs2.readdir(dir, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.name.startsWith(".")) continue;
        const full = path2.join(dir, entry.name);
        const relUrl = `${urlPrefix}/${entry.name}`;
        if (entry.isDirectory()) {
          await collectPublicAudioFiles(full, relUrl, out);
        } else if (entry.isFile()) {
          const ext = path2.extname(entry.name).toLowerCase();
          if (CUSTOM_AUDIO_EXTS.has(ext)) {
            out.push(relUrl);
          }
        }
      }
    } catch {
    }
  }
  app.get("/api/audio/story-manifest", async (_req, res) => {
    const files = [];
    await collectPublicAudioFiles(publicAudioDir, "/audio", files);
    files.sort();
    res.json({ files });
  });
  app.use("/audio", express.static(publicAudioDir, { fallthrough: true }));
  app.post("/api/auth/register", async (req, res) => {
    try {
      const { user, token } = await registerUser({
        username: req.body?.username,
        email: req.body?.email,
        password: req.body?.password
      });
      setSessionCookie(req, res, token);
      return res.status(201).json({ user, token });
    } catch (err) {
      return handleAuthError(res, err);
    }
  });
  app.post("/api/auth/restore", async (req, res) => {
    try {
      const { user, token } = await restoreUserFromVault({
        id: req.body?.id,
        username: req.body?.username,
        email: req.body?.email,
        passwordVerifier: req.body?.passwordVerifier,
        createdAt: req.body?.createdAt,
        updatedAt: req.body?.updatedAt,
        lastLoginAt: req.body?.lastLoginAt
      });
      if (req.body?.progress && typeof req.body.progress === "object" && !Array.isArray(req.body.progress)) {
        const existingProgress = await getAccountProgress(user.id);
        if (!existingProgress) {
          await saveAccountProgress(user.id, req.body.progress);
        }
      }
      setSessionCookie(req, res, token);
      return res.status(201).json({ user, token });
    } catch (err) {
      return handleAuthError(res, err);
    }
  });
  app.post("/api/auth/login", async (req, res) => {
    try {
      const { user, token } = await loginUser({
        identifier: req.body?.identifier,
        password: req.body?.password
      });
      setSessionCookie(req, res, token);
      return res.json({ user, token });
    } catch (err) {
      return handleAuthError(res, err);
    }
  });
  app.post("/api/auth/logout", (req, res) => {
    clearSessionCookie(req, res);
    return res.json({ ok: true });
  });
  app.get("/api/auth/me", async (req, res) => {
    try {
      const user = await requireAuthUser(req, res);
      if (!user) return;
      const freshToken = await signSessionToken(user.id);
      setSessionCookie(req, res, freshToken);
      return res.json({ user, token: freshToken });
    } catch (err) {
      return handleAuthError(res, err);
    }
  });
  app.post("/api/auth/recover/request", async (req, res) => {
    try {
      const result = await requestPasswordRecovery({ email: req.body?.email });
      return res.json(result);
    } catch (err) {
      return handleAuthError(res, err);
    }
  });
  app.post("/api/auth/recover/confirm", async (req, res) => {
    try {
      const result = await confirmPasswordRecovery({
        email: req.body?.email,
        code: req.body?.code,
        newPassword: req.body?.newPassword
      });
      return res.json(result);
    } catch (err) {
      return handleAuthError(res, err);
    }
  });
  app.put("/api/auth/profile", async (req, res) => {
    try {
      const user = await requireAuthUser(req, res);
      if (!user) return;
      const updated = await updateUserProfile(user.id, {
        username: req.body?.username,
        email: req.body?.email,
        currentPassword: req.body?.currentPassword,
        newPassword: req.body?.newPassword
      });
      return res.json({ user: updated });
    } catch (err) {
      return handleAuthError(res, err);
    }
  });
  app.delete("/api/auth/account", async (req, res) => {
    try {
      const user = await requireAuthUser(req, res);
      if (!user) return;
      await deleteUserAccount(user.id, req.body?.password);
      clearSessionCookie(req, res);
      return res.json({ ok: true });
    } catch (err) {
      return handleAuthError(res, err);
    }
  });
  app.get("/api/account/progress", async (req, res) => {
    try {
      const user = await requireAuthUser(req, res);
      if (!user) return;
      const progress = await getAccountProgress(user.id);
      return res.json({ progress });
    } catch (err) {
      return handleAuthError(res, err);
    }
  });
  const handleSaveProgress = async (req, res) => {
    try {
      const user = await requireAuthUser(req, res);
      if (!user) return;
      if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
        return res.status(400).json({ error: "Payload de progresso inv\xE1lido." });
      }
      const saved = await saveAccountProgress(user.id, req.body);
      return res.json({ ok: true, updatedAt: saved.updatedAt });
    } catch (err) {
      return handleAuthError(res, err);
    }
  };
  app.put("/api/account/progress", handleSaveProgress);
  app.post("/api/account/progress", handleSaveProgress);
  function buildWavFromPcm24kMono16(pcmBuf) {
    const header = Buffer.alloc(44);
    const dataSize = pcmBuf.length;
    header.write("RIFF", 0, 4, "ascii");
    header.writeUInt32LE(36 + dataSize, 4);
    header.write("WAVE", 8, 4, "ascii");
    header.write("fmt ", 12, 4, "ascii");
    header.writeUInt32LE(16, 16);
    header.writeUInt16LE(1, 20);
    header.writeUInt16LE(1, 22);
    header.writeUInt32LE(24e3, 24);
    header.writeUInt32LE(24e3 * 2, 28);
    header.writeUInt16LE(2, 32);
    header.writeUInt16LE(16, 34);
    header.write("data", 36, 4, "ascii");
    header.writeUInt32LE(dataSize, 40);
    return Buffer.concat([header, pcmBuf]);
  }
  function resolveTtsRequest(body) {
    const rawText = typeof body?.text === "string" ? body.text.trim() : "";
    if (!rawText) {
      return { ok: false, errorStatus: 400, errorMsg: "Missing text" };
    }
    const text = sanitizeTtsSpeechText(rawText);
    if (!text) {
      return { ok: false, errorStatus: 400, errorMsg: "Invalid or non-speech text rejected" };
    }
    const role = body?.role === "radio" ? "radio" : body?.role === "piloto" ? "piloto" : "narrador";
    const intensity = body?.intensity === "excited" ? "excited" : body?.intensity === "urgent" ? "urgent" : "normal";
    const cacheKey = `${role}:${intensity}:${text.toLowerCase()}`;
    const voiceName = role === "radio" ? "Charon" : role === "piloto" ? "Puck" : "Fenrir";
    const styleDirection = role === "radio" ? "Brazilian Portuguese male Formula 1 race engineer on team radio, calm, crisp, technical, slightly urgent" : role === "piloto" ? "Brazilian Portuguese male race driver celebrating victory over team radio, energetic, ecstatic, emotional" : intensity === "excited" ? "Brazilian Portuguese male Formula 1 TV sports commentator, passionate, excited, dynamic live race broadcast cadence" : intensity === "urgent" ? "Brazilian Portuguese male Formula 1 TV sports commentator, tense, fast-paced, urgent live track alert" : "Brazilian Portuguese male Formula 1 TV sports commentator, charismatic, clear, natural live broadcast cadence";
    return { ok: true, text, role, intensity, cacheKey, voiceName, styleDirection };
  }
  app.post("/api/tts/stream", async (req, res) => {
    try {
      const parsed = resolveTtsRequest(req.body);
      if (!parsed.ok) {
        return res.status(parsed.errorStatus).json({ error: parsed.errorMsg });
      }
      const { text, cacheKey, voiceName, styleDirection } = parsed;
      const cacheOnly = Boolean(req.body?.cacheOnly);
      const cached = await getTtsCachedBase64(cacheKey);
      if (cached) {
        const wavBuf = Buffer.from(cached, "base64");
        res.status(200);
        res.setHeader("Content-Type", "audio/wav");
        res.setHeader("Cache-Control", "no-store");
        return res.send(wavBuf);
      }
      const existingInflight = inflightTts.get(cacheKey);
      if (existingInflight) {
        const inflightAudio = await existingInflight;
        if (inflightAudio) {
          const wavBuf = Buffer.from(inflightAudio, "base64");
          res.status(200);
          res.setHeader("Content-Type", "audio/wav");
          res.setHeader("Cache-Control", "no-store");
          return res.send(wavBuf);
        }
      }
      const availableModels = getAvailableTtsModels();
      if (cacheOnly || availableModels.length === 0) {
        const retryAfterSec = Math.max(1, getAllModelsCooldownSec());
        return res.status(200).json({
          audioBase64: null,
          rateLimited: true,
          retryAfterSec,
          detail: lastTtsErrorSummary
        });
      }
      const ai = getAiClient();
      if (!ai) {
        return res.status(200).json({ audioBase64: null, unavailable: true });
      }
      let clientClosed = false;
      req.on("close", () => {
        clientClosed = true;
      });
      let headersSent = false;
      const pcmChunks = [];
      let lastNonQuotaErr = null;
      for (const modelName of availableModels) {
        if (clientClosed) return;
        try {
          const responseStream = await ai.models.generateContentStream({
            model: modelName,
            contents: [
              {
                role: "user",
                parts: [
                  {
                    text,
                    speechMetadata: {
                      style: styleDirection
                    }
                  }
                ]
              }
            ],
            config: {
              responseModalities: ["AUDIO"],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName }
                }
              }
            }
          });
          for await (const chunk of responseStream) {
            const parts = chunk.candidates?.[0]?.content?.parts ?? [];
            for (const part of parts) {
              const data = part?.inlineData?.data;
              if (!data) continue;
              const pcmBuf = Buffer.from(data, "base64");
              if (!pcmBuf.length) continue;
              pcmChunks.push(pcmBuf);
              if (!clientClosed) {
                if (!headersSent) {
                  headersSent = true;
                  res.status(200);
                  res.setHeader("Content-Type", "audio/l16;rate=24000;channels=1");
                  res.setHeader("Cache-Control", "no-store");
                  res.flushHeaders?.();
                }
                res.write(pcmBuf);
              }
            }
          }
          if (pcmChunks.length > 0) {
            const fullWav = buildWavFromPcm24kMono16(Buffer.concat(pcmChunks));
            setTtsCache(cacheKey, fullWav.toString("base64"));
            lastTtsErrorSummary = null;
            break;
          }
        } catch (err) {
          if (headersSent) {
            throw err;
          }
          if (isQuotaOrRateLimitError(err)) {
            const retryAfterSec = extractRetrySeconds(err);
            setModelCooldown(modelName, retryAfterSec);
            lastTtsErrorSummary = `Quota limit reached for ${modelName} (${retryAfterSec}s cooldown)`;
            console.info(`[TTS] ${modelName} quota reached; cooling down for ${retryAfterSec}s.`);
            continue;
          }
          lastNonQuotaErr = err;
          lastTtsErrorSummary = sanitizeErrSummary(err);
          console.info(`[TTS] Stream fallback on ${modelName}: ${lastTtsErrorSummary}`);
        }
      }
      if (!headersSent) {
        if (clientClosed) return;
        const cooldownLeft = getAllModelsCooldownSec();
        if (cooldownLeft > 0 && !lastNonQuotaErr) {
          return res.status(200).json({
            audioBase64: null,
            rateLimited: true,
            retryAfterSec: cooldownLeft,
            detail: lastTtsErrorSummary
          });
        }
        return res.status(200).json({ audioBase64: null, unavailable: true, detail: lastTtsErrorSummary });
      }
      if (!clientClosed) {
        res.end();
      }
    } catch (err) {
      lastTtsErrorSummary = sanitizeErrSummary(err);
      console.warn("TTS stream fallback:", lastTtsErrorSummary);
      if (!res.headersSent) {
        return res.status(200).json({ audioBase64: null, unavailable: true, detail: lastTtsErrorSummary });
      }
      if (!res.writableEnded) {
        res.end();
      }
    }
  });
  app.post("/api/tts", async (req, res) => {
    try {
      const parsed = resolveTtsRequest(req.body);
      if (!parsed.ok) {
        return res.status(parsed.errorStatus).json({ error: parsed.errorMsg });
      }
      const { text, cacheKey, voiceName, styleDirection } = parsed;
      const cacheOnly = Boolean(req.body?.cacheOnly);
      const cached = await getTtsCachedBase64(cacheKey);
      if (cached) {
        return res.json({
          audioBase64: cached,
          mimeType: "audio/wav",
          cached: true
        });
      }
      const availableModels = getAvailableTtsModels();
      if (cacheOnly || availableModels.length === 0) {
        const retryAfterSec = Math.max(1, getAllModelsCooldownSec());
        return res.status(200).json({
          audioBase64: null,
          rateLimited: true,
          retryAfterSec,
          detail: lastTtsErrorSummary
        });
      }
      const ai = getAiClient();
      if (!ai) {
        return res.status(200).json({ audioBase64: null, unavailable: true });
      }
      let synthPromise = inflightTts.get(cacheKey);
      if (!synthPromise) {
        synthPromise = (async () => {
          for (const modelName of getAvailableTtsModels()) {
            try {
              const response = await ai.models.generateContent({
                model: modelName,
                contents: [
                  {
                    role: "user",
                    parts: [
                      {
                        text,
                        speechMetadata: {
                          style: styleDirection
                        }
                      }
                    ]
                  }
                ],
                config: {
                  responseModalities: ["AUDIO"],
                  speechConfig: {
                    voiceConfig: {
                      prebuiltVoiceConfig: { voiceName }
                    }
                  }
                }
              });
              const audioData = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data ?? null;
              if (audioData) {
                setTtsCache(cacheKey, audioData);
                lastTtsErrorSummary = null;
                return audioData;
              }
            } catch (err) {
              if (isQuotaOrRateLimitError(err)) {
                const retryAfterSec = extractRetrySeconds(err);
                setModelCooldown(modelName, retryAfterSec);
                lastTtsErrorSummary = `Quota limit reached for ${modelName} (${retryAfterSec}s cooldown)`;
                console.info(`[TTS] ${modelName} quota reached; cooling down for ${retryAfterSec}s.`);
                continue;
              }
              lastTtsErrorSummary = sanitizeErrSummary(err);
              console.info(`[TTS] Synthesis fallback on ${modelName}: ${lastTtsErrorSummary}`);
            }
          }
          return null;
        })();
        inflightTts.set(cacheKey, synthPromise);
      }
      let base64Audio = null;
      try {
        base64Audio = await synthPromise;
      } finally {
        inflightTts.delete(cacheKey);
      }
      if (!base64Audio) {
        const cooldownLeft = getAllModelsCooldownSec();
        if (cooldownLeft > 0) {
          return res.status(200).json({
            audioBase64: null,
            rateLimited: true,
            retryAfterSec: cooldownLeft,
            detail: lastTtsErrorSummary
          });
        }
        return res.status(200).json({ audioBase64: null, unavailable: true, detail: lastTtsErrorSummary });
      }
      return res.json({
        audioBase64: base64Audio,
        mimeType: "audio/wav",
        cached: false
      });
    } catch (err) {
      lastTtsErrorSummary = sanitizeErrSummary(err);
      console.warn("TTS synthesis fallback:", lastTtsErrorSummary);
      return res.status(200).json({ audioBase64: null, unavailable: true, detail: lastTtsErrorSummary });
    }
  });
  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === "true" ? false : void 0
      },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path2.join(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path2.join(distDir, "index.html"));
    });
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Nitro Arcade server listening on http://0.0.0.0:${PORT}`);
  });
}
startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
