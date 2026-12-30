import React, { useEffect, useState } from 'react';
import { User, onAuthStateChanged, signOut } from 'firebase/auth';
import {
  auth,
  testFirestoreConnection,
  getUserSalarySettings,
  saveUserSalarySettings,
  getUserAllMonthsData,
  saveUserMonthData,
  saveAllUserMonthsData,
  deleteUserDayRecord,
  subscribeToSalarySettings,
  subscribeToAllMonths,
  getUserAdvanceLoans,
  saveUserAdvanceLoans,
  subscribeToAdvanceLoans,
  getUserExpenseClaims,
  saveUserExpenseClaims,
  subscribeToExpenseClaims,
  isUserAdmin,
  syncUserProfile,
} from './services/firebase';
import { AdminDashboard } from './components/AdminDashboard';
import { AdvanceLoanTracker } from './components/AdvanceLoanTracker';
import { AuthModal } from './components/AuthModal';
import { ConfirmationModal } from './components/ConfirmationModal';
import { DateSelector } from './components/DateSelector';
import { DayRecordsTable } from './components/DayRecordsTable';
import { ExpenseNotesTracker } from './components/ExpenseNotesTracker';
import { Header } from './components/Header';
import { HomeDashboard } from './components/HomeDashboard';
import { MenuDrawer } from './components/MenuDrawer';
import { MonthlySalarySection } from './components/MonthlySalarySection';
import { ProfileView } from './components/ProfileView';
import { SalarySettingsModal } from './components/SalarySettingsModal';
import { SalarySlipModal } from './components/SalarySlipModal';
import { SalaryTargetPlanner } from './components/SalaryTargetPlanner';
import { SavedSuccessAnimation } from './components/SavedSuccessAnimation';
import { TimeSection } from './components/TimeSection';
import { TotalSection } from './components/TotalSection';
import { YearlyComparisonView } from './components/YearlyComparisonView';
import { MobileBottomNav, MobileTab } from './components/MobileBottomNav';
import { AdvanceLoanItem, AllMonthsData, DayRecord, ExpenseClaimItem, MonthData, MonthSalaryData, SalarySettings, TimeEntry } from './types';
import {
  buildFullBackupPayload,
  clearCurrentMonthData,
  createDefaultMonthData,
  createEmptyTimeEntry,
  createInitialStorage,
  getCurrentMonthName,
  getLocalTodayDateString,
  loadAdvanceLoans,
  loadExpenseClaims,
  loadStorage,
  MONTHS,
  parseFullBackupPayload,
  saveAdvanceLoans,
  saveExpenseClaims,
  saveStorage,
} from './utils/storage';
import {
  calculateBillIncentive,
  calculateEarlyIncentive,
  calculateTotalDuration,
  findActiveOpenSessionIndex,
  findNextEmptySessionIndex,
  formatSignedOtMinutes,
  getCurrent12HourTime,
  EarlyIncentiveResult,
} from './utils/timeCalculator';
import {
  DEFAULT_SALARY_SETTINGS,
  getBillRate,
  getEarlyIncentiveOptions,
  loadSalarySettings,
  parseDutyHoursToMinutes,
  saveSalarySettings,
} from './utils/salaryCalculator';
import { getYearFromDate, isPastOrToday, isSunday } from './utils/dateUtils';
import {
  DailyReminderConfig,
  formatReminderTime12h,
  getBrowserNotificationPermission,
  loadReminderConfig,
  playSoftReminderChime,
  requestBrowserNotificationPermission,
  saveReminderConfig,
  stopReminderSound,
  triggerBrowserTimeNotification,
} from './utils/reminder';
import { BellRing, Check, Copy, Palmtree, Plus, RotateCcw, StickyNote, UserX, X } from 'lucide-react';

const VALID_TABS: MobileTab[] = [
  'home',
  'attendance',
  'monthLog',
  'salary',
  'loans',
  'yearly',
  'planner',
  'expenses',
  'profile',
  'admin',
];

const ACTIVE_TAB_STORAGE_KEY = 'SALARYBRO_ACTIVE_TAB';
const SUBVIEW_ORIGIN_STORAGE_KEY = 'SALARYBRO_SUBVIEW_ORIGIN';

function getInitialActiveTab(): MobileTab {
  try {
    const hashTab = window.location.hash.replace(/^#\/?/, '').trim() as MobileTab;
    if (VALID_TABS.includes(hashTab)) {
      return hashTab;
    }
    const storedTab = localStorage.getItem(ACTIVE_TAB_STORAGE_KEY) as MobileTab | null;
    if (storedTab && VALID_TABS.includes(storedTab)) {
      return storedTab;
    }
  } catch {
    // Ignore storage/location errors in restricted environments
  }
  return 'home';
}

function getInitialSubViewOrigin(): 'home' | 'profile' {
  try {
    const stored = localStorage.getItem(SUBVIEW_ORIGIN_STORAGE_KEY);
    if (stored === 'home' || stored === 'profile') {
      return stored;
    }
  } catch {
    // Ignore storage errors
  }
  return 'home';
}

export default function App() {
  const [appState, setAppState] = useState(() => loadStorage());
  const [lastSavedNotice, setLastSavedNotice] = useState<string>('');
  const [, setMidnightClockTick] = useState<number>(0);

  // Live 12:00 AM midnight trigger: automatically recalculates full salary at month-end 12:00 AM without refreshing
  useEffect(() => {
    let timerId: number | undefined;
    let lastDateKey = getLocalTodayDateString();

    const triggerIfDateChanged = () => {
      const currentDateKey = getLocalTodayDateString();
      if (currentDateKey !== lastDateKey) {
        const prevMonthPart = lastDateKey.slice(0, 7);
        const currMonthPart = currentDateKey.slice(0, 7);
        lastDateKey = currentDateKey;
        setMidnightClockTick((t) => t + 1);
        const now = new Date();
        const lastDayOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
        if (now.getDate() === lastDayOfMonth || prevMonthPart !== currMonthPart) {
          setLastSavedNotice('Last day started (12:00 AM)! Full salary calculation is now active.');
          setTimeout(() => setLastSavedNotice(''), 5000);
        }
      }
    };

    const scheduleNextMidnight = () => {
      const now = new Date();
      const nextMidnight = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + 1,
        0,
        0,
        1,
        0
      );
      const delayMs = Math.max(1000, nextMidnight.getTime() - now.getTime());
      timerId = window.setTimeout(() => {
        triggerIfDateChanged();
        scheduleNextMidnight();
      }, delayMs);
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        triggerIfDateChanged();
      }
    };

    scheduleNextMidnight();
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      if (timerId !== undefined) window.clearTimeout(timerId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);
  const [mobileTab, setMobileTab] = useState<MobileTab>(() => getInitialActiveTab());
  const [subViewOrigin, setSubViewOrigin] = useState<'home' | 'profile'>(() =>
    getInitialSubViewOrigin()
  );

  // Persist active tab & sub-view origin so refreshing keeps the user on the same page
  useEffect(() => {
    try {
      localStorage.setItem(ACTIVE_TAB_STORAGE_KEY, mobileTab);
      localStorage.setItem(SUBVIEW_ORIGIN_STORAGE_KEY, subViewOrigin);
      const targetHash = mobileTab === 'home' ? '' : `#${mobileTab}`;
      if (window.location.hash !== targetHash) {
        const nextUrl = `${window.location.pathname}${window.location.search}${targetHash}`;
        window.history.replaceState(window.history.state, '', nextUrl);
      }
    } catch {
      // Ignore storage/history errors
    }
  }, [mobileTab, subViewOrigin]);

  const openSubView = (tab: MobileTab, origin: 'home' | 'profile') => {
    setSubViewOrigin(origin);
    setMobileTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavTabChange = (tab: MobileTab) => {
    if (tab === 'profile') {
      setSubViewOrigin('profile');
    } else if (tab === 'home' || tab === 'salary' || tab === 'yearly') {
      setSubViewOrigin('home');
    }
    setMobileTab(tab);
  };

  // Firebase Auth & Cloud Sync State
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isEmailVerified, setIsEmailVerified] = useState<boolean>(false);
  const [authInitialized, setAuthInitialized] = useState<boolean>(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [lastSyncedNotice, setLastSyncedNotice] = useState<string>('');
  const [syncStatus, setSyncStatus] = useState<'connected' | 'syncing' | 'offline' | 'error' | 'disconnected'>('disconnected');

  useEffect(() => {
    setIsEmailVerified(Boolean(currentUser?.emailVerified));
    if (!currentUser || currentUser.emailVerified) return;

    const checkVerified = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        await currentUser.reload();
        if (auth.currentUser?.emailVerified) {
          setIsEmailVerified(true);
        }
      } catch {
        // ignore silent background refresh failures
      }
    };
    document.addEventListener('visibilitychange', checkVerified);
    return () => document.removeEventListener('visibilitychange', checkVerified);
  }, [currentUser]);

  useEffect(() => {
    if (!authInitialized) return;
    const hasPromptedAuth = sessionStorage.getItem('SALARYBRO_AUTH_PROMPTED');
    if (!currentUser && !hasPromptedAuth) {
      const timer = setTimeout(() => {
        setIsAuthModalOpen(true);
        sessionStorage.setItem('SALARYBRO_AUTH_PROMPTED', 'true');
      }, 700);
      return () => clearTimeout(timer);
    }
  }, [authInitialized, currentUser]);

  // Redirect away from admin tab only after auth finishes initializing
  useEffect(() => {
    if (authInitialized && mobileTab === 'admin' && !isUserAdmin(currentUser)) {
      setMobileTab('home');
    }
  }, [authInitialized, mobileTab, currentUser]);

  // Salary Settings, Advances/Loans, Expenses, Menu & Daily Reminder state
  const [salarySettings, setSalarySettings] = useState<SalarySettings>(() => loadSalarySettings());
  useEffect(() => {
    const enabled = Boolean(salarySettings.isDarkMode);
    document.documentElement.classList.toggle('dark', enabled);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', enabled ? '#06090F' : '#090D16');
    }
  }, [salarySettings.isDarkMode]);
  const [advanceLoans, setAdvanceLoans] = useState<AdvanceLoanItem[]>(() => loadAdvanceLoans());
  const [expenses, setExpenses] = useState<ExpenseClaimItem[]>(() => loadExpenseClaims());
  const [isSalaryModalOpen, setIsSalaryModalOpen] = useState<boolean>(false);
  const [isSalarySlipOpen, setIsSalarySlipOpen] = useState<boolean>(false);
  const [isMenuOpen, setIsMenuOpen] = useState<boolean>(false);
  const [reminderConfig, setReminderConfig] = useState<DailyReminderConfig>(() =>
    loadReminderConfig()
  );
  const [notificationPermission, setNotificationPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() => getBrowserNotificationPermission());
  const [activeReminderAlert, setActiveReminderAlert] = useState<{
    title: string;
    message: string;
    timeLabel: string;
  } | null>(null);

  // Saved animation state in center of screen (displays for 1 second)
  const [showSavedAnimation, setShowSavedAnimation] = useState<boolean>(false);
  const [savedAnimationData, setSavedAnimationData] = useState<{
    dayNumber: number;
    totalFormatted: string;
    otFormatted: string;
    earlyIncentive?: number;
    billIncentive?: number;
  }>({ dayNumber: 1, totalFormatted: '', otFormatted: '' });

  // In-app confirmation modal state for Clear Month action
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    confirmLabel: string;
    isDanger?: boolean;
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: '',
    message: '',
    confirmLabel: '',
    isDanger: true,
    onConfirm: () => {},
  });

  const currentMonth = appState.selectedMonth || 'JUNE';
  const monthData = appState.months[currentMonth] || {
    date: new Date().toISOString().split('T')[0],
    sections: [createEmptyTimeEntry(0), createEmptyTimeEntry(1), createEmptyTimeEntry(2), createEmptyTimeEntry(3)],
    dailyEntries: {},
  };

  // Handle mobile hardware / browser back button so Back navigates inside the app
  const navStateRef = React.useRef({
    mobileTab,
    subViewOrigin,
    isConfirmOpen: confirmModal.isOpen,
    isMenuOpen,
    isAuthModalOpen,
    isSalarySlipOpen,
    isSalaryModalOpen,
  });

  useEffect(() => {
    navStateRef.current = {
      mobileTab,
      subViewOrigin,
      isConfirmOpen: confirmModal.isOpen,
      isMenuOpen,
      isAuthModalOpen,
      isSalarySlipOpen,
      isSalaryModalOpen,
    };

    const hasBackState =
      confirmModal.isOpen ||
      isMenuOpen ||
      isAuthModalOpen ||
      isSalarySlipOpen ||
      isSalaryModalOpen ||
      mobileTab !== 'home';

    if (hasBackState && !window.history.state?.sbApp) {
      window.history.pushState({ sbApp: true }, '');
    }
  }, [
    mobileTab,
    subViewOrigin,
    confirmModal.isOpen,
    isMenuOpen,
    isAuthModalOpen,
    isSalarySlipOpen,
    isSalaryModalOpen,
  ]);

  useEffect(() => {
    const handlePopState = () => {
      const s = navStateRef.current;
      const isSubView =
        s.mobileTab === 'salary' ||
        s.mobileTab === 'loans' ||
        s.mobileTab === 'yearly' ||
        s.mobileTab === 'planner' ||
        s.mobileTab === 'expenses' ||
        s.mobileTab === 'admin';

      if (s.isConfirmOpen) {
        setConfirmModal((prev) => ({ ...prev, isOpen: false }));
        const stillCanGoBack =
          s.isMenuOpen || s.isAuthModalOpen || s.isSalarySlipOpen || s.isSalaryModalOpen || s.mobileTab !== 'home';
        if (stillCanGoBack) window.history.pushState({ sbApp: true }, '');
        return;
      }

      if (s.isMenuOpen) {
        setIsMenuOpen(false);
        const stillCanGoBack =
          s.isAuthModalOpen || s.isSalarySlipOpen || s.isSalaryModalOpen || s.mobileTab !== 'home';
        if (stillCanGoBack) window.history.pushState({ sbApp: true }, '');
        return;
      }

      if (s.isAuthModalOpen) {
        setIsAuthModalOpen(false);
        const stillCanGoBack = s.isSalarySlipOpen || s.isSalaryModalOpen || s.mobileTab !== 'home';
        if (stillCanGoBack) window.history.pushState({ sbApp: true }, '');
        return;
      }

      if (s.isSalarySlipOpen) {
        setIsSalarySlipOpen(false);
        const stillCanGoBack = s.isSalaryModalOpen || s.mobileTab !== 'home';
        if (stillCanGoBack) window.history.pushState({ sbApp: true }, '');
        return;
      }

      if (s.isSalaryModalOpen) {
        setIsSalaryModalOpen(false);
        if (s.mobileTab !== 'home') window.history.pushState({ sbApp: true }, '');
        return;
      }

      if (isSubView) {
        const nextTab = s.subViewOrigin;
        setMobileTab(nextTab);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        if (nextTab !== 'home') {
          window.history.pushState({ sbApp: true }, '');
        }
        return;
      }

      if (s.mobileTab !== 'home') {
        setMobileTab('home');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // 1. Initial Firestore connection test
  useEffect(() => {
    testFirestoreConnection();
  }, []);

  // 2. Network Online/Offline status detection
  useEffect(() => {
    const handleOnline = () => {
      if (auth.currentUser) setSyncStatus('connected');
    };
    const handleOffline = () => {
      setSyncStatus('offline');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    if (!navigator.onLine) {
      setSyncStatus('offline');
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // 2B. Daily 7:30 PM "Time update pannu" Reminder Scheduler (Browser Notification + In-App Alert)
  const handleUpdateReminderConfig = (next: DailyReminderConfig) => {
    setReminderConfig(next);
    saveReminderConfig(next);
  };

  const handleRequestNotificationPermission = async () => {
    const result = await requestBrowserNotificationPermission();
    setNotificationPermission(result);
    if (result === 'granted') {
      setLastSavedNotice(
        `Notifications enabled — Daily alert set for ${formatReminderTime12h(
          reminderConfig.hour,
          reminderConfig.minute
        )}`
      );
      setTimeout(() => setLastSavedNotice(''), 3500);
    }
  };

  const fireDailyReminderNotification = async (isTest = false) => {
    const timeLabel = formatReminderTime12h(reminderConfig.hour, reminderConfig.minute);
    const title = 'SalaryBro — Time Update Reminder';
    const message = `Night ${timeLabel} aachu! Innaikku Attendance & Time update pannu bro.`;

    if (isTest && getBrowserNotificationPermission() === 'default') {
      const perm = await requestBrowserNotificationPermission();
      setNotificationPermission(perm);
    }

    setActiveReminderAlert({ title, message, timeLabel });
    playSoftReminderChime(6000);
    await triggerBrowserTimeNotification({
      title,
      body: message,
      tag: isTest ? `salarybro-test-${Date.now()}` : undefined,
    });
  };

  useEffect(() => {
    if (!reminderConfig.enabled) return;

    const checkAndTriggerReminder = () => {
      const now = new Date();
      const todayStr = getLocalTodayDateString();
      const nowMinutes = now.getHours() * 60 + now.getMinutes();
      const targetMinutes = reminderConfig.hour * 60 + reminderConfig.minute;

      if (nowMinutes >= targetMinutes && reminderConfig.lastNotifiedDate !== todayStr) {
        const updated: DailyReminderConfig = {
          ...reminderConfig,
          lastNotifiedDate: todayStr,
        };
        setReminderConfig(updated);
        saveReminderConfig(updated);
        void fireDailyReminderNotification(false);
      }
    };

    checkAndTriggerReminder();
    const intervalId = window.setInterval(checkAndTriggerReminder, 15000);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        setNotificationPermission(getBrowserNotificationPermission());
        checkAndTriggerReminder();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [reminderConfig]);

  // 3. Firebase Auth State & TRUE REAL-TIME FIRESTORE SYNC
  useEffect(() => {
    let unsubSalaryListener: (() => void) | null = null;
    let unsubMonthsListener: (() => void) | null = null;
    let unsubLoansListener: (() => void) | null = null;
    let unsubExpensesListener: (() => void) | null = null;

    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      // Clean up previous listeners if auth user changes
      if (unsubSalaryListener) {
        unsubSalaryListener();
        unsubSalaryListener = null;
      }
      if (unsubMonthsListener) {
        unsubMonthsListener();
        unsubMonthsListener = null;
      }
      if (unsubLoansListener) {
        unsubLoansListener();
        unsubLoansListener = null;
      }
      if (unsubExpensesListener) {
        unsubExpensesListener();
        unsubExpensesListener = null;
      }

      setCurrentUser(user);
      setIsEmailVerified(Boolean(user?.emailVerified));
      setAuthInitialized(true);
      if (user) {
        syncUserProfile(user).catch(() => {});
      }

      if (user && user.uid) {
        setSyncStatus('syncing');
        const uid = user.uid;

        try {
          // A. Initial check and fetch
          const [cloudSettings, cloudMonths, cloudLoans, cloudExpenses] = await Promise.all([
            getUserSalarySettings(uid),
            getUserAllMonthsData(uid),
            getUserAdvanceLoans(uid),
            getUserExpenseClaims(uid),
          ]);

          if (cloudSettings) {
            setSalarySettings(cloudSettings);
            saveSalarySettings(cloudSettings);
          } else {
            // First time seeding local settings to Firestore
            await saveUserSalarySettings(uid, salarySettings);
          }

          if (cloudLoans !== null) {
            setAdvanceLoans(cloudLoans);
            saveAdvanceLoans(cloudLoans);
          } else if (advanceLoans.length > 0) {
            await saveUserAdvanceLoans(uid, advanceLoans);
          }

          if (cloudExpenses !== null) {
            setExpenses(cloudExpenses);
            saveExpenseClaims(cloudExpenses);
          } else if (expenses.length > 0) {
            await saveUserExpenseClaims(uid, expenses);
          }

          if (cloudMonths && Object.keys(cloudMonths).length > 0) {
            setAppState((prev) => {
              const mergedMonths: AllMonthsData = { ...prev.months };
              Object.entries(cloudMonths).forEach(([mName, remoteM]) => {
                const localM = prev.months[mName];
                mergedMonths[mName] = {
                  ...remoteM,
                  // Preserve user's current selected date across refresh
                  date: localM?.date || remoteM.date,
                  sections: localM?.sections || remoteM.sections,
                };
              });
              const nextState = { ...prev, months: mergedMonths };
              saveStorage(nextState);
              return nextState;
            });
          } else {
            // First time seeding local months to Firestore
            await saveAllUserMonthsData(uid, appState.months);
          }

          setSyncStatus('connected');
          setLastSyncedNotice(`Real-time sync active (${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})`);
        } catch (err) {
          console.error('Error during initial cloud load:', err);
          setSyncStatus('error');
        }

        // B. Real-Time Salary Settings Listener
        unsubSalaryListener = subscribeToSalarySettings(
          uid,
          (remoteSettings) => {
            setSalarySettings((prev) => {
              if (JSON.stringify(prev) === JSON.stringify(remoteSettings)) {
                return prev;
              }
              saveSalarySettings(remoteSettings);
              return remoteSettings;
            });
            setSyncStatus('connected');
            setLastSyncedNotice(`Salary settings synced in real-time (${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})`);
          },
          (err) => {
            console.error('Real-time salary settings subscription error:', err);
            setSyncStatus('error');
          }
        );

        // C. Real-Time All 12 Months Listener (Document-level, no unrestricted collection queries)
        unsubMonthsListener = subscribeToAllMonths(
          uid,
          (monthName, remoteMonthData) => {
            setAppState((prev) => {
              const currentLocalMonth = prev.months[monthName];
              if (!currentLocalMonth) {
                const nextState = {
                  ...prev,
                  months: {
                    ...prev.months,
                    [monthName]: remoteMonthData,
                  },
                };
                saveStorage(nextState);
                return nextState;
              }

              // Deep check to prevent redundant updates
              const localDailyEntriesJson = JSON.stringify(currentLocalMonth.dailyEntries || {});
              const remoteDailyEntriesJson = JSON.stringify(remoteMonthData.dailyEntries || {});
              const localHolidaysJson = JSON.stringify(currentLocalMonth.manualHolidays || []);
              const remoteHolidaysJson = JSON.stringify(remoteMonthData.manualHolidays || []);
              const localLeavesJson = JSON.stringify(currentLocalMonth.manualLeaves || []);
              const remoteLeavesJson = JSON.stringify(remoteMonthData.manualLeaves || []);
              const localSalaryDataJson = JSON.stringify(currentLocalMonth.salaryData || {});
              const remoteSalaryDataJson = JSON.stringify(remoteMonthData.salaryData || {});
              const localNotesJson = JSON.stringify(currentLocalMonth.dailyNotes || {});
              const remoteNotesJson = JSON.stringify(remoteMonthData.dailyNotes || {});
              const localBillCount = currentLocalMonth.billCount;
              const remoteBillCount = remoteMonthData.billCount;

              if (
                localDailyEntriesJson === remoteDailyEntriesJson &&
                localHolidaysJson === remoteHolidaysJson &&
                localLeavesJson === remoteLeavesJson &&
                localSalaryDataJson === remoteSalaryDataJson &&
                localNotesJson === remoteNotesJson &&
                localBillCount === remoteBillCount
              ) {
                return prev;
              }

              // If currently viewing this month and current day's record was updated remotely,
              // refresh the active sessions so the card editor displays the newly updated times
              let activeSections = currentLocalMonth.sections;
              const isViewingThisMonth = prev.selectedMonth === monthName;
              if (isViewingThisMonth && remoteMonthData.dailyEntries) {
                const curDay = parseInt(currentLocalMonth.date.split('-')[2] || '1', 10);
                const remoteRecord = remoteMonthData.dailyEntries[curDay];
                const localRecord = currentLocalMonth.dailyEntries?.[curDay];
                if (remoteRecord && JSON.stringify(remoteRecord) !== JSON.stringify(localRecord)) {
                  activeSections = JSON.parse(JSON.stringify(remoteRecord.sections));
                }
              }

              const updatedMonthObj: MonthData = {
                ...currentLocalMonth,
                sections: activeSections,
                dailyEntries: remoteMonthData.dailyEntries || {},
                manualHolidays: remoteMonthData.manualHolidays || [],
                manualLeaves: remoteMonthData.manualLeaves || [],
                dailyNotes: remoteMonthData.dailyNotes || {},
                billCount: remoteMonthData.billCount,
                salaryData: remoteMonthData.salaryData,
                lastSavedAt: remoteMonthData.lastSavedAt || currentLocalMonth.lastSavedAt,
              };

              const nextState = {
                ...prev,
                months: {
                  ...prev.months,
                  [monthName]: updatedMonthObj,
                },
              };

              saveStorage(nextState);
              return nextState;
            });

            setSyncStatus('connected');
            setLastSyncedNotice(`Real-time update: ${monthName} (${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})`);
          },
          (err) => {
            console.error('Real-time month subscription error:', err);
            setSyncStatus('error');
          }
        );
        // D. Real-Time Advances & Loans Listener
        unsubLoansListener = subscribeToAdvanceLoans(
          uid,
          (remoteLoans) => {
            setAdvanceLoans((prev) => {
              if (JSON.stringify(prev) === JSON.stringify(remoteLoans)) {
                return prev;
              }
              saveAdvanceLoans(remoteLoans);
              return remoteLoans;
            });
          },
          (err) => {
            console.error('Real-time advances/loans subscription error:', err);
          }
        );

        // E. Real-Time Expense Claims Listener
        unsubExpensesListener = subscribeToExpenseClaims(
          uid,
          (remoteExpenses) => {
            setExpenses((prev) => {
              if (JSON.stringify(prev) === JSON.stringify(remoteExpenses)) {
                return prev;
              }
              saveExpenseClaims(remoteExpenses);
              return remoteExpenses;
            });
          },
          (err) => {
            console.error('Real-time expense claims subscription error:', err);
          }
        );
      } else {
        setSyncStatus('disconnected');
        // Reset app state and clear previous user's private data from screen & local storage on logout
        const emptyStorage = createInitialStorage();
        setAppState(emptyStorage);
        saveStorage(emptyStorage);
        setSalarySettings(DEFAULT_SALARY_SETTINGS);
        saveSalarySettings(DEFAULT_SALARY_SETTINGS);
        setAdvanceLoans([]);
        saveAdvanceLoans([]);
        setExpenses([]);
        saveExpenseClaims([]);
      }
    });

    return () => {
      if (unsubSalaryListener) unsubSalaryListener();
      if (unsubMonthsListener) unsubMonthsListener();
      if (unsubLoansListener) unsubLoansListener();
      if (unsubExpensesListener) unsubExpensesListener();
      unsubscribeAuth();
    };
  }, []);

  // Manual Cloud Sync handler (Kept as manual force-sync option per requirement)
  const handleSyncNow = async () => {
    const activeUid = auth.currentUser?.uid || currentUser?.uid;
    if (!activeUid) return;
    setIsSyncing(true);
    setSyncStatus('syncing');
    try {
      await saveAllUserMonthsData(activeUid, appState.months);
      await saveUserSalarySettings(activeUid, salarySettings);
      await saveUserAdvanceLoans(activeUid, advanceLoans);
      await saveUserExpenseClaims(activeUid, expenses);
      setSyncStatus('connected');
      setLastSyncedNotice(`Manual sync completed at ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`);
    } catch (err) {
      console.error('Manual sync failed:', err);
      setSyncStatus('error');
    } finally {
      setIsSyncing(false);
    }
  };

  // Save Advance & Loan items to localStorage + Firestore
  const handleSaveAdvanceLoans = (updatedItems: AdvanceLoanItem[]) => {
    setAdvanceLoans(updatedItems);
    saveAdvanceLoans(updatedItems);
    const activeUid = auth.currentUser?.uid || currentUser?.uid;
    if (activeUid) {
      saveUserAdvanceLoans(activeUid, updatedItems).catch((e) =>
        console.error('Firestore save advance loans error:', e)
      );
    }
  };

  // Save Expense / Petrol Claims to localStorage + Firestore
  const handleSaveExpenses = (updatedItems: ExpenseClaimItem[]) => {
    setExpenses(updatedItems);
    saveExpenseClaims(updatedItems);
    const activeUid = auth.currentUser?.uid || currentUser?.uid;
    if (activeUid) {
      saveUserExpenseClaims(activeUid, updatedItems).catch((e) =>
        console.error('Firestore save expense claims error:', e)
      );
    }
  };

  // Save per-day shift note to localStorage + Firestore
  const handleSaveDayNote = (dayNumber: number, noteText: string) => {
    setAppState((prev) => {
      const cur = prev.months[currentMonth] || createDefaultMonthData();
      const nextNotes: Record<number, string> = { ...(cur.dailyNotes || {}) };
      if (noteText.trim().length > 0) {
        nextNotes[dayNumber] = noteText;
      } else {
        delete nextNotes[dayNumber];
      }

      const updatedDailyEntries = { ...(cur.dailyEntries || {}) };
      if (updatedDailyEntries[dayNumber]) {
        const recordCopy = { ...updatedDailyEntries[dayNumber] };
        if (noteText.trim().length > 0) {
          recordCopy.note = noteText;
        } else {
          delete recordCopy.note;
        }
        updatedDailyEntries[dayNumber] = recordCopy;
      }

      const updatedMonth: MonthData = {
        ...cur,
        dailyNotes: nextNotes,
        dailyEntries: updatedDailyEntries,
      };

      const nextState = {
        ...prev,
        months: {
          ...prev.months,
          [currentMonth]: updatedMonth,
        },
      };

      saveStorage(nextState);
      const activeUid = auth.currentUser?.uid || currentUser?.uid;
      if (activeUid) {
        saveUserMonthData(activeUid, currentMonth, updatedMonth).catch((e) =>
          console.error('Firestore save day note error:', e)
        );
      }
      return nextState;
    });
  };

  // Check if Section 4 has data to decide initial visibility
  const [showSection4, setShowSection4] = useState<boolean>(() => {
    const s4 = monthData.sections[3];
    return !!(s4?.startTime || s4?.endTime);
  });

  // Extract active day number (1-31) from date string
  const currentDayNumber = (() => {
    if (monthData.date) {
      const parts = monthData.date.split('-');
      if (parts.length === 3) {
        const d = parseInt(parts[2], 10);
        if (d >= 1 && d <= 31) return d;
      }
    }
    return 1;
  })();

  const currentYear = getYearFromDate(monthData.date);
  const isCurrentSunday = isSunday(currentDayNumber, currentMonth, currentYear);
  const isCurrentManualHoliday = (monthData.manualHolidays || []).includes(currentDayNumber);
  const isCurrentManualLeave = (monthData.manualLeaves || []).includes(currentDayNumber);

  const hasSavedDataForCurrentDay = !!monthData.dailyEntries?.[currentDayNumber];

  // Jump from Home Dashboard straight to today's date in Attendance view
  const handleGoToTodayAttendance = () => {
    const todayMonth = getCurrentMonthName();
    const todayYear = new Date().getFullYear();
    const todayDayNum = new Date().getDate();
    if (currentMonth !== todayMonth || currentYear !== todayYear) {
      handleSelectMonth(todayMonth, todayYear);
    } else {
      handleSelectDayNumber(todayDayNum);
    }
    setMobileTab('attendance');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // 1-Tap Punch In / Punch Out for real Today (auto-stamps current 12h time into Session 1–4 & persists)
  const handlePunchInOut = () => {
    const now = new Date();
    const todayMonth = getCurrentMonthName();
    const todayYear = now.getFullYear();
    const todayDay = now.getDate();
    const todayDateStr = getLocalTodayDateString();
    const now12 = getCurrent12HourTime(now);
    const savedAtLabel = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const dutyMinsVal = parseDutyHoursToMinutes(salarySettings?.dailyDutyHours || '08:30');
    const halfDutyThreshold = Math.floor(dutyMinsVal / 2);

    let feedbackMsg = '';
    let shouldRevealS4 = false;

    setAppState((prev) => {
      const existingMonth = prev.months[todayMonth] || createDefaultMonthData();
      const existingRecord =
        existingMonth.dailyEntries?.[todayDay] ||
        existingMonth.dailyEntries?.[String(todayDay) as unknown as number];

      const sourceSections: [TimeEntry, TimeEntry, TimeEntry, TimeEntry] =
        existingMonth.date === todayDateStr && Array.isArray(existingMonth.sections)
          ? JSON.parse(JSON.stringify(existingMonth.sections))
          : existingRecord?.sections
          ? JSON.parse(JSON.stringify(existingRecord.sections))
          : [
              createEmptyTimeEntry(0),
              createEmptyTimeEntry(1),
              createEmptyTimeEntry(2),
              createEmptyTimeEntry(3),
            ];

      const openIdx = findActiveOpenSessionIndex(sourceSections);
      const newSections = [...sourceSections] as [TimeEntry, TimeEntry, TimeEntry, TimeEntry];

      if (openIdx !== -1) {
        // PUNCH OUT on active open session
        newSections[openIdx] = {
          ...newSections[openIdx],
          endTime: now12.time,
          endPeriod: now12.period,
        };
        feedbackMsg = `Punched Out (Session ${openIdx + 1}) at ${now12.time} ${now12.period}`;
      } else {
        // PUNCH IN on first empty session slot
        const emptyIdx = findNextEmptySessionIndex(sourceSections);
        if (emptyIdx === -1) {
          feedbackMsg = 'All 4 sessions are already logged for today';
          return prev;
        }
        newSections[emptyIdx] = {
          ...newSections[emptyIdx],
          startTime: now12.time,
          startPeriod: now12.period,
          endTime: '',
          endPeriod: now12.period,
        };
        if (emptyIdx === 3) {
          shouldRevealS4 = true;
        }
        feedbackMsg = `Punched In (Session ${emptyIdx + 1}) at ${now12.time} ${now12.period}`;
      }

      const calcResult = calculateTotalDuration(newSections);
      const earlyRules = getEarlyIncentiveOptions(salarySettings);
      const incentiveResult = calculateEarlyIncentive(newSections, dutyMinsVal, earlyRules);
      const isSun = isSunday(todayDay, todayMonth, todayYear);
      const isManHol = (existingMonth.manualHolidays || []).includes(todayDay);
      const isManHalf = (existingMonth.manualHalfDays || []).includes(todayDay);
      const isOffDay = isSun || isManHol;
      const isHalfDay =
        !isOffDay &&
        (isManHalf || (calcResult.totalMinutes > 0 && calcResult.totalMinutes <= halfDutyThreshold));
      const effectiveEarlyInc = isOffDay ? 0 : isHalfDay ? -earlyRules.latePenaltyAmount : incentiveResult.amount;

      let otDurationStr = '00 H 00 M';
      if (!isOffDay && calcResult.totalMinutes > 0) {
        otDurationStr = isHalfDay
          ? formatSignedOtMinutes(calcResult.totalMinutes - halfDutyThreshold)
          : formatSignedOtMinutes(calcResult.totalMinutes - dutyMinsVal);
      }

      const preservedTodayNote =
        existingMonth.dailyNotes?.[todayDay] || existingRecord?.note || '';

      const newDayRecord: DayRecord = {
        date: `${todayMonth} Date ${todayDay}`,
        dayNumber: todayDay,
        sections: JSON.parse(JSON.stringify(newSections)),
        durations: calcResult.durations,
        totalDuration: calcResult.totalFormatted,
        otDuration: isOffDay ? '00 H 00 M' : otDurationStr,
        savedAt: savedAtLabel,
        earlyIncentive: effectiveEarlyInc,
        isHoliday: isOffDay,
        isLeave: false,
        isHalfDay,
        ...(preservedTodayNote.trim() ? { note: preservedTodayNote } : {}),
      };

      const updatedLeaves = (existingMonth.manualLeaves || []).filter((d) => d !== todayDay);
      const updatedDailyEntries = {
        ...(existingMonth.dailyEntries || {}),
        [todayDay]: newDayRecord,
      };

      const isTodaySelectedInMonth = existingMonth.date === todayDateStr;
      const updatedMonth: MonthData = {
        ...existingMonth,
        sections: isTodaySelectedInMonth ? newSections : existingMonth.sections,
        dailyEntries: updatedDailyEntries,
        manualLeaves: updatedLeaves,
        lastSavedAt: savedAtLabel,
      };

      const nextState = {
        ...prev,
        months: {
          ...prev.months,
          [todayMonth]: updatedMonth,
        },
      };

      saveStorage(nextState);
      const activeUid = auth.currentUser?.uid || currentUser?.uid;
      if (activeUid) {
        saveUserMonthData(activeUid, todayMonth, updatedMonth).catch((e) =>
          console.error('Firestore punch in/out save error:', e)
        );
      }

      return nextState;
    });

    if (shouldRevealS4) {
      setShowSection4(true);
    }

    if (feedbackMsg) {
      setLastSavedNotice(feedbackMsg);
      setTimeout(() => setLastSavedNotice(''), 3500);
    }
  };

  // Updates single section and auto-persists to localStorage
  const handleSectionChange = (sectionIndex: number, updated: TimeEntry) => {
    setAppState((prev) => {
      const existingMonth = prev.months[currentMonth] || {
        date: new Date().toISOString().split('T')[0],
        sections: [createEmptyTimeEntry(0), createEmptyTimeEntry(1), createEmptyTimeEntry(2), createEmptyTimeEntry(3)],
        dailyEntries: {},
      };

      const newSections = [...existingMonth.sections] as [TimeEntry, TimeEntry, TimeEntry, TimeEntry];
      newSections[sectionIndex] = updated;

      // Check if newSections has ANY entered time
      const hasAnyTime = newSections.some(
        (s) => (typeof s.startTime === 'string' && s.startTime.trim() !== '') || (typeof s.endTime === 'string' && s.endTime.trim() !== '')
      );

      const currentLeaves = Array.isArray(existingMonth.manualLeaves) ? [...existingMonth.manualLeaves] : [];
      let updatedLeaves = currentLeaves;

      if (hasAnyTime) {
        // Time entered: automatically remove from Leave
        updatedLeaves = currentLeaves.filter((d) => d !== currentDayNumber);
      } else {
        // No time entered: automatically add to Leave if past/today and not Sunday or Holiday
        const isSun = isSunday(currentDayNumber, currentMonth, currentYear);
        const isHol = (existingMonth.manualHolidays || []).includes(currentDayNumber);
        const isPastOrCurr = isPastOrToday(currentDayNumber, currentMonth, currentYear);
        if (!isSun && !isHol && isPastOrCurr && !updatedLeaves.includes(currentDayNumber)) {
          updatedLeaves = [...updatedLeaves, currentDayNumber].sort((a, b) => a - b);
        } else if (!isPastOrCurr) {
          updatedLeaves = currentLeaves.filter((d) => d !== currentDayNumber);
        }
      }

      // Also update dailyEntries if record exists for currentDayNumber
      const updatedDailyEntries = { ...(existingMonth.dailyEntries || {}) };
      if (updatedDailyEntries[currentDayNumber]) {
        const isSun = isSunday(currentDayNumber, currentMonth, currentYear);
        const isHol = (existingMonth.manualHolidays || []).includes(currentDayNumber);
        const isPastOrCurr = isPastOrToday(currentDayNumber, currentMonth, currentYear);
        updatedDailyEntries[currentDayNumber] = {
          ...updatedDailyEntries[currentDayNumber],
          sections: newSections,
          isLeave: !hasAnyTime && !isSun && !isHol && isPastOrCurr,
        };
      }

      const updatedMonth: MonthData = {
        ...existingMonth,
        sections: newSections,
        manualLeaves: updatedLeaves,
        dailyEntries: updatedDailyEntries,
      };

      const nextState = {
        ...prev,
        months: {
          ...prev.months,
          [currentMonth]: updatedMonth,
        },
      };

      saveStorage(nextState);
      const activeUid = auth.currentUser?.uid || currentUser?.uid;
      if (activeUid) {
        saveUserMonthData(activeUid, currentMonth, updatedMonth).catch((e) =>
          console.error('Firestore save section change error:', e)
        );
      }
      return nextState;
    });
  };

  // Clear single section
  const handleClearSingleSection = (sectionIndex: number) => {
    const cleared = createEmptyTimeEntry(sectionIndex);
    handleSectionChange(sectionIndex, cleared);
  };

  // Cancel / Reset current active session back to empty (e.g. discard loaded/restored record)
  const handleResetCurrentSessions = () => {
    setAppState((prev) => {
      const cur = prev.months[currentMonth];
      if (!cur) return prev;
      const emptySections: [TimeEntry, TimeEntry, TimeEntry, TimeEntry] = [
        createEmptyTimeEntry(0),
        createEmptyTimeEntry(1),
        createEmptyTimeEntry(2),
        createEmptyTimeEntry(3),
      ];
      const nextState = {
        ...prev,
        months: {
          ...prev.months,
          [currentMonth]: {
            ...cur,
            sections: emptySections,
          },
        },
      };
      saveStorage(nextState);
      return nextState;
    });
    setShowSection4(false);
  };

  // Change active date: syncs month if user picks a date with a different month
  const handleDateChange = (newDateStr: string) => {
    if (!newDateStr) return;

    let targetMonth = currentMonth;
    let targetDayNum = 1;
    try {
      const parts = newDateStr.split('-');
      if (parts.length === 3) {
        const mIdx = parseInt(parts[1], 10) - 1;
        if (mIdx >= 0 && mIdx < MONTHS.length) {
          targetMonth = MONTHS[mIdx];
        }
        targetDayNum = parseInt(parts[2], 10) || 1;
      }
    } catch {
      // keep currentMonth
    }

    setAppState((prev) => {
      const existingTarget = prev.months[targetMonth] || {
        date: newDateStr,
        sections: [createEmptyTimeEntry(0), createEmptyTimeEntry(1), createEmptyTimeEntry(2), createEmptyTimeEntry(3)],
        dailyEntries: {},
      };

      const existingRecord = existingTarget.dailyEntries?.[targetDayNum];
      const sectionsToUse: [TimeEntry, TimeEntry, TimeEntry, TimeEntry] = existingRecord
        ? JSON.parse(JSON.stringify(existingRecord.sections))
        : [
            createEmptyTimeEntry(0),
            createEmptyTimeEntry(1),
            createEmptyTimeEntry(2),
            createEmptyTimeEntry(3),
          ];

      const nextState = {
        ...prev,
        selectedMonth: targetMonth,
        months: {
          ...prev.months,
          [targetMonth]: {
            ...existingTarget,
            date: newDateStr,
            sections: sectionsToUse,
          },
        },
      };

      saveStorage(nextState);
      return nextState;
    });

    const targetDayRecord = appState.months[targetMonth]?.dailyEntries?.[targetDayNum];
    if (targetDayRecord?.sections[3]?.startTime || targetDayRecord?.sections[3]?.endTime) {
      setShowSection4(true);
    } else {
      setShowSection4(false);
    }
  };

  // Change month (and optional full year) from Picker or Prev/Next
  const handleSelectMonth = (monthName: string, targetYear?: number) => {
    const currentRealMonth = getCurrentMonthName();
    const currentRealYear = new Date().getFullYear();
    const y = targetYear ?? currentYear;
    const isCurrentRealMonthAndYear = monthName === currentRealMonth && y === currentRealYear;
    const mIndex = MONTHS.indexOf(monthName as any);
    const mStr = (mIndex + 1).toString().padStart(2, '0');

    let newDate: string;
    let targetDayNum: number;

    if (isCurrentRealMonthAndYear) {
      // Current real-world month & year defaults to today's date
      newDate = getLocalTodayDateString();
      targetDayNum = new Date().getDate();
    } else {
      // Non-current month/year starts on Date 1
      newDate = `${y}-${mStr}-01`;
      targetDayNum = 1;
    }

    setAppState((prev) => {
      const existing = prev.months[monthName];
      const savedForTargetDay = existing?.dailyEntries?.[targetDayNum];

      const sectionsToUse: [TimeEntry, TimeEntry, TimeEntry, TimeEntry] = savedForTargetDay
        ? JSON.parse(JSON.stringify(savedForTargetDay.sections))
        : [
            createEmptyTimeEntry(0),
            createEmptyTimeEntry(1),
            createEmptyTimeEntry(2),
            createEmptyTimeEntry(3),
          ];

      const nextState = {
        ...prev,
        selectedMonth: monthName,
        months: {
          ...prev.months,
          [monthName]: {
            ...existing,
            date: newDate,
            sections: sectionsToUse,
            dailyEntries: existing?.dailyEntries || {},
            manualHolidays: Array.isArray(existing?.manualHolidays) ? existing.manualHolidays : [],
            manualLeaves: Array.isArray(existing?.manualLeaves) ? existing.manualLeaves : [],
            dailyNotes: existing?.dailyNotes || {},
            billCount: existing?.billCount,
            salaryData: existing?.salaryData,
            lastSavedAt: existing?.lastSavedAt,
          },
        },
      };

      saveStorage(nextState);
      return nextState;
    });

    // Check if target day has 4th session to update showSection4
    const existingTargetDay = appState.months[monthName]?.dailyEntries?.[targetDayNum];
    if (existingTargetDay?.sections[3]?.startTime || existingTargetDay?.sections[3]?.endTime) {
      setShowSection4(true);
    } else {
      setShowSection4(false);
    }
  };

  // Select day number (1-31) from date strip
  const handleSelectDayNumber = (dayNum: number) => {
    const mIdx = MONTHS.indexOf(currentMonth as any);
    const y = currentYear;
    const mStr = (mIdx + 1).toString().padStart(2, '0');
    const dStr = dayNum.toString().padStart(2, '0');
    const newDateStr = `${y}-${mStr}-${dStr}`;

    const existingDayRecord = monthData.dailyEntries?.[dayNum];

    setAppState((prev) => {
      const currentM = prev.months[currentMonth] || {
        date: newDateStr,
        sections: [createEmptyTimeEntry(0), createEmptyTimeEntry(1), createEmptyTimeEntry(2), createEmptyTimeEntry(3)],
        dailyEntries: {},
      };

      const sectionsToUse: [TimeEntry, TimeEntry, TimeEntry, TimeEntry] = existingDayRecord
        ? JSON.parse(JSON.stringify(existingDayRecord.sections))
        : [
            createEmptyTimeEntry(0),
            createEmptyTimeEntry(1),
            createEmptyTimeEntry(2),
            createEmptyTimeEntry(3),
          ];

      const nextState = {
        ...prev,
        months: {
          ...prev.months,
          [currentMonth]: {
            ...currentM,
            date: newDateStr,
            sections: sectionsToUse,
            // Bill count is month-level, preserved across dates
          },
        },
      };

      saveStorage(nextState);
      return nextState;
    });

    if (existingDayRecord?.sections[3]?.startTime || existingDayRecord?.sections[3]?.endTime) {
      setShowSection4(true);
    } else {
      setShowSection4(false);
    }
  };

  // Handle manual Bill Count change for Bill Incentive (Month-level)
  const handleBillCountChange = (count: number | '') => {
    setAppState((prev) => {
      const cur = prev.months[currentMonth];
      const updatedMonth: MonthData = {
        ...cur,
        billCount: count === '' ? undefined : count,
      };
      const nextState = {
        ...prev,
        months: {
          ...prev.months,
          [currentMonth]: updatedMonth,
        },
      };
      saveStorage(nextState);
      const activeUid = auth.currentUser?.uid || currentUser?.uid;
      if (activeUid) {
        saveUserMonthData(activeUid, currentMonth, updatedMonth).catch((e) =>
          console.error('Firestore save bill count error:', e)
        );
      }
      return nextState;
    });
  };

  // Handle manual Holiday toggle for Day Selector
  const handleToggleHoliday = (dayNumber: number) => {
    setAppState((prev) => {
      const cur = prev.months[currentMonth] || {
        date: monthData.date,
        sections: monthData.sections,
        dailyEntries: {},
      };
      const currentHolidays = Array.isArray(cur.manualHolidays) ? [...cur.manualHolidays] : [];
      const currentLeaves = Array.isArray(cur.manualLeaves) ? [...cur.manualLeaves] : [];
      const idx = currentHolidays.indexOf(dayNumber);
      let updatedHolidays: number[];
      let updatedLeaves = currentLeaves;

      if (idx >= 0) {
        // Unmarking Holiday
        updatedHolidays = currentHolidays.filter((d) => d !== dayNumber);
        // If no time is logged for this day and not Sunday, revert to Leave
        const dayRecord = cur.dailyEntries?.[dayNumber];
        const daySections = dayRecord?.sections || (dayNumber === currentDayNumber ? cur.sections : undefined);
        const hasTime = daySections ? daySections.some((s) => (s.startTime && s.startTime.trim() !== '') || (s.endTime && s.endTime.trim() !== '')) : false;
        const isSun = isSunday(dayNumber, currentMonth, currentYear);
        const isPastOrCurr = isPastOrToday(dayNumber, currentMonth, currentYear);
        if (!hasTime && !isSun && isPastOrCurr && !updatedLeaves.includes(dayNumber)) {
          updatedLeaves = [...updatedLeaves, dayNumber].sort((a, b) => a - b);
        }
      } else {
        // Marking Holiday: add to holidays, remove from manualLeaves
        updatedHolidays = [...currentHolidays, dayNumber].sort((a, b) => a - b);
        updatedLeaves = currentLeaves.filter((d) => d !== dayNumber);
      }

      // Also update isHoliday/isLeave on dailyEntries if record exists
      const updatedDailyEntries = { ...(cur.dailyEntries || {}) };
      if (updatedDailyEntries[dayNumber]) {
        const isAddedHol = idx < 0;
        const daySections = updatedDailyEntries[dayNumber].sections;
        const hasTime = daySections ? daySections.some((s) => (s.startTime && s.startTime.trim() !== '') || (s.endTime && s.endTime.trim() !== '')) : false;
        const isSun = isSunday(dayNumber, currentMonth, currentYear);
        const isPastOrCurr = isPastOrToday(dayNumber, currentMonth, currentYear);
        updatedDailyEntries[dayNumber] = {
          ...updatedDailyEntries[dayNumber],
          isHoliday: isAddedHol,
          isLeave: !isAddedHol && !isSun && !hasTime && isPastOrCurr,
        };
      }

      const updatedMonth: MonthData = {
        ...cur,
        manualHolidays: updatedHolidays,
        manualLeaves: updatedLeaves,
        dailyEntries: updatedDailyEntries,
      };

      const nextState = {
        ...prev,
        months: {
          ...prev.months,
          [currentMonth]: updatedMonth,
        },
      };

      saveStorage(nextState);
      const activeUid = auth.currentUser?.uid || currentUser?.uid;
      if (activeUid) {
        saveUserMonthData(activeUid, currentMonth, updatedMonth).catch((e) =>
          console.error('Firestore save holiday error:', e)
        );
      }
      const isAdded = idx < 0;
      setLastSavedNotice(isAdded ? `Day ${dayNumber} marked as Holiday` : `Day ${dayNumber} unmarked from Holiday`);
      setTimeout(() => setLastSavedNotice(''), 2500);
      return nextState;
    });
  };

  // Handle manual Unpaid Leave toggle for Day Selector
  const handleToggleLeave = (dayNumber: number) => {
    setAppState((prev) => {
      const cur = prev.months[currentMonth] || {
        date: monthData.date,
        sections: monthData.sections,
        dailyEntries: {},
      };
      const currentLeaves = Array.isArray(cur.manualLeaves) ? [...cur.manualLeaves] : [];
      const currentHolidays = Array.isArray(cur.manualHolidays) ? [...cur.manualHolidays] : [];
      const idx = currentLeaves.indexOf(dayNumber);
      let updatedLeaves: number[];
      let updatedHolidays = currentHolidays;

      if (idx >= 0) {
        updatedLeaves = currentLeaves.filter((d) => d !== dayNumber);
      } else {
        updatedLeaves = [...currentLeaves, dayNumber].sort((a, b) => a - b);
        // Remove from manualHolidays if it was marked as holiday
        updatedHolidays = currentHolidays.filter((d) => d !== dayNumber);
      }

      // Also update isLeave on dailyEntries if record exists
      const updatedDailyEntries = { ...(cur.dailyEntries || {}) };
      if (updatedDailyEntries[dayNumber]) {
        updatedDailyEntries[dayNumber] = {
          ...updatedDailyEntries[dayNumber],
          isLeave: idx < 0,
          isHoliday: false,
        };
      }

      const updatedMonth: MonthData = {
        ...cur,
        manualLeaves: updatedLeaves,
        manualHolidays: updatedHolidays,
        dailyEntries: updatedDailyEntries,
      };

      const nextState = {
        ...prev,
        months: {
          ...prev.months,
          [currentMonth]: updatedMonth,
        },
      };

      saveStorage(nextState);
      const activeUid = auth.currentUser?.uid || currentUser?.uid;
      if (activeUid) {
        saveUserMonthData(activeUid, currentMonth, updatedMonth).catch((e) =>
          console.error('Firestore save leave error:', e)
        );
      }
      const isAdded = idx < 0;
      setLastSavedNotice(isAdded ? `Day ${dayNumber} marked as Leave` : `Day ${dayNumber} unmarked from Leave`);
      setTimeout(() => setLastSavedNotice(''), 2500);
      return nextState;
    });
  };

  // Handle manual Half Day toggle for Day Selector
  const handleToggleHalfDay = (dayNumber: number) => {
    setAppState((prev) => {
      const cur = prev.months[currentMonth] || {
        date: monthData.date,
        sections: monthData.sections,
        dailyEntries: {},
      };
      const currentHalfDays = Array.isArray(cur.manualHalfDays) ? [...cur.manualHalfDays] : [];
      const currentHolidays = Array.isArray(cur.manualHolidays) ? [...cur.manualHolidays] : [];
      const currentLeaves = Array.isArray(cur.manualLeaves) ? [...cur.manualLeaves] : [];

      const idx = currentHalfDays.indexOf(dayNumber);
      let updatedHalfDays: number[];
      let updatedHolidays = currentHolidays;
      let updatedLeaves = currentLeaves;

      if (idx >= 0) {
        updatedHalfDays = currentHalfDays.filter((d) => d !== dayNumber);
      } else {
        updatedHalfDays = [...currentHalfDays, dayNumber].sort((a, b) => a - b);
        // Remove from holidays and leaves if present
        updatedHolidays = currentHolidays.filter((d) => d !== dayNumber);
        updatedLeaves = currentLeaves.filter((d) => d !== dayNumber);
      }

      const updatedDailyEntries = { ...(cur.dailyEntries || {}) };
      if (updatedDailyEntries[dayNumber]) {
        updatedDailyEntries[dayNumber] = {
          ...updatedDailyEntries[dayNumber],
          isHalfDay: idx < 0,
          isHoliday: false,
          isLeave: false,
        };
      }

      const updatedMonth: MonthData = {
        ...cur,
        manualHalfDays: updatedHalfDays,
        manualHolidays: updatedHolidays,
        manualLeaves: updatedLeaves,
        dailyEntries: updatedDailyEntries,
      };

      const nextState = {
        ...prev,
        months: {
          ...prev.months,
          [currentMonth]: updatedMonth,
        },
      };

      saveStorage(nextState);
      const activeUid = auth.currentUser?.uid || currentUser?.uid;
      if (activeUid) {
        saveUserMonthData(activeUid, currentMonth, updatedMonth).catch((e) =>
          console.error('Firestore save half day error:', e)
        );
      }
      const isAdded = idx < 0;
      setLastSavedNotice(isAdded ? `Day ${dayNumber} marked as Half Day` : `Day ${dayNumber} unmarked from Half Day`);
      setTimeout(() => setLastSavedNotice(''), 2500);
      return nextState;
    });
  };

  // Explicit Save Handler: saves current day and automatically moves to the next day
  const handleExplicitSave = () => {
    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const dutyMins = parseDutyHoursToMinutes(salarySettings?.dailyDutyHours || '08:30');
    const halfDutyMinsThreshold = Math.floor(dutyMins / 2);
    const calcResult = calculateTotalDuration(monthData.sections);
    const earlyRules = getEarlyIncentiveOptions(salarySettings);
    const incentiveResult = calculateEarlyIncentive(monthData.sections, dutyMins, earlyRules);

    const isSun = isSunday(currentDayNumber, currentMonth, currentYear);
    const isManHol = (monthData.manualHolidays || []).includes(currentDayNumber);
    const isManLeave = (monthData.manualLeaves || []).includes(currentDayNumber);
    const isManHalf = (monthData.manualHalfDays || []).includes(currentDayNumber);
    const isOffDay = isSun || isManHol;
    const isHalfDay = !isOffDay && (isManHalf || (calcResult.totalMinutes > 0 && calcResult.totalMinutes <= halfDutyMinsThreshold));
    const effectiveEarlyInc = isOffDay ? 0 : (isHalfDay ? -earlyRules.latePenaltyAmount : incentiveResult.amount);

    let otDurationStr = '00 H 00 M';
    if (!isOffDay && calcResult.totalMinutes > 0) {
      if (isHalfDay) {
        otDurationStr = formatSignedOtMinutes(calcResult.totalMinutes - halfDutyMinsThreshold);
      } else {
        otDurationStr = formatSignedOtMinutes(calcResult.totalMinutes - dutyMins);
      }
    }

    // Requirement:
    // "Holiday or Sunday kku 'Early Incentive & OT Incentive' kidaiyathu, Ethavathu any Start & End Time irunthaley 1 day salary (Leave + Holiday Incentive) add aaganum"
    const hasAnyTime = monthData.sections.some((s) => (s.startTime && s.startTime.trim() !== '') || (s.endTime && s.endTime.trim() !== ''));
    const isPastOrCurr = isPastOrToday(currentDayNumber, currentMonth, currentYear);
    const actualIsLeave = !hasAnyTime && !isOffDay && isPastOrCurr;

    const existingDayNote =
      monthData.dailyNotes?.[currentDayNumber] ||
      monthData.dailyEntries?.[currentDayNumber]?.note ||
      '';

    const newDayRecord: DayRecord = {
      date: `${currentMonth} Date ${currentDayNumber}`,
      dayNumber: currentDayNumber,
      sections: JSON.parse(JSON.stringify(monthData.sections)),
      durations: calcResult.durations,
      totalDuration: calcResult.totalFormatted,
      otDuration: isOffDay ? '00 H 00 M' : otDurationStr,
      savedAt: timeStr,
      earlyIncentive: effectiveEarlyInc,
      isHoliday: isOffDay,
      isLeave: actualIsLeave,
      isHalfDay: isHalfDay,
      ...(existingDayNote.trim() ? { note: existingDayNote } : {}),
    };

    // Calculate next day number (advances to next day 1-31)
    const nextDayNumber = currentDayNumber < 31 ? currentDayNumber + 1 : 1;
    const mIdx = MONTHS.indexOf(currentMonth as any);
    const y = currentYear;
    const mStr = (mIdx + 1).toString().padStart(2, '0');
    const nextDStr = nextDayNumber.toString().padStart(2, '0');
    const nextDateStr = `${y}-${mStr}-${nextDStr}`;

    setAppState((prev) => {
      const cur = prev.months[currentMonth] || {
        date: monthData.date,
        sections: monthData.sections,
        dailyEntries: {},
      };

      const currentLeaves = Array.isArray(cur.manualLeaves) ? [...cur.manualLeaves] : [];
      let updatedLeaves = currentLeaves;
      if (hasAnyTime || !isPastOrCurr) {
        updatedLeaves = currentLeaves.filter((d) => d !== currentDayNumber);
      } else if (!isOffDay && !currentLeaves.includes(currentDayNumber)) {
        updatedLeaves = [...currentLeaves, currentDayNumber].sort((a, b) => a - b);
      }

      const updatedDailyEntries = {
        ...(cur.dailyEntries || {}),
        [currentDayNumber]: newDayRecord,
      };

      // Check if next day already has a saved record; if so, load it, otherwise fresh empty entries
      const existingNextDay = updatedDailyEntries[nextDayNumber];
      const nextSections: [TimeEntry, TimeEntry, TimeEntry, TimeEntry] = existingNextDay
        ? JSON.parse(JSON.stringify(existingNextDay.sections))
        : [
            createEmptyTimeEntry(0),
            createEmptyTimeEntry(1),
            createEmptyTimeEntry(2),
            createEmptyTimeEntry(3),
          ];

      const updatedMonth: MonthData = {
        ...cur,
        date: nextDateStr,
        sections: nextSections,
        manualLeaves: updatedLeaves,
        lastSavedAt: timeStr,
        dailyEntries: updatedDailyEntries,
      };

      const nextState = {
        ...prev,
        months: {
          ...prev.months,
          [currentMonth]: updatedMonth,
        },
      };

      saveStorage(nextState);
      const activeUid = auth.currentUser?.uid || currentUser?.uid;
      if (activeUid) {
        saveUserMonthData(activeUid, currentMonth, updatedMonth).catch((e) =>
          console.error('Firestore save explicit day error:', e)
        );
      }
      return nextState;
    });

    // Check if next day's 4th session has data to toggle visibility
    const existingNextDay = monthData.dailyEntries?.[nextDayNumber];
    if (existingNextDay?.sections[3]?.startTime || existingNextDay?.sections[3]?.endTime) {
      setShowSection4(true);
    } else {
      setShowSection4(false);
    }

    // Show centered Saved animation
    setSavedAnimationData({
      dayNumber: currentDayNumber,
      totalFormatted: calcResult.totalFormatted,
      otFormatted: calcResult.otFormatted,
      earlyIncentive: effectiveEarlyInc,
    });
    setShowSavedAnimation(true);

    setLastSavedNotice(`Day ${currentDayNumber} saved! Moved to Day ${nextDayNumber}`);
    setTimeout(() => {
      setLastSavedNotice('');
    }, 4500);
  };

  // Export current month report to Excel (.xlsx)
  const handleExportMonthExcel = async () => {
    const { exportMonthExcelReport } = await import('./utils/excelExporter');
    await exportMonthExcelReport(currentMonth, monthData);
  };

  // Export current month report to PDF (.pdf)
  const handleExportMonthPdf = async () => {
    const { exportMonthPdfReport } = await import('./utils/pdfExporter');
    await exportMonthPdfReport(currentMonth, monthData);
  };

  // Clear current active month data with in-app confirmation modal
  const handleClearCurrentMonth = () => {
    setConfirmModal({
      isOpen: true,
      title: `Clear ${currentMonth} Data?`,
      message: `Are you sure you want to clear all 31-day records and current session times for ${currentMonth}? This action cannot be undone.`,
      confirmLabel: `Clear ${currentMonth}`,
      isDanger: true,
      onConfirm: () => {
        const nextState = clearCurrentMonthData(appState, currentMonth);
        setAppState(nextState);
        const activeUid = auth.currentUser?.uid || currentUser?.uid;
        if (activeUid) {
          saveUserMonthData(activeUid, currentMonth, nextState.months[currentMonth]).catch((e) =>
            console.error('Firestore clear month error:', e)
          );
        }
        setConfirmModal((prev) => ({ ...prev, isOpen: false }));
        setLastSavedNotice(`Cleared ${currentMonth}`);
        setTimeout(() => setLastSavedNotice(''), 3000);
      },
    });
  };

  // Save specific day record from DayRecordsTable
  const handleSaveDayRecord = (dayNumber: number, record: DayRecord) => {
    setAppState((prev) => {
      const curMonth = prev.months[currentMonth];
      const updatedMonth: MonthData = {
        ...curMonth,
        dailyEntries: {
          ...curMonth.dailyEntries,
          [dayNumber]: record,
        },
      };
      const nextState = {
        ...prev,
        months: {
          ...prev.months,
          [currentMonth]: updatedMonth,
        },
      };
      saveStorage(nextState);
      const activeUid = auth.currentUser?.uid || currentUser?.uid;
      if (activeUid) {
        saveUserMonthData(activeUid, currentMonth, updatedMonth).catch((e) =>
          console.error('Firestore save day record error:', e)
        );
      }
      return nextState;
    });

    // Show centered Saved animation
    setSavedAnimationData({
      dayNumber,
      totalFormatted: record.totalDuration,
      otFormatted: record.otDuration,
      earlyIncentive: record.earlyIncentive,
      billIncentive: record.billIncentive,
    });
    setShowSavedAnimation(true);

    setLastSavedNotice(`Logged Day ${dayNumber}`);
    setTimeout(() => setLastSavedNotice(''), 3000);
  };

  // Delete day record with Yes / No confirmation dialog
  const handleDeleteDayRecord = (dayNumber: number) => {
    const num = Number(dayNumber);
    setConfirmModal({
      isOpen: true,
      title: `Delete Day ${num} Log?`,
      message: `Are you sure you want to delete the time log for ${currentMonth} Day ${num}? This will remove the recorded hours and overtime for this day.`,
      confirmLabel: `Yes, Delete`,
      isDanger: true,
      onConfirm: () => {
        setAppState((prev) => {
          const curMonth = prev.months[currentMonth];
          if (!curMonth) return prev;

          const updatedEntries = { ...(curMonth.dailyEntries || {}) };
          delete updatedEntries[num];
          delete updatedEntries[dayNumber];
          delete updatedEntries[String(dayNumber)];
          delete updatedEntries[String(num)];

          // If currently active day in editor is this day, reset editor sessions so old times don't linger
          const curDayNum = parseInt(curMonth.date.split('-')[2] || '1', 10);
          let activeSections = curMonth.sections;
          if (curDayNum === num) {
            activeSections = [
              createEmptyTimeEntry(0),
              createEmptyTimeEntry(1),
              createEmptyTimeEntry(2),
              createEmptyTimeEntry(3),
            ];
          }

          const updatedMonth: MonthData = {
            ...curMonth,
            sections: activeSections,
            dailyEntries: updatedEntries,
          };

          const nextState = {
            ...prev,
            months: {
              ...prev.months,
              [currentMonth]: updatedMonth,
            },
          };
          saveStorage(nextState);

          const activeUid = auth.currentUser?.uid || currentUser?.uid;
          if (activeUid) {
            deleteUserDayRecord(activeUid, currentMonth, num).catch((e) =>
              console.error('Firestore deleteUserDayRecord error:', e)
            );
            saveUserMonthData(activeUid, currentMonth, updatedMonth).catch((e) =>
              console.error('Firestore delete day record saveUserMonthData error:', e)
            );
          }
          return nextState;
        });

        setConfirmModal((prev) => ({ ...prev, isOpen: false }));
        setLastSavedNotice(`Deleted Day ${num} record`);
        setTimeout(() => setLastSavedNotice(''), 3000);
      },
    });
  };

  // Load a saved day's entries into the main editor cards
  const handleLoadDayRecordToSheet = (record: DayRecord) => {
    const mIdx = MONTHS.indexOf(currentMonth as any);
    const y = currentYear;
    const mStr = (mIdx + 1).toString().padStart(2, '0');
    const dStr = record.dayNumber.toString().padStart(2, '0');
    const newDateStr = `${y}-${mStr}-${dStr}`;

    setAppState((prev) => {
      const cur = prev.months[currentMonth];
      return {
        ...prev,
        months: {
          ...prev.months,
          [currentMonth]: {
            ...cur,
            date: newDateStr,
            sections: JSON.parse(JSON.stringify(record.sections)),
          },
        },
      };
    });
    if (record.sections[3]?.startTime || record.sections[3]?.endTime) {
      setShowSection4(true);
    }
    setMobileTab('attendance');
  };

  // Save Salary Settings handler
  const handleSaveSalarySettings = (newSettings: SalarySettings) => {
    setSalarySettings(newSettings);
    saveSalarySettings(newSettings);
    setLastSavedNotice('Salary settings saved successfully');
    setTimeout(() => {
      setLastSavedNotice('');
    }, 3000);
    const activeUid = auth.currentUser?.uid || currentUser?.uid;
    if (activeUid) {
      saveUserSalarySettings(activeUid, newSettings).catch((e) =>
        console.error('Firestore save salary settings error:', e)
      );
    }
  };

  // Full JSON Backup export
  const handleExportFullBackup = () => {
    const payload = buildFullBackupPayload({
      storage: appState,
      salarySettings,
      advanceLoans,
      expenses,
    });
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `SalaryBro_Backup_${getLocalTodayDateString()}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setLastSavedNotice('Full backup (.json) downloaded');
    setTimeout(() => setLastSavedNotice(''), 3000);
  };

  // Full JSON Backup restore (with in-app confirmation modal)
  const handleImportFullBackup = async (file: File) => {
    try {
      const text = await file.text();
      const backup = parseFullBackupPayload(text);
      if (!backup) {
        setLastSavedNotice('Invalid backup file. Please choose a valid SalaryBro .json backup.');
        setTimeout(() => setLastSavedNotice(''), 4000);
        return;
      }

      setConfirmModal({
        isOpen: true,
        title: 'Restore Full Backup?',
        message: `This will restore saved attendance months, settings, advances, and expenses from ${backup.exportedAt.split('T')[0]}.`,
        confirmLabel: 'Restore Data',
        isDanger: false,
        onConfirm: () => {
          setAppState(backup.storage);
          saveStorage(backup.storage);
          const mergedSettings = backup.salarySettings
            ? ({ ...DEFAULT_SALARY_SETTINGS, ...backup.salarySettings } as SalarySettings)
            : salarySettings;
          if (backup.salarySettings) {
            setSalarySettings(mergedSettings);
            saveSalarySettings(mergedSettings);
          }
          setAdvanceLoans(backup.advanceLoans);
          saveAdvanceLoans(backup.advanceLoans);
          setExpenses(backup.expenses);
          saveExpenseClaims(backup.expenses);

          const activeUid = auth.currentUser?.uid || currentUser?.uid;
          if (activeUid) {
            saveAllUserMonthsData(activeUid, backup.storage.months).catch((e) =>
              console.error('Firestore restore months error:', e)
            );
            if (backup.salarySettings) {
              saveUserSalarySettings(activeUid, mergedSettings).catch((e) =>
                console.error('Firestore restore settings error:', e)
              );
            }
            saveUserAdvanceLoans(activeUid, backup.advanceLoans).catch((e) =>
              console.error('Firestore restore loans error:', e)
            );
            saveUserExpenseClaims(activeUid, backup.expenses).catch((e) =>
              console.error('Firestore restore expenses error:', e)
            );
          }

          setConfirmModal((prev) => ({ ...prev, isOpen: false }));
          setLastSavedNotice('Backup restored successfully');
          setTimeout(() => setLastSavedNotice(''), 3500);
        },
      });
    } catch {
      setLastSavedNotice('Could not read the selected backup file.');
      setTimeout(() => setLastSavedNotice(''), 3500);
    }
  };

  // Update Month-wise Salary Data (Early/Bill Incentive Manual, PF, ESI, Advance, etc.)
  const handleUpdateSalaryData = (updatedSalaryData: MonthSalaryData) => {
    setAppState((prev) => {
      const curMonthObj = prev.months[currentMonth] || {
        date: new Date().toISOString().split('T')[0],
        sections: [createEmptyTimeEntry(0), createEmptyTimeEntry(1), createEmptyTimeEntry(2), createEmptyTimeEntry(3)],
        dailyEntries: {},
      };
      const updatedMonth: MonthData = {
        ...curMonthObj,
        salaryData: updatedSalaryData,
        billCount: updatedSalaryData.billCount,
      };
      const nextState = {
        ...prev,
        months: {
          ...prev.months,
          [currentMonth]: updatedMonth,
        },
      };
      saveStorage(nextState);
      const activeUid = auth.currentUser?.uid || currentUser?.uid;
      if (activeUid) {
        saveUserMonthData(activeUid, currentMonth, updatedMonth).catch((e) =>
          console.error('Firestore update salary data error:', e)
        );
      }
      return nextState;
    });
  };

  const isCurrentOffDay = isCurrentSunday || isCurrentManualHoliday;

  const hasAnyActiveSessionTimes = (monthData.sections || []).some(
    (s) => (typeof s.startTime === 'string' && s.startTime.trim() !== '') || (typeof s.endTime === 'string' && s.endTime.trim() !== '')
  );

  // Calculate total duration & early incentive for current active month sections
  const dutyMins = parseDutyHoursToMinutes(salarySettings?.dailyDutyHours || '08:30');
  const halfDutyMinsThreshold = Math.floor(dutyMins / 2);
  const rawTotalCalc = calculateTotalDuration(monthData.sections);
  const rawEarlyInc = calculateEarlyIncentive(monthData.sections, dutyMins, getEarlyIncentiveOptions(salarySettings));

  // Find most recent previous saved day with time entries for 1-tap "Copy Prev"
  const previousSavedDay = (() => {
    const entries = monthData.dailyEntries || {};
    const candidates = (Object.values(entries) as DayRecord[])
      .filter(
        (rec) =>
          Boolean(rec) &&
          Number(rec.dayNumber) < currentDayNumber &&
          Array.isArray(rec.sections) &&
          rec.sections.some((s) => (s.startTime && s.startTime.trim()) || (s.endTime && s.endTime.trim()))
      )
      .sort((a, b) => Number(b.dayNumber) - Number(a.dayNumber));
    return candidates[0] || null;
  })();

  const handleCopyPreviousDay = () => {
    if (!previousSavedDay) return;
    const copiedSections = JSON.parse(JSON.stringify(previousSavedDay.sections)) as [
      TimeEntry,
      TimeEntry,
      TimeEntry,
      TimeEntry
    ];
    setAppState((prev) => {
      const cur = prev.months[currentMonth] || createDefaultMonthData();
      const nextState = {
        ...prev,
        months: {
          ...prev.months,
          [currentMonth]: {
            ...cur,
            sections: copiedSections,
          },
        },
      };
      saveStorage(nextState);
      return nextState;
    });
    if (copiedSections[3]?.startTime || copiedSections[3]?.endTime) {
      setShowSection4(true);
    }
    setLastSavedNotice(`Copied times from Day ${previousSavedDay.dayNumber}`);
    setTimeout(() => setLastSavedNotice(''), 2500);
  };

  const isCurrentManHalf = (monthData.manualHalfDays || []).includes(currentDayNumber);
  const isCurrentHalfDay = !isCurrentOffDay && (isCurrentManHalf || (rawTotalCalc.totalMinutes > 0 && rawTotalCalc.totalMinutes <= halfDutyMinsThreshold));

  let activeOtMinutes = 0;
  let activeOtFormatted = '00 H 00 M';
  if (!isCurrentOffDay && rawTotalCalc.totalMinutes > 0) {
    if (isCurrentHalfDay) {
      activeOtMinutes = rawTotalCalc.totalMinutes - halfDutyMinsThreshold;
      activeOtFormatted = formatSignedOtMinutes(activeOtMinutes);
    } else {
      activeOtMinutes = rawTotalCalc.totalMinutes - dutyMins;
      activeOtFormatted = formatSignedOtMinutes(activeOtMinutes);
    }
  }

  // Requirement:
  // "Holiday or Sunday kku 'Early Incentive & OT Incentive' kidaiyathu, Ethavathu any Start & End Time irunthaley 1 day salary (Leave + Holiday Incentive) add aaganum"
  const totalCalculation = {
    ...rawTotalCalc,
    totalFormatted: isCurrentOffDay && rawTotalCalc.totalMinutes > 0 ? `${rawTotalCalc.totalFormatted} (Ref)` : rawTotalCalc.totalFormatted,
    otFormatted: activeOtFormatted,
    otMinutes: activeOtMinutes,
  };

  const earlyIncentiveCalculation: EarlyIncentiveResult = isCurrentOffDay
    ? {
        amount: 0,
        formatted: '0',
        reason: isCurrentSunday
          ? 'Sunday (Holiday — No OT / Early Incentive)'
          : 'Holiday (No OT / Early Incentive)',
        hasEntries: rawEarlyInc.hasEntries,
      }
    : rawEarlyInc;

  const isViewingToday =
    currentMonth === getCurrentMonthName() &&
    currentYear === new Date().getFullYear() &&
    currentDayNumber === new Date().getDate();
  const activeOpenSessionIdx = findActiveOpenSessionIndex(monthData.sections);
  const activeNextEmptyIdx = findNextEmptySessionIndex(monthData.sections);

  return (
    <div className="min-h-screen bg-[#F1F4F8] px-2.5 pt-2.5 sm:px-3 sm:pt-3 xl:px-0 xl:pt-0 pb-[72px] xl:pb-0 flex flex-col w-full">
      {/* 1. OVERALL APPLICATION CONTAINER */}
      <div className="flex-1 min-w-0 w-full bg-transparent sm:bg-white border-0 sm:border sm:border-slate-200/80 xl:border-0 rounded-none sm:rounded-[20px] xl:rounded-none p-0 sm:p-4 sm:pb-3 lg:px-6 lg:py-4 xl:px-7 xl:py-4 shadow-none sm:shadow-[0_1px_2px_rgba(9,13,22,0.03),0_18px_42px_-18px_rgba(9,13,22,0.1)] xl:shadow-none flex flex-col gap-4">
        {/* 2. TOP HEADER / FLOATING PC COMMAND BAR */}
        <Header
          selectedMonth={currentMonth}
          selectedYear={currentYear}
          onSelectMonth={handleSelectMonth}
          hasSavedData={hasSavedDataForCurrentDay}
          activeTab={mobileTab}
          subViewOrigin={subViewOrigin}
          onChangeTab={handleNavTabChange}
          isAdmin={isUserAdmin(currentUser)}
          currentUser={currentUser}
          onOpenSettings={() => setIsSalaryModalOpen(true)}
          onOpenSalarySlip={() => setIsSalarySlipOpen(true)}
        />

        {/* DAILY 7:30 PM TIME UPDATE REMINDER NOTIFICATION BANNER */}
        {activeReminderAlert && (
          <div
            role="status"
            aria-live="polite"
            className="sb-hero-obsidian text-white rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sb-pop-in"
          >
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center shrink-0">
                <BellRing className="w-4 h-4 text-emerald-300 sb-bell-ring" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-display text-xs sm:text-sm font-bold text-white leading-snug break-words">
                    {activeReminderAlert.title}
                  </span>
                  <span className="text-[11px] font-mono font-semibold text-emerald-300">
                    · {activeReminderAlert.timeLabel}
                  </span>
                </div>
                <p className="text-xs text-slate-300 mt-0.5 leading-snug break-words">
                  {activeReminderAlert.message}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  stopReminderSound();
                  setActiveReminderAlert(null);
                  handleGoToTodayAttendance();
                }}
                className="flex-1 sm:flex-none px-3.5 py-2 rounded-xl bg-white hover:bg-emerald-50 text-slate-900 font-bold text-xs transition-colors cursor-pointer whitespace-nowrap active:scale-95"
              >
                Update Time Now
              </button>
              <button
                type="button"
                onClick={() => {
                  stopReminderSound();
                  setActiveReminderAlert(null);
                }}
                className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0 active:scale-95"
                aria-label="Dismiss Reminder"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* TRANSIENT ACTION FEEDBACK TOAST */}
        {lastSavedNotice && (
          <div className="bg-[#090D16] text-white border border-slate-800 rounded-xl px-4 py-2.5 text-xs font-semibold flex items-center justify-between gap-2 shadow-sm sb-pop-in">
            <span className="flex items-center gap-2 break-words leading-snug">
              <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              {lastSavedNotice}
            </span>
            <button
              type="button"
              onClick={() => setLastSavedNotice('')}
              className="text-slate-400 hover:text-white cursor-pointer shrink-0"
              aria-label="Dismiss message"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* 3A. HOME DASHBOARD VIEW */}
        {mobileTab === 'home' && (
          <HomeDashboard
            selectedMonth={currentMonth}
            monthData={monthData}
            todayMonthData={appState.months[getCurrentMonthName()]}
            allMonths={appState.months}
            advanceLoans={advanceLoans}
            expenses={expenses}
            settings={salarySettings}
            onPunchInOut={handlePunchInOut}
            onGoToTodayAttendance={handleGoToTodayAttendance}
            onGoToSalary={() => openSubView('salary', 'home')}
            onGoToMonthLog={() => setMobileTab('monthLog')}
            onGoToLoans={() => openSubView('loans', 'home')}
            onGoToYearly={() => openSubView('yearly', 'home')}
            onGoToPlanner={() => openSubView('planner', 'home')}
            onGoToExpenses={() => openSubView('expenses', 'home')}
          />
        )}

        {/* 3B. DAILY ATTENDANCE WORKSPACE */}
        {mobileTab === 'attendance' && (
          <div className="w-full flex flex-col gap-3">
            <div className="flex flex-col gap-3 w-full">
              {/* DATE SELECTOR (DAYS 1 TO 31) */}
              <DateSelector
                currentDate={monthData.date}
                selectedMonth={currentMonth}
                dailyEntries={monthData.dailyEntries || {}}
                manualHolidays={monthData.manualHolidays || []}
                manualLeaves={monthData.manualLeaves || []}
                manualHalfDays={monthData.manualHalfDays || []}
                dailyDutyHours={salarySettings.dailyDutyHours}
                activeSections={monthData.sections}
                hasSavedData={hasSavedDataForCurrentDay}
                onSelectDayNumber={handleSelectDayNumber}
                onSelectMonth={handleSelectMonth}
                onToggleHoliday={handleToggleHoliday}
                onToggleLeave={handleToggleLeave}
                onToggleHalfDay={handleToggleHalfDay}
              />

              {/* SESSIONS SECTION */}
              <div className="w-full flex flex-col gap-2.5">
                <div className="flex items-center justify-between px-0.5 gap-2">
                  <div>
                    <span className="text-[13px] font-bold tracking-[-0.01em] text-[#090D16] block">
                      Work Sessions
                    </span>
                    {/* HOLIDAY & LEAVE STATUS BELOW DAILY WORK SESSIONS TEXT */}
                    {isCurrentSunday && (
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-sky-700 mt-0.5">
                        Sunday · {hasAnyActiveSessionTimes || !!monthData.dailyEntries?.[currentDayNumber] ? 'Worked (1 Day Holiday Bonus)' : 'Weekly Off'}
                      </span>
                    )}
                    {isCurrentManualHoliday && !isCurrentSunday && (
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-amber-700 mt-0.5">
                        <Palmtree className="w-3 h-3 text-amber-600" />
                        Holiday · Off Day (Not Deducted)
                      </span>
                    )}
                    {isCurrentManualLeave && !isCurrentSunday && !isCurrentManualHoliday && (
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-rose-700 mt-0.5">
                        <UserX className="w-3 h-3 text-rose-600" />
                        Unpaid Leave · 1 Day Deducted
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {previousSavedDay && !hasAnyActiveSessionTimes && (
                      <button
                        type="button"
                        onClick={handleCopyPreviousDay}
                        className="px-3 py-1.5 rounded-xl sb-btn-primary inline-flex items-center gap-1.5 cursor-pointer text-xs font-bold whitespace-nowrap shrink-0"
                        title={`Copy session times from Day ${previousSavedDay.dayNumber}`}
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy D{previousSavedDay.dayNumber}</span>
                      </button>
                    )}

                    {hasAnyActiveSessionTimes && (
                      <button
                        type="button"
                        onClick={handleResetCurrentSessions}
                        className="p-1.5 sm:px-3 sm:py-1.5 rounded-xl bg-white hover:bg-rose-50 text-slate-600 hover:text-rose-700 border border-slate-200 hover:border-rose-200 transition-all inline-flex items-center gap-1.5 cursor-pointer text-xs font-semibold whitespace-nowrap shrink-0"
                        title="Cancel / Reset session entries (clear loaded record)"
                        aria-label="Cancel or reset current session entries"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Reset</span>
                      </button>
                    )}

                    {/* Optional Section 4 Toggle */}
                    {!showSection4 ? (
                      <button
                        type="button"
                        onClick={() => setShowSection4(true)}
                        className="p-1.5 sm:px-3 sm:py-1.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 hover:text-slate-900 border border-slate-200 transition-all inline-flex items-center gap-1.5 cursor-pointer text-xs font-semibold whitespace-nowrap shrink-0"
                        title="Add Session 4 (Overtime / Night)"
                        aria-label="Add Session 4 (Overtime / Night)"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Add Overtime</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          handleClearSingleSection(3);
                          setShowSection4(false);
                        }}
                        className="p-1.5 sm:px-3 sm:py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900 border border-slate-200 transition-all inline-flex items-center gap-1.5 cursor-pointer text-xs font-semibold whitespace-nowrap shrink-0"
                        title="Hide Session 4"
                        aria-label="Hide Session 4"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Hide S4</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* 3 EQUAL COMPACT CARDS IN A ROW (or 4 if expanded) */}
                <div
                  className={`grid grid-cols-1 sm:grid-cols-2 ${
                    showSection4 ? 'lg:grid-cols-2 2xl:grid-cols-4' : 'lg:grid-cols-3'
                  } gap-3 items-stretch w-full`}
                >
                  {/* CARD 01: Morning / Session 1 */}
                  <TimeSection
                    sectionIndex={0}
                    entry={monthData.sections[0]}
                    onChange={(updated) => handleSectionChange(0, updated)}
                    onClearSection={() => handleClearSingleSection(0)}
                    title="Morning"
                    subtitle="Session 1"
                  />

                  {/* CARD 02: Afternoon / Session 2 */}
                  <TimeSection
                    sectionIndex={1}
                    entry={monthData.sections[1]}
                    onChange={(updated) => handleSectionChange(1, updated)}
                    onClearSection={() => handleClearSingleSection(1)}
                    title="Afternoon"
                    subtitle="Session 2"
                  />

                  {/* CARD 03: Evening / Session 3 */}
                  <TimeSection
                    sectionIndex={2}
                    entry={monthData.sections[2]}
                    onChange={(updated) => handleSectionChange(2, updated)}
                    onClearSection={() => handleClearSingleSection(2)}
                    title="Evening"
                    subtitle="Session 3"
                  />

                  {/* OPTIONAL CARD 04: Overtime / Night */}
                  {showSection4 && (
                    <TimeSection
                      sectionIndex={3}
                      entry={monthData.sections[3]}
                      onChange={(updated) => handleSectionChange(3, updated)}
                      onClearSection={() => handleClearSingleSection(3)}
                      title="Overtime"
                      subtitle="Night Session"
                    />
                  )}
                </div>
              </div>

              {/* COMPACT DAILY SHIFT NOTE BAR */}
              <div className="w-full sb-card rounded-2xl px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-2.5">
                <div className="flex items-center gap-2 shrink-0">
                  <StickyNote className="w-4 h-4 text-slate-400 shrink-0" />
                  <label
                    htmlFor="attendance-daily-note"
                    className="text-xs font-semibold text-slate-700 whitespace-nowrap"
                  >
                    Day {currentDayNumber} Note
                  </label>
                </div>

                <div className="flex items-center gap-2 flex-1 min-w-0">
                  <input
                    id="attendance-daily-note"
                    type="text"
                    value={
                      monthData.dailyNotes?.[currentDayNumber] ??
                      monthData.dailyEntries?.[currentDayNumber]?.note ??
                      ''
                    }
                    onChange={(e) => handleSaveDayNote(currentDayNumber, e.target.value)}
                    placeholder="Add shift note (client site, petrol ₹150, late bus)..."
                    className="w-full px-3 py-2 bg-slate-50 hover:bg-white focus:bg-white border border-slate-200 focus:border-[#090D16] focus:ring-2 focus:ring-[#090D16]/10 rounded-xl text-xs text-[#090D16] placeholder:text-slate-400 outline-none transition-all"
                  />
                  {(monthData.dailyNotes?.[currentDayNumber] ||
                    monthData.dailyEntries?.[currentDayNumber]?.note) && (
                    <button
                      type="button"
                      onClick={() => handleSaveDayNote(currentDayNumber, '')}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer shrink-0"
                      title="Clear Day Note"
                      aria-label="Clear Day Note"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openSubView('expenses', 'profile')}
                    className="px-3 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200/90 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    title="Open Notes & Petrol Expense Claims"
                  >
                    Claims
                  </button>
                </div>
              </div>

              {/* TOTAL WORKING TIME SECTION WITH EARLY INCENTIVE */}
              <TotalSection
                totalFormatted={totalCalculation.totalFormatted}
                otFormatted={totalCalculation.otFormatted}
                earlyIncentive={earlyIncentiveCalculation}
                onSave={handleExplicitSave}
              />
            </div>
          </div>
        )}

        {/* 3B-2. MONTHLY LOG WORKSPACE (Dedicated Log Tab) */}
        {mobileTab === 'monthLog' && (
          <div className="w-full flex flex-col flex-1 min-h-0">
            <DayRecordsTable
              selectedMonth={currentMonth}
              monthData={monthData}
              settings={salarySettings}
              dailyEntries={monthData.dailyEntries || {}}
              manualHolidays={monthData.manualHolidays || []}
              manualLeaves={monthData.manualLeaves || []}
              manualHalfDays={monthData.manualHalfDays || []}
              onToggleHoliday={handleToggleHoliday}
              onToggleLeave={handleToggleLeave}
              currentSections={monthData.sections}
              currentDate={monthData.date}
              dailyDutyHours={salarySettings.dailyDutyHours}
              onSaveDayRecord={handleSaveDayRecord}
              onDeleteDayRecord={handleDeleteDayRecord}
              onLoadDayRecordToSheet={handleLoadDayRecordToSheet}
            />
          </div>
        )}

        {/* 3C. MONTHLY SALARY BREAKDOWN (EARNINGS, LEAVE+HOLIDAY INCENTIVE, DEDUCTIONS) */}
        {mobileTab === 'salary' && (
          <MonthlySalarySection
            selectedMonth={currentMonth}
            monthData={monthData}
            settings={salarySettings}
            onUpdateSalaryData={handleUpdateSalaryData}
            onOpenSettings={() => setIsSalaryModalOpen(true)}
            onOpenLoans={() => setMobileTab('loans')}
            onBack={() => setMobileTab(subViewOrigin)}
          />
        )}

        {/* 3D. ADVANCE & LOAN TRACKER */}
        {mobileTab === 'loans' && (
          <AdvanceLoanTracker
            selectedMonth={currentMonth}
            monthData={monthData}
            settings={salarySettings}
            items={advanceLoans}
            onSaveItems={handleSaveAdvanceLoans}
            onUpdateSalaryData={handleUpdateSalaryData}
            onBack={() => setMobileTab(subViewOrigin)}
            onGoToSalary={() => setMobileTab('salary')}
          />
        )}

        {/* 3E. YEARLY SUMMARY & MONTH COMPARISON */}
        {mobileTab === 'yearly' && (
          <YearlyComparisonView
            selectedMonth={currentMonth}
            selectedYear={currentYear}
            allMonths={appState.months}
            settings={salarySettings}
            onSelectMonthAndOpen={(targetMonth, targetTab) => {
              handleSelectMonth(targetMonth, currentYear);
              setMobileTab(targetTab);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onBack={() => setMobileTab(subViewOrigin)}
          />
        )}

        {/* 3F. MONTHLY TARGET & OT PLANNER */}
        {mobileTab === 'planner' && (
          <SalaryTargetPlanner
            selectedMonth={currentMonth}
            monthData={monthData}
            settings={salarySettings}
            onUpdateSalaryData={handleUpdateSalaryData}
            onOpenSettings={() => setIsSalaryModalOpen(true)}
            onBack={() => setMobileTab(subViewOrigin)}
          />
        )}

        {/* 3G. DAILY NOTES & EXPENSE / PETROL CLAIMS */}
        {mobileTab === 'expenses' && (
          <ExpenseNotesTracker
            selectedMonth={currentMonth}
            monthData={monthData}
            expenses={expenses}
            onSaveExpenses={handleSaveExpenses}
            onSaveDayNote={handleSaveDayNote}
            onOpenDayInAttendance={(dayNum) => {
              handleSelectDayNumber(dayNum);
              setMobileTab('attendance');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onBack={() => setMobileTab(subViewOrigin)}
          />
        )}

        {/* 3H. PROFILE & CONTROLS VIEW */}
        {mobileTab === 'profile' && (
          <ProfileView
            selectedMonth={currentMonth}
            monthData={monthData}
            settings={salarySettings}
            advanceLoans={advanceLoans}
            expenses={expenses}
            currentUser={currentUser}
            emailVerifiedOverride={isEmailVerified}
            syncStatus={syncStatus}
            isSyncing={isSyncing}
            onOpenAuth={() => setIsAuthModalOpen(true)}
            onSignOut={() => {
              signOut(auth)
                .then(() => {
                  setLastSavedNotice('Logged out successfully.');
                  setTimeout(() => setLastSavedNotice(''), 3000);
                })
                .catch((err) => {
                  console.error('Logout failed:', err);
                });
            }}
            onSyncNow={handleSyncNow}
            onOpenSettings={() => setIsSalaryModalOpen(true)}
            onOpenSalarySlip={() => setIsSalarySlipOpen(true)}
            onGoToSalary={() => openSubView('salary', 'profile')}
            onGoToLoans={() => openSubView('loans', 'profile')}
            onGoToYearly={() => openSubView('yearly', 'profile')}
            onGoToPlanner={() => openSubView('planner', 'profile')}
            onGoToExpenses={() => openSubView('expenses', 'profile')}
            onExportPdf={handleExportMonthPdf}
            onExportExcel={handleExportMonthExcel}
            onExportBackup={handleExportFullBackup}
            onImportBackup={handleImportFullBackup}
            onClearCurrentMonth={handleClearCurrentMonth}
            isAdmin={isUserAdmin(currentUser)}
            onGoToAdmin={() => openSubView('admin', 'profile')}
          />
        )}

        {/* 3I. ADMIN DASHBOARD (Restricted strictly to Admin account) */}
        {mobileTab === 'admin' && !authInitialized && (
          <div className="w-full py-16 flex items-center justify-center">
            <div className="w-6 h-6 rounded-full border-2 border-slate-300 border-t-[#090D16] animate-spin" />
          </div>
        )}
        {mobileTab === 'admin' && authInitialized && isUserAdmin(currentUser) && (
          <AdminDashboard
            currentUser={currentUser}
            selectedMonth={currentMonth}
            selectedYear={currentYear}
            onChangeMonth={(m, y) => handleSelectMonth(m, y ?? currentYear)}
            onBack={() => setMobileTab(subViewOrigin)}
          />
        )}

        {/* 4. FOOTER */}
        <footer className="w-full mt-auto pt-3 pb-0.5 border-t border-slate-200/75 flex items-center justify-center text-center text-[11px] leading-none text-slate-400 font-medium tracking-wide shrink-0">
          <span className="font-display font-semibold text-slate-600">SalaryBro</span>
          <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
          <span>Powered by </span>
          <a
            href="https://karthickg.vercel.app/"
            target="_blank"
            rel="noopener noreferrer"
            className="ml-1 font-semibold text-slate-700 hover:text-slate-900 underline underline-offset-2 decoration-slate-300 transition-colors cursor-pointer"
          >
            Karthi Designer
          </a>
        </footer>
      </div>

      {/* MOBILE BOTTOM NAVIGATION (Home, Attendance, Monthly Log, Profile) */}
      <MobileBottomNav
        activeTab={mobileTab}
        subViewOrigin={subViewOrigin}
        onChangeTab={handleNavTabChange}
        loggedDaysCount={Object.keys(monthData.dailyEntries || {}).length}
      />

      {/* IN-APP CONFIRMATION MODAL FOR CLEARING MONTH */}
      <ConfirmationModal
        isOpen={confirmModal.isOpen}
        title={confirmModal.title}
        message={confirmModal.message}
        confirmLabel={confirmModal.confirmLabel}
        isDanger={confirmModal.isDanger}
        onConfirm={confirmModal.onConfirm}
        onCancel={() => setConfirmModal((prev) => ({ ...prev, isOpen: false }))}
      />

      {/* CENTERED SAVED ANIMATION OVERLAY (1 second) */}
      <SavedSuccessAnimation
        show={showSavedAnimation}
        onDismiss={() => setShowSavedAnimation(false)}
        dayNumber={savedAnimationData.dayNumber}
        totalFormatted={savedAnimationData.totalFormatted}
        otFormatted={savedAnimationData.otFormatted}
        earlyIncentive={savedAnimationData.earlyIncentive}
        billIncentive={savedAnimationData.billIncentive}
      />

      {/* SALARY SETTINGS & HR MANAGEMENT MODAL */}
      <SalarySettingsModal
        isOpen={isSalaryModalOpen}
        onClose={() => setIsSalaryModalOpen(false)}
        selectedMonth={currentMonth}
        monthData={monthData}
        settings={salarySettings}
        onSaveSettings={handleSaveSalarySettings}
      />

      {/* VIEW SALARY SLIP MODAL */}
      <SalarySlipModal
        isOpen={isSalarySlipOpen}
        onClose={() => setIsSalarySlipOpen(false)}
        selectedMonth={currentMonth}
        monthData={monthData}
        settings={salarySettings}
      />

      {/* CLOUD AUTH & FIRESTORE SYNC MODAL */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        currentUser={currentUser}
        onSyncNow={handleSyncNow}
        isSyncing={isSyncing}
        lastSyncedNotice={lastSyncedNotice}
        syncStatus={syncStatus}
        onEmailVerifiedChange={setIsEmailVerified}
      />

      {/* RIGHT-SIDE MENU DRAWER & 7:30 PM REMINDER SETTINGS */}
      <MenuDrawer
        isOpen={isMenuOpen}
        onClose={() => setIsMenuOpen(false)}
        activeTab={mobileTab}
        selectedMonth={currentMonth}
        currentUser={currentUser}
        reminderConfig={reminderConfig}
        notificationPermission={notificationPermission}
        onUpdateReminderConfig={handleUpdateReminderConfig}
        onRequestNotificationPermission={handleRequestNotificationPermission}
        onTestReminder={() => {
          void fireDailyReminderNotification(true);
        }}
        onNavigate={(tab, origin) => {
          if (origin) {
            openSubView(tab, origin);
          } else {
            handleNavTabChange(tab);
          }
        }}
        onOpenSettings={() => setIsSalaryModalOpen(true)}
        onOpenSalarySlip={() => setIsSalarySlipOpen(true)}
        onOpenAuth={() => setIsAuthModalOpen(true)}
        onExportPdf={handleExportMonthPdf}
        onExportExcel={handleExportMonthExcel}
      />
    </div>
  );
}
