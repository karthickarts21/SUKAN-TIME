import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ModalPortal } from './ModalPortal';
import { User as FirebaseUser } from 'firebase/auth';
import * as XLSX from 'xlsx';
import {
  ArrowLeft,
  Building2,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Copy,
  Edit3,
  Eye,
  FileSpreadsheet,
  FileText,
  List,
  Loader2,
  MailCheck,
  Palmtree,
  Phone,
  Receipt,
  RefreshCw,
  Search,
  Share2,
  ShieldCheck,
  Sliders,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  AdminStaffSummary,
  AdvanceLoanItem,
  AllMonthsData,
  CompanyHoliday,
  DayRecord,
  ExpenseClaimItem,
  MonthData,
  SalarySettings,
} from '../types';
import {
  checkAdminDocAccess,
  fetchAllStaffSummaries,
  fetchCompanyHolidays,
  fetchStaffFullDetail,
  mergeDuplicateStaffAccounts,
  normalizeEmailForMatch,
  saveUserSalarySettings,
  sendVerificationToCurrentUser,
  updateStaffProfileByAdmin,
} from '../services/firebase';
import { calculateMonthlySalary } from '../utils/salaryCalculator';
import {
  createEmptyTimeEntry,
  getAdvanceLoanPaid,
  getAdvanceLoanRemaining,
  MONTHS,
} from '../utils/storage';
import { exportMonthPdfReport, exportSalarySlipPdf, shareSalarySlip } from '../utils/pdfExporter';
import { exportMonthExcelReport } from '../utils/excelExporter';
import { SalarySlipModal } from './SalarySlipModal';
import { AdminHolidayManager } from './AdminHolidayManager';
import {
  applyAdminHolidaysToMonthData,
  getHolidayNamesForMonth,
  withMonthYear,
} from '../utils/holidays';
import { getMonthIndex } from '../utils/dateUtils';

interface AdminDashboardProps {
  currentUser: FirebaseUser | null;
  selectedMonth: string;
  selectedYear: number;
  companyHolidays?: CompanyHoliday[];
  onChangeMonth: (month: string, year?: number) => void;
  onBack?: () => void;
}

type StaffFilter = 'all' | 'active' | 'inactive' | 'leaves';

function formatMonthTitle(month: string): string {
  if (!month) return '';
  return month.charAt(0).toUpperCase() + month.slice(1).toLowerCase();
}

function formatIsoDateShort(iso?: string): string {
  if (!iso) return '—';
  const parts = iso.split('T')[0].split('-');
  if (parts.length !== 3) return iso;
  const y = parts[0];
  const mIdx = parseInt(parts[1], 10) - 1;
  const d = parts[2].padStart(2, '0');
  const mShort = MONTHS[mIdx] ? formatMonthTitle(MONTHS[mIdx]).slice(0, 3) : parts[1];
  return `${d} ${mShort} ${y}`;
}

function getStaffDisplayName(profile: AdminStaffSummary['profile']): string {
  if (profile.displayName && profile.displayName.trim()) return profile.displayName.trim();
  if (profile.email) return profile.email.split('@')[0];
  return profile.uid.slice(0, 10);
}

function getAvatarLetter(profile: AdminStaffSummary['profile']): string {
  return (getStaffDisplayName(profile)[0] || 'S').toUpperCase();
}

function createEmptyMonth(): MonthData {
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

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  currentUser,
  selectedMonth,
  selectedYear,
  companyHolidays = [],
  onChangeMonth,
  onBack,
}) => {
  const [isHolidayManagerOpen, setIsHolidayManagerOpen] = useState<boolean>(false);
  const [staffList, setStaffList] = useState<AdminStaffSummary[]>([]);
  const [dbHolidays, setDbHolidays] = useState<CompanyHoliday[] | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorState, setErrorState] = useState<'none' | 'permission' | 'error'>('none');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [verificationSent, setVerificationSent] = useState<boolean>(false);
  const [isSendingVerify, setIsSendingVerify] = useState<boolean>(false);
  const [verifyFeedback, setVerifyFeedback] = useState<{
    type: 'success' | 'warning' | 'error';
    text: string;
  } | null>(null);
  const [verifyCooldown, setVerifyCooldown] = useState<number>(0);
  const [copiedUid, setCopiedUid] = useState<boolean>(false);
  const [toastMsg, setToastMsg] = useState<string>('');

  // Duplicate Email Merge modal state
  const [mergeGroup, setMergeGroup] = useState<{
    canonicalEmail: string;
    accounts: AdminStaffSummary[];
  } | null>(null);
  const [primaryMergeUid, setPrimaryMergeUid] = useState<string>('');
  const [isMerging, setIsMerging] = useState<boolean>(false);

  useEffect(() => {
    if (verifyCooldown <= 0) return;
    const timer = setInterval(() => {
      setVerifyCooldown((c) => (c <= 1 ? 0 : c - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [verifyCooldown]);

  // Filters & view mode (Table default on PC, Cards default on mobile)
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [departmentFilter, setDepartmentFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<StaffFilter>('all');
  const hasToggledViewRef = useRef(false);
  const [viewMode, setViewMode] = useState<'table' | 'cards'>(() => {
    if (typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches) {
      return 'table';
    }
    return 'cards';
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(min-width: 1024px)');
    const onChange = (e: MediaQueryListEvent) => {
      if (!hasToggledViewRef.current) setViewMode(e.matches ? 'table' : 'cards');
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Selected staff detail view
  const [activeStaff, setActiveStaff] = useState<AdminStaffSummary | null>(null);
  const [detailLoading, setDetailLoading] = useState<boolean>(false);
  const [detailTab, setDetailTab] = useState<'overview' | 'settings' | 'trackers'>('overview');
  const [detailMonthName, setDetailMonthName] = useState<string>(selectedMonth);
  const [detailData, setDetailData] = useState<{
    settings: SalarySettings;
    months: AllMonthsData;
    loans: AdvanceLoanItem[];
    expenses: ExpenseClaimItem[];
  } | null>(null);

  // Slip modal for selected staff
  const [slipTarget, setSlipTarget] = useState<{
    monthName: string;
    monthData: MonthData;
    settings: SalarySettings;
  } | null>(null);

  // Edit staff profile & ALL pay/incentive rules modal
  const [editingStaff, setEditingStaff] = useState<AdminStaffSummary | null>(null);
  const [editForm, setEditForm] = useState({
    displayName: '',
    phone: '',
    department: '',
    designation: '',
    isActive: true,
    basicSalary: '25000',
    dailyDutyHours: '08:30',
    weeklyOff: 'Sunday',
    overtimeMultiplier: '1',
    defaultPf: '1800',
    defaultEsi: '500',
    defaultAdvance: '0',
    defaultOtherDeduction: '0',
    billRate: '30',
    bankTransferMode: 'basic' as 'basic' | 'fixed' | 'full',
    bankTransferAmount: '25000',
    earlyStartCutoff: '09:30',
    earlyEndCutoff: '18:30',
    earlyBonusAmount: '150',
    latePenaltyAmount: '150',
    freeLeaveBonusDays: '2',
    timeFormat: '12h' as '12h' | '24h',
  });
  const [isSavingEdit, setIsSavingEdit] = useState<boolean>(false);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3200);
  };

  const loadStaff = useCallback(async () => {
    if (!currentUser) return;
    setIsLoading(true);
    setErrorState('none');
    setErrorMessage('');
    try {
      // Check trusted /admins/{uid} doc or verified email before running the collection list query
      const hasAdminMarker = await checkAdminDocAccess(currentUser.uid);
      if (!currentUser.emailVerified && !hasAdminMarker) {
        setErrorState('permission');
        setErrorMessage(
          `Please verify ${currentUser.email} once to unlock the staff directory.`
        );
        return;
      }

      const [list, freshHolidays] = await Promise.all([
        fetchAllStaffSummaries(selectedMonth),
        fetchCompanyHolidays().catch((err) => {
          console.warn('Could not fetch fresh holidays in AdminDashboard:', err);
          return null;
        }),
      ]);
      setStaffList(list);
      if (freshHolidays !== null) {
        setDbHolidays(freshHolidays);
      }
    } catch (err: any) {
      const msg = String(err?.message || '').toLowerCase();
      const code = err?.code || '';
      if (code === 'permission-denied' || msg.includes('permission') || msg.includes('insufficient')) {
        setErrorState('permission');
        setErrorMessage(
          currentUser.emailVerified
            ? 'Access could not be verified yet. Please sign out, sign in again, and retry.'
            : `Please verify ${currentUser.email} once to unlock the staff directory.`
        );
      } else {
        setErrorState('error');
        setErrorMessage('Could not load staff records right now. Please try again.');
      }
    } finally {
      setIsLoading(false);
    }
  }, [currentUser, selectedMonth]);

  useEffect(() => {
    loadStaff();
  }, [loadStaff]);

  useEffect(() => {
    setDetailMonthName(selectedMonth);
  }, [selectedMonth]);

  const handleOpenStaffDetail = async (
    staff: AdminStaffSummary,
    initialTab: 'overview' | 'settings' | 'trackers' = 'overview'
  ) => {
    setActiveStaff(staff);
    setDetailTab(initialTab);
    setDetailMonthName(selectedMonth);
    setDetailLoading(true);
    try {
      const detail = await fetchStaffFullDetail(staff.profile.uid);
      setDetailData(detail);
    } catch (err) {
      console.error('Error loading staff detail:', err);
      showToast('Could not load full history for this staff member.');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleOpenEditStaff = (staff: AdminStaffSummary) => {
    const s = (activeStaff?.profile.uid === staff.profile.uid && detailData?.settings) || staff.settings;
    setEditingStaff(staff);
    setEditForm({
      displayName: staff.profile.displayName || '',
      phone: staff.profile.phone || '',
      department: staff.profile.department || '',
      designation: staff.profile.designation || '',
      isActive: staff.profile.isActive !== false,
      basicSalary: String(s.basicSalary ?? 25000),
      dailyDutyHours: s.dailyDutyHours || '08:30',
      weeklyOff: s.weeklyOff || 'Sunday',
      overtimeMultiplier: String(s.overtimeMultiplier ?? 1),
      defaultPf: String(s.defaultPf ?? 0),
      defaultEsi: String(s.defaultEsi ?? 0),
      defaultAdvance: String(s.defaultAdvance ?? 0),
      defaultOtherDeduction: String(s.defaultOtherDeduction ?? 0),
      billRate: String(s.billRate ?? 30),
      bankTransferMode: s.bankTransferMode || 'basic',
      bankTransferAmount: String(s.bankTransferAmount ?? s.basicSalary ?? 25000),
      earlyStartCutoff: s.earlyStartCutoff || '09:30',
      earlyEndCutoff: s.earlyEndCutoff || '18:30',
      earlyBonusAmount: String(s.earlyBonusAmount ?? 150),
      latePenaltyAmount: String(s.latePenaltyAmount ?? 150),
      freeLeaveBonusDays: String(s.freeLeaveBonusDays ?? 2),
      timeFormat: s.timeFormat === '24h' ? '24h' : '12h',
    });
  };

  const handleSaveEditStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStaff) return;
    setIsSavingEdit(true);
    try {
      const parsedOtMult = Number(editForm.overtimeMultiplier);
      const nextSettings: SalarySettings = {
        ...editingStaff.settings,
        basicSalary: Math.max(0, Number(editForm.basicSalary) || 0),
        dailyDutyHours: editForm.dailyDutyHours.trim() || '08:30',
        weeklyOff: editForm.weeklyOff || 'Sunday',
        overtimeMultiplier: !isNaN(parsedOtMult) && parsedOtMult > 0 ? parsedOtMult : 1,
        defaultPf: Math.max(0, Number(editForm.defaultPf) || 0),
        defaultEsi: Math.max(0, Number(editForm.defaultEsi) || 0),
        defaultAdvance: Math.max(0, Number(editForm.defaultAdvance) || 0),
        defaultOtherDeduction: Math.max(0, Number(editForm.defaultOtherDeduction) || 0),
        billRate: Math.max(0, Number(editForm.billRate) || 30),
        bankTransferMode: editForm.bankTransferMode,
        bankTransferAmount: Math.max(0, Number(editForm.bankTransferAmount) || 0),
        earlyStartCutoff: /^\d{2}:\d{2}$/.test(editForm.earlyStartCutoff) ? editForm.earlyStartCutoff : '09:30',
        earlyEndCutoff: /^\d{2}:\d{2}$/.test(editForm.earlyEndCutoff) ? editForm.earlyEndCutoff : '18:30',
        earlyBonusAmount: Math.max(0, Number(editForm.earlyBonusAmount) || 0),
        latePenaltyAmount: Math.max(0, Number(editForm.latePenaltyAmount) || 0),
        freeLeaveBonusDays: Math.max(0, Math.round(Number(editForm.freeLeaveBonusDays) || 0)),
        timeFormat: editForm.timeFormat === '24h' ? '24h' : '12h',
      };

      await Promise.all([
        updateStaffProfileByAdmin(editingStaff.profile.uid, {
          displayName: editForm.displayName,
          phone: editForm.phone,
          department: editForm.department,
          designation: editForm.designation,
          isActive: editForm.isActive,
        }),
        saveUserSalarySettings(editingStaff.profile.uid, nextSettings),
      ]);

      setEditingStaff(null);
      showToast('Staff details & pay rules saved.');
      await loadStaff();
      if (activeStaff && activeStaff.profile.uid === editingStaff.profile.uid) {
        const refreshed = await fetchStaffFullDetail(editingStaff.profile.uid);
        setDetailData(refreshed);
        setActiveStaff((prev) =>
          prev
            ? {
                ...prev,
                profile: {
                  ...prev.profile,
                  displayName: editForm.displayName.trim() || undefined,
                  phone: editForm.phone.trim() || undefined,
                  department: editForm.department.trim() || undefined,
                  designation: editForm.designation.trim() || undefined,
                  isActive: editForm.isActive,
                },
                settings: nextSettings,
              }
            : null
        );
      }
    } catch (err) {
      console.error('Failed to save staff update:', err);
      showToast('Could not save changes. Please verify your access and retry.');
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleSendVerifyEmail = async () => {
    if (verifyCooldown > 0) return;
    setIsSendingVerify(true);
    setVerifyFeedback(null);
    try {
      await sendVerificationToCurrentUser();
      setVerificationSent(true);
      setVerifyCooldown(60);
      setVerifyFeedback({
        type: 'success',
        text: 'Verification link sent. Check your inbox (and spam folder), click the link, then tap "I\'ve Verified — Reload".',
      });
      showToast('Verification link sent to your email.');
    } catch (err: any) {
      const code = String(err?.code || '');
      let text = 'Could not send the verification email right now. Please check your spam folder or try again shortly.';
      let type: 'warning' | 'error' = 'error';

      if (code === 'auth/too-many-requests') {
        type = 'warning';
        text = 'A verification email was recently requested. Check your inbox/spam folder and wait a few minutes before retrying.';
        setVerifyCooldown(60);
      } else if (code === 'auth/network-request-failed') {
        text = 'Network issue while sending the email. Please check your internet connection and retry.';
      } else if (code === 'auth/user-token-expired' || code === 'auth/requires-recent-login') {
        text = 'Your session needs a quick refresh. Please sign out and sign in again, then retry.';
      } else if (code === 'auth/operation-not-allowed') {
        text = 'Verification emails are currently disabled in project auth settings. You can still unlock Admin access using your Admin ID below.';
      }

      setVerifyFeedback({ type, text });
    } finally {
      setIsSendingVerify(false);
    }
  };

  const handleCopyAdminUid = async () => {
    if (!currentUser?.uid) return;
    try {
      await navigator.clipboard.writeText(currentUser.uid);
      setCopiedUid(true);
      showToast('Admin ID copied.');
      setTimeout(() => setCopiedUid(false), 2000);
    } catch {
      showToast('Could not copy automatically. Please select and copy the ID.');
    }
  };

  const handleReloadVerification = async () => {
    if (!currentUser) return;
    setIsLoading(true);
    try {
      await currentUser.reload();
      await currentUser.getIdToken(true);
      await loadStaff();
    } catch {
      setIsLoading(false);
    }
  };

  const effectiveHolidays = dbHolidays !== null ? dbHolidays : companyHolidays;
  const effectiveHolidaysLoaded = dbHolidays !== null;

  // Pre-compute salary calculation for every staff member using the exact same DB holidays and selectedYear
  const enrichedStaff = useMemo(() => {
    return staffList.map((item) => {
      const yearAlignedMonth = withMonthYear(item.monthData, selectedMonth, selectedYear);
      const effectiveMonth = applyAdminHolidaysToMonthData(
        yearAlignedMonth,
        selectedMonth,
        selectedYear,
        effectiveHolidays,
        { strictGlobal: effectiveHolidaysLoaded }
      );
      return {
        item: { ...item, monthData: effectiveMonth },
        calc: calculateMonthlySalary(selectedMonth, effectiveMonth, item.settings, selectedYear),
      };
    });
  }, [staffList, selectedMonth, selectedYear, effectiveHolidays, effectiveHolidaysLoaded]);

  const departments = useMemo(() => {
    const set = new Set<string>();
    staffList.forEach((s) => {
      if (s.profile.department?.trim()) set.add(s.profile.department.trim());
    });
    return ['ALL', ...Array.from(set).sort()];
  }, [staffList]);

  // Detect duplicate email groups (excluding already-merged secondary accounts)
  const duplicateEmailGroups = useMemo(() => {
    const groups = new Map<string, AdminStaffSummary[]>();
    for (const s of staffList) {
      if (s.profile.mergedIntoUid) continue;
      const key = normalizeEmailForMatch(s.profile.email);
      if (!key) continue;
      const existing = groups.get(key) || [];
      existing.push(s);
      groups.set(key, existing);
    }
    return Array.from(groups.entries())
      .filter(([, arr]) => arr.length > 1)
      .map(([canonicalEmail, accounts]) => ({ canonicalEmail, accounts }));
  }, [staffList]);

  const handleOpenMergeModal = (group: {
    canonicalEmail: string;
    accounts: AdminStaffSummary[];
  }) => {
    // Prefer the account that already has month data or latest updatedAt as default Primary
    const sorted = [...group.accounts].sort((a, b) => {
      if (a.hasMonthData !== b.hasMonthData) return a.hasMonthData ? -1 : 1;
      const aEntries = Object.keys(a.monthData.dailyEntries || {}).length;
      const bEntries = Object.keys(b.monthData.dailyEntries || {}).length;
      if (aEntries !== bEntries) return bEntries - aEntries;
      return (b.profile.updatedAt || '').localeCompare(a.profile.updatedAt || '');
    });
    setMergeGroup(group);
    setPrimaryMergeUid(sorted[0]?.profile.uid || '');
  };

  const handleConfirmMerge = async () => {
    if (!mergeGroup || !primaryMergeUid) return;
    const secondaries = mergeGroup.accounts.filter(
      (a) => a.profile.uid !== primaryMergeUid
    );
    if (secondaries.length === 0) return;

    setIsMerging(true);
    try {
      let totalDays = 0;
      let totalLoans = 0;
      let totalExpenses = 0;
      for (const sec of secondaries) {
        const res = await mergeDuplicateStaffAccounts(primaryMergeUid, sec.profile.uid);
        totalDays += res.daysAdded;
        totalLoans += res.loansAdded;
        totalExpenses += res.expensesAdded;
      }
      setMergeGroup(null);
      showToast(
        `Merged successfully! (+${totalDays} days, +${totalLoans} loans, +${totalExpenses} claims preserved)`
      );
      await loadStaff();
    } catch (err) {
      console.error('Duplicate account merge failed:', err);
      showToast('Could not merge accounts right now. Please try again.');
    } finally {
      setIsMerging(false);
    }
  };

  const filteredStaff = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedStaff.filter(({ item, calc }) => {
      const isMerged = Boolean(item.profile.mergedIntoUid);
      const isActive = item.profile.isActive !== false && !isMerged;
      if (statusFilter === 'all' && isMerged) return false;
      if (statusFilter === 'active' && !isActive) return false;
      if (statusFilter === 'inactive' && isActive) return false;
      if (statusFilter === 'leaves' && (isMerged || calc.leaveDays <= 0)) return false;
      if (departmentFilter !== 'ALL' && (item.profile.department || '').trim() !== departmentFilter) {
        return false;
      }
      if (!q) return true;
      return (
        getStaffDisplayName(item.profile).toLowerCase().includes(q) ||
        item.profile.email.toLowerCase().includes(q) ||
        (item.profile.department || '').toLowerCase().includes(q) ||
        (item.profile.designation || '').toLowerCase().includes(q) ||
        (item.profile.phone || '').toLowerCase().includes(q)
      );
    });
  }, [enrichedStaff, searchQuery, statusFilter, departmentFilter]);

  const totals = useMemo(() => {
    let netPayroll = 0;
    let bankTotal = 0;
    let cashTotal = 0;
    let totalOtMins = 0;
    let totalBills = 0;
    let activeCount = 0;
    let loggedCount = 0;
    let pendingLoans = 0;
    let unclaimedExp = 0;

    enrichedStaff.forEach(({ item, calc }) => {
      const isActive = item.profile.isActive !== false;
      if (isActive) {
        activeCount += 1;
        netPayroll += calc.netSalary;
        bankTotal += calc.bankTransferAmount;
        cashTotal += calc.cashInHandAmount;
        totalOtMins += calc.netPayableOtMinutes ?? calc.totalOtMinutes;
        totalBills += calc.billCount;
      }
      if (item.hasMonthData) loggedCount += 1;
      pendingLoans += item.pendingLoanDue;
      unclaimedExp += item.unclaimedExpenses;
    });

    const otH = Math.floor(Math.max(0, totalOtMins) / 60);
    const otM = Math.max(0, totalOtMins) % 60;
    return {
      totalStaff: enrichedStaff.length,
      activeCount,
      loggedCount,
      netPayroll: Number(netPayroll.toFixed(2)),
      bankTotal: Number(bankTotal.toFixed(2)),
      cashTotal: Number(cashTotal.toFixed(2)),
      totalOtFormatted: `${otH}h ${otM}m`,
      totalBills,
      pendingLoans: Number(pendingLoans.toFixed(2)),
      unclaimedExp: Number(unclaimedExp.toFixed(2)),
    };
  }, [enrichedStaff]);

  const handleExportAllPayrollExcel = () => {
    if (filteredStaff.length === 0) return;
    const rows = filteredStaff.map(({ item, calc }, idx) => ({
      'S.No': idx + 1,
      Name: getStaffDisplayName(item.profile),
      Email: item.profile.email,
      Department: item.profile.department || '-',
      Designation: item.profile.designation || '-',
      Phone: item.profile.phone || '-',
      Status: item.profile.isActive !== false ? 'Active' : 'Inactive',
      'Basic Pay (₹)': calc.basicSalary,
      'Working Days': calc.workingDays,
      'Present Days': calc.presentDays,
      Leaves: calc.leaveDays,
      'Half Days': calc.halfDaysCount,
      'Total OT': calc.netPayableOtFormatted || calc.totalOtFormatted,
      'Bill Count': calc.billCount,
      'Total Earnings (₹)': calc.totalEarnings,
      'Total Deductions (₹)': calc.totalDeductions,
      'Net Salary (₹)': calc.netSalary,
      'Bank Transfer (₹)': calc.bankTransferAmount,
      'Cash in Hand (₹)': calc.cashInHandAmount,
      'Pending Loan (₹)': item.pendingLoanDue,
      'Unclaimed Claims (₹)': item.unclaimedExpenses,
    }));

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, `${formatMonthTitle(selectedMonth)} Payroll`);
    XLSX.writeFile(wb, `SalaryBro_Payroll_${formatMonthTitle(selectedMonth)}_${selectedYear}.xlsx`);
    showToast('Payroll Excel exported.');
  };

  // =========================================================================
  // STAFF DETAIL DRILLDOWN VIEW
  // =========================================================================
  if (activeStaff) {
    const activeSettings = detailData?.settings || activeStaff.settings;
    const rawMonthObj =
      detailData?.months?.[detailMonthName] ||
      (detailMonthName === selectedMonth ? activeStaff.monthData : createEmptyMonth());
    const yearAlignedDetail = withMonthYear(rawMonthObj, detailMonthName, selectedYear);
    const activeMonthObj = applyAdminHolidaysToMonthData(
      yearAlignedDetail,
      detailMonthName,
      selectedYear,
      effectiveHolidays,
      { strictGlobal: effectiveHolidaysLoaded }
    );
    const detailHolidayNames = getHolidayNamesForMonth(
      effectiveHolidays,
      detailMonthName,
      selectedYear
    );
    const detailCalc = calculateMonthlySalary(
      detailMonthName,
      activeMonthObj,
      activeSettings,
      selectedYear
    );
    const dailyRecordsList = (
      Object.values(activeMonthObj.dailyEntries || {}) as DayRecord[]
    ).sort((a, b) => a.dayNumber - b.dayNumber);
    const totalLoanPending = (detailData?.loans || []).reduce(
      (sum, l) => sum + getAdvanceLoanRemaining(l),
      0
    );
    const pendingExpenses = (detailData?.expenses || [])
      .filter((e) => e.monthName === detailMonthName && !e.isClaimed)
      .reduce((sum, e) => sum + (e.amount || 0), 0);

    return (
      <div className="w-full flex flex-col gap-4 sb-fade-up">
        {toastMsg && (
          <ModalPortal lockScroll={false}>
            <div className="fixed bottom-20 xl:bottom-6 left-1/2 -translate-x-1/2 z-[95] px-4 py-2.5 rounded-xl bg-[#090D16] text-white text-xs font-semibold shadow-xl sb-pop-in">
              {toastMsg}
            </div>
          </ModalPortal>
        )}

        {/* Back & Staff Header Card */}
        <section className="sb-hero-obsidian rounded-2xl p-4 sm:p-5 text-white">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setActiveStaff(null)}
                className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center shrink-0 cursor-pointer transition-colors active:scale-95"
                aria-label="Back to Admin Dashboard"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <div className="w-11 h-11 rounded-2xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-lg font-extrabold text-emerald-300 shrink-0">
                {getAvatarLetter(activeStaff.profile)}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-base sm:text-xl font-extrabold text-white tracking-[-0.02em] leading-tight">
                    {getStaffDisplayName(activeStaff.profile)}
                  </h2>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      activeStaff.profile.isActive !== false
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-rose-500/20 text-rose-300'
                    }`}
                  >
                    {activeStaff.profile.isActive !== false ? 'Active' : 'Inactive'}
                  </span>
                </div>
                <p className="text-xs text-slate-300/85 break-all mt-0.5">
                  {activeStaff.profile.email}
                  {activeStaff.profile.department ? ` · ${activeStaff.profile.department}` : ''}
                  {activeStaff.profile.designation ? ` · ${activeStaff.profile.designation}` : ''}
                </p>
                {activeStaff.profile.phone && (
                  <p className="text-[11px] text-slate-400 inline-flex items-center gap-1 mt-1">
                    <Phone className="w-3 h-3" />
                    <span>{activeStaff.profile.phone}</span>
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() =>
                  setSlipTarget({
                    monthName: detailMonthName,
                    monthData: activeMonthObj,
                    settings: activeSettings,
                  })
                }
                className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#052E16] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Receipt className="w-3.5 h-3.5" />
                <span>Salary Slip</span>
              </button>
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-white/10 grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <span className="text-[11px] text-slate-400 block">Net Salary</span>
              <span className="text-lg sm:text-xl font-extrabold text-emerald-300 tabular-nums mt-0.5 block">
                ₹{detailCalc.netSalary.toLocaleString()}
              </span>
            </div>
            <div>
              <span className="text-[11px] text-slate-400 block">Attendance</span>
              <span className="text-base sm:text-lg font-extrabold text-white tabular-nums mt-0.5 block">
                {detailCalc.presentDays}/{detailCalc.workingDays}d ({detailCalc.leaveDays}L)
              </span>
            </div>
            <div>
              <span className="text-[11px] text-slate-400 block">Net OT / Bills</span>
              <span className="text-base sm:text-lg font-extrabold text-white tabular-nums mt-0.5 block">
                {detailCalc.netPayableOtFormatted || detailCalc.totalOtFormatted} · {detailCalc.billCount}
              </span>
            </div>
            <div>
              <span className="text-[11px] text-slate-400 block">Loan Due / Claims</span>
              <span className="text-sm sm:text-base font-extrabold text-amber-300 tabular-nums mt-0.5 block">
                ₹{totalLoanPending.toLocaleString()} / ₹{pendingExpenses.toLocaleString()}
              </span>
            </div>
          </div>
        </section>

        {/* Month Switcher & Exports */}
        <div className="sb-card rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <CalendarDays className="w-4 h-4 text-slate-500" />
            <select
              value={detailMonthName}
              onChange={(e) => setDetailMonthName(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-[#090D16] outline-none cursor-pointer"
            >
              {MONTHS.map((m) => (
                <option key={m} value={m}>
                  {formatMonthTitle(m)} {selectedYear}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => exportSalarySlipPdf(detailMonthName, activeMonthObj, activeSettings)}
              className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#090D16] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Slip PDF</span>
            </button>
            <button
              type="button"
              onClick={() =>
                shareSalarySlip(detailMonthName, activeMonthObj, activeSettings).then((res) => {
                  if (res.method === 'whatsapp') {
                    showToast('Slip PDF downloaded & summary copied.');
                  }
                })
              }
              className="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Share Slip</span>
            </button>
            <button
              type="button"
              onClick={() => exportMonthPdfReport(detailMonthName, activeMonthObj)}
              className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#090D16] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Log PDF</span>
            </button>
            <button
              type="button"
              onClick={() => exportMonthExcelReport(detailMonthName, activeMonthObj)}
              className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#090D16] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Excel</span>
            </button>
          </div>
        </div>

        {/* Detail Section Tabs */}
        <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-2xl border border-slate-200/80 w-fit max-w-full overflow-x-auto">
          {(
            [
              { id: 'overview', label: 'Payroll & Log', icon: CalendarDays },
              { id: 'settings', label: 'Settings', icon: Sliders },
              {
                id: 'trackers',
                label: `Loans & Claims (${(detailData?.loans?.length || 0) + (detailData?.expenses?.length || 0)})`,
                icon: Wallet,
              },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = detailTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setDetailTab(t.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-all ${
                  active
                    ? 'bg-white text-[#090D16] shadow-2xs ring-1 ring-slate-200/80'
                    : 'text-slate-500 hover:text-[#090D16]'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${active ? 'text-emerald-600' : 'text-slate-400'}`} />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {detailLoading ? (
          <div className="sb-card rounded-2xl p-10 flex items-center justify-center gap-2 text-sm font-semibold text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
            <span>Loading full history &amp; settings...</span>
          </div>
        ) : detailTab === 'settings' ? (
          <div className="sb-card rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-sm font-extrabold text-[#090D16]">
                  All Configured Settings — {getStaffDisplayName(activeStaff.profile)}
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Every salary, shift, deduction, incentive, bank transfer, and app preference saved for this user.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleOpenEditStaff(activeStaff)}
                className="px-3.5 py-2 rounded-xl sb-btn-primary text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0 self-start sm:self-auto"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Edit Settings</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-xs">
              <div className="p-4 rounded-2xl bg-slate-50/90 border border-slate-200/80 space-y-2.5">
                <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700">
                  Core Salary &amp; Shift
                </h4>
                <div className="space-y-1.5 tabular-nums">
                  <div className="flex justify-between"><span className="text-slate-600">Basic Salary</span><strong className="text-[#090D16]">₹{(activeSettings.basicSalary ?? 0).toLocaleString()}</strong></div>
                  <div className="flex justify-between"><span className="text-slate-600">Daily Duty Hours</span><strong className="text-[#090D16]">{activeSettings.dailyDutyHours || '08:30'} hrs</strong></div>
                  <div className="flex justify-between"><span className="text-slate-600">Weekly Off Day</span><strong className="text-[#090D16]">{activeSettings.weeklyOff || 'Sunday'}</strong></div>
                  <div className="flex justify-between"><span className="text-slate-600">OT Multiplier</span><strong className="text-[#090D16]">{activeSettings.overtimeMultiplier ?? 1}x</strong></div>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50/90 border border-slate-200/80 space-y-2.5">
                <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-rose-700">
                  Deductions &amp; Bank Split
                </h4>
                <div className="space-y-1.5 tabular-nums">
                  <div className="flex justify-between"><span className="text-slate-600">Default PF</span><strong className="text-[#090D16]">₹{(activeSettings.defaultPf ?? 0).toLocaleString()}</strong></div>
                  <div className="flex justify-between"><span className="text-slate-600">Default ESI</span><strong className="text-[#090D16]">₹{(activeSettings.defaultEsi ?? 0).toLocaleString()}</strong></div>
                  <div className="flex justify-between"><span className="text-slate-600">Default Advance</span><strong className="text-[#090D16]">₹{(activeSettings.defaultAdvance ?? 0).toLocaleString()}</strong></div>
                  <div className="flex justify-between"><span className="text-slate-600">Default Other Ded.</span><strong className="text-[#090D16]">₹{(activeSettings.defaultOtherDeduction ?? 0).toLocaleString()}</strong></div>
                  <div className="flex justify-between pt-1.5 border-t border-slate-200/70"><span className="text-slate-600">Bank Transfer Mode</span><strong className="text-[#090D16] capitalize">{activeSettings.bankTransferMode || 'basic'}</strong></div>
                  <div className="flex justify-between"><span className="text-slate-600">Bank Transfer Amount</span><strong className="text-[#090D16]">₹{(activeSettings.bankTransferAmount ?? activeSettings.basicSalary ?? 0).toLocaleString()}</strong></div>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50/90 border border-slate-200/80 space-y-2.5">
                <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-amber-700">
                  Incentive &amp; Leave Bonus Rules
                </h4>
                <div className="space-y-1.5 tabular-nums">
                  <div className="flex justify-between"><span className="text-slate-600">Bill Rate</span><strong className="text-[#090D16]">₹{activeSettings.billRate ?? 30} / bill</strong></div>
                  <div className="flex justify-between"><span className="text-slate-600">Early Start Cutoff</span><strong className="text-[#090D16]">{activeSettings.earlyStartCutoff || '09:30'}</strong></div>
                  <div className="flex justify-between"><span className="text-slate-600">Early End Cutoff</span><strong className="text-[#090D16]">{activeSettings.earlyEndCutoff || '18:30'}</strong></div>
                  <div className="flex justify-between"><span className="text-slate-600">On-Time Bonus</span><strong className="text-emerald-700">+₹{(activeSettings.earlyBonusAmount ?? 150).toLocaleString()}</strong></div>
                  <div className="flex justify-between"><span className="text-slate-600">Late / Half-Day Penalty</span><strong className="text-rose-700">-₹{(activeSettings.latePenaltyAmount ?? 150).toLocaleString()}</strong></div>
                  <div className="flex justify-between"><span className="text-slate-600">Free Leave Bonus Days</span><strong className="text-[#090D16]">{activeSettings.freeLeaveBonusDays ?? 2} day(s)</strong></div>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50/90 border border-slate-200/80 space-y-2.5">
                <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-sky-700">
                  Profile &amp; App Preferences
                </h4>
                <div className="space-y-1.5">
                  <div className="flex justify-between"><span className="text-slate-600">Time Format</span><strong className="text-[#090D16]">{activeSettings.timeFormat === '24h' ? '24-Hour (00:00–23:59)' : '12-Hour (AM/PM)'}</strong></div>
                  <div className="flex justify-between"><span className="text-slate-600">Theme Preference</span><strong className="text-[#090D16]">{activeSettings.isDarkMode ? 'Dark Mode' : 'Light Mode'}</strong></div>
                  <div className="flex justify-between"><span className="text-slate-600">Department</span><strong className="text-[#090D16]">{activeStaff.profile.department || '—'}</strong></div>
                  <div className="flex justify-between"><span className="text-slate-600">Designation</span><strong className="text-[#090D16]">{activeStaff.profile.designation || '—'}</strong></div>
                  <div className="flex justify-between"><span className="text-slate-600">Phone</span><strong className="text-[#090D16] tabular-nums">{activeStaff.profile.phone || '—'}</strong></div>
                  <div className="flex justify-between"><span className="text-slate-600">Account Status</span><strong className={activeStaff.profile.isActive !== false ? 'text-emerald-700' : 'text-rose-700'}>{activeStaff.profile.isActive !== false ? 'Active' : 'Inactive'}</strong></div>
                </div>
              </div>
            </div>
          </div>
        ) : detailTab === 'trackers' ? (
          (() => {
            const loansList = detailData?.loans || [];
            const expensesList = detailData?.expenses || [];
            const totalPrincipal = loansList.reduce(
              (sum, l) => sum + (Number(l.principalAmount) || 0),
              0
            );
            const totalAllExpenses = expensesList.reduce(
              (sum, e) => sum + (Number(e.amount) || 0),
              0
            );
            const totalAllPendingExpenses = expensesList
              .filter((e) => !e.isClaimed)
              .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

            return (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
                <div className="sb-card rounded-2xl p-4 sm:p-5 space-y-3.5">
                  <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
                    <div>
                      <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#090D16]">
                        Advance &amp; Loans ({loansList.length})
                      </h3>
                      {loansList.length > 0 && (
                        <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                          Total Taken ₹{totalPrincipal.toLocaleString()}
                        </p>
                      )}
                    </div>
                    <span className="text-xs font-extrabold text-amber-700 tabular-nums shrink-0">
                      Due: ₹{totalLoanPending.toLocaleString()}
                    </span>
                  </div>
                  {loansList.length === 0 ? (
                    <p className="text-xs text-slate-500 py-8 text-center">
                      No advance or loan records saved.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100 text-xs">
                      {loansList.map((l) => {
                        const principal = Number(l.principalAmount) || 0;
                        const paid = getAdvanceLoanPaid(l);
                        const rem = getAdvanceLoanRemaining(l);
                        const repCount = Array.isArray(l.repayments) ? l.repayments.length : 0;
                        return (
                          <div key={l.id} className="py-3 flex items-start justify-between gap-3">
                            <div className="min-w-0 space-y-0.5">
                              <span className="font-bold text-[#090D16] block break-words">
                                {l.title || (l.type === 'loan' ? 'Loan' : 'Salary Advance')}
                              </span>
                              <span className="text-[11px] text-slate-500 block tabular-nums">
                                <span className="capitalize">{l.type}</span> · {formatIsoDateShort(l.takenDate)}
                                {l.monthName ? ` (${formatMonthTitle(l.monthName)})` : ''}
                              </span>
                              <span className="text-[11px] text-slate-500 block tabular-nums">
                                Taken ₹{principal.toLocaleString()} · Paid ₹{paid.toLocaleString()}
                                {l.monthlyEmi && l.monthlyEmi > 0
                                  ? ` · EMI ₹${l.monthlyEmi.toLocaleString()}/mo`
                                  : ''}
                                {repCount > 0 ? ` · ${repCount} repayment${repCount > 1 ? 's' : ''}` : ''}
                              </span>
                              {l.note && (
                                <span className="text-[11px] text-slate-400 block break-words">
                                  {l.note}
                                </span>
                              )}
                            </div>
                            <span
                              className={`font-extrabold tabular-nums shrink-0 text-right ${
                                rem > 0 ? 'text-amber-700' : 'text-emerald-700'
                              }`}
                            >
                              {rem > 0 ? `₹${rem.toLocaleString()} due` : 'Cleared'}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="sb-card rounded-2xl p-4 sm:p-5 space-y-3.5">
                  <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
                    <div>
                      <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#090D16]">
                        Expense Claims ({expensesList.length})
                      </h3>
                      {expensesList.length > 0 && (
                        <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                          Total ₹{totalAllExpenses.toLocaleString()} · {formatMonthTitle(detailMonthName)} Pending ₹{pendingExpenses.toLocaleString()}
                        </p>
                      )}
                    </div>
                    <span className="text-xs font-extrabold text-amber-700 tabular-nums shrink-0">
                      Pending: ₹{totalAllPendingExpenses.toLocaleString()}
                    </span>
                  </div>
                  {expensesList.length === 0 ? (
                    <p className="text-xs text-slate-500 py-8 text-center">
                      No expense claims saved.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100 text-xs max-h-96 overflow-y-auto pr-1">
                      {expensesList.map((exp) => (
                        <div key={exp.id} className="py-3 flex items-start justify-between gap-3">
                          <div className="min-w-0 space-y-0.5">
                            <span className="font-bold text-[#090D16] block break-words">
                              {exp.title || `${formatMonthTitle(exp.category)} Expense`}
                            </span>
                            <span className="text-[11px] text-slate-500 block tabular-nums">
                              <span className="capitalize">{exp.category}</span> · {formatIsoDateShort(exp.date)} · {formatMonthTitle(exp.monthName)}
                            </span>
                            {exp.note && (
                              <span className="text-[11px] text-slate-400 block break-words">
                                {exp.note}
                              </span>
                            )}
                          </div>
                          <div className="text-right shrink-0 tabular-nums space-y-0.5">
                            <span className="font-extrabold text-[#090D16] block">
                              ₹{(Number(exp.amount) || 0).toLocaleString()}
                            </span>
                            <span
                              className={`text-[10.5px] font-bold block ${
                                exp.isClaimed ? 'text-emerald-700' : 'text-amber-700'
                              }`}
                            >
                              {exp.isClaimed
                                ? exp.claimedAt
                                  ? `Claimed ${formatIsoDateShort(exp.claimedAt)}`
                                  : 'Claimed'
                                : 'Pending'}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })()
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* Breakdown Card */}
            <div className="lg:col-span-5 sb-card rounded-2xl p-4 space-y-4">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-700 pb-2 border-b border-slate-100">
                  Earnings — {formatMonthTitle(detailMonthName)}
                </h3>
                <div className="mt-2.5 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-600">Basic Salary (Earned)</span>
                    <span className="font-bold text-[#090D16] tabular-nums">
                      ₹{detailCalc.earnedBasicSalary.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Early Incentive</span>
                    <span className="font-bold tabular-nums">
                      ₹{detailCalc.earlyIncentive.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Bill Incentive ({detailCalc.billCount} bills)</span>
                    <span className="font-bold tabular-nums">
                      ₹{detailCalc.billIncentive.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Leave Incentive</span>
                    <span className="font-bold tabular-nums">
                      ₹{detailCalc.leaveIncentive.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Holiday Incentive</span>
                    <span className="font-bold tabular-nums">
                      ₹{(detailCalc.holidayWorkedSalary || 0).toLocaleString()}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">OT Incentive (@ ₹{detailCalc.perHourRate}/hr)</span>
                    <span className="font-bold tabular-nums">
                      ₹{detailCalc.otIncentive.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-slate-100 font-extrabold text-[#090D16]">
                    <span>Total Earnings</span>
                    <span className="tabular-nums text-emerald-700">
                      ₹{detailCalc.totalEarnings.toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-rose-700 pb-2 border-b border-slate-100">
                  Deductions
                </h3>
                <div className="mt-2.5 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-600">PF</span>
                    <span className="font-bold tabular-nums">₹{detailCalc.pf.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">ESI</span>
                    <span className="font-bold tabular-nums">₹{detailCalc.esi.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Advance</span>
                    <span className="font-bold tabular-nums">₹{detailCalc.advance.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Half Day Deduction ({detailCalc.halfDaysCount}d)</span>
                    <span className="font-bold tabular-nums">
                      ₹{detailCalc.halfDayDeduction.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Other</span>
                    <span className="font-bold tabular-nums">
                      ₹{detailCalc.otherDeduction.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-slate-100 font-extrabold text-[#090D16]">
                    <span>Total Deductions</span>
                    <span className="tabular-nums text-rose-700">
                      ₹{detailCalc.totalDeductions.toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 grid grid-cols-2 gap-3 text-xs">
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                  <span className="text-[10.5px] text-slate-500 block">Bank Transfer</span>
                  <span className="text-sm font-extrabold text-[#090D16] tabular-nums">
                    ₹{detailCalc.bankTransferAmount.toLocaleString()}
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200/60">
                  <span className="text-[10.5px] text-emerald-700 block">Cash in Hand</span>
                  <span className="text-sm font-extrabold text-emerald-800 tabular-nums">
                    ₹{detailCalc.cashInHandAmount.toLocaleString()}
                  </span>
                </div>
              </div>
            </div>

            {/* Daily Log Records */}
            <div className="lg:col-span-7 sb-card rounded-2xl overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#090D16]">
                  Daily Attendance Log ({dailyRecordsList.length} saved)
                </h3>
                <span className="text-[11px] text-slate-500 font-semibold tabular-nums">
                  Duty: {activeSettings.dailyDutyHours} hrs · Off: {activeSettings.weeklyOff}
                </span>
              </div>

              {dailyRecordsList.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  No attendance entries logged for {formatMonthTitle(detailMonthName)} yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200/75 text-[10px] uppercase tracking-wider">
                        <th className="px-3 py-2.5">Day</th>
                        <th className="px-3 py-2.5">Status</th>
                        <th className="px-3 py-2.5 text-center">Worked</th>
                        <th className="px-3 py-2.5 text-center">OT</th>
                        <th className="px-3 py-2.5 text-right">Early Inc</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {dailyRecordsList.map((rec) => {
                        const isLeave = Boolean(rec.isLeave);
                        const adminHolName = detailHolidayNames[rec.dayNumber];
                        const isHol = Boolean(adminHolName) || Boolean(rec.isHoliday);
                        const isHalf = Boolean(rec.isHalfDay);
                        return (
                          <tr key={rec.dayNumber} className="hover:bg-slate-50/70">
                            <td className="px-3 py-2.5 font-bold text-[#090D16] tabular-nums whitespace-nowrap">
                              {rec.dayNumber} {formatMonthTitle(detailMonthName).slice(0, 3)}
                            </td>
                            <td className="px-3 py-2.5 whitespace-nowrap">
                              {isHol ? (
                                <span className="text-amber-700 font-bold">
                                  {adminHolName ? `Holiday · ${adminHolName}` : 'Holiday'}
                                </span>
                              ) : isLeave ? (
                                <span className="text-rose-700 font-bold">Leave</span>
                              ) : isHalf ? (
                                <span className="text-amber-700 font-bold">Half Day</span>
                              ) : (
                                <span className="text-emerald-700 font-bold">Worked</span>
                              )}
                            </td>
                            <td className="px-3 py-2.5 text-center font-semibold text-slate-700 tabular-nums whitespace-nowrap">
                              {rec.totalDuration || '—'}
                            </td>
                            <td className="px-3 py-2.5 text-center font-semibold text-emerald-700 tabular-nums whitespace-nowrap">
                              {rec.otDuration || '0m'}
                            </td>
                            <td className="px-3 py-2.5 text-right font-bold tabular-nums whitespace-nowrap">
                              {typeof rec.earlyIncentive === 'number'
                                ? rec.earlyIncentive > 0
                                  ? `+₹${rec.earlyIncentive}`
                                  : rec.earlyIncentive < 0
                                  ? `-₹${Math.abs(rec.earlyIncentive)}`
                                  : '₹0'
                                : '—'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Salary Slip Modal */}
        {slipTarget && (
          <SalarySlipModal
            isOpen={true}
            onClose={() => setSlipTarget(null)}
            selectedMonth={slipTarget.monthName}
            monthData={slipTarget.monthData}
            settings={slipTarget.settings}
          />
        )}

        {/* Edit Staff Modal */}
        {editingStaff && renderEditModal()}
      </div>
    );
  }

  function renderEditModal() {
    if (!editingStaff) return null;
    return (
      <ModalPortal onClose={() => setEditingStaff(null)}>
        <div
          className="fixed inset-0 z-[90] bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 sb-backdrop-fade"
          onClick={() => setEditingStaff(null)}
        >
          <div
            className="w-full max-w-lg bg-white rounded-3xl border border-slate-200/90 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col sb-pop-in"
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="text-base font-extrabold text-[#090D16] leading-tight">
                Edit Staff &amp; Pay Rules
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5 break-all">
                {editingStaff.profile.email}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setEditingStaff(null)}
              className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 cursor-pointer"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleSaveEditStaff} className="p-5 overflow-y-auto space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Staff Name</label>
                <input
                  type="text"
                  maxLength={120}
                  value={editForm.displayName}
                  onChange={(e) => setEditForm((p) => ({ ...p, displayName: e.target.value }))}
                  placeholder="Enter full name"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#090D16] outline-none font-semibold"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Phone</label>
                <input
                  type="tel"
                  maxLength={40}
                  value={editForm.phone}
                  onChange={(e) => setEditForm((p) => ({ ...p, phone: e.target.value }))}
                  placeholder="Mobile number"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#090D16] outline-none font-semibold"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Department</label>
                <input
                  type="text"
                  maxLength={80}
                  value={editForm.department}
                  onChange={(e) => setEditForm((p) => ({ ...p, department: e.target.value }))}
                  placeholder="e.g. Sales, Service"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#090D16] outline-none font-semibold"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Role / Designation</label>
                <input
                  type="text"
                  maxLength={80}
                  value={editForm.designation}
                  onChange={(e) => setEditForm((p) => ({ ...p, designation: e.target.value }))}
                  placeholder="e.g. Technician"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#090D16] outline-none font-semibold"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-2.5">
                Salary &amp; Shift Rules
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Basic Pay (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={editForm.basicSalary}
                    onChange={(e) => setEditForm((p) => ({ ...p, basicSalary: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#090D16] outline-none font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Daily Duty</label>
                  <input
                    type="text"
                    value={editForm.dailyDutyHours}
                    onChange={(e) => setEditForm((p) => ({ ...p, dailyDutyHours: e.target.value }))}
                    placeholder="08:30"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#090D16] outline-none font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Weekly Off</label>
                  <select
                    value={editForm.weeklyOff}
                    onChange={(e) => setEditForm((p) => ({ ...p, weeklyOff: e.target.value }))}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#090D16] outline-none font-bold"
                  >
                    {['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">OT Mult (x)</label>
                  <input
                    type="number"
                    min="0.1"
                    step="0.1"
                    value={editForm.overtimeMultiplier}
                    onChange={(e) => setEditForm((p) => ({ ...p, overtimeMultiplier: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#090D16] outline-none font-bold tabular-nums"
                  />
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-2.5">
                Deductions &amp; Bank Split
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Default PF (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={editForm.defaultPf}
                    onChange={(e) => setEditForm((p) => ({ ...p, defaultPf: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#090D16] outline-none font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Default ESI (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={editForm.defaultEsi}
                    onChange={(e) => setEditForm((p) => ({ ...p, defaultEsi: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#090D16] outline-none font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Default Adv (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={editForm.defaultAdvance}
                    onChange={(e) => setEditForm((p) => ({ ...p, defaultAdvance: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#090D16] outline-none font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Other Ded (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={editForm.defaultOtherDeduction}
                    onChange={(e) => setEditForm((p) => ({ ...p, defaultOtherDeduction: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#090D16] outline-none font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Bank Mode</label>
                  <select
                    value={editForm.bankTransferMode}
                    onChange={(e) =>
                      setEditForm((p) => ({
                        ...p,
                        bankTransferMode: e.target.value as 'basic' | 'fixed' | 'full',
                      }))
                    }
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#090D16] outline-none font-bold"
                  >
                    <option value="basic">Basic Pay</option>
                    <option value="fixed">Fixed Amt</option>
                    <option value="full">Full Net</option>
                  </select>
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Bank Amt (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={editForm.bankTransferAmount}
                    onChange={(e) => setEditForm((p) => ({ ...p, bankTransferAmount: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#090D16] outline-none font-bold tabular-nums"
                  />
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-2.5">
                Incentives, Bonus &amp; Format
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Bill Rate (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={editForm.billRate}
                    onChange={(e) => setEditForm((p) => ({ ...p, billRate: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#090D16] outline-none font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Early Start</label>
                  <input
                    type="time"
                    value={editForm.earlyStartCutoff}
                    onChange={(e) => setEditForm((p) => ({ ...p, earlyStartCutoff: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#090D16] outline-none font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Early End</label>
                  <input
                    type="time"
                    value={editForm.earlyEndCutoff}
                    onChange={(e) => setEditForm((p) => ({ ...p, earlyEndCutoff: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#090D16] outline-none font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">On-Time Bonus</label>
                  <input
                    type="number"
                    min="0"
                    value={editForm.earlyBonusAmount}
                    onChange={(e) => setEditForm((p) => ({ ...p, earlyBonusAmount: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#090D16] outline-none font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Late Penalty</label>
                  <input
                    type="number"
                    min="0"
                    value={editForm.latePenaltyAmount}
                    onChange={(e) => setEditForm((p) => ({ ...p, latePenaltyAmount: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#090D16] outline-none font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Leave Bonus Days</label>
                  <input
                    type="number"
                    min="0"
                    value={editForm.freeLeaveBonusDays}
                    onChange={(e) => setEditForm((p) => ({ ...p, freeLeaveBonusDays: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#090D16] outline-none font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Time Format</label>
                  <select
                    value={editForm.timeFormat}
                    onChange={(e) =>
                      setEditForm((p) => ({
                        ...p,
                        timeFormat: e.target.value === '24h' ? '24h' : '12h',
                      }))
                    }
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#090D16] outline-none font-bold"
                  >
                    <option value="12h">12h (AM/PM)</option>
                    <option value="24h">24h (HH:MM)</option>
                  </select>
                </div>
              </div>
            </div>

            <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200/80 cursor-pointer">
              <div>
                <span className="font-bold text-[#090D16] block">Active Staff Status</span>
                <span className="text-[11px] text-slate-500">
                  Inactive staff remain saved safely with full history
                </span>
              </div>
              <input
                type="checkbox"
                checked={editForm.isActive}
                onChange={(e) => setEditForm((p) => ({ ...p, isActive: e.target.checked }))}
                className="w-4 h-4 accent-emerald-600 cursor-pointer"
              />
            </label>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingStaff(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSavingEdit}
                className="px-5 py-2 rounded-xl sb-btn-primary font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {isSavingEdit && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Save Changes</span>
              </button>
            </div>
          </form>
          </div>
        </div>
      </ModalPortal>
    );
  }

  // =========================================================================
  // MAIN ADMIN PAYROLL DIRECTORY VIEW
  // =========================================================================
  return (
    <div className="w-full flex flex-col gap-4 sb-fade-up">
      {toastMsg && (
        <ModalPortal lockScroll={false}>
          <div className="fixed bottom-20 xl:bottom-6 left-1/2 -translate-x-1/2 z-[95] px-4 py-2.5 rounded-xl bg-[#090D16] text-white text-xs font-semibold shadow-xl sb-pop-in">
            {toastMsg}
          </div>
        </ModalPortal>
      )}

      {/* HEADER CARD */}
      <div className="sb-card rounded-2xl px-3.5 py-3 sm:px-4 sm:py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="w-9 h-9 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200/90 text-slate-700 hover:text-[#090D16] flex items-center justify-center shrink-0 cursor-pointer transition-colors active:scale-95"
              aria-label="Go back"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <div className="w-9 h-9 rounded-xl bg-[#090D16] text-emerald-400 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4.5 h-4.5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-[16px] sm:text-lg font-extrabold text-[#090D16] tracking-[-0.02em] leading-snug">
              Admin Dashboard
            </h2>
            <p className="text-[11.5px] text-slate-500 font-semibold mt-0.5 tabular-nums">
              {totals.totalStaff} Staff · {formatMonthTitle(selectedMonth)} {selectedYear}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setIsHolidayManagerOpen(true)}
            className="flex-1 sm:flex-none px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
            title="Manage official company holidays (Admin only)"
          >
            <Palmtree className="w-3.5 h-3.5 text-amber-600" />
            <span>
              Holidays
              {(() => {
                const count = Object.keys(
                  getHolidayNamesForMonth(effectiveHolidays, selectedMonth, selectedYear)
                ).length;
                return count > 0 ? ` (${count})` : '';
              })()}
            </span>
          </button>

          <button
            type="button"
            onClick={handleExportAllPayrollExcel}
            disabled={filteredStaff.length === 0}
            className="flex-1 sm:flex-none px-3 py-2 rounded-xl sb-btn-emerald disabled:opacity-50 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Export</span>
          </button>

          <button
            type="button"
            onClick={loadStaff}
            disabled={isLoading}
            className="w-9 h-9 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200/90 text-slate-600 hover:text-[#090D16] flex items-center justify-center cursor-pointer transition-colors active:scale-95 disabled:opacity-60 shrink-0"
            title="Refresh staff list"
            aria-label="Refresh staff list"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* PERMISSION / EMAIL VERIFICATION GATE */}
      {errorState === 'permission' && (
        <section className="sb-card rounded-2xl p-6 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
            <MailCheck className="w-6 h-6" />
          </div>
          <h3 className="text-base font-extrabold text-[#090D16]">
            Admin Email Verification Required
          </h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
            {errorMessage}
          </p>
          {verifyFeedback && (
            <div
              className={`max-w-md mx-auto p-3 rounded-xl border text-[11.5px] font-medium leading-relaxed ${
                verifyFeedback.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : verifyFeedback.type === 'warning'
                  ? 'bg-amber-50 border-amber-200 text-amber-800'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              {verifyFeedback.text}
            </div>
          )}

          <div className="flex items-center justify-center gap-2 flex-wrap pt-1">
            {!currentUser?.emailVerified && (
              <button
                type="button"
                onClick={handleSendVerifyEmail}
                disabled={isSendingVerify || verifyCooldown > 0}
                className="px-4 py-2 rounded-xl sb-btn-primary text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {isSendingVerify ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : verificationSent ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <MailCheck className="w-3.5 h-3.5" />
                )}
                <span>
                  {verifyCooldown > 0
                    ? `Retry in ${verifyCooldown}s`
                    : verificationSent
                    ? 'Resend Link'
                    : 'Send Verification Email'}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={handleReloadVerification}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#090D16] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>I&apos;ve Verified — Reload</span>
            </button>
          </div>

          {currentUser?.uid && (
            <div className="pt-3 mt-2 border-t border-slate-100 max-w-md mx-auto flex items-center justify-between gap-2 text-[11px] text-slate-500">
              <span className="truncate tabular-nums">
                Admin ID: <strong className="text-[#090D16]">{currentUser.uid}</strong>
              </span>
              <button
                type="button"
                onClick={handleCopyAdminUid}
                className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#090D16] font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                {copiedUid ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                <span>{copiedUid ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          )}
        </section>
      )}

      {errorState === 'error' && (
        <section className="sb-card rounded-2xl p-6 text-center space-y-2">
          <p className="text-sm font-bold text-rose-700">{errorMessage}</p>
          <button
            type="button"
            onClick={loadStaff}
            className="px-4 py-2 rounded-xl sb-btn-primary text-xs font-bold cursor-pointer"
          >
            Try Again
          </button>
        </section>
      )}

      {/* HERO PAYROLL SUMMARY */}
      {errorState === 'none' && (
        <>
          {/* DUPLICATE EMAIL ACCOUNT MERGE BANNER */}
          {duplicateEmailGroups.length > 0 && (
            <section className="rounded-2xl bg-amber-50 border border-amber-200/90 p-4 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div className="min-w-0">
                  <h3 className="text-sm font-extrabold text-amber-950">
                    Duplicate Email Accounts Found ({duplicateEmailGroups.length})
                  </h3>
                  <p className="text-xs text-amber-800/90 mt-0.5 leading-relaxed">
                    Merge duplicate accounts sharing the same email ID safely — all attendance, loans, expenses, and settings are combined with zero data loss.
                  </p>
                </div>
              </div>
              <div className="flex flex-col gap-2">
                {duplicateEmailGroups.map((group) => (
                  <div
                    key={group.canonicalEmail}
                    className="bg-white border border-amber-200/80 rounded-xl px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <span className="text-xs font-bold text-[#090D16] break-all block">
                        {group.canonicalEmail}
                      </span>
                      <span className="text-[11px] text-slate-500">
                        {group.accounts.length} accounts linked to this email
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleOpenMergeModal(group)}
                      className="px-3.5 py-1.5 rounded-xl sb-btn-primary text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Review &amp; Merge
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="sb-hero-obsidian rounded-2xl p-5 text-white space-y-4">
            <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
              <div className="col-span-2 lg:col-span-2">
                <span className="text-[11px] font-medium text-slate-400 block">
                  Total Net Payroll ({formatMonthTitle(selectedMonth)} {selectedYear})
                </span>
                <div className="text-3xl sm:text-4xl font-extrabold text-emerald-300 tabular-nums tracking-tight mt-1">
                  ₹{totals.netPayroll.toLocaleString()}
                </div>
                {(() => {
                  const bankPct =
                    totals.netPayroll > 0
                      ? Math.min(100, Math.max(0, Math.round((totals.bankTotal / totals.netPayroll) * 100)))
                      : 0;
                  return (
                    <div className="mt-2.5 space-y-1.5 max-w-xs">
                      <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
                        <svg viewBox="0 0 100 4" preserveAspectRatio="none" className="w-full h-full block" aria-hidden="true">
                          <rect x="0" y="0" width={bankPct} height="4" rx="2" className="fill-emerald-400" />
                        </svg>
                      </div>
                      <span className="text-[11px] text-slate-300 tabular-nums block">
                        Bank ₹{totals.bankTotal.toLocaleString()} · Cash ₹{totals.cashTotal.toLocaleString()}
                      </span>
                    </div>
                  );
                })()}
              </div>

              <div className="border-t lg:border-t-0 lg:border-l border-white/10 pt-3 lg:pt-0 lg:pl-4">
                <span className="text-[11px] text-slate-400 inline-flex items-center gap-1">
                  <Users className="w-3 h-3" /> Active Staff
                </span>
                <div className="text-xl font-extrabold text-white tabular-nums mt-1">
                  {totals.activeCount}
                  <span className="text-xs font-semibold text-slate-400"> / {totals.totalStaff}</span>
                </div>
                <span className="text-[10.5px] text-emerald-300/90 tabular-nums">
                  {totals.loggedCount} logged this month
                </span>
              </div>

              <div className="border-t lg:border-t-0 lg:border-l border-white/10 pt-3 lg:pt-0 lg:pl-4">
                <span className="text-[11px] text-slate-400 inline-flex items-center gap-1">
                  <Clock className="w-3 h-3" /> Team OT
                </span>
                <div className="text-xl font-extrabold text-white tabular-nums mt-1">
                  {totals.totalOtFormatted}
                </div>
              </div>

              <div className="border-t lg:border-t-0 lg:border-l border-white/10 pt-3 lg:pt-0 lg:pl-4">
                <span className="text-[11px] text-slate-400 inline-flex items-center gap-1">
                  <Receipt className="w-3 h-3" /> Total Bills
                </span>
                <div className="text-xl font-extrabold text-white tabular-nums mt-1">
                  {totals.totalBills.toLocaleString()}
                </div>
              </div>

              <div className="border-t lg:border-t-0 lg:border-l border-white/10 pt-3 lg:pt-0 lg:pl-4">
                <span className="text-[11px] text-slate-400 inline-flex items-center gap-1">
                  <Wallet className="w-3 h-3" /> Loans / Claims
                </span>
                <div className="text-base font-extrabold text-amber-300 tabular-nums mt-1.5">
                  ₹{totals.pendingLoans.toLocaleString()}
                </div>
                <span className="text-[10px] text-slate-400 tabular-nums">
                  Claims ₹{totals.unclaimedExp.toLocaleString()}
                </span>
              </div>
            </div>
          </section>

          {/* ACTIVE MONTH OFFICIAL HOLIDAYS STRIP */}
          {(() => {
            const monthHols = Object.entries(
              getHolidayNamesForMonth(effectiveHolidays, selectedMonth, selectedYear)
            )
              .map(([d, name]) => ({ day: parseInt(d, 10), name }))
              .sort((a, b) => a.day - b.day);
            if (monthHols.length === 0) return null;
            return (
              <section className="rounded-2xl bg-amber-50/90 border border-amber-200/90 px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                <div className="flex items-start sm:items-center gap-2.5 min-w-0 flex-wrap">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-amber-900 shrink-0">
                    <Palmtree className="w-3.5 h-3.5 text-amber-600" />
                    Official Holidays ({monthHols.length}):
                  </span>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {monthHols.map((h) => (
                      <span
                        key={h.day}
                        className="px-2.5 py-1 rounded-lg bg-white border border-amber-200 text-[11px] font-bold text-amber-950 tabular-nums"
                      >
                        {h.day} {formatMonthTitle(selectedMonth).slice(0, 3)} · {h.name}
                      </span>
                    ))}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsHolidayManagerOpen(true)}
                  className="text-[11px] font-bold text-amber-900 hover:underline cursor-pointer shrink-0 self-start sm:self-auto"
                >
                  Manage
                </button>
              </section>
            );
          })()}

          {/* SEARCH, FILTERS & VIEW TOGGLE */}
          <div className="sb-card rounded-2xl p-3 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search staff by name, email, department, or phone..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#090D16] outline-none text-xs font-medium"
              />
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {departments.length > 1 && (
                <select
                  value={departmentFilter}
                  onChange={(e) => setDepartmentFilter(e.target.value)}
                  className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-[11px] font-bold text-[#090D16] outline-none cursor-pointer"
                >
                  {departments.map((d) => (
                    <option key={d} value={d}>
                      {d === 'ALL' ? 'All Depts' : d}
                    </option>
                  ))}
                </select>
              )}

              <div className="flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200/75">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'active', label: 'Active' },
                    { id: 'leaves', label: 'Leaves' },
                    { id: 'inactive', label: 'Inactive' },
                  ] as { id: StaffFilter; label: string }[]
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setStatusFilter(f.id)}
                    className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold cursor-pointer transition-all whitespace-nowrap ${
                      statusFilter === f.id
                        ? 'bg-white text-[#090D16] shadow-2xs ring-1 ring-slate-200/70'
                        : 'text-slate-500 hover:text-[#090D16]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200/75">
                <button
                  type="button"
                  onClick={() => {
                    hasToggledViewRef.current = true;
                    setViewMode('table');
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold flex items-center gap-1 cursor-pointer transition-all ${
                    viewMode === 'table'
                      ? 'bg-white text-[#090D16] shadow-2xs ring-1 ring-slate-200/70'
                      : 'text-slate-500 hover:text-[#090D16]'
                  }`}
                >
                  <FileSpreadsheet className="w-3 h-3" />
                  <span className="hidden sm:inline">Table</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    hasToggledViewRef.current = true;
                    setViewMode('cards');
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold flex items-center gap-1 cursor-pointer transition-all ${
                    viewMode === 'cards'
                      ? 'bg-white text-[#090D16] shadow-2xs ring-1 ring-slate-200/70'
                      : 'text-slate-500 hover:text-[#090D16]'
                  }`}
                >
                  <List className="w-3 h-3" />
                  <span className="hidden sm:inline">Cards</span>
                </button>
              </div>
            </div>
          </div>

          {/* STAFF LIST */}
          {isLoading ? (
            <div className="sb-card rounded-2xl p-12 flex items-center justify-center gap-2.5 text-sm font-semibold text-slate-500">
              <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
              <span>Loading staff payroll...</span>
            </div>
          ) : filteredStaff.length === 0 ? (
            <div className="sb-card rounded-2xl p-10 text-center space-y-2">
              <Users className="w-8 h-8 text-slate-300 mx-auto" />
              <h3 className="text-sm font-bold text-[#090D16]">No staff records match</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Staff members automatically appear here as soon as they sign in with their account.
                All existing attendance &amp; salary data stays intact.
              </p>
            </div>
          ) : viewMode === 'table' ? (
            <div className="sb-card rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200/80 text-[10px] uppercase tracking-wider">
                      <th className="px-4 py-3">Staff Member</th>
                      <th className="px-3 py-3 text-center">Attendance</th>
                      <th className="px-3 py-3 text-center">OT / Bills</th>
                      <th className="px-3 py-3 text-right">Basic</th>
                      <th className="px-3 py-3 text-right">Earnings</th>
                      <th className="px-3 py-3 text-right">Deductions</th>
                      <th className="px-3 py-3 text-right">Net Pay</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredStaff.map(({ item, calc }) => {
                      const isActive = item.profile.isActive !== false;
                      return (
                        <tr
                          key={item.profile.uid}
                          className={`hover:bg-slate-50/80 transition-colors ${!isActive ? 'opacity-65' : ''}`}
                        >
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2.5 min-w-[200px]">
                              <div className="w-9 h-9 rounded-xl bg-[#090D16] text-emerald-400 font-extrabold text-xs flex items-center justify-center shrink-0">
                                {getAvatarLetter(item.profile)}
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-bold text-[#090D16] truncate">
                                    {getStaffDisplayName(item.profile)}
                                  </span>
                                  {!isActive && (
                                    <span className="text-[9.5px] font-bold text-rose-600">
                                      (Inactive)
                                    </span>
                                  )}
                                </div>
                                <span className="text-[11px] text-slate-500 block truncate">
                                  {item.profile.email}
                                </span>
                                {item.profile.department && (
                                  <span className="text-[10px] text-slate-400 inline-flex items-center gap-1 mt-0.5">
                                    <Building2 className="w-2.5 h-2.5" />
                                    {item.profile.department}
                                  </span>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-3 text-center whitespace-nowrap tabular-nums">
                            <span className="font-bold text-[#090D16]">
                              {calc.presentDays}/{calc.workingDays}d
                            </span>
                            <span className="block text-[10px] text-slate-500">
                              {calc.leaveDays}L · {calc.halfDaysCount}H
                              {(item.monthData.manualHolidays?.length || 0) > 0
                                ? ` · ${item.monthData.manualHolidays!.length}Hol`
                                : ''}
                            </span>
                          </td>
                          <td className="px-3 py-3 text-center whitespace-nowrap tabular-nums">
                            <span className="font-bold text-emerald-700">
                              {calc.netPayableOtFormatted || calc.totalOtFormatted}
                            </span>
                            <span className="block text-[10px] text-slate-500">
                              {calc.billCount} bills
                            </span>
                          </td>
                          <td className="px-3 py-3 text-right font-semibold text-slate-700 tabular-nums whitespace-nowrap">
                            ₹{calc.basicSalary.toLocaleString()}
                          </td>
                          <td className="px-3 py-3 text-right font-semibold text-emerald-700 tabular-nums whitespace-nowrap">
                            ₹{calc.totalEarnings.toLocaleString()}
                          </td>
                          <td className="px-3 py-3 text-right font-semibold text-rose-700 tabular-nums whitespace-nowrap">
                            ₹{calc.totalDeductions.toLocaleString()}
                          </td>
                          <td className="px-3 py-3 text-right whitespace-nowrap tabular-nums">
                            <span className="font-extrabold text-[13px] text-[#090D16]">
                              ₹{calc.netSalary.toLocaleString()}
                            </span>
                            <span className="block text-[10px] text-slate-500">
                              B ₹{calc.bankTransferAmount.toLocaleString()} · C ₹{calc.cashInHandAmount.toLocaleString()}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleOpenStaffDetail(item)}
                                className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-[#090D16] text-slate-700 hover:text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                                title="View attendance, payroll & settings"
                              >
                                <Eye className="w-3 h-3" />
                                <span>View</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setSlipTarget({
                                    monthName: selectedMonth,
                                    monthData: item.monthData,
                                    settings: item.settings,
                                  })
                                }
                                className="w-7 h-7 rounded-lg bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white flex items-center justify-center cursor-pointer transition-colors"
                                title="Salary Slip"
                                aria-label="Salary Slip"
                              >
                                <Receipt className="w-3 h-3" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-3 items-stretch">
              {filteredStaff.map(({ item, calc }) => {
                const isActive = item.profile.isActive !== false;
                return (
                  <div
                    key={item.profile.uid}
                    className={`sb-card rounded-2xl p-3.5 flex flex-col justify-between gap-3 ${!isActive ? 'opacity-70' : ''}`}
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-[#090D16] text-emerald-400 font-extrabold text-sm flex items-center justify-center shrink-0">
                          {getAvatarLetter(item.profile)}
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-[13px] font-extrabold text-[#090D16] truncate">
                            {getStaffDisplayName(item.profile)}
                          </h3>
                          <p className="text-[11px] text-slate-500 truncate">{item.profile.email}</p>
                          {item.profile.department && (
                            <span className="text-[10px] text-slate-400 block truncate">
                              {item.profile.department}
                            </span>
                          )}
                        </div>
                      </div>
                      <span className="text-sm font-extrabold text-emerald-700 tabular-nums whitespace-nowrap shrink-0">
                        ₹{calc.netSalary.toLocaleString()}
                      </span>
                    </div>

                    {(() => {
                      const attPct =
                        calc.workingDays > 0
                          ? Math.min(100, Math.round((calc.presentDays / calc.workingDays) * 100))
                          : 0;
                      const holCount = item.monthData.manualHolidays?.length || 0;
                      return (
                        <div className="space-y-1.5">
                          <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
                            <svg viewBox="0 0 100 4" preserveAspectRatio="none" className="w-full h-full block" aria-hidden="true">
                              <rect
                                x="0"
                                y="0"
                                width={attPct}
                                height="4"
                                rx="2"
                                className={attPct >= 90 ? 'fill-emerald-500' : 'fill-[#090D16]'}
                              />
                            </svg>
                          </div>
                          <div className="grid grid-cols-3 divide-x divide-slate-100 py-1.5 border-y border-slate-100 text-center">
                            <div>
                              <span className="text-[10px] text-slate-400 block">Worked</span>
                              <span className="text-xs font-bold text-[#090D16] tabular-nums">
                                {calc.presentDays}/{calc.workingDays}d
                              </span>
                              {holCount > 0 && (
                                <span className="text-[9.5px] font-semibold text-amber-700 block tabular-nums">
                                  {holCount} Hol
                                </span>
                              )}
                            </div>
                            <div>
                              <span className="text-[10px] text-slate-400 block">OT</span>
                              <span className="text-xs font-bold text-emerald-700 tabular-nums">
                                {calc.netPayableOtFormatted || calc.totalOtFormatted}
                              </span>
                            </div>
                            <div>
                              <span className="text-[10px] text-slate-400 block">Bills</span>
                              <span className="text-xs font-bold text-[#090D16] tabular-nums">
                                {calc.billCount}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })()}

                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => handleOpenStaffDetail(item, 'overview')}
                        className="flex-1 py-1.5 px-3 rounded-xl bg-slate-100 hover:bg-[#090D16] text-[#090D16] hover:text-white text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer transition-colors"
                      >
                        <span>Details</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setSlipTarget({
                            monthName: selectedMonth,
                            monthData: item.monthData,
                            settings: item.settings,
                          })
                        }
                        className="w-8 h-8 rounded-xl bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white flex items-center justify-center cursor-pointer shrink-0 transition-colors"
                        title="Salary Slip"
                        aria-label="Salary Slip"
                      >
                        <Receipt className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Salary Slip Modal */}
      {slipTarget && (
        <SalarySlipModal
          isOpen={true}
          onClose={() => setSlipTarget(null)}
          selectedMonth={slipTarget.monthName}
          monthData={slipTarget.monthData}
          settings={slipTarget.settings}
        />
      )}

      {/* Edit Staff Modal */}
      {editingStaff && renderEditModal()}

      {/* Merge Duplicate Email Accounts Modal */}
      {mergeGroup && (
        <ModalPortal onClose={isMerging ? undefined : () => setMergeGroup(null)}>
          <div
            className="fixed inset-0 z-[90] bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 sb-backdrop-fade"
            onClick={() => !isMerging && setMergeGroup(null)}
          >
            <div
              className="w-full max-w-lg bg-white rounded-3xl border border-slate-200/90 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col sb-pop-in"
              role="dialog"
              aria-modal="true"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-5 py-4 sb-hero-obsidian text-white flex items-center justify-between gap-3 shrink-0">
                <div className="min-w-0">
                  <h3 className="text-base font-extrabold leading-tight">
                    Merge Duplicate Accounts
                  </h3>
                  <p className="text-[11px] text-slate-300 mt-0.5 break-all">
                    {mergeGroup.canonicalEmail}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => !isMerging && setMergeGroup(null)}
                  className="w-8 h-8 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 flex items-center justify-center cursor-pointer shrink-0"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 overflow-y-auto space-y-4 text-xs">
                <p className="text-slate-600 leading-relaxed">
                  Select the <strong>Primary Account</strong> to keep active. All attendance days, notes, loans, expenses, and missing settings from the other account(s) will be safely merged into it. Original history is never deleted.
                </p>

                <div className="space-y-2.5">
                  {mergeGroup.accounts.map((acc) => {
                    const selected = primaryMergeUid === acc.profile.uid;
                    const dayCount = Object.keys(acc.monthData.dailyEntries || {}).length;
                    return (
                      <button
                        key={acc.profile.uid}
                        type="button"
                        onClick={() => setPrimaryMergeUid(acc.profile.uid)}
                        className={`w-full text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${
                          selected
                            ? 'bg-emerald-50/70 border-emerald-500 ring-1 ring-emerald-500/30'
                            : 'bg-slate-50 border-slate-200 hover:bg-white'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <span className="font-bold text-[#090D16] block truncate">
                              {getStaffDisplayName(acc.profile)}
                            </span>
                            <span className="text-[11px] text-slate-500 break-all block mt-0.5">
                              {acc.profile.email}
                            </span>
                            <span className="text-[10.5px] font-mono text-slate-400 break-all block mt-1">
                              ID: {acc.profile.uid}
                            </span>
                          </div>
                          <span
                            className={`text-[10.5px] font-bold px-2 py-0.5 rounded-lg shrink-0 ${
                              selected
                                ? 'bg-emerald-600 text-white'
                                : 'bg-slate-200 text-slate-600'
                            }`}
                          >
                            {selected ? 'Primary' : 'Merge From'}
                          </span>
                        </div>
                        <div className="mt-2 pt-2 border-t border-slate-200/70 flex items-center gap-3 text-[11px] text-slate-600 tabular-nums">
                          <span>{formatMonthTitle(selectedMonth)}: {dayCount}d logged</span>
                          <span>·</span>
                          <span>Loans Due: ₹{acc.pendingLoanDue.toLocaleString()}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    disabled={isMerging}
                    onClick={() => setMergeGroup(null)}
                    className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={isMerging || !primaryMergeUid}
                    onClick={handleConfirmMerge}
                    className="px-4 py-2 rounded-xl sb-btn-primary font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    {isMerging && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>{isMerging ? 'Merging...' : 'Merge Data Into Primary'}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Admin-Only Official Holiday Calendar Settings Modal */}
      <AdminHolidayManager
        isOpen={isHolidayManagerOpen}
        onClose={() => setIsHolidayManagerOpen(false)}
        holidays={effectiveHolidays}
        initialMonthIndex={getMonthIndex(selectedMonth)}
        initialYear={selectedYear}
        onToast={showToast}
        onHolidaysChanged={loadStaff}
      />
    </div>
  );
};
