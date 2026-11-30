import {
  createUserWithEmailAndPassword,
  deleteUser,
  EmailAuthProvider,
  GoogleAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  updateProfile,
  User,
  verifyBeforeUpdateEmail,
} from 'firebase/auth';
import {
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import {
  auth,
  db,
  firebaseProjectId,
  handleFirestoreError,
  isFirestoreOfflineError,
  isFirestorePermissionError,
  OperationType,
} from '../firebase';
import {
  AccountProgressPayload,
  CarCustomization,
  ChampionshipStanding,
  MyCareerSave,
  PlayerSettings,
  StoryChapterProgress,
  TrackRecord,
  UserAccount,
} from '../types/game';
import { normalizeCareerSave } from '../data/myCareerData';

function normalizeStoryChaptersProgress(
  raw: unknown
): Record<string, StoryChapterProgress> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Record<string, StoryChapterProgress> = {};
  for (const [chapId, val] of Object.entries(raw as Record<string, unknown>)) {
    if (!chapId || chapId.length > 64 || !val || typeof val !== 'object') continue;
    const entry = val as Record<string, unknown>;
    const rawStars = Math.round(Number(entry.stars) || 0);
    const stars = (rawStars >= 3 ? 3 : rawStars === 2 ? 2 : rawStars === 1 ? 1 : 0) as
      | 0
      | 1
      | 2
      | 3;
    const bestPosNum = Number(entry.bestPosition);
    out[chapId] = {
      completed: Boolean(entry.completed),
      stars,
      ...(Number.isFinite(bestPosNum) && bestPosNum >= 1
        ? { bestPosition: Math.min(20, Math.round(bestPosNum)) }
        : {}),
    };
  }
  return out;
}

export const GUEST_USER_ID = 'guest_local';

const ACTIVE_USER_KEY = 'nitro_active_user_v1';
const GUEST_SESSION_KEY = 'nitro_guest_session_v1';
const LEGACY_MIGRATED_OWNER_KEY = 'nitro_legacy_migrated_owner_v1';
const USER_CACHE_PREFIX = 'nitro_user_progress_v1_';
const PENDING_SYNC_PREFIX = 'nitro_pending_sync_v1_';
const CHAMPIONSHIP_LOCAL_PREFIX = 'nitro_championship_progress_v1_';
const OFFLINE_ACCOUNTS_KEY = 'nitro_offline_accounts_v1';

const IDB_NAME = 'nitro_arcade_vault_db';
const IDB_STORE = 'kv';

const LEGACY_STORAGE_KEYS = {
  MY_CAREER: 'nitro_my_career_v1',
  STORY: 'nitro_story_unlocked_v1',
  TROPHIES: 'nitro_unlocked_trophies_v1',
  RECORDS: 'nitro_records_v1',
  CUSTOM: 'nitro_custom_v1',
  SETTINGS: 'nitro_settings_v1',
  UNLOCKED: 'nitro_unlocked_tracks_v1',
} as const;

interface OfflineVaultRecord {
  id: string;
  username: string;
  email: string;
  saltHex: string;
  passwordHashHex: string;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string;
}

const knownRemoteUserDocs = new Set<string>();

// ==========================================
// DUAL CLIENT CACHE LAYER (localStorage + IndexedDB)
// ==========================================

let idbPromise: Promise<IDBDatabase | null> | null = null;

function openVaultDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window) || !window.indexedDB) {
    return Promise.resolve(null);
  }
  if (idbPromise) return idbPromise;

  idbPromise = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const req = window.indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const database = req.result;
        if (!database.objectStoreNames.contains(IDB_STORE)) {
          database.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return idbPromise;
}

async function idbGet<T>(key: string): Promise<T | null> {
  const database = await openVaultDb();
  if (!database) return null;
  return new Promise<T | null>((resolve) => {
    try {
      const tx = database.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(key);
      req.onsuccess = () => resolve((req.result as T | undefined) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbSet(key: string, value: unknown): Promise<void> {
  const database = await openVaultDb();
  if (!database) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = database.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      store.put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function idbDelete(key: string): Promise<void> {
  const database = await openVaultDb();
  if (!database) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = database.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      store.delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

function lsGet(key: string): string | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function lsSet(key: string, value: string | null) {
  try {
    if (typeof localStorage === 'undefined') return;
    if (value === null) {
      localStorage.removeItem(key);
    } else {
      localStorage.setItem(key, value);
    }
  } catch {
    // Ignore storage quota / private mode restriction
  }
}

function isBrowserOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

// ==========================================
// CRYPTO HELPERS (OFFLINE LOGIN FALLBACK ONLY)
// ==========================================

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const len = Math.floor(hex.length / 2);
  const out = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16) || 0;
  }
  return out;
}

async function hashPasswordPBKDF2(
  password: string,
  saltHex?: string
): Promise<{ saltHex: string; hashHex: string }> {
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    return { saltHex: saltHex || '', hashHex: '' };
  }
  const salt = saltHex
    ? hexToBytes(saltHex)
    : crypto.getRandomValues(new Uint8Array(16));
  const usedSaltHex = saltHex || bytesToHex(salt);
  const passwordBytes = new TextEncoder().encode(password);
  const keyMat = await crypto.subtle.importKey(
    'raw',
    passwordBytes,
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: salt as BufferSource, iterations: 100_000, hash: 'SHA-256' },
    keyMat,
    256
  );
  return { saltHex: usedSaltHex, hashHex: bytesToHex(new Uint8Array(bits)) };
}

function normalizeUsername(raw: string): string {
  return raw.trim().normalize('NFC').replace(/\s+/g, ' ');
}

function normalizeEmail(raw: string): string {
  return raw.trim().normalize('NFC').toLowerCase();
}

function validateUsernameClient(raw: string): string {
  const clean = normalizeUsername(raw);
  if (clean.length < 3 || clean.length > 28) {
    throw new Error('O nome do piloto deve ter entre 3 e 28 caracteres.');
  }
  if (!/^[\p{L}\p{N}_.\-\s]+$/u.test(clean)) {
    throw new Error('O nome do piloto contém caracteres não permitidos.');
  }
  return clean;
}

function validateEmailClient(raw: string): string {
  const clean = normalizeEmail(raw);
  if (clean.length > 160 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean)) {
    throw new Error('Informe um endereço de e-mail válido.');
  }
  return clean;
}

function validatePasswordClient(raw: string): string {
  if (typeof raw !== 'string' || raw.length < 6 || raw.length > 128) {
    throw new Error('A senha deve ter entre 6 e 128 caracteres.');
  }
  return raw;
}

// ==========================================
// LOCAL USER SNAPSHOTS & OFFLINE VAULT
// ==========================================

function loadSyncOfflineVault(): OfflineVaultRecord[] {
  try {
    const raw = lsGet(OFFLINE_ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as OfflineVaultRecord[]) : [];
  } catch {
    return [];
  }
}

async function upsertOfflineVault(user: UserAccount, password?: string): Promise<void> {
  if (user.isGuest) return;
  try {
    const list = loadSyncOfflineVault();
    const idx = list.findIndex(
      (a) => a.id === user.id || a.email.toLowerCase() === user.email.toLowerCase()
    );
    const existing = idx >= 0 ? list[idx] : null;
    let saltHex = existing?.saltHex || '';
    let passwordHashHex = existing?.passwordHashHex || '';
    if (password) {
      const hashed = await hashPasswordPBKDF2(password);
      if (hashed.hashHex) {
        saltHex = hashed.saltHex;
        passwordHashHex = hashed.hashHex;
      }
    }
    const next: OfflineVaultRecord = {
      id: user.id,
      username: user.username,
      email: user.email.toLowerCase(),
      saltHex,
      passwordHashHex,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
      lastLoginAt: user.lastLoginAt,
    };
    if (idx >= 0) list[idx] = next;
    else list.push(next);
    lsSet(OFFLINE_ACCOUNTS_KEY, JSON.stringify(list));
  } catch {
    // Non-critical offline login cache
  }
}

async function verifyOfflineVaultCredentials(
  identifier: string,
  password: string
): Promise<UserAccount | null> {
  const emailLookup = normalizeEmail(identifier);
  const userLookup = normalizeUsername(identifier).toLowerCase();
  const list = loadSyncOfflineVault();
  const rec = list.find(
    (a) =>
      a.email.toLowerCase() === emailLookup ||
      normalizeUsername(a.username).toLowerCase() === userLookup
  );
  if (!rec || !rec.saltHex || !rec.passwordHashHex) return null;
  const { hashHex } = await hashPasswordPBKDF2(password, rec.saltHex);
  if (hashHex !== rec.passwordHashHex) return null;
  return {
    id: rec.id,
    username: rec.username,
    email: rec.email,
    createdAt: rec.createdAt,
    updatedAt: rec.updatedAt,
    lastLoginAt: new Date().toISOString(),
  };
}

async function saveActiveUserSnapshot(user: UserAccount | null): Promise<void> {
  if (user && !user.isGuest) {
    lsSet(ACTIVE_USER_KEY, JSON.stringify(user));
    await idbSet(ACTIVE_USER_KEY, user);
  } else {
    lsSet(ACTIVE_USER_KEY, null);
    await idbDelete(ACTIVE_USER_KEY);
  }
}

async function getActiveUserSnapshot(): Promise<UserAccount | null> {
  const raw = lsGet(ACTIVE_USER_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as UserAccount;
      if (parsed && parsed.id && parsed.email && !parsed.isGuest) return parsed;
    } catch {
      // Ignore parse error
    }
  }
  const fromIdb = await idbGet<UserAccount>(ACTIVE_USER_KEY);
  if (fromIdb && fromIdb.id && fromIdb.email && !fromIdb.isGuest) {
    lsSet(ACTIVE_USER_KEY, JSON.stringify(fromIdb));
    return fromIdb;
  }
  return null;
}

function mapFirebaseUser(fbUser: User, fallbackUsername?: string): UserAccount {
  const now = new Date().toISOString();
  const email = fbUser.email || '';
  const username =
    (fbUser.displayName && fbUser.displayName.trim()) ||
    (fallbackUsername && fallbackUsername.trim()) ||
    (email ? email.split('@')[0] : 'Piloto');
  return {
    id: fbUser.uid,
    username: username.slice(0, 40),
    email,
    isGuest: false,
    createdAt: fbUser.metadata.creationTime || now,
    updatedAt: now,
    lastLoginAt: fbUser.metadata.lastSignInTime || now,
  };
}

export const FIREBASE_PROJECT_ID = firebaseProjectId;
export const FIREBASE_AUTH_PROVIDERS_URL = `https://console.firebase.google.com/project/${firebaseProjectId}/authentication/providers`;

function translateFirebaseAuthError(err: unknown): Error {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';

  switch (code) {
    case 'auth/email-already-in-use':
      return new Error('Este e-mail já está cadastrado. Faça login ou recupere sua senha.');
    case 'auth/invalid-email':
      return new Error('Endereço de e-mail inválido.');
    case 'auth/weak-password':
      return new Error('A senha é muito fraca. Use pelo menos 6 caracteres.');
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return new Error('E-mail ou senha incorretos. Verifique os dados ou clique em "Esqueci minha senha".');
    case 'auth/too-many-requests':
      return new Error('Muitas tentativas seguidas. Aguarde alguns instantes e tente novamente.');
    case 'auth/operation-not-allowed':
      return new Error(
        `O Firebase retornou "PASSWORD_LOGIN_DISABLED" para o projeto "${firebaseProjectId}". Se você já ativou o E-mail/senha antes, confira se ativou neste projeto exato (${firebaseProjectId}), na opção "E-mail/senha" (e clicou em Salvar). Enquanto isso, "Entrar com Google" ou "Jogar como convidado" funcionam normalmente.`
      );
    case 'auth/unauthorized-domain':
      return new Error(
        `Este domínio ainda não está autorizado no Firebase Authentication do projeto "${firebaseProjectId}". Use "Jogar como convidado" ou adicione este domínio em Authentication → Settings → Authorized domains.`
      );
    case 'auth/user-disabled':
      return new Error('Esta conta foi desativada no Firebase Authentication.');
    case 'auth/account-exists-with-different-credential':
      return new Error('Este e-mail já está vinculado a outro método de login (como Google). Tente entrar com Google.');
    case 'auth/cancelled-popup-request':
    case 'auth/popup-closed-by-user':
      return new Error('A janela de login do Google foi fechada antes de concluir.');
    case 'auth/popup-blocked':
      return new Error('O navegador bloqueou o pop-up do Google. Permita pop-ups para este site ou use E-mail/senha.');
    case 'auth/network-request-failed':
      return new Error('Sem conexão com a internet para autenticar no Firebase.');
    case 'auth/requires-recent-login':
      return new Error('Por segurança, saia e entre novamente antes de alterar esses dados.');
    default:
      return err instanceof Error ? err : new Error('Erro ao autenticar no Firebase.');
  }
}

// ==========================================
// GUEST MODE HELPERS
// ==========================================

export function isGuestUser(user: UserAccount | null | undefined): boolean {
  return Boolean(user?.isGuest || user?.id === GUEST_USER_ID);
}

export function createGuestUserAccount(): UserAccount {
  const now = new Date().toISOString();
  return {
    id: GUEST_USER_ID,
    username: 'Piloto Convidado',
    email: 'convidado@local',
    isGuest: true,
    createdAt: now,
    updatedAt: now,
    lastLoginAt: now,
  };
}

export async function enterGuestMode(): Promise<UserAccount> {
  lsSet(GUEST_SESSION_KEY, '1');
  await saveActiveUserSnapshot(null);
  return createGuestUserAccount();
}

export function isGuestSessionActive(): boolean {
  return lsGet(GUEST_SESSION_KEY) === '1';
}

// ==========================================
// FIRESTORE SANITIZATION & SINGLE-DOC MAPPING
// ==========================================

function sanitizeForFirestore<T>(value: T): T {
  if (value === null || value === undefined) return value;
  if (typeof value === 'number') {
    return (Number.isFinite(value) ? value : 0) as unknown as T;
  }
  if (typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => sanitizeForFirestore(item)) as unknown as T;
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (v === undefined) continue;
    // Avoid storing oversized inline data URLs inside Firestore 1MB docs
    if (k === 'imageDataUrl' && typeof v === 'string' && v.length > 16_000) {
      continue;
    }
    out[k] = sanitizeForFirestore(v);
  }
  return out as T;
}

function toIsoTimestamp(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'object' && val !== null && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof val === 'string' && val) return val;
  return new Date().toISOString();
}

export interface ChampionshipProgressSnapshot {
  championshipStage: number;
  championshipStandings: ChampionshipStanding[];
  championshipCharId: string;
  championshipLaps: number;
  championshipRivalIds: string[];
  championshipTotalStages: 3 | 6 | 16;
}

function normalizeChampionshipTotalStages(val: unknown): 3 | 6 | 16 {
  return val === 3 || val === 16 ? val : 6;
}

function normalizeChampionshipStandings(raw: unknown): ChampionshipStanding[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'))
    .map((entry) => ({
      characterId: typeof entry.characterId === 'string' ? entry.characterId : '',
      name: typeof entry.name === 'string' ? entry.name : 'Piloto',
      ...(typeof entry.teamName === 'string' && entry.teamName.trim()
        ? { teamName: entry.teamName.trim() }
        : {}),
      points: Math.max(0, Number(entry.points) || 0),
      positions: Array.isArray(entry.positions)
        ? entry.positions.map((p) => Math.max(1, Number(p) || 1))
        : [],
    }))
    .filter((entry) => entry.characterId.length > 0);
}

export function saveChampionshipProgressToLocalStorage(
  userId: string,
  snapshot: ChampionshipProgressSnapshot
): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(
      `${CHAMPIONSHIP_LOCAL_PREFIX}${userId}`,
      JSON.stringify(snapshot)
    );
  } catch {
    // Ignore restricted/full localStorage errors
  }
}

export function loadChampionshipProgressFromLocalStorage(
  userId: string
): ChampionshipProgressSnapshot | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(`${CHAMPIONSHIP_LOCAL_PREFIX}${userId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const rivalIds = Array.isArray(parsed.championshipRivalIds)
      ? parsed.championshipRivalIds.filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
      : [];
    const charId = typeof parsed.championshipCharId === 'string' ? parsed.championshipCharId : '';
    if (!charId || rivalIds.length === 0) return null;
    const totalStages = normalizeChampionshipTotalStages(parsed.championshipTotalStages);
    return {
      championshipStage: Math.min(totalStages - 1, Math.max(0, Number(parsed.championshipStage) || 0)),
      championshipStandings: normalizeChampionshipStandings(parsed.championshipStandings),
      championshipCharId: charId,
      championshipLaps: Math.max(1, Math.min(10, Number(parsed.championshipLaps) || 3)),
      championshipRivalIds: rivalIds,
      championshipTotalStages: totalStages,
    };
  } catch {
    return null;
  }
}

export function clearChampionshipProgressFromLocalStorage(userId: string): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.removeItem(`${CHAMPIONSHIP_LOCAL_PREFIX}${userId}`);
  } catch {
    // Ignore restricted localStorage errors
  }
}

function buildUserDocFields(
  user: UserAccount,
  payload: AccountProgressPayload
): Record<string, unknown> {
  const safeUsername = (user.username || 'Piloto').trim().slice(0, 40) || 'Piloto';
  const safeEmail = (user.email || 'piloto@nitro.local').trim().slice(0, 160);
  const safeUnlockedCars = Array.isArray(payload.unlockedCars)
    ? Array.from(
        new Set(
          payload.unlockedCars
            .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
            .map((id) => id.trim().slice(0, 80))
        )
      ).slice(0, 100)
    : [];

  const pilotMap = sanitizeForFirestore({
    selectedCharId: payload.selectedCharId || 'nitro_f1_26',
    driverName: payload.customization.driverName || safeUsername,
    carNumber: payload.customization.carNumber || '12',
    primaryColor: payload.customization.primaryColor,
    secondaryColor: payload.customization.secondaryColor,
    wingColor: payload.customization.wingColor,
    setupPreset: payload.customization.setupPreset,
    liveryPattern: payload.customization.liveryPattern || 'classic',
    rimColor: payload.customization.rimColor || '#e2e8f0',
    tireWallColor: payload.customization.tireWallColor || 'medium',
    wingStyle: payload.customization.wingStyle || 'standard',
    sponsorText: payload.customization.sponsorText || 'NITRO F1',
    helmetColor: payload.customization.helmetColor || '#38bdf8',
    helmetSecondaryColor: payload.customization.helmetSecondaryColor || '#f8fafc',
    helmetPattern: payload.customization.helmetPattern || 'chevron',
  });

  const champTotalStages = normalizeChampionshipTotalStages(payload.championshipTotalStages);
  const champRivalIds = Array.isArray(payload.championshipRivalIds)
    ? payload.championshipRivalIds.filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
    : [];
  const champCharId = typeof payload.championshipCharId === 'string' ? payload.championshipCharId : '';
  const hasChampionshipProgress = Boolean(champRivalIds.length > 0 && champCharId);

  const storyProgressMap = sanitizeForFirestore({
    storyUnlockedIndex: Math.max(0, Number(payload.storyUnlockedIndex) || 0),
    storyCompleted: Boolean(payload.storyCompleted),
    chapters: normalizeStoryChaptersProgress(payload.storyChaptersProgress),
    unlockedTrophies: Array.isArray(payload.unlockedTrophies) ? payload.unlockedTrophies : [],
    unlockedTracks: Array.isArray(payload.unlockedTracks) ? payload.unlockedTracks : [],
    records: payload.records && typeof payload.records === 'object' ? payload.records : {},
    championship: hasChampionshipProgress
      ? {
          championshipStage: Math.min(
            champTotalStages - 1,
            Math.max(0, Number(payload.championshipStage) || 0)
          ),
          championshipStandings: normalizeChampionshipStandings(payload.championshipStandings),
          championshipCharId: champCharId,
          championshipLaps: Math.max(1, Math.min(10, Number(payload.championshipLaps) || 3)),
          championshipRivalIds: champRivalIds,
          championshipTotalStages: champTotalStages,
        }
      : null,
  });

  const cleanCareer = payload.myCareerSave
    ? sanitizeForFirestore(normalizeCareerSave(payload.myCareerSave))
    : null;

  const cleanSettings = sanitizeForFirestore(payload.settings);

  return {
    username: safeUsername.length >= 2 ? safeUsername : 'Piloto',
    email: safeEmail.length >= 3 ? safeEmail : 'piloto@nitro.local',
    pilot: pilotMap,
    storyProgress: storyProgressMap,
    myCareer: cleanCareer,
    unlockedCars: safeUnlockedCars,
    settings: cleanSettings,
  };
}

function parseUserDocToProgress(data: Record<string, unknown>): AccountProgressPayload {
  const pilot = (data.pilot && typeof data.pilot === 'object'
    ? data.pilot
    : {}) as Record<string, unknown>;
  const story = (data.storyProgress && typeof data.storyProgress === 'object'
    ? data.storyProgress
    : {}) as Record<string, unknown>;
  const champRaw = (story.championship && typeof story.championship === 'object'
    ? story.championship
    : null) as Record<string, unknown> | null;
  const champTotalStages = normalizeChampionshipTotalStages(champRaw?.championshipTotalStages);
  const champRivalIds = Array.isArray(champRaw?.championshipRivalIds)
    ? champRaw.championshipRivalIds.filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
    : [];
  const champCharId = typeof champRaw?.championshipCharId === 'string' ? champRaw.championshipCharId : '';
  const hasChamp = Boolean(champRaw && champRivalIds.length > 0 && champCharId);

  const customization: CarCustomization = {
    primaryColor: typeof pilot.primaryColor === 'string' ? pilot.primaryColor : '#dc2626',
    secondaryColor: typeof pilot.secondaryColor === 'string' ? pilot.secondaryColor : '#f8fafc',
    wingColor: typeof pilot.wingColor === 'string' ? pilot.wingColor : '#111827',
    carNumber: typeof pilot.carNumber === 'string' ? pilot.carNumber : '12',
    setupPreset:
      pilot.setupPreset === 'top_speed' || pilot.setupPreset === 'downforce'
        ? pilot.setupPreset
        : 'balanced',
    liveryPattern:
      pilot.liveryPattern === 'racing_stripes' ||
      pilot.liveryPattern === 'arrow' ||
      pilot.liveryPattern === 'split'
        ? pilot.liveryPattern
        : 'classic',
    rimColor: typeof pilot.rimColor === 'string' ? pilot.rimColor : '#e2e8f0',
    tireWallColor:
      pilot.tireWallColor === 'soft' ||
      pilot.tireWallColor === 'hard' ||
      pilot.tireWallColor === 'inter' ||
      pilot.tireWallColor === 'wet'
        ? pilot.tireWallColor
        : 'medium',
    wingStyle:
      pilot.wingStyle === 'high_downforce' || pilot.wingStyle === 'low_drag'
        ? pilot.wingStyle
        : 'standard',
    sponsorText: typeof pilot.sponsorText === 'string' ? pilot.sponsorText : 'NITRO F1',
    driverName: typeof pilot.driverName === 'string' ? pilot.driverName : 'Piloto Nitro',
    helmetColor: typeof pilot.helmetColor === 'string' ? pilot.helmetColor : '#38bdf8',
    helmetSecondaryColor:
      typeof pilot.helmetSecondaryColor === 'string' ? pilot.helmetSecondaryColor : '#f8fafc',
    helmetPattern:
      pilot.helmetPattern === 'solid' ||
      pilot.helmetPattern === 'stripes' ||
      pilot.helmetPattern === 'split'
        ? pilot.helmetPattern
        : 'chevron',
  };

  return {
    version: Number(data.version) || 1,
    selectedCharId:
      typeof pilot.selectedCharId === 'string' ? pilot.selectedCharId : 'nitro_f1_26',
    settings: (data.settings && typeof data.settings === 'object'
      ? data.settings
      : {}) as PlayerSettings,
    customization,
    records: (story.records && typeof story.records === 'object'
      ? story.records
      : {}) as Record<string, TrackRecord>,
    unlockedTracks: Array.isArray(story.unlockedTracks)
      ? (story.unlockedTracks as string[])
      : [],
    unlockedCars: Array.isArray(data.unlockedCars)
      ? (data.unlockedCars as string[])
      : [],
    unlockedTrophies: Array.isArray(story.unlockedTrophies)
      ? (story.unlockedTrophies as string[])
      : [],
    storyUnlockedIndex: Math.max(0, Number(story.storyUnlockedIndex) || 0),
    storyCompleted: Boolean(story.storyCompleted),
    storyChaptersProgress: normalizeStoryChaptersProgress(story.chapters),
    myCareerSave:
      data.myCareer && typeof data.myCareer === 'object'
        ? normalizeCareerSave(data.myCareer as MyCareerSave)
        : null,
    championshipStage: hasChamp
      ? Math.min(champTotalStages - 1, Math.max(0, Number(champRaw?.championshipStage) || 0))
      : 0,
    championshipStandings: hasChamp
      ? normalizeChampionshipStandings(champRaw?.championshipStandings)
      : [],
    championshipCharId: hasChamp ? champCharId : '',
    championshipLaps: hasChamp
      ? Math.max(1, Math.min(10, Number(champRaw?.championshipLaps) || 3))
      : 3,
    championshipRivalIds: hasChamp ? champRivalIds : [],
    championshipTotalStages: champTotalStages,
    updatedAt: toIsoTimestamp(data.updatedAt),
  };
}

// ==========================================
// FIREBASE AUTHENTICATION PUBLIC API
// ==========================================

export async function registerAccount(input: {
  username: string;
  email: string;
  password: string;
}): Promise<{ user: UserAccount; token: string }> {
  const cleanUsername = validateUsernameClient(input.username);
  const cleanEmail = validateEmailClient(input.email);
  const validPassword = validatePasswordClient(input.password);

  try {
    const cred = await createUserWithEmailAndPassword(auth, cleanEmail, validPassword);
    try {
      await updateProfile(cred.user, { displayName: cleanUsername });
    } catch {
      // Non-fatal if displayName update fails
    }
    const user = mapFirebaseUser(cred.user, cleanUsername);
    lsSet(GUEST_SESSION_KEY, null);
    await saveActiveUserSnapshot(user);
    await upsertOfflineVault(user, validPassword);
    return { user, token: cred.user.uid };
  } catch (err) {
    throw translateFirebaseAuthError(err);
  }
}

export async function loginAccount(input: {
  identifier: string;
  password: string;
}): Promise<{ user: UserAccount; token: string }> {
  const rawId = normalizeUsername(input.identifier);
  if (!rawId) {
    throw new Error('Informe seu e-mail.');
  }
  if (!input.password) {
    throw new Error('Informe sua senha.');
  }

  // If user typed a cached username instead of email, resolve email from local offline vault
  let emailToUse = rawId.toLowerCase();
  if (!emailToUse.includes('@')) {
    const vaultMatch = loadSyncOfflineVault().find(
      (a) => normalizeUsername(a.username).toLowerCase() === rawId.toLowerCase()
    );
    if (vaultMatch?.email) {
      emailToUse = vaultMatch.email;
    } else {
      throw new Error('Informe um endereço de e-mail válido para entrar.');
    }
  }

  try {
    const cred = await signInWithEmailAndPassword(auth, emailToUse, input.password);
    const user = mapFirebaseUser(cred.user);
    lsSet(GUEST_SESSION_KEY, null);
    await saveActiveUserSnapshot(user);
    await upsertOfflineVault(user, input.password);
    return { user, token: cred.user.uid };
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code || '')
        : '';

    if (isBrowserOffline() || code === 'auth/network-request-failed') {
      const offlineUser = await verifyOfflineVaultCredentials(emailToUse, input.password);
      if (offlineUser) {
        lsSet(GUEST_SESSION_KEY, null);
        await saveActiveUserSnapshot(offlineUser);
        return { user: offlineUser, token: offlineUser.id };
      }
    }
    throw translateFirebaseAuthError(err);
  }
}

export async function loginWithGoogle(): Promise<{ user: UserAccount; token: string }> {
  try {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const cred = await signInWithPopup(auth, provider);
    const user = mapFirebaseUser(cred.user);
    lsSet(GUEST_SESSION_KEY, null);
    await saveActiveUserSnapshot(user);
    await upsertOfflineVault(user);
    return { user, token: cred.user.uid };
  } catch (err) {
    throw translateFirebaseAuthError(err);
  }
}

export async function logoutAccount(): Promise<void> {
  lsSet(GUEST_SESSION_KEY, null);
  await saveActiveUserSnapshot(null);
  try {
    await signOut(auth);
  } catch {
    // Ignore offline signOut issues
  }
}

export async function fetchCurrentUser(): Promise<UserAccount | null> {
  try {
    if (typeof auth.authStateReady === 'function') {
      await Promise.race([
        auth.authStateReady(),
        new Promise<void>((resolve) => setTimeout(resolve, 1500)),
      ]);
    } else {
      await new Promise<void>((resolve) => {
        let settled = false;
        const done = () => {
          if (settled) return;
          settled = true;
          try {
            unsub();
          } catch {}
          resolve();
        };
        const unsub = onAuthStateChanged(auth, done);
        setTimeout(done, 1200);
      });
    }
  } catch {
    // Fall through to cached snapshot check
  }

  if (auth.currentUser) {
    const user = mapFirebaseUser(auth.currentUser);
    lsSet(GUEST_SESSION_KEY, null);
    await saveActiveUserSnapshot(user);
    return user;
  }

  // Offline resilience: keep previously signed-in account if browser is offline
  if (isBrowserOffline()) {
    const cachedUser = await getActiveUserSnapshot();
    if (cachedUser) return cachedUser;
  }

  if (isGuestSessionActive()) {
    return createGuestUserAccount();
  }

  return null;
}

export async function requestPasswordRecovery(email: string): Promise<{
  ok: boolean;
  message: string;
}> {
  const cleanEmail = validateEmailClient(email);
  try {
    await sendPasswordResetEmail(auth, cleanEmail);
    return {
      ok: true,
      message:
        'Enviamos um link de redefinição de senha para o seu e-mail. Verifique também a caixa de spam.',
    };
  } catch (err) {
    throw translateFirebaseAuthError(err);
  }
}

export async function updateUserProfile(input: {
  username?: string;
  email?: string;
  currentPassword?: string;
  newPassword?: string;
}): Promise<UserAccount> {
  const fbUser = auth.currentUser;
  if (!fbUser) {
    throw new Error('Faça login conectado à internet para alterar os dados da conta.');
  }

  const nextUsername =
    input.username !== undefined
      ? validateUsernameClient(input.username)
      : fbUser.displayName || 'Piloto';
  const nextEmail =
    input.email !== undefined ? validateEmailClient(input.email) : fbUser.email || '';
  const changingEmail = nextEmail !== (fbUser.email || '').toLowerCase();
  const changingPassword = Boolean(input.newPassword && input.newPassword.length > 0);

  if (changingEmail || changingPassword) {
    if (!input.currentPassword) {
      throw new Error('Informe sua senha atual para alterar e-mail ou senha.');
    }
    try {
      const cred = EmailAuthProvider.credential(fbUser.email || nextEmail, input.currentPassword);
      await reauthenticateWithCredential(fbUser, cred);
    } catch (err) {
      throw translateFirebaseAuthError(err);
    }
  }

  try {
    if (nextUsername !== fbUser.displayName) {
      await updateProfile(fbUser, { displayName: nextUsername });
    }
    if (changingPassword && input.newPassword) {
      const validPass = validatePasswordClient(input.newPassword);
      await updatePassword(fbUser, validPass);
    }
    if (changingEmail) {
      await verifyBeforeUpdateEmail(fbUser, nextEmail);
    }
  } catch (err) {
    throw translateFirebaseAuthError(err);
  }

  const updated = mapFirebaseUser(fbUser, nextUsername);
  await saveActiveUserSnapshot(updated);
  await upsertOfflineVault(updated, input.newPassword || input.currentPassword);

  // Sync username/email in Firestore document if it already exists
  const path = `users/${fbUser.uid}`;
  try {
    await updateDoc(doc(db, 'users', fbUser.uid), {
      username: updated.username,
      email: updated.email,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    if (isFirestorePermissionError(err)) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
    // Ignore if offline or document hasn't been created yet
  }

  return updated;
}

export async function deleteUserAccount(password: string): Promise<void> {
  const fbUser = auth.currentUser;
  if (!fbUser || !fbUser.email) {
    throw new Error('Nenhuma conta conectada encontrada.');
  }
  if (!password) {
    throw new Error('Informe sua senha atual para confirmar a exclusão.');
  }

  try {
    const cred = EmailAuthProvider.credential(fbUser.email, password);
    await reauthenticateWithCredential(fbUser, cred);
  } catch (err) {
    throw translateFirebaseAuthError(err);
  }

  const uid = fbUser.uid;
  const path = `users/${uid}`;
  try {
    await deleteDoc(doc(db, 'users', uid));
  } catch (err) {
    if (isFirestorePermissionError(err)) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
    if (!isFirestoreOfflineError(err)) {
      throw err;
    }
  }

  try {
    await deleteUser(fbUser);
  } catch (err) {
    throw translateFirebaseAuthError(err);
  }

  knownRemoteUserDocs.delete(uid);
  clearCachedUserProgress(uid);
  lsSet(`${PENDING_SYNC_PREFIX}${uid}`, null);
  await saveActiveUserSnapshot(null);
}

// ==========================================
// PER-ACCOUNT PROGRESS (FIRESTORE + LOCALSTORAGE FALLBACK)
// ==========================================

function pickNewerProgress(
  a: AccountProgressPayload | null,
  b: AccountProgressPayload | null
): AccountProgressPayload | null {
  if (!a) return b;
  if (!b) return a;
  const tsA = Date.parse(a.updatedAt || '') || 0;
  const tsB = Date.parse(b.updatedAt || '') || 0;
  return tsA >= tsB ? a : b;
}

export async function getPersistentUserProgress(
  userId: string
): Promise<AccountProgressPayload | null> {
  const fromLs = getCachedUserProgress(userId);
  const fromIdb = await idbGet<AccountProgressPayload>(`${USER_CACHE_PREFIX}${userId}`);
  const newest = pickNewerProgress(fromLs, fromIdb);
  if (newest && fromLs !== newest) {
    lsSet(`${USER_CACHE_PREFIX}${userId}`, JSON.stringify(newest));
  }
  if (newest && fromIdb !== newest) {
    void idbSet(`${USER_CACHE_PREFIX}${userId}`, newest);
  }
  return newest;
}

async function writeProgressToFirestore(
  userId: string,
  payload: AccountProgressPayload
): Promise<void> {
  const fbUser = auth.currentUser;
  if (!fbUser || fbUser.uid !== userId) {
    throw new Error('offline_or_unauthenticated');
  }

  const user = mapFirebaseUser(fbUser);
  const fields = buildUserDocFields(user, payload);
  const docPath = `users/${userId}`;
  const docRef = doc(db, 'users', userId);

  if (knownRemoteUserDocs.has(userId)) {
    try {
      await updateDoc(docRef, {
        ...fields,
        updatedAt: serverTimestamp(),
      });
      lsSet(`${PENDING_SYNC_PREFIX}${userId}`, null);
      return;
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      if (code !== 'not-found') {
        if (isFirestorePermissionError(err)) {
          handleFirestoreError(err, OperationType.UPDATE, docPath);
        }
        throw err;
      }
      knownRemoteUserDocs.delete(userId);
    }
  }

  // First write or unsure if doc exists -> check server/cache existence cleanly
  let docExists = false;
  try {
    const snap = await getDoc(docRef);
    docExists = snap.exists();
  } catch (err) {
    if (isFirestorePermissionError(err)) {
      handleFirestoreError(err, OperationType.GET, docPath);
    }
    throw err;
  }

  if (docExists) {
    knownRemoteUserDocs.add(userId);
    try {
      await updateDoc(docRef, {
        ...fields,
        updatedAt: serverTimestamp(),
      });
      lsSet(`${PENDING_SYNC_PREFIX}${userId}`, null);
    } catch (err) {
      if (isFirestorePermissionError(err)) {
        handleFirestoreError(err, OperationType.UPDATE, docPath);
      }
      throw err;
    }
  } else {
    try {
      await setDoc(docRef, {
        uid: userId,
        version: 1,
        ...fields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      knownRemoteUserDocs.add(userId);
      lsSet(`${PENDING_SYNC_PREFIX}${userId}`, null);
    } catch (err) {
      if (isFirestorePermissionError(err)) {
        handleFirestoreError(err, OperationType.CREATE, docPath);
      }
      throw err;
    }
  }
}

export async function fetchAccountProgress(
  userId?: string
): Promise<AccountProgressPayload | null> {
  const targetUserId = userId || auth.currentUser?.uid || (isGuestSessionActive() ? GUEST_USER_ID : '');
  if (!targetUserId) return null;

  const localCached = await getPersistentUserProgress(targetUserId);

  if (targetUserId === GUEST_USER_ID) {
    return localCached;
  }

  if (isBrowserOffline() || !auth.currentUser || auth.currentUser.uid !== targetUserId) {
    return localCached;
  }

  const docPath = `users/${targetUserId}`;
  try {
    const snap = await getDoc(doc(db, 'users', targetUserId));
    if (!snap.exists()) {
      knownRemoteUserDocs.delete(targetUserId);
      if (localCached) {
        // Upload offline/local progress to new Firestore document
        await writeProgressToFirestore(targetUserId, localCached).catch(() => {});
        return localCached;
      }
      return null;
    }

    knownRemoteUserDocs.add(targetUserId);
    const remoteProgress = parseUserDocToProgress(snap.data() as Record<string, unknown>);
    const hasPendingSync = lsGet(`${PENDING_SYNC_PREFIX}${targetUserId}`) === '1';

    if (localCached) {
      const remoteTs = Date.parse(remoteProgress.updatedAt || '') || 0;
      const localTs = Date.parse(localCached.updatedAt || '') || 0;
      if (hasPendingSync || localTs > remoteTs + 1500) {
        await writeProgressToFirestore(targetUserId, localCached).catch(() => {});
        return localCached;
      }
    }

    await saveCachedUserProgressAsync(targetUserId, remoteProgress);
    return remoteProgress;
  } catch (err) {
    if (isFirestorePermissionError(err)) {
      handleFirestoreError(err, OperationType.GET, docPath);
    }
    if (isFirestoreOfflineError(err) || localCached) {
      return localCached;
    }
    throw err;
  }
}

export async function saveAccountProgress(
  userId: string,
  payload: AccountProgressPayload
): Promise<string | undefined> {
  const stamped: AccountProgressPayload = {
    ...payload,
    updatedAt: payload.updatedAt || new Date().toISOString(),
  };

  // Always save to localStorage + IndexedDB first (instant offline fallback)
  await saveCachedUserProgressAsync(userId, stamped);

  if (userId === GUEST_USER_ID) {
    return stamped.updatedAt;
  }

  if (isBrowserOffline() || !auth.currentUser || auth.currentUser.uid !== userId) {
    lsSet(`${PENDING_SYNC_PREFIX}${userId}`, '1');
    return stamped.updatedAt;
  }

  try {
    await writeProgressToFirestore(userId, stamped);
    return stamped.updatedAt;
  } catch (err) {
    if (isFirestorePermissionError(err)) {
      handleFirestoreError(err, OperationType.WRITE, `users/${userId}`);
    }
    if (isFirestoreOfflineError(err) || (err instanceof Error && err.message === 'offline_or_unauthenticated')) {
      lsSet(`${PENDING_SYNC_PREFIX}${userId}`, '1');
      return stamped.updatedAt;
    }
    // Keep local save resilient even on transient errors
    lsSet(`${PENDING_SYNC_PREFIX}${userId}`, '1');
    return stamped.updatedAt;
  }
}

export async function syncPendingProgressIfOnline(userId: string): Promise<string | null> {
  if (!userId || userId === GUEST_USER_ID || isBrowserOffline()) return null;
  if (lsGet(`${PENDING_SYNC_PREFIX}${userId}`) !== '1') return null;
  if (!auth.currentUser || auth.currentUser.uid !== userId) return null;

  const cached = await getPersistentUserProgress(userId);
  if (!cached) {
    lsSet(`${PENDING_SYNC_PREFIX}${userId}`, null);
    return null;
  }

  try {
    await writeProgressToFirestore(userId, cached);
    return new Date().toISOString();
  } catch {
    return null;
  }
}

export function flushAccountProgressKeepalive(
  userId: string,
  payload: AccountProgressPayload
): void {
  const stamped: AccountProgressPayload = {
    ...payload,
    updatedAt: new Date().toISOString(),
  };
  saveCachedUserProgress(userId, stamped);

  if (userId === GUEST_USER_ID || isBrowserOffline()) return;
  if (!auth.currentUser || auth.currentUser.uid !== userId) return;

  // Fire best-effort Firestore write before page hides
  void writeProgressToFirestore(userId, stamped).catch(() => {
    lsSet(`${PENDING_SYNC_PREFIX}${userId}`, '1');
  });
}

export function getCachedUserProgress(userId: string): AccountProgressPayload | null {
  try {
    const raw = lsGet(`${USER_CACHE_PREFIX}${userId}`);
    if (!raw) return null;
    return JSON.parse(raw) as AccountProgressPayload;
  } catch {
    return null;
  }
}

export function saveCachedUserProgress(userId: string, payload: AccountProgressPayload) {
  lsSet(`${USER_CACHE_PREFIX}${userId}`, JSON.stringify(payload));
  void idbSet(`${USER_CACHE_PREFIX}${userId}`, payload);
}

export async function saveCachedUserProgressAsync(
  userId: string,
  payload: AccountProgressPayload
): Promise<void> {
  lsSet(`${USER_CACHE_PREFIX}${userId}`, JSON.stringify(payload));
  await idbSet(`${USER_CACHE_PREFIX}${userId}`, payload);
}

export function clearCachedUserProgress(userId: string) {
  lsSet(`${USER_CACHE_PREFIX}${userId}`, null);
  void idbDelete(`${USER_CACHE_PREFIX}${userId}`);
}

export function buildFreshProgressPayload(defaults: {
  selectedCharId?: string;
  settings: PlayerSettings;
  customization: CarCustomization;
  allTrackIds: string[];
  baseCarIds?: string[];
}): AccountProgressPayload {
  return {
    version: 1,
    selectedCharId: defaults.selectedCharId || 'nitro_f1_26',
    settings: { ...defaults.settings },
    customization: { ...defaults.customization },
    records: {},
    unlockedTracks: [...defaults.allTrackIds],
    unlockedCars: [...(defaults.baseCarIds || [])],
    unlockedTrophies: [],
    storyUnlockedIndex: 0,
    storyCompleted: false,
    storyChaptersProgress: {},
    myCareerSave: null,
    championshipStage: 0,
    championshipStandings: [],
    championshipCharId: '',
    championshipLaps: 3,
    championshipRivalIds: [],
    championshipTotalStages: 6,
    updatedAt: new Date().toISOString(),
  };
}

export function claimUnclaimedLegacyProgress(
  userId: string,
  defaults: {
    selectedCharId?: string;
    settings: PlayerSettings;
    customization: CarCustomization;
    allTrackIds: string[];
    baseCarIds?: string[];
  }
): AccountProgressPayload | null {
  try {
    // 1. If signing into a real account right after playing as Guest, migrate meaningful guest progress once
    if (userId !== GUEST_USER_ID) {
      const guestProgress = getCachedUserProgress(GUEST_USER_ID);
      const guestChamp = loadChampionshipProgressFromLocalStorage(GUEST_USER_ID);
      if (guestProgress || guestChamp) {
        const hasGuestChamp = Boolean(
          (guestProgress?.championshipRivalIds?.length || 0) > 0 &&
            guestProgress?.championshipCharId
        ) || Boolean(guestChamp);
        const hasGuestProgress = Boolean(
          guestProgress?.myCareerSave ||
            guestProgress?.storyCompleted ||
            (guestProgress?.storyUnlockedIndex || 0) > 0 ||
            Object.keys(guestProgress?.storyChaptersProgress || {}).length > 0 ||
            (guestProgress?.unlockedTrophies?.length || 0) > 0 ||
            Object.keys(guestProgress?.records || {}).length > 0 ||
            hasGuestChamp
        );
        if (hasGuestProgress) {
          const basePayload = guestProgress || buildFreshProgressPayload(defaults);
          return {
            ...basePayload,
            ...(guestChamp && !(basePayload.championshipRivalIds?.length && basePayload.championshipCharId)
              ? guestChamp
              : {}),
            updatedAt: new Date().toISOString(),
          };
        }
      }
    }

    // 2. Migrate any legacy standalone localStorage keys if never claimed
    const existingOwner = lsGet(LEGACY_MIGRATED_OWNER_KEY);
    if (existingOwner && existingOwner !== userId) {
      return null;
    }

    const rawCareer = lsGet(LEGACY_STORAGE_KEYS.MY_CAREER);
    const rawStory = lsGet(LEGACY_STORAGE_KEYS.STORY);
    const rawTrophies = lsGet(LEGACY_STORAGE_KEYS.TROPHIES);
    const rawRecords = lsGet(LEGACY_STORAGE_KEYS.RECORDS);
    const rawCustom = lsGet(LEGACY_STORAGE_KEYS.CUSTOM);
    const rawSettings = lsGet(LEGACY_STORAGE_KEYS.SETTINGS);
    const rawTracks = lsGet(LEGACY_STORAGE_KEYS.UNLOCKED);

    const hasAnyLegacy = Boolean(
      rawCareer ||
        (rawStory && Number(rawStory) > 0) ||
        (rawTrophies && JSON.parse(rawTrophies).length > 0) ||
        (rawRecords && Object.keys(JSON.parse(rawRecords)).length > 0)
    );

    if (!hasAnyLegacy) {
      return null;
    }

    const settings: PlayerSettings = rawSettings
      ? { ...defaults.settings, ...JSON.parse(rawSettings) }
      : { ...defaults.settings };
    const customization: CarCustomization = rawCustom
      ? { ...defaults.customization, ...JSON.parse(rawCustom) }
      : { ...defaults.customization };
    const records: Record<string, TrackRecord> = rawRecords ? JSON.parse(rawRecords) : {};
    const unlockedTracks: string[] = rawTracks
      ? Array.from(new Set([...(JSON.parse(rawTracks) as string[]), ...defaults.allTrackIds]))
      : [...defaults.allTrackIds];
    const unlockedTrophies: string[] = rawTrophies ? JSON.parse(rawTrophies) : [];
    const storyUnlockedIndex = rawStory ? Math.max(0, Number(rawStory) || 0) : 0;
    const myCareerSave = rawCareer ? normalizeCareerSave(JSON.parse(rawCareer)) : null;

    lsSet(LEGACY_MIGRATED_OWNER_KEY, userId);

    return {
      version: 1,
      selectedCharId: defaults.selectedCharId || 'nitro_f1_26',
      settings,
      customization,
      records,
      unlockedTracks,
      unlockedCars: [...(defaults.baseCarIds || [])],
      unlockedTrophies,
      storyUnlockedIndex,
      storyCompleted: false,
      storyChaptersProgress: {},
      myCareerSave,
      championshipStage: 0,
      championshipStandings: [],
      championshipCharId: '',
      championshipLaps: 3,
      championshipRivalIds: [],
      championshipTotalStages: 6,
      updatedAt: new Date().toISOString(),
    };
  } catch {
    return null;
  }
}
