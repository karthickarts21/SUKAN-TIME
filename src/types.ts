export type Period = 'AM' | 'PM';

export interface TimeEntry {
  startTime: string; // "HH:MM" format e.g. "09:00"
  startPeriod: Period;
  endTime: string;   // "HH:MM" format e.g. "06:30"
  endPeriod: Period;
}

export interface DayRecord {
  date: string;
  dayNumber: number;
  sections: [TimeEntry, TimeEntry, TimeEntry, TimeEntry];
  durations: [string, string, string, string];
  totalDuration: string;
  otDuration?: string;
  savedAt: string;
  isHoliday?: boolean;
  isLeave?: boolean;
  isHalfDay?: boolean;
  earlyIncentive?: number;
  billCount?: number;
  billIncentive?: number;
  note?: string;
}

export interface MonthSalaryData {
  earlyIncentiveManual?: number; // Manual entry e.g. 500
  billIncentiveManual?: number;  // Direct manual entry if any
  billCount?: number;           // Number of bills for the month: number x 30 = Total
  pf?: number;                   // Manual entry e.g. 1800
  esi?: number;                  // Manual entry e.g. 500
  advance?: number;              // Manual entry e.g. 2000
  otherDeduction?: number;       // Manual entry e.g. 0
  bankTransferAmount?: number;  // Optional month-level override
  targetSalary?: number;        // Optional monthly net salary goal e.g. 35000
  otHourlyRateManual?: number;  // Optional manual OT rate per hour (₹/hr) for this month
}

export interface MonthData {
  date: string;
  sections: [TimeEntry, TimeEntry, TimeEntry, TimeEntry];
  dailyEntries?: Record<number, DayRecord>; // 1 to 31
  dailyNotes?: Record<number, string>;      // Per-day shift notes (1 to 31)
  lastSavedAt?: string;
  billCount?: number;
  salaryData?: MonthSalaryData;
  manualHolidays?: number[]; // [e.g. 15, 26] days manually marked as Holiday
  manualLeaves?: number[];   // [e.g. 5, 12] days manually marked as Unpaid Leave
  manualHalfDays?: number[]; // [e.g. 7, 18] days manually marked as Half Day
}

export type AllMonthsData = Record<string, MonthData>;

export type TimeFormat = '12h' | '24h';

export interface SalarySettings {
  basicSalary: number; // e.g. 25000 (editable)
  dailyDutyHours: string; // e.g. "08:30" (editable)
  weeklyOff: string; // e.g. "Sunday" (editable)
  overtimeMultiplier?: number; // e.g. 1
  defaultPf?: number;          // Default PF deduction
  defaultEsi?: number;         // Default ESI deduction
  defaultAdvance?: number;     // Default Advance deduction
  defaultOtherDeduction?: number; // Default Other deduction
  bankTransferAmount?: number; // Fixed/Default Bank Transfer amount e.g. 25000
  bankTransferMode?: 'basic' | 'fixed' | 'full'; // 'basic' = Transfer Basic Salary, 'fixed' = Fixed Amount, 'full' = Full Net
  timeFormat?: TimeFormat;     // '12h' (standard AM/PM) or '24h' (00:00 - 23:59)
  isDarkMode?: boolean;        // Dark / Night mode toggle
  billRate?: number;           // ₹ per bill (default 30)
  earlyStartCutoff?: string;   // 24h "HH:MM" start cutoff (default "09:30")
  earlyEndCutoff?: string;     // 24h "HH:MM" end cutoff (default "18:30")
  earlyBonusAmount?: number;   // Bonus ₹ when on-time & full shift (default 150)
  latePenaltyAmount?: number;  // Penalty ₹ for late / early leave / half day (default 150)
  freeLeaveBonusDays?: number; // Leave bonus days at 0 leaves (default 2)
}

export interface MonthSalaryCalculation {
  monthName: string;
  year: number;
  totalDays: number;
  weeklyOffCount: number;
  workingDays: number;
  presentDays: number;
  actualWorkingDays?: number;
  leaveDays: number;
  halfDaysCount: number;
  holidayWorkedDays?: number;
  holidayWorkedSalary?: number;
  basicSalary: number;
  perDaySalary: number;
  dailyDutyHoursDecimal: number;
  perHourRate: number;
  autoPerHourRate?: number;
  isOtRateManual?: boolean;
  loggedDaysCount: number;
  totalWorkedMinutes: number;
  totalWorkedFormatted: string;
  totalOtMinutes: number;
  totalOtFormatted: string;
  totalShortageMinutes?: number;
  totalShortageFormatted?: string;
  netPayableOtMinutes?: number;
  netPayableOtFormatted?: string;

  // Earnings
  earnedBasicSalary: number;
  earlyIncentive: number;
  autoEarlyIncentive: number;
  isEarlyIncentiveAuto: boolean;
  billCount: number;
  billIncentive: number;
  autoBillIncentive: number;
  autoBillCount: number;
  isBillIncentiveAuto: boolean;
  leaveIncentive: number;
  holidayIncentive?: number;
  leaveHolidayIncentive?: number;
  leaveBonusDays?: number;
  deductedLeaveDays?: number;
  totalLeaveHolidayDays?: number;
  isLeaveIncentiveEligible: boolean;
  otIncentive: number;
  totalEarnings: number;

  // Deductions
  pf: number;
  isPfDefault: boolean;
  defaultPf: number;
  esi: number;
  isEsiDefault: boolean;
  defaultEsi: number;
  advance: number;
  isAdvanceDefault: boolean;
  defaultAdvance: number;
  halfDayDeduction: number;
  otherDeduction: number;
  isOtherDeductionDefault: boolean;
  defaultOtherDeduction: number;
  totalDeductions: number;
  hasLastDayEndTime?: boolean;
  isMonthCompleted?: boolean;
  appliedDeductions?: number;

  // Final Net & Split
  netSalary: number;
  bankTransferAmount: number;
  cashInHandAmount: number;
}

export interface WeeklyHoursSummary {
  weekNumber: number;
  startDay: number;
  endDay: number;
  dateRangeLabel: string;
  scheduledWorkingDays: number;
  scheduledMinutes: number;
  workedDays: number;
  halfDaysCount: number;
  workedMinutes: number;
  workedFormatted: string;
  otMinutes: number;
  shortageMinutes: number;
  netOtMinutes: number;
  netOtFormatted: string;
  offDayWorkedMinutes: number;
  offDayWorkedFormatted: string;
  offDayWorkedCount: number;
  isCurrentWeek: boolean;
}

export interface AppStorage {
  selectedMonth: string;
  months: AllMonthsData;
  salarySettings?: SalarySettings;
}

export type AdvanceLoanType = 'advance' | 'loan';

export interface LoanRepayment {
  id: string;
  amount: number;
  date: string; // YYYY-MM-DD
  monthName: string; // e.g. 'NOVEMBER'
  note?: string;
  deductedFromSalary?: boolean;
}

export interface AdvanceLoanItem {
  id: string;
  type: AdvanceLoanType;
  title: string;
  principalAmount: number;
  monthlyEmi?: number;
  takenDate: string; // YYYY-MM-DD
  monthName: string; // e.g. 'NOVEMBER'
  note?: string;
  repayments: LoanRepayment[];
  createdAt: string;
}

export type ExpenseCategory = 'petrol' | 'travel' | 'food' | 'site' | 'other';

export interface ExpenseClaimItem {
  id: string;
  date: string;        // YYYY-MM-DD
  monthName: string;   // e.g. 'NOVEMBER'
  category: ExpenseCategory;
  amount: number;
  title: string;
  note?: string;
  isClaimed: boolean;
  claimedAt?: string;
  createdAt: string;
}

export type UserRole = 'admin' | 'staff';

export interface StaffProfile {
  uid: string;
  email: string;
  displayName?: string;
  phone?: string;
  department?: string;
  designation?: string;
  role?: UserRole;
  isActive?: boolean;
  mergedIntoUid?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface AdminStaffSummary {
  profile: StaffProfile;
  settings: SalarySettings;
  monthData: MonthData;
  pendingLoanDue: number;
  unclaimedExpenses: number;
  hasMonthData: boolean;
}

export interface CompanyHoliday {
  date: string; // YYYY-MM-DD
  name: string; // e.g. "Pongal", "Republic Day"
  updatedAt?: string;
}

