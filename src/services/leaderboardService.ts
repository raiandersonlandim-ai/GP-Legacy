import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  isFirestoreOfflineError,
  isFirestorePermissionError,
  OperationType,
} from '../firebase';
import {
  buildLeaderboardEntryFromCareer,
  getRegionForCountryCode,
} from '../data/careerLeaderboard';
import {
  CareerTierId,
  LeaderboardEntry,
  MyCareerSave,
  UserAccount,
} from '../types/game';
import { GUEST_USER_ID, isGuestUser } from './authService';

const LB_REAL_CACHE_KEY = 'gp_legacy_leaderboard_real_cache_v1';
const LB_OWN_LOCAL_PREFIX = 'gp_legacy_leaderboard_own_v1_';
const LB_PENDING_SYNC_PREFIX = 'gp_legacy_leaderboard_pending_v1_';

function lsGet(key: string): string | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function lsSet(key: string, value: string | null): void {
  try {
    if (typeof localStorage === 'undefined') return;
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Ignore storage restriction
  }
}

function isBrowserOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

function toIso(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string' && val) return val;
  return new Date().toISOString();
}

function normalizeTier(raw: unknown): CareerTierId {
  if (raw === 'f4' || raw === 'f3' || raw === 'f2' || raw === 'f1' || raw === 'kart') return raw;
  return 'kart';
}

function parseFirestoreLeaderboardDoc(
  docId: string,
  data: Record<string, unknown>
): LeaderboardEntry {
  const countryCode =
    typeof data.countryCode === 'string' && data.countryCode.trim()
      ? data.countryCode.trim().slice(0, 4).toUpperCase()
      : 'BRA';
  const region =
    data.region === 'america_sul' ||
    data.region === 'europa' ||
    data.region === 'america_norte' ||
    data.region === 'asia_oceania'
      ? data.region
      : getRegionForCountryCode(countryCode);

  return {
    id: docId,
    uid: typeof data.uid === 'string' ? data.uid : docId,
    isSimulated: false,
    driverName:
      typeof data.driverName === 'string' && data.driverName.trim()
        ? data.driverName.trim().slice(0, 48)
        : 'Piloto',
    countryCode,
    nationality:
      typeof data.nationality === 'string' && data.nationality.trim()
        ? data.nationality.trim().slice(0, 40)
        : 'Brasil',
    region,
    teamName:
      typeof data.teamName === 'string' && data.teamName.trim()
        ? data.teamName.trim().slice(0, 60)
        : 'Equipe Independente',
    tier: normalizeTier(data.tier),
    carNumber:
      typeof data.carNumber === 'string' && data.carNumber.trim()
        ? data.carNumber.trim().slice(0, 4)
        : '21',
    rating: Number.isFinite(Number(data.rating))
      ? Math.round(Math.max(0, Math.min(100, Number(data.rating))) * 10) / 10
      : 42.0,
    seasonNumber: Math.max(1, Math.min(99, Math.round(Number(data.seasonNumber) || 1))),
    championships: Math.max(0, Math.min(99, Math.round(Number(data.championships) || 0))),
    wins: Math.max(0, Math.min(999, Math.round(Number(data.wins) || 0))),
    podiums: Math.max(0, Math.min(999, Math.round(Number(data.podiums) || 0))),
    poles: Math.max(0, Math.min(999, Math.round(Number(data.poles) || 0))),
    fastestLaps: Math.max(0, Math.min(999, Math.round(Number(data.fastestLaps) || 0))),
    potdAwards: Math.max(0, Math.min(999, Math.round(Number(data.potdAwards) || 0))),
    updatedAt: toIso(data.updatedAt),
  };
}

export function loadCachedRealLeaderboardEntries(): LeaderboardEntry[] {
  try {
    const raw = lsGet(LB_REAL_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? (parsed as LeaderboardEntry[]).map((e) => ({ ...e, isSimulated: false }))
      : [];
  } catch {
    return [];
  }
}

export async function syncOwnLeaderboardEntry(
  user: UserAccount | null,
  save: MyCareerSave | null
): Promise<LeaderboardEntry | null> {
  if (!save) return null;
  const userId = user?.id || GUEST_USER_ID;
  const entry = buildLeaderboardEntryFromCareer(
    save,
    userId,
    isGuestUser(user) ? undefined : userId
  );

  // Always cache own entry in localStorage as immediate fallback
  lsSet(`${LB_OWN_LOCAL_PREFIX}${userId}`, JSON.stringify(entry));

  // Convidado nunca lê nem grava na coleção "leaderboard" do Firestore
  if (!user || isGuestUser(user)) {
    return entry;
  }

  if (isBrowserOffline() || !auth.currentUser || auth.currentUser.uid !== user.id) {
    lsSet(`${LB_PENDING_SYNC_PREFIX}${user.id}`, '1');
    return entry;
  }

  const docPath = `leaderboard/${user.id}`;
  const docRef = doc(db, 'leaderboard', user.id);

  // Strict payload synchronized with firebase-blueprint.json & firestore.rules (NO email or PII)
  const firestorePayload = {
    uid: user.id,
    driverName: entry.driverName,
    countryCode: entry.countryCode,
    nationality: entry.nationality,
    region: entry.region,
    teamName: entry.teamName,
    tier: entry.tier,
    carNumber: entry.carNumber,
    rating: entry.rating,
    seasonNumber: entry.seasonNumber,
    championships: entry.championships,
    wins: entry.wins,
    podiums: entry.podiums,
    poles: entry.poles,
    fastestLaps: entry.fastestLaps,
    potdAwards: entry.potdAwards,
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(docRef, firestorePayload);
    lsSet(`${LB_PENDING_SYNC_PREFIX}${user.id}`, null);
    return entry;
  } catch (err) {
    if (isFirestorePermissionError(err)) {
      handleFirestoreError(err, OperationType.WRITE, docPath);
    }
    if (isFirestoreOfflineError(err)) {
      lsSet(`${LB_PENDING_SYNC_PREFIX}${user.id}`, '1');
      return entry;
    }
    lsSet(`${LB_PENDING_SYNC_PREFIX}${user.id}`, '1');
    return entry;
  }
}

export async function fetchLeaderboardEntries(
  user: UserAccount | null
): Promise<LeaderboardEntry[]> {
  // Convidado usa só os pilotos simulados
  if (!user || isGuestUser(user)) {
    return [];
  }

  if (isBrowserOffline() || !auth.currentUser || auth.currentUser.uid !== user.id) {
    return loadCachedRealLeaderboardEntries();
  }

  const colPath = 'leaderboard';
  try {
    const q = query(collection(db, colPath), orderBy('rating', 'desc'), limit(200));
    const snap = await getDocs(q);
    const list: LeaderboardEntry[] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data() as Record<string, unknown>;
      list.push(parseFirestoreLeaderboardDoc(docSnap.id, data));
    });
    lsSet(LB_REAL_CACHE_KEY, JSON.stringify(list));
    return list;
  } catch (err) {
    if (isFirestorePermissionError(err)) {
      handleFirestoreError(err, OperationType.LIST, colPath);
    }
    return loadCachedRealLeaderboardEntries();
  }
}

export async function flushPendingLeaderboardSync(
  user: UserAccount | null,
  save: MyCareerSave | null
): Promise<void> {
  if (!user || isGuestUser(user) || !save) return;
  if (isBrowserOffline() || !auth.currentUser || auth.currentUser.uid !== user.id) return;
  if (lsGet(`${LB_PENDING_SYNC_PREFIX}${user.id}`) !== '1') return;
  await syncOwnLeaderboardEntry(user, save);
}
