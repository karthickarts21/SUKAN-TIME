import { AdvanceLoanItem, AllMonthsData, AppStorage, ExpenseClaimItem, MonthData, TimeEntry } from '../types';

export const STORAGE_KEY = 'TIME_CALCULATOR_DATA';

export const MONTHS = [
  'JANUARY',
  'FEBRUARY',
  'MARCH',
  'APRIL',
  'MAY',
  'JUNE',
  'JULY',
  'AUGUST',
  'SEPTEMBER',
  'OCTOBER',
  'NOVEMBER',
  'DECEMBER',
] as const;

/**
 * Creates an empty time entry for a specific session index:
 * - Index 0 (Morning): AM -> PM (Empty times)
 * - Index 1 (Afternoon): PM -> PM (Empty times)
 * - Index 2 (Evening): PM -> PM (Empty times)
 * - Index 3 (Overtime): PM -> PM (Empty times)
 */
export function createEmptyTimeEntry(index: number = 0): TimeEntry {
  const isPM = index === 1 || index === 2 || index === 3;
  return {
    startTime: '',
    startPeriod: isPM ? 'PM' : 'AM',
    endTime: '',
    endPeriod: 'PM',
  };
}

export function getLocalTodayDateString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = (now.getMonth() + 1).toString().padStart(2, '0');
  const day = now.getDate().toString().padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getCurrentMonthName(): string {
  const currentMonthIdx = new Date().getMonth();
  return MONTHS[currentMonthIdx] || 'OCTOBER';
}

export function createDefaultMonthData(): MonthData {
  const today = getLocalTodayDateString();
  return {
    date: today,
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
    lastSavedAt: undefined,
  };
}

export function createInitialStorage(): AppStorage {
  const months: AllMonthsData = {};
  MONTHS.forEach((month) => {
    months[month] = createDefaultMonthData();
  });

  const defaultMonth = getCurrentMonthName();

  return {
    selectedMonth: defaultMonth,
    months,
  };
}

export function loadStorage(): AppStorage {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = createInitialStorage();
      saveStorage(initial);
      return initial;
    }

    const parsed = JSON.parse(raw) as AppStorage;

    // Sanity check to ensure all 12 months exist
    const initial = createInitialStorage();
    if (!parsed.months) {
      parsed.months = initial.months;
    }

    // Always default to current real-world month and today's date on app open/refresh
    const currentMonth = getCurrentMonthName();
    const todayStr = getLocalTodayDateString();

    parsed.selectedMonth = currentMonth;

    MONTHS.forEach((m) => {
      if (!parsed.months[m]) {
        parsed.months[m] = createDefaultMonthData();
      } else {
        // Ensure current real-world month starts on today's date
        if (m === currentMonth) {
          parsed.months[m].date = todayStr;
        } else if (!parsed.months[m].date) {
          // For other non-current months, fallback to 1st of month if missing
          const mIdx = MONTHS.indexOf(m as any);
          const y = new Date().getFullYear();
          const mStr = (mIdx + 1).toString().padStart(2, '0');
          parsed.months[m].date = `${y}-${mStr}-01`;
        }

        // For the active date, load the saved daily record if present, otherwise fresh empty entries
        const parts = parsed.months[m].date.split('-');
        const activeDayNum = parseInt(parts[2] || '1', 10);
        const savedEntry = parsed.months[m].dailyEntries?.[activeDayNum];

        if (savedEntry && savedEntry.sections) {
          parsed.months[m].sections = JSON.parse(JSON.stringify(savedEntry.sections));
        } else {
          // Fresh empty sessions for unlogged date
          parsed.months[m].sections = [
            createEmptyTimeEntry(0),
            createEmptyTimeEntry(1),
            createEmptyTimeEntry(2),
            createEmptyTimeEntry(3),
          ];
        }

        // ensure sections array has 4 elements
        if (!parsed.months[m].sections || parsed.months[m].sections.length < 4) {
          const current = parsed.months[m].sections || [];
          parsed.months[m].sections = [
            current[0] || createEmptyTimeEntry(0),
            current[1] || createEmptyTimeEntry(1),
            current[2] || createEmptyTimeEntry(2),
            current[3] || createEmptyTimeEntry(3),
          ];
        }

        // Remove old default sample 09:00 - 06:30 if present in morning session
        if (
          parsed.months[m].sections[0]?.startTime === '09:00' &&
          parsed.months[m].sections[0]?.endTime === '06:30'
        ) {
          parsed.months[m].sections[0].startTime = '';
          parsed.months[m].sections[0].endTime = '';
        }

        // Ensure Afternoon (index 1) and Evening (index 2) default to PM for both start and end
        if (parsed.months[m].sections[1]) {
          if (!parsed.months[m].sections[1].startTime) {
            parsed.months[m].sections[1].startPeriod = 'PM';
          }
          if (!parsed.months[m].sections[1].endTime) {
            parsed.months[m].sections[1].endPeriod = 'PM';
          }
        }

        if (parsed.months[m].sections[2]) {
          if (!parsed.months[m].sections[2].startTime) {
            parsed.months[m].sections[2].startPeriod = 'PM';
          }
          if (!parsed.months[m].sections[2].endTime) {
            parsed.months[m].sections[2].endPeriod = 'PM';
          }
        }

        // Ensure Overtime (index 3) defaults to PM for both start and end
        if (parsed.months[m].sections[3]) {
          if (!parsed.months[m].sections[3].startTime) {
            parsed.months[m].sections[3].startPeriod = 'PM';
          }
          if (!parsed.months[m].sections[3].endTime) {
            parsed.months[m].sections[3].endPeriod = 'PM';
          }
        }

        // Check daily entries sections
        if (parsed.months[m].dailyEntries) {
          Object.keys(parsed.months[m].dailyEntries).forEach((dayKey) => {
            const entry = parsed.months[m].dailyEntries[dayKey];
            if (entry && entry.sections) {
              if (entry.sections.length < 4) {
                const s = entry.sections;
                entry.sections = [
                  s[0] || createEmptyTimeEntry(0),
                  s[1] || createEmptyTimeEntry(1),
                  s[2] || createEmptyTimeEntry(2),
                  s[3] || createEmptyTimeEntry(3),
                ];
              }
            }
          });
        }
      }
    });

    if (!parsed.selectedMonth || !MONTHS.includes(parsed.selectedMonth as any)) {
      parsed.selectedMonth = initial.selectedMonth;
    }

    return parsed;
  } catch (err) {
    console.error('Failed to load from localStorage', err);
    const fallback = createInitialStorage();
    return fallback;
  }
}

export function saveStorage(data: AppStorage): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (err) {
    console.error('Failed to save to localStorage', err);
  }
}

export function clearCurrentMonthData(data: AppStorage, month: string): AppStorage {
  const updated = { ...data };
  const today = new Date().toISOString().split('T')[0];
  
  updated.months = {
    ...updated.months,
    [month]: {
      date: today,
      sections: [
        createEmptyTimeEntry(0),
        createEmptyTimeEntry(1),
        createEmptyTimeEntry(2),
        createEmptyTimeEntry(3),
      ],
      dailyEntries: {},
      lastSavedAt: undefined,
    },
  };

  saveStorage(updated);
  return updated;
}

export function resetAllStorageData(): AppStorage {
  const fresh = createInitialStorage();
  saveStorage(fresh);
  return fresh;
}

export const ADVANCE_LOAN_STORAGE_KEY = 'SALARYBRO_ADVANCES_LOANS';

export function loadAdvanceLoans(): AdvanceLoanItem[] {
  try {
    const raw = localStorage.getItem(ADVANCE_LOAN_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item.id === 'string' && typeof item.principalAmount === 'number')
      .map((item) => ({
        ...item,
        type: item.type === 'loan' ? 'loan' : 'advance',
        repayments: Array.isArray(item.repayments) ? item.repayments : [],
      }));
  } catch (err) {
    console.error('Failed to load advances/loans from localStorage', err);
    return [];
  }
}

export function saveAdvanceLoans(items: AdvanceLoanItem[]): void {
  try {
    localStorage.setItem(ADVANCE_LOAN_STORAGE_KEY, JSON.stringify(items));
  } catch (err) {
    console.error('Failed to save advances/loans to localStorage', err);
  }
}

export function getAdvanceLoanPaid(item: AdvanceLoanItem): number {
  if (!Array.isArray(item.repayments)) return 0;
  let paid = item.repayments.reduce((sum, r) => sum + (typeof r.amount === 'number' && r.amount > 0 ? r.amount : 0), 0);

  // Also check if any stored month salary data has advance deductions that apply to this advance item
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppStorage;
      if (parsed && parsed.months) {
        for (const [mName, mData] of Object.entries(parsed.months)) {
          if (mData && mData.salaryData && typeof mData.salaryData.advance === 'number' && mData.salaryData.advance > 0) {
            const hasRepaymentForMonth = item.repayments.some(r => r.monthName?.toUpperCase() === mName.toUpperCase());
            if (!hasRepaymentForMonth) {
              paid += mData.salaryData.advance;
            }
          }
        }
      }
    }
  } catch (err) {
    // ignore
  }

  return paid;
}

export function getAdvanceLoanRemaining(item: AdvanceLoanItem): number {
  return Math.max(0, Number((item.principalAmount - getAdvanceLoanPaid(item)).toFixed(2)));
}

export const EXPENSE_STORAGE_KEY = 'SALARYBRO_EXPENSE_CLAIMS';

export function loadExpenseClaims(): ExpenseClaimItem[] {
  try {
    const raw = localStorage.getItem(EXPENSE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item.id === 'string' && typeof item.amount === 'number')
      .map((item) => ({
        ...item,
        isClaimed: Boolean(item.isClaimed),
      }));
  } catch (err) {
    console.error('Failed to load expense claims from localStorage', err);
    return [];
  }
}

export function saveExpenseClaims(items: ExpenseClaimItem[]): void {
  try {
    localStorage.setItem(EXPENSE_STORAGE_KEY, JSON.stringify(items));
  } catch (err) {
    console.error('Failed to save expense claims to localStorage', err);
  }
}

export interface SalaryBroBackupPayload {
  app: 'SalaryBro';
  version: number;
  exportedAt: string;
  storage: AppStorage;
  salarySettings?: Record<string, any>;
  advanceLoans: AdvanceLoanItem[];
  expenses: ExpenseClaimItem[];
}

export function buildFullBackupPayload(params: {
  storage: AppStorage;
  salarySettings: Record<string, any>;
  advanceLoans: AdvanceLoanItem[];
  expenses: ExpenseClaimItem[];
}): SalaryBroBackupPayload {
  return {
    app: 'SalaryBro',
    version: 1,
    exportedAt: new Date().toISOString(),
    storage: params.storage,
    salarySettings: params.salarySettings,
    advanceLoans: params.advanceLoans,
    expenses: params.expenses,
  };
}

export function parseFullBackupPayload(rawText: string): SalaryBroBackupPayload | null {
  try {
    const parsed = JSON.parse(rawText);
    if (!parsed || typeof parsed !== 'object') return null;
    if (!parsed.storage || typeof parsed.storage !== 'object' || !parsed.storage.months) {
      return null;
    }
    return {
      app: 'SalaryBro',
      version: typeof parsed.version === 'number' ? parsed.version : 1,
      exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
      storage: parsed.storage as AppStorage,
      salarySettings: parsed.salarySettings && typeof parsed.salarySettings === 'object' ? parsed.salarySettings : undefined,
      advanceLoans: Array.isArray(parsed.advanceLoans) ? parsed.advanceLoans : [],
      expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [],
    };
  } catch {
    return null;
  }
}
