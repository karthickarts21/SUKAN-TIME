import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  ActionCodeSettings,
  User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  deleteField,
  collection,
  getDocs,
  query,
  limit,
  getDocFromServer,
  onSnapshot,
  Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  AdminStaffSummary,
  AdvanceLoanItem,
  AllMonthsData,
  CompanyHoliday,
  ExpenseClaimItem,
  MonthData,
  SalarySettings,
  StaffProfile,
} from '../types';
import { createEmptyTimeEntry, getAdvanceLoanRemaining, MONTHS } from '../utils/storage';

/**
 * Deep-cleans an object to ensure no `undefined` values are passed to Firestore.
 * Firestore crashes if any property (even deeply nested) has value `undefined`.
 */
export function cleanForFirestore<T>(data: T): T {
  if (data === null || data === undefined) return null as any;
  return JSON.parse(
    JSON.stringify(data, (_, value) => (value === undefined ? undefined : value))
  );
}

/**
 * Gets the active user ID for Firestore operations.
 * If user is authenticated, returns their UID.
 * If not authenticated, returns a persistent local user id so database saves always work.
 */
export function getActiveUserId(): string {
  if (auth.currentUser?.uid) {
    return auth.currentUser.uid;
  }
  const storageKey = 'brotime_active_user_uid';
  let uid = typeof window !== 'undefined' ? localStorage.getItem(storageKey) : null;
  if (!uid) {
    uid = 'user_default';
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(storageKey, uid);
      } catch {
        // ignore
      }
    }
  }
  return uid;
}

// Initialize Firebase App
const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();

// Initialize Auth
export const auth = getAuth(app);

// Initialize Firestore with specific database ID if provided
export const db = firebaseConfig.firestoreDatabaseId
  ? getFirestore(app, firebaseConfig.firestoreDatabaseId)
  : getFirestore(app);

/**
 * Validate connection to Firestore as mandated by Firebase architecture
 */
export async function testFirestoreConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Firestore offline: please check your network connection.');
    }
    return false;
  }
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export const ADMIN_EMAIL = 'karthickarts21@gmail.com';

export function isUserAdmin(user: User | null): boolean {
  if (!user?.email) return false;
  return user.email.trim().toLowerCase() === ADMIN_EMAIL;
}

/**
 * Checks whether the current user has an explicit trusted /admins/{uid} document.
 * Safe to call without triggering permission errors because users can always read their own marker doc.
 */
export async function checkAdminDocAccess(uid: string): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

/**
 * Canonical email key for detecting duplicate accounts (lowercases, trims,
 * and normalizes Gmail dot/plus aliases like a.b+1@gmail.com -> ab@gmail.com).
 */
export function normalizeEmailForMatch(email: string): string {
  const cleaned = (email || '').trim().toLowerCase();
  const atIdx = cleaned.indexOf('@');
  if (atIdx <= 0) return cleaned;
  const local = cleaned.slice(0, atIdx);
  const domain = cleaned.slice(atIdx + 1);
  if (domain === 'gmail.com' || domain === 'googlemail.com') {
    const withoutPlus = local.split('+')[0];
    const withoutDots = withoutPlus.replace(/\./g, '');
    return `${withoutDots}@gmail.com`;
  }
  return cleaned;
}

/**
 * Returns ActionCodeSettings pointing verification and password reset links back to SalaryBro.
 */
export function getAppActionCodeSettings(): ActionCodeSettings | undefined {
  if (typeof window === 'undefined' || !window.location?.origin) return undefined;
  return {
    url: window.location.origin,
    handleCodeInApp: false,
  };
}

function isContinueUriError(err: any): boolean {
  const code = String(err?.code || '');
  return (
    code === 'auth/unauthorized-continue-uri' ||
    code === 'auth/invalid-continue-uri' ||
    code === 'auth/missing-continue-uri'
  );
}

export async function sendVerificationToCurrentUser(user?: User | null): Promise<void> {
  const target = user || auth.currentUser;
  if (!target) {
    throw new Error('No signed-in user found.');
  }
  const settings = getAppActionCodeSettings();
  if (settings) {
    try {
      await sendEmailVerification(target, settings);
      return;
    } catch (err) {
      if (!isContinueUriError(err)) throw err;
    }
  }
  await sendEmailVerification(target);
}

export async function sendPasswordResetToEmail(email: string): Promise<void> {
  const cleaned = (email || '').trim().toLowerCase();
  if (!cleaned) {
    throw new Error('Please enter your email address.');
  }
  const settings = getAppActionCodeSettings();
  if (settings) {
    try {
      await sendPasswordResetEmail(auth, cleaned, settings);
      return;
    } catch (err) {
      if (!isContinueUriError(err)) throw err;
    }
  }
  await sendPasswordResetEmail(auth, cleaned);
}

/**
 * Sync user profile to Firestore (preserves existing role/staff metadata via merge)
 */
export async function syncUserProfile(user: User): Promise<void> {
  try {
    const userRef = doc(db, 'users', user.uid);
    const payload: Record<string, any> = {
      uid: user.uid,
      email: user.email || '',
      updatedAt: new Date().toISOString(),
    };
    if (user.displayName) {
      payload.displayName = user.displayName;
    }
    await setDoc(userRef, payload, { merge: true });
  } catch (err) {
    console.error('Error syncing user profile:', err);
  }
}

/**
 * Save user's Salary Settings to Firestore
 */
export async function saveUserSalarySettings(
  userId: string,
  settings: SalarySettings
): Promise<void> {
  try {
    const settingsRef = doc(db, 'users', userId, 'settings', 'salary');
    const payload = cleanForFirestore({
      userId,
      ...settings,
      updatedAt: new Date().toISOString(),
    });
    await setDoc(settingsRef, payload, { merge: true });
  } catch (err) {
    console.error('Error saving salary settings to Firestore:', err);
    throw err;
  }
}

/**
 * Get user's Salary Settings from Firestore
 */
export async function getUserSalarySettings(
  userId: string
): Promise<SalarySettings | null> {
  try {
    const settingsRef = doc(db, 'users', userId, 'settings', 'salary');
    const snap = await getDoc(settingsRef);
    if (snap.exists()) {
      const data = snap.data();
      return {
        basicSalary: data.basicSalary ?? 25000,
        dailyDutyHours: data.dailyDutyHours ?? '08:30',
        weeklyOff: data.weeklyOff ?? 'Sunday',
        overtimeMultiplier: data.overtimeMultiplier ?? 1,
        defaultPf: data.defaultPf ?? 1800,
        defaultEsi: data.defaultEsi ?? 500,
        defaultAdvance: data.defaultAdvance ?? 0,
        defaultOtherDeduction: data.defaultOtherDeduction ?? 0,
        bankTransferAmount: data.bankTransferAmount ?? 25000,
        bankTransferMode: data.bankTransferMode ?? 'basic',
        timeFormat: data.timeFormat === '24h' ? '24h' : '12h',
        isDarkMode: Boolean(data.isDarkMode),
        billRate: typeof data.billRate === 'number' ? data.billRate : 30,
        earlyStartCutoff: typeof data.earlyStartCutoff === 'string' ? data.earlyStartCutoff : '09:30',
        earlyEndCutoff: typeof data.earlyEndCutoff === 'string' ? data.earlyEndCutoff : '18:30',
        earlyBonusAmount: typeof data.earlyBonusAmount === 'number' ? data.earlyBonusAmount : 150,
        latePenaltyAmount: typeof data.latePenaltyAmount === 'number' ? data.latePenaltyAmount : 150,
        freeLeaveBonusDays: typeof data.freeLeaveBonusDays === 'number' ? data.freeLeaveBonusDays : 2,
      };
    }
    return null;
  } catch (err) {
    console.error('Error loading salary settings from Firestore:', err);
    return null;
  }
}

/**
 * Delete a specific day entry from Firestore map so it is permanently removed
 */
export async function deleteUserDayRecord(
  userId: string,
  monthName: string,
  dayNumber: number
): Promise<void> {
  try {
    const monthRef = doc(db, 'users', userId, 'months', monthName);
    await updateDoc(monthRef, {
      [`dailyEntries.${dayNumber}`]: deleteField(),
      [`dailyEntries.${String(dayNumber)}`]: deleteField(),
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.warn(`Note on deleteUserDayRecord in Firestore:`, err);
  }
}

/**
 * Save a single month's data to Firestore under /users/{userId}/months/{monthName}
 * Sanitizes all payload data deeply to remove undefined values so Firestore never rejects the write.
 */
export async function saveUserMonthData(
  userId: string,
  monthName: string,
  monthData: MonthData
): Promise<void> {
  try {
    const monthRef = doc(db, 'users', userId, 'months', monthName);

    // Compute effective bill count across top-level and salaryData
    const effectiveBillCount =
      typeof monthData.billCount === 'number'
        ? monthData.billCount
        : typeof monthData.salaryData?.billCount === 'number'
        ? monthData.salaryData.billCount
        : 0;

    const consolidatedSalaryData = {
      ...(monthData.salaryData || {}),
      billCount: effectiveBillCount,
      billIncentiveManual: effectiveBillCount * 30,
    };

    // Sanitize data before saving (deep remove all undefined fields)
    const rawPayload: Record<string, any> = {
      userId,
      monthName,
      date: monthData.date || '',
      sections: monthData.sections,
      dailyEntries: monthData.dailyEntries || {},
      dailyNotes: monthData.dailyNotes || {},
      manualHolidays: Array.isArray(monthData.manualHolidays) ? monthData.manualHolidays : [],
      manualLeaves: Array.isArray(monthData.manualLeaves) ? monthData.manualLeaves : [],
      manualHalfDays: Array.isArray(monthData.manualHalfDays) ? monthData.manualHalfDays : [],
      billCount: effectiveBillCount,
      salaryData: consolidatedSalaryData,
      updatedAt: new Date().toISOString(),
    };
    if (monthData.lastSavedAt) {
      rawPayload.lastSavedAt = monthData.lastSavedAt;
    }

    const payload = cleanForFirestore(rawPayload);

    // Overwrite the month doc completely so deleted daily entries or cleared data are truly removed
    await setDoc(monthRef, payload);

    // Also update /app_data/current_month as a live mirror
    setDoc(doc(db, 'app_data', 'current_month'), payload).catch(() => {});
  } catch (err) {
    console.error(`Error saving month ${monthName} to Firestore:`, err);
    throw err;
  }
}

/**
 * Save the entire application state (all months, daily logs, selected month, settings)
 * to Firestore under /app_data/overall and /users/{userId}/overview/state.
 */
export async function saveOverallAppData(
  userId: string,
  data: {
    selectedMonth: string;
    months: AllMonthsData;
    salarySettings?: SalarySettings;
  }
): Promise<void> {
  try {
    const rawPayload = {
      userId,
      selectedMonth: data.selectedMonth,
      months: data.months,
      salarySettings: data.salarySettings,
      updatedAt: new Date().toISOString(),
    };
    const payload = cleanForFirestore(rawPayload);

    await Promise.allSettled([
      setDoc(doc(db, 'app_data', 'overall'), payload),
      setDoc(doc(db, 'users', userId, 'overview', 'state'), payload),
    ]);
  } catch (err) {
    console.error('Error saving overall app data to Firestore:', err);
  }
}

/**
 * Load overall app state from Firestore
 */
export async function getOverallAppData(
  userId: string
): Promise<{
  selectedMonth?: string;
  months?: AllMonthsData;
  salarySettings?: SalarySettings;
} | null> {
  try {
    // 1. Try user overview
    const userOverviewSnap = await getDoc(doc(db, 'users', userId, 'overview', 'state'));
    if (userOverviewSnap.exists()) {
      return userOverviewSnap.data() as any;
    }

    // 2. Fallback to app_data/overall
    const globalSnap = await getDoc(doc(db, 'app_data', 'overall'));
    if (globalSnap.exists()) {
      return globalSnap.data() as any;
    }

    return null;
  } catch (err) {
    console.warn('Note loading overall app data from Firestore:', err);
    return null;
  }
}

/**
 * Load all months data for a user from Firestore
 * Reads the 12 monthly documents directly to avoid collection-wide query permissions issues.
 */
export async function getUserAllMonthsData(
  userId: string
): Promise<AllMonthsData | null> {
  try {
    const monthPromises = MONTHS.map(async (monthName) => {
      const monthRef = doc(db, 'users', userId, 'months', monthName);
      const snap = await getDoc(monthRef);
      if (snap.exists()) {
        const d = snap.data();
        const effectiveBillCount =
          typeof d.billCount === 'number'
            ? d.billCount
            : typeof d.salaryData?.billCount === 'number'
            ? d.salaryData.billCount
            : 0;
        return {
          monthName,
          data: {
            date: d.date,
            sections: d.sections,
            dailyEntries: d.dailyEntries || {},
            dailyNotes: d.dailyNotes || {},
            manualHolidays: Array.isArray(d.manualHolidays) ? d.manualHolidays : [],
            manualLeaves: Array.isArray(d.manualLeaves) ? d.manualLeaves : [],
            manualHalfDays: Array.isArray(d.manualHalfDays) ? d.manualHalfDays : [],
            billCount: effectiveBillCount,
            salaryData: {
              ...(d.salaryData || {}),
              billCount: effectiveBillCount,
              billIncentiveManual: effectiveBillCount * 30,
            },
            lastSavedAt: d.lastSavedAt,
          } as MonthData,
        };
      }
      return null;
    });

    const results = await Promise.all(monthPromises);
    const validMonths = results.filter(
      (r): r is { monthName: (typeof MONTHS)[number]; data: MonthData } => r !== null
    );

    if (validMonths.length === 0) {
      return null;
    }

    const result: AllMonthsData = {};
    validMonths.forEach(({ monthName, data }) => {
      result[monthName] = data;
    });

    return result;
  } catch (err) {
    console.error('Error loading all months data from Firestore:', err);
    return null;
  }
}

/**
 * Save all months data to Firestore (used when syncing local data upon login)
 */
export async function saveAllUserMonthsData(
  userId: string,
  monthsData: AllMonthsData
): Promise<void> {
  try {
    const promises = Object.entries(monthsData).map(([monthName, monthObj]) =>
      saveUserMonthData(userId, monthName, monthObj)
    );
    await Promise.all(promises);
  } catch (err) {
    console.error('Error saving all months data to Firestore:', err);
    throw err;
  }
}

/**
 * Subscribe in real-time to the user's salary settings.
 * Whenever salary settings are updated on any device, the onUpdate callback fires.
 */
export function subscribeToSalarySettings(
  userId: string,
  onUpdate: (settings: SalarySettings) => void,
  onError?: (err: any) => void
): Unsubscribe {
  const settingsRef = doc(db, 'users', userId, 'settings', 'salary');
  return onSnapshot(
    settingsRef,
    (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        const settings: SalarySettings = {
          basicSalary: data.basicSalary ?? 25000,
          dailyDutyHours: data.dailyDutyHours ?? '08:30',
          weeklyOff: data.weeklyOff ?? 'Sunday',
          overtimeMultiplier: data.overtimeMultiplier ?? 1,
          defaultPf: data.defaultPf ?? 1800,
          defaultEsi: data.defaultEsi ?? 500,
          defaultAdvance: data.defaultAdvance ?? 0,
          defaultOtherDeduction: data.defaultOtherDeduction ?? 0,
          bankTransferAmount: data.bankTransferAmount ?? 25000,
          bankTransferMode: data.bankTransferMode ?? 'basic',
          timeFormat: data.timeFormat === '24h' ? '24h' : '12h',
          isDarkMode: Boolean(data.isDarkMode),
          billRate: typeof data.billRate === 'number' ? data.billRate : 30,
          earlyStartCutoff: typeof data.earlyStartCutoff === 'string' ? data.earlyStartCutoff : '09:30',
          earlyEndCutoff: typeof data.earlyEndCutoff === 'string' ? data.earlyEndCutoff : '18:30',
          earlyBonusAmount: typeof data.earlyBonusAmount === 'number' ? data.earlyBonusAmount : 150,
          latePenaltyAmount: typeof data.latePenaltyAmount === 'number' ? data.latePenaltyAmount : 150,
          freeLeaveBonusDays: typeof data.freeLeaveBonusDays === 'number' ? data.freeLeaveBonusDays : 2,
        };
        onUpdate(settings);
      }
    },
    (err) => {
      console.error('Real-time salary settings subscription error:', err);
      if (onError) onError(err);
    }
  );
}

/**
 * Subscribe in real-time to a specific month's data.
 * Whenever that month is updated on any device, the onUpdate callback fires.
 */
export function subscribeToMonthData(
  userId: string,
  monthName: string,
  onUpdate: (monthName: string, data: MonthData, updatedAt?: string) => void,
  onError?: (err: any) => void
): Unsubscribe {
  const monthRef = doc(db, 'users', userId, 'months', monthName);
  return onSnapshot(
    monthRef,
    (snap) => {
      if (snap.exists()) {
        const d = snap.data();
        const effectiveBillCount =
          typeof d.billCount === 'number'
            ? d.billCount
            : typeof d.salaryData?.billCount === 'number'
            ? d.salaryData.billCount
            : 0;
        const data: MonthData = {
          date: d.date,
          sections: d.sections,
          dailyEntries: d.dailyEntries || {},
          dailyNotes: d.dailyNotes || {},
          manualHolidays: Array.isArray(d.manualHolidays) ? d.manualHolidays : [],
          manualLeaves: Array.isArray(d.manualLeaves) ? d.manualLeaves : [],
          manualHalfDays: Array.isArray(d.manualHalfDays) ? d.manualHalfDays : [],
          billCount: effectiveBillCount,
          salaryData: {
            ...(d.salaryData || {}),
            billCount: effectiveBillCount,
            billIncentiveManual: effectiveBillCount * 30,
          },
          lastSavedAt: d.lastSavedAt,
        };
        onUpdate(monthName, data, d.updatedAt);
      }
    },
    (err) => {
      console.error(`Real-time month subscription error for ${monthName}:`, err);
      if (onError) onError(err);
    }
  );
}

/**
 * Subscribe in real-time to all 12 months for the authenticated user.
 * Each month document is individually monitored for changes without collection-wide queries.
 */
export function subscribeToAllMonths(
  userId: string,
  onUpdate: (monthName: string, data: MonthData, updatedAt?: string) => void,
  onError?: (err: any) => void
): Unsubscribe {
  const unsubscribers = MONTHS.map((month) =>
    subscribeToMonthData(userId, month, onUpdate, onError)
  );

  return () => {
    unsubscribers.forEach((unsub) => unsub());
  };
}

/**
 * Save user's Advance & Loan tracker items to Firestore under /users/{userId}/settings/advances_loans
 */
export async function saveUserAdvanceLoans(
  userId: string,
  items: AdvanceLoanItem[]
): Promise<void> {
  try {
    const docRef = doc(db, 'users', userId, 'settings', 'advances_loans');
    const payload = cleanForFirestore({
      userId,
      items: Array.isArray(items) ? items : [],
      updatedAt: new Date().toISOString(),
    });
    await setDoc(docRef, payload);
  } catch (err) {
    console.error('Error saving advances & loans to Firestore:', err);
    throw err;
  }
}

/**
 * Load user's Advance & Loan tracker items from Firestore
 */
export async function getUserAdvanceLoans(
  userId: string
): Promise<AdvanceLoanItem[] | null> {
  try {
    const docRef = doc(db, 'users', userId, 'settings', 'advances_loans');
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      const data = snap.data();
      if (Array.isArray(data.items)) {
        return data.items as AdvanceLoanItem[];
      }
      return [];
    }
    return null;
  } catch (err) {
    console.error('Error loading advances & loans from Firestore:', err);
    return null;
  }
}

/**
 * Subscribe in real-time to the user's Advance & Loan tracker items
 */
export function subscribeToAdvanceLoans(
  userId: string,
  onUpdate: (items: AdvanceLoanItem[]) => void,
  onError?: (err: any) => void
): Unsubscribe {
  const docRef = doc(db, 'users', userId, 'settings', 'advances_loans');
  return onSnapshot(
    docRef,
    (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        if (Array.isArray(data.items)) {
          onUpdate(data.items as AdvanceLoanItem[]);
        }
      }
    },
    (err) => {
      console.error('Real-time advances & loans subscription error:', err);
      if (onError) onError(err);
    }
  );
}

/**
 * Save user's Expense & Petrol Claim items to Firestore under /users/{userId}/settings/expenses_claims
 */
export async function saveUserExpenseClaims(
  userId: string,
  items: ExpenseClaimItem[]
): Promise<void> {
  try {
    const docRef = doc(db, 'users', userId, 'settings', 'expenses_claims');
    const payload = cleanForFirestore({
      userId,
      items: Array.isArray(items) ? items : [],
      updatedAt: new Date().toISOString(),
    });
    await setDoc(docRef, payload);
  } catch (err) {
    console.error('Error saving expense claims to Firestore:', err);
    throw err;
  }
}

/**
 * Load user's Expense & Petrol Claim items from Firestore
 */
export async function getUserExpenseClaims(
  userId: string
): Promise<ExpenseClaimItem[] | null> {
  try {
    const docRef = doc(db, 'users', userId, 'settings', 'expenses_claims');
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      const data = snap.data();
      if (Array.isArray(data.items)) {
        return data.items as ExpenseClaimItem[];
      }
      return [];
    }
    return null;
  } catch (err) {
    console.error('Error loading expense claims from Firestore:', err);
    return null;
  }
}

/**
 * Subscribe in real-time to the user's Expense & Petrol Claim items
 */
export function subscribeToExpenseClaims(
  userId: string,
  onUpdate: (items: ExpenseClaimItem[]) => void,
  onError?: (err: any) => void
): Unsubscribe {
  const docRef = doc(db, 'users', userId, 'settings', 'expenses_claims');
  return onSnapshot(
    docRef,
    (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        if (Array.isArray(data.items)) {
          onUpdate(data.items as ExpenseClaimItem[]);
        }
      }
    },
    (err) => {
      console.error('Real-time expense claims subscription error:', err);
      if (onError) onError(err);
    }
  );
}

// ============================================================================
// ADMIN DASHBOARD DATA HELPERS (Read-only on staff logs; zero data deletion)
// ============================================================================

const DEFAULT_ADMIN_SALARY_SETTINGS: SalarySettings = {
  basicSalary: 25000,
  dailyDutyHours: '08:30',
  weeklyOff: 'Sunday',
  overtimeMultiplier: 1,
  defaultPf: 1800,
  defaultEsi: 500,
  defaultAdvance: 0,
  defaultOtherDeduction: 0,
  bankTransferAmount: 25000,
  bankTransferMode: 'basic',
  timeFormat: '12h',
  isDarkMode: false,
  billRate: 30,
  earlyStartCutoff: '09:30',
  earlyEndCutoff: '18:30',
  earlyBonusAmount: 150,
  latePenaltyAmount: 150,
  freeLeaveBonusDays: 2,
};

function createFallbackMonthData(): MonthData {
  return {
    date: new Date().toISOString().split('T')[0],
    sections: [
      createEmptyTimeEntry(0),
      createEmptyTimeEntry(1),
      createEmptyTimeEntry(2),
      createEmptyTimeEntry(3),
    ],
    dailyEntries: {},
    dailyNotes: {},
    manualHolidays: [],
    manualLeaves: [],
    manualHalfDays: [],
    billCount: 0,
    salaryData: {},
  };
}

function normalizeMonthDoc(d: Record<string, any>): MonthData {
  const effectiveBillCount =
    typeof d.billCount === 'number'
      ? d.billCount
      : typeof d.salaryData?.billCount === 'number'
      ? d.salaryData.billCount
      : 0;
  return {
    date: d.date || new Date().toISOString().split('T')[0],
    sections: Array.isArray(d.sections) && d.sections.length === 4
      ? (d.sections as MonthData['sections'])
      : createFallbackMonthData().sections,
    dailyEntries: d.dailyEntries || {},
    dailyNotes: d.dailyNotes || {},
    manualHolidays: Array.isArray(d.manualHolidays) ? d.manualHolidays : [],
    manualLeaves: Array.isArray(d.manualLeaves) ? d.manualLeaves : [],
    manualHalfDays: Array.isArray(d.manualHalfDays) ? d.manualHalfDays : [],
    billCount: effectiveBillCount,
    salaryData: {
      ...(d.salaryData || {}),
      billCount: effectiveBillCount,
      billIncentiveManual:
        typeof d.salaryData?.billIncentiveManual === 'number'
          ? d.salaryData.billIncentiveManual
          : effectiveBillCount * 30,
    },
    lastSavedAt: d.lastSavedAt,
  };
}

/**
 * Fetches all staff profiles and their selected-month payroll summary for the Admin Dashboard.
 * Uses bounded query (limit 200) and Promise.allSettled so one missing subcollection never fails the view.
 */
export async function fetchAllStaffSummaries(
  selectedMonth: string
): Promise<AdminStaffSummary[]> {
  let usersSnap;
  try {
    const usersQuery = query(collection(db, 'users'), limit(200));
    usersSnap = await getDocs(usersQuery);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users');
  }

  const summaries = await Promise.all(
    usersSnap.docs.map(async (userDoc): Promise<AdminStaffSummary> => {
      const data = userDoc.data();
      const uid = userDoc.id;
      const profile: StaffProfile = {
        uid,
        email: typeof data.email === 'string' ? data.email : '',
        displayName: typeof data.displayName === 'string' ? data.displayName : undefined,
        phone: typeof data.phone === 'string' ? data.phone : undefined,
        department: typeof data.department === 'string' ? data.department : undefined,
        designation: typeof data.designation === 'string' ? data.designation : undefined,
        role: data.role === 'admin' ? 'admin' : 'staff',
        isActive: data.isActive !== false,
        mergedIntoUid: typeof data.mergedIntoUid === 'string' ? data.mergedIntoUid : undefined,
        createdAt: typeof data.createdAt === 'string' ? data.createdAt : undefined,
        updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : undefined,
      };

      const [settingsRes, monthRes, loansRes, expensesRes] = await Promise.allSettled([
        getUserSalarySettings(uid),
        getDoc(doc(db, 'users', uid, 'months', selectedMonth)),
        getUserAdvanceLoans(uid),
        getUserExpenseClaims(uid),
      ]);

      const settings =
        settingsRes.status === 'fulfilled' && settingsRes.value
          ? settingsRes.value
          : { ...DEFAULT_ADMIN_SALARY_SETTINGS };

      let monthData = createFallbackMonthData();
      let hasMonthData = false;
      if (monthRes.status === 'fulfilled' && monthRes.value.exists()) {
        monthData = normalizeMonthDoc(monthRes.value.data());
        hasMonthData = Object.keys(monthData.dailyEntries || {}).length > 0 || (monthData.billCount || 0) > 0;
      }

      const loans =
        loansRes.status === 'fulfilled' && Array.isArray(loansRes.value)
          ? loansRes.value
          : [];
      const pendingLoanDue = loans.reduce((sum, item) => sum + getAdvanceLoanRemaining(item), 0);

      const expenses =
        expensesRes.status === 'fulfilled' && Array.isArray(expensesRes.value)
          ? expensesRes.value
          : [];
      const unclaimedExpenses = expenses
        .filter((e) => e.monthName === selectedMonth && !e.isClaimed)
        .reduce((sum, e) => sum + (e.amount || 0), 0);

      return {
        profile,
        settings,
        monthData,
        pendingLoanDue,
        unclaimedExpenses,
        hasMonthData,
      };
    })
  );

  return summaries.sort((a, b) => {
    const nameA = (a.profile.displayName || a.profile.email || a.profile.uid).toLowerCase();
    const nameB = (b.profile.displayName || b.profile.email || b.profile.uid).toLowerCase();
    return nameA.localeCompare(nameB);
  });
}

/**
 * Fetches all 12 months + settings + trackers for a single staff member (read-only drilldown).
 */
export async function fetchStaffFullDetail(uid: string): Promise<{
  settings: SalarySettings;
  months: AllMonthsData;
  loans: AdvanceLoanItem[];
  expenses: ExpenseClaimItem[];
}> {
  const [settingsRes, monthsRes, loansRes, expensesRes] = await Promise.allSettled([
    getUserSalarySettings(uid),
    getUserAllMonthsData(uid),
    getUserAdvanceLoans(uid),
    getUserExpenseClaims(uid),
  ]);

  return {
    settings:
      settingsRes.status === 'fulfilled' && settingsRes.value
        ? settingsRes.value
        : { ...DEFAULT_ADMIN_SALARY_SETTINGS },
    months:
      monthsRes.status === 'fulfilled' && monthsRes.value
        ? monthsRes.value
        : {},
    loans:
      loansRes.status === 'fulfilled' && Array.isArray(loansRes.value)
        ? loansRes.value
        : [],
    expenses:
      expensesRes.status === 'fulfilled' && Array.isArray(expensesRes.value)
        ? expensesRes.value
        : [],
  };
}

/**
 * Admin updates a staff member's directory profile metadata without overwriting uid/email/history.
 */
export async function updateStaffProfileByAdmin(
  uid: string,
  patch: {
    displayName?: string;
    phone?: string;
    department?: string;
    designation?: string;
    isActive?: boolean;
  }
): Promise<void> {
  const userRef = doc(db, 'users', uid);
  const payload = cleanForFirestore({
    displayName: (patch.displayName || '').trim().slice(0, 120),
    phone: (patch.phone || '').trim().slice(0, 40),
    department: (patch.department || '').trim().slice(0, 80),
    designation: (patch.designation || '').trim().slice(0, 80),
    isActive: patch.isActive !== false,
    updatedAt: new Date().toISOString(),
  });
  await updateDoc(userRef, payload);
}

export interface MergeDuplicateAccountsResult {
  monthsMerged: number;
  daysAdded: number;
  loansAdded: number;
  expensesAdded: number;
}

/**
 * Safely merges all Firestore data from a duplicate secondary account into the primary account
 * with ZERO data deletion:
 * - Months: Primary keeps existing day records; all non-conflicting days from secondary are copied in.
 *   Holiday/Leave/Half-day arrays are unioned. Notes and salary data are preserved.
 * - Settings: Primary configured values win; zero/empty fields are filled from secondary.
 * - Loans & Expenses: Unique records are unioned by id.
 * - Secondary profile is marked isActive: false + mergedIntoUid (all historical docs remain intact).
 */
export async function mergeDuplicateStaffAccounts(
  primaryUid: string,
  secondaryUid: string
): Promise<MergeDuplicateAccountsResult> {
  if (!primaryUid || !secondaryUid || primaryUid === secondaryUid) {
    throw new Error('Select two different accounts to merge.');
  }

  const [primaryDetail, secondaryDetail, primaryProfSnap, secondaryProfSnap] = await Promise.all([
    fetchStaffFullDetail(primaryUid),
    fetchStaffFullDetail(secondaryUid),
    getDoc(doc(db, 'users', primaryUid)),
    getDoc(doc(db, 'users', secondaryUid)),
  ]);

  let monthsMerged = 0;
  let daysAdded = 0;

  // 1. Merge all months non-destructively
  const monthNames = new Set([
    ...Object.keys(primaryDetail.months || {}),
    ...Object.keys(secondaryDetail.months || {}),
  ]);

  for (const monthName of monthNames) {
    const pMonth = primaryDetail.months[monthName];
    const sMonth = secondaryDetail.months[monthName];
    if (!sMonth) continue;

    const pEntries = { ...(pMonth?.dailyEntries || {}) };
    const sEntries = sMonth.dailyEntries || {};
    let monthHadNewData = !pMonth;

    for (const [dayKey, sRecord] of Object.entries(sEntries)) {
      const pRecord = (pEntries as Record<string, any>)[dayKey];
      const pHasTimes = Boolean(
        pRecord?.sections?.some(
          (sec: any) =>
            (typeof sec?.startTime === 'string' && sec.startTime.trim() !== '') ||
            (typeof sec?.endTime === 'string' && sec.endTime.trim() !== '')
        )
      );
      if (!pRecord || !pHasTimes) {
        (pEntries as Record<string, any>)[dayKey] = sRecord;
        daysAdded += 1;
        monthHadNewData = true;
      }
    }

    const unionNumbers = (a?: number[], b?: number[]) =>
      Array.from(new Set([...(a || []), ...(b || [])])).sort((x, y) => x - y);

    const mergedNotes: Record<number, string> = { ...(sMonth.dailyNotes || {}), ...(pMonth?.dailyNotes || {}) };
    const mergedHolidays = unionNumbers(pMonth?.manualHolidays, sMonth.manualHolidays);
    const mergedLeaves = unionNumbers(pMonth?.manualLeaves, sMonth.manualLeaves);
    const mergedHalfDays = unionNumbers(pMonth?.manualHalfDays, sMonth.manualHalfDays);
    const mergedBillCount = Math.max(pMonth?.billCount || 0, sMonth.billCount || 0);
    const mergedSalaryData = {
      ...(sMonth.salaryData || {}),
      ...(pMonth?.salaryData || {}),
    };

    const mergedMonth: MonthData = {
      date: pMonth?.date || sMonth.date,
      sections: pMonth?.sections || sMonth.sections,
      dailyEntries: pEntries,
      dailyNotes: mergedNotes,
      manualHolidays: mergedHolidays,
      manualLeaves: mergedLeaves,
      manualHalfDays: mergedHalfDays,
      billCount: mergedBillCount,
      salaryData: mergedSalaryData,
      lastSavedAt: pMonth?.lastSavedAt || sMonth.lastSavedAt || new Date().toISOString(),
    };

    if (monthHadNewData || mergedHolidays.length > 0 || mergedLeaves.length > 0 || mergedBillCount > 0) {
      await saveUserMonthData(primaryUid, monthName, mergedMonth);
      monthsMerged += 1;
    }
  }

  // 2. Merge Salary Settings (keep primary configured values, fill missing/zero from secondary)
  const pSet = primaryDetail.settings;
  const sSet = secondaryDetail.settings;
  const mergedSettings: SalarySettings = {
    ...sSet,
    ...pSet,
    basicSalary: pSet.basicSalary > 0 ? pSet.basicSalary : sSet.basicSalary,
    defaultPf: pSet.defaultPf > 0 ? pSet.defaultPf : sSet.defaultPf,
    defaultEsi: pSet.defaultEsi > 0 ? pSet.defaultEsi : sSet.defaultEsi,
    defaultAdvance: pSet.defaultAdvance > 0 ? pSet.defaultAdvance : sSet.defaultAdvance,
    bankTransferAmount:
      (pSet.bankTransferAmount || 0) > 0 ? pSet.bankTransferAmount : sSet.bankTransferAmount,
  };
  await saveUserSalarySettings(primaryUid, mergedSettings);

  // 3. Union Advance & Loan items by id
  const loanMap = new Map<string, AdvanceLoanItem>();
  for (const item of primaryDetail.loans || []) {
    if (item?.id) loanMap.set(item.id, item);
  }
  let loansAdded = 0;
  for (const item of secondaryDetail.loans || []) {
    if (item?.id && !loanMap.has(item.id)) {
      loanMap.set(item.id, item);
      loansAdded += 1;
    }
  }
  if (loansAdded > 0) {
    await saveUserAdvanceLoans(primaryUid, Array.from(loanMap.values()));
  }

  // 4. Union Expense Claim items by id
  const expenseMap = new Map<string, ExpenseClaimItem>();
  for (const item of primaryDetail.expenses || []) {
    if (item?.id) expenseMap.set(item.id, item);
  }
  let expensesAdded = 0;
  for (const item of secondaryDetail.expenses || []) {
    if (item?.id && !expenseMap.has(item.id)) {
      expenseMap.set(item.id, item);
      expensesAdded += 1;
    }
  }
  if (expensesAdded > 0) {
    await saveUserExpenseClaims(primaryUid, Array.from(expenseMap.values()));
  }

  // 5. Fill missing metadata on primary profile & mark secondary as merged (never delete!)
  const pData = primaryProfSnap.exists() ? primaryProfSnap.data() : {};
  const sData = secondaryProfSnap.exists() ? secondaryProfSnap.data() : {};
  const nowIso = new Date().toISOString();

  await updateDoc(
    doc(db, 'users', primaryUid),
    cleanForFirestore({
      displayName: pData.displayName || sData.displayName || '',
      phone: pData.phone || sData.phone || '',
      department: pData.department || sData.department || '',
      designation: pData.designation || sData.designation || '',
      isActive: true,
      updatedAt: nowIso,
    })
  );

  await updateDoc(
    doc(db, 'users', secondaryUid),
    cleanForFirestore({
      isActive: false,
      mergedIntoUid: primaryUid,
      updatedAt: nowIso,
    })
  );

  return {
    monthsMerged,
    daysAdded,
    loansAdded,
    expensesAdded,
  };
}

// ============================================================================
// GLOBAL COMPANY HOLIDAYS (Readable by all; strictly Admin create/update/delete)
// ============================================================================

export function subscribeToCompanyHolidays(
  onUpdate: (holidays: CompanyHoliday[]) => void,
  onError?: (err: any) => void
): Unsubscribe {
  const q = query(collection(db, 'holidays'), limit(250));
  return onSnapshot(
    q,
    (snap) => {
      const list: CompanyHoliday[] = snap.docs
        .map((d) => {
          const data = d.data();
          const dateStr = typeof data.date === 'string' ? data.date : d.id;
          const nameStr = typeof data.name === 'string' ? data.name.trim() : '';
          if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr) || !nameStr) return null;
          return {
            date: dateStr,
            name: nameStr.slice(0, 80),
            updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : undefined,
          } as CompanyHoliday;
        })
        .filter((h): h is CompanyHoliday => h !== null)
        .sort((a, b) => a.date.localeCompare(b.date));
      onUpdate(list);
    },
    (err) => {
      console.error('Company holidays subscription error:', err);
      if (onError) onError(err);
    }
  );
}

export async function fetchCompanyHolidays(): Promise<CompanyHoliday[]> {
  const q = query(collection(db, 'holidays'), limit(250));
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => {
      const data = d.data();
      const dateStr = typeof data.date === 'string' ? data.date : d.id;
      const nameStr = typeof data.name === 'string' ? data.name.trim() : '';
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr) || !nameStr) return null;
      return {
        date: dateStr,
        name: nameStr.slice(0, 80),
        updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : undefined,
      } as CompanyHoliday;
    })
    .filter((h): h is CompanyHoliday => h !== null)
    .sort((a, b) => a.date.localeCompare(b.date));
}

export async function saveCompanyHoliday(holiday: {
  date: string;
  name: string;
}): Promise<void> {
  const dateKey = (holiday.date || '').trim();
  const cleanName = (holiday.name || '').trim().slice(0, 80);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
    throw new Error('Please select a valid date.');
  }
  if (!cleanName) {
    throw new Error('Please enter a holiday name.');
  }
  const payload = cleanForFirestore({
    date: dateKey,
    name: cleanName,
    updatedAt: new Date().toISOString(),
  });
  await setDoc(doc(db, 'holidays', dateKey), payload);
}

export async function deleteCompanyHoliday(dateKey: string): Promise<void> {
  const cleaned = (dateKey || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cleaned)) {
    throw new Error('Invalid holiday date.');
  }
  await deleteDoc(doc(db, 'holidays', cleaned));
}

/**
 * Propagates an Admin holiday add/update/delete straight into every staff member's
 * /users/{uid}/months/{MONTH_NAME} document in Firestore (zero data loss; preserves all time logs).
 */
export async function syncCompanyHolidayToAllStaff(
  dateKey: string,
  isAdded: boolean
): Promise<{ updated: number; failed: number }> {
  const cleaned = (dateKey || '').trim();
  const match = cleaned.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return { updated: 0, failed: 0 };
  const monthIdx0 = parseInt(match[2], 10) - 1;
  const dayNum = parseInt(match[3], 10);
  const monthName = MONTHS[monthIdx0];
  if (!monthName || dayNum < 1 || dayNum > 31) return { updated: 0, failed: 0 };

  const usersSnap = await getDocs(query(collection(db, 'users'), limit(200)));
  const nowIso = new Date().toISOString();
  let updated = 0;
  let failed = 0;

  const results = await Promise.allSettled(
    usersSnap.docs.map(async (userDoc) => {
      const uid = userDoc.id;
      const monthRef = doc(db, 'users', uid, 'months', monthName);
      const monthSnap = await getDoc(monthRef);
      if (!monthSnap.exists()) return;

      const d = monthSnap.data();
      const existingHolidays: number[] = Array.isArray(d.manualHolidays) ? [...d.manualHolidays] : [];
      const existingLeaves: number[] = Array.isArray(d.manualLeaves) ? [...d.manualLeaves] : [];
      const existingHalfDays: number[] = Array.isArray(d.manualHalfDays) ? [...d.manualHalfDays] : [];
      const existingEntries: Record<string, any> = d.dailyEntries ? { ...d.dailyEntries } : {};

      let nextHolidays: number[];
      let nextLeaves = existingLeaves;
      let nextHalfDays = existingHalfDays;

      if (isAdded) {
        nextHolidays = Array.from(new Set([...existingHolidays, dayNum])).sort((a, b) => a - b);
        nextLeaves = existingLeaves.filter((n) => n !== dayNum);
        nextHalfDays = existingHalfDays.filter((n) => n !== dayNum);
        const rec = existingEntries[dayNum] || existingEntries[String(dayNum)];
        if (rec) {
          existingEntries[dayNum] = {
            ...rec,
            isHoliday: true,
            isLeave: false,
            isHalfDay: false,
          };
        }
      } else {
        nextHolidays = existingHolidays.filter((n) => n !== dayNum);
        const rec = existingEntries[dayNum] || existingEntries[String(dayNum)];
        if (rec) {
          existingEntries[dayNum] = {
            ...rec,
            isHoliday: false,
          };
        }
      }

      await updateDoc(
        monthRef,
        cleanForFirestore({
          userId: uid,
          manualHolidays: nextHolidays,
          manualLeaves: nextLeaves,
          manualHalfDays: nextHalfDays,
          dailyEntries: existingEntries,
          updatedAt: nowIso,
        })
      );
      updated += 1;
    })
  );

  for (const r of results) {
    if (r.status === 'rejected') {
      failed += 1;
      console.error('Failed to sync holiday to a staff month doc:', r.reason);
    }
  }

  return { updated, failed };
}

/**
 * Replaces every staff member's manualHolidays strictly with the global Admin holidays list
 * for targetYear (or each month doc's own year if omitted), never mixing two years together.
 */
export async function syncAllCompanyHolidaysToAllStaff(
  holidays: CompanyHoliday[],
  targetYear?: number
): Promise<{ staffUpdated: number; monthsUpdated: number; failed: number }> {
  const usersSnap = await getDocs(query(collection(db, 'users'), limit(200)));
  const nowIso = new Date().toISOString();

  // Group holiday day numbers by `${year}-${MONTH_NAME}`
  const holidaysByYearMonth = new Map<string, Set<number>>();
  for (const h of holidays || []) {
    const match = (h?.date || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!match) continue;
    const yr = parseInt(match[1], 10);
    const mName = MONTHS[parseInt(match[2], 10) - 1];
    const dayNum = parseInt(match[3], 10);
    if (!mName || dayNum < 1 || dayNum > 31) continue;
    const key = `${yr}-${mName}`;
    const set = holidaysByYearMonth.get(key) || new Set<number>();
    set.add(dayNum);
    holidaysByYearMonth.set(key, set);
  }

  let staffUpdated = 0;
  let monthsUpdated = 0;
  let failed = 0;

  const results = await Promise.allSettled(
    usersSnap.docs.map(async (userDoc) => {
      const uid = userDoc.id;
      let touchedThisStaff = false;

      for (const monthName of MONTHS) {
        const monthRef = doc(db, 'users', uid, 'months', monthName);
        const monthSnap = await getDoc(monthRef);
        if (!monthSnap.exists()) continue;

        const d = monthSnap.data();
        const docYear =
          typeof d.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d.date)
            ? parseInt(d.date.slice(0, 4), 10)
            : targetYear || new Date().getFullYear();
        const lookupYear = typeof targetYear === 'number' && !isNaN(targetYear) ? targetYear : docYear;

        const targetDays = Array.from(holidaysByYearMonth.get(`${lookupYear}-${monthName}`) || []).sort(
          (a, b) => a - b
        );
        const targetSet = new Set(targetDays);
        const existingHolidays: number[] = Array.isArray(d.manualHolidays) ? d.manualHolidays : [];
        const existingLeaves: number[] = Array.isArray(d.manualLeaves) ? d.manualLeaves : [];
        const existingHalfDays: number[] = Array.isArray(d.manualHalfDays) ? d.manualHalfDays : [];
        const existingEntries: Record<string, any> = d.dailyEntries ? { ...d.dailyEntries } : {};

        const nextLeaves = existingLeaves.filter((n) => !targetSet.has(n));
        const nextHalfDays = existingHalfDays.filter((n) => !targetSet.has(n));
        let entriesChanged = false;

        for (const dayNum of targetDays) {
          const rec = existingEntries[dayNum] || existingEntries[String(dayNum)];
          if (rec && (!rec.isHoliday || rec.isLeave || rec.isHalfDay)) {
            existingEntries[dayNum] = {
              ...rec,
              isHoliday: true,
              isLeave: false,
              isHalfDay: false,
            };
            entriesChanged = true;
          }
        }
        for (const [k, rec] of Object.entries(existingEntries)) {
          const dayNum = parseInt(k, 10);
          if (rec && rec.isHoliday && !targetSet.has(dayNum)) {
            existingEntries[dayNum] = {
              ...rec,
              isHoliday: false,
            };
            entriesChanged = true;
          }
        }

        const sameHol = JSON.stringify(existingHolidays) === JSON.stringify(targetDays);
        const sameLeave = JSON.stringify(existingLeaves) === JSON.stringify(nextLeaves);
        const sameHalf = JSON.stringify(existingHalfDays) === JSON.stringify(nextHalfDays);
        if (sameHol && sameLeave && sameHalf && !entriesChanged) continue;

        await updateDoc(
          monthRef,
          cleanForFirestore({
            userId: uid,
            manualHolidays: targetDays,
            manualLeaves: nextLeaves,
            manualHalfDays: nextHalfDays,
            dailyEntries: existingEntries,
            updatedAt: nowIso,
          })
        );
        monthsUpdated += 1;
        touchedThisStaff = true;
      }

      if (touchedThisStaff) staffUpdated += 1;
    })
  );

  for (const r of results) {
    if (r.status === 'rejected') {
      failed += 1;
      console.error('Failed to bulk-sync holidays for a staff user:', r.reason);
    }
  }

  return { staffUpdated, monthsUpdated, failed };
}


