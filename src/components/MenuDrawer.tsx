import React, { useEffect } from 'react';
import { User as FirebaseUser } from 'firebase/auth';
import {
  BarChart3,
  Bell,
  BellOff,
  BellRing,
  CalendarDays,
  ChevronRight,
  Clock,
  FileSpreadsheet,
  FileText,
  Fuel,
  HandCoins,
  Home,
  Receipt,
  Sliders,
  Target,
  User,
  Wallet,
  X,
} from 'lucide-react';
import { MobileTab } from './MobileBottomNav';
import {
  DailyReminderConfig,
  formatReminderTime12h,
  formatTimeInputValue,
} from '../utils/reminder';

interface MenuDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  activeTab: MobileTab;
  selectedMonth: string;
  currentUser: FirebaseUser | null;
  reminderConfig: DailyReminderConfig;
  notificationPermission: NotificationPermission | 'unsupported';
  onUpdateReminderConfig: (next: DailyReminderConfig) => void;
  onRequestNotificationPermission: () => Promise<void>;
  onTestReminder: () => void;
  onNavigate: (tab: MobileTab, origin?: 'home' | 'profile') => void;
  onOpenSettings: () => void;
  onOpenSalarySlip: () => void;
  onOpenAuth: () => void;
  onExportPdf: () => void;
  onExportExcel: () => void;
}

export const MenuDrawer: React.FC<MenuDrawerProps> = ({
  isOpen,
  onClose,
  activeTab,
  selectedMonth,
  currentUser,
  reminderConfig,
  notificationPermission,
  onUpdateReminderConfig,
  onRequestNotificationPermission,
  onTestReminder,
  onNavigate,
  onOpenSettings,
  onOpenSalarySlip,
  onOpenAuth,
  onExportPdf,
  onExportExcel,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const formattedReminderTime = formatReminderTime12h(
    reminderConfig.hour,
    reminderConfig.minute
  );

  const handleToggleReminder = async () => {
    const nextEnabled = !reminderConfig.enabled;
    onUpdateReminderConfig({
      ...reminderConfig,
      enabled: nextEnabled,
    });
    if (nextEnabled && notificationPermission === 'default') {
      await onRequestNotificationPermission();
    }
  };

  const handleTimeChange = (val: string) => {
    if (!val || !val.includes(':')) return;
    const [hStr, mStr] = val.split(':');
    const h = parseInt(hStr, 10);
    const m = parseInt(mStr, 10);
    if (isNaN(h) || isNaN(m)) return;
    onUpdateReminderConfig({
      ...reminderConfig,
      hour: Math.max(0, Math.min(23, h)),
      minute: Math.max(0, Math.min(59, m)),
      lastNotifiedDate: undefined,
    });
  };

  const navItems: {
    id: MobileTab;
    label: string;
    subtitle: string;
    icon: React.ComponentType<{ className?: string }>;
    origin?: 'home' | 'profile';
  }[] = [
    { id: 'home', label: 'Home Dashboard', subtitle: 'Overview & monthly summary', icon: Home },
    { id: 'attendance', label: 'Daily Attendance', subtitle: 'Log sessions & daily note', icon: Clock },
    { id: 'monthLog', label: 'Monthly Log', subtitle: `${selectedMonth} table & weekly hours`, icon: CalendarDays },
    { id: 'salary', label: 'Monthly Salary', subtitle: 'Earnings, incentives & deductions', icon: Wallet, origin: 'profile' },
    { id: 'planner', label: 'Target & OT Planner', subtitle: 'OT hours & bills goal calculator', icon: Target, origin: 'profile' },
    { id: 'expenses', label: 'Notes & Expense Claim', subtitle: 'Petrol, travel & shift notes', icon: Fuel, origin: 'profile' },
    { id: 'loans', label: 'Advance & Loan Tracker', subtitle: 'Track salary advances & EMIs', icon: HandCoins, origin: 'profile' },
    { id: 'yearly', label: 'Yearly Summary', subtitle: '12-month comparison chart', icon: BarChart3, origin: 'profile' },
    { id: 'profile', label: 'Profile & Controls', subtitle: currentUser?.email || 'Account, rules & exports', icon: User },
  ];

  const handleNavClick = (tab: MobileTab, origin?: 'home' | 'profile') => {
    onNavigate(tab, origin);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="SalaryBro Menu"
      onClick={onClose}
    >
      <div
        className="w-[88vw] max-w-sm h-full bg-white border-l border-slate-200/90 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* TOP DRAWER HEADER */}
        <div className="px-4 py-3.5 border-b border-slate-200/80 flex items-center justify-between gap-2 shrink-0 bg-slate-50/70">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/logo.png"
              alt="SalaryBro Logo"
              className="w-7 h-7 object-contain shrink-0"
            />
            <div className="min-w-0">
              <h2 className="font-display text-base font-bold text-slate-900 leading-none">
                SalaryBro Menu
              </h2>
              <p className="text-[11px] text-slate-500 mt-1 break-words leading-snug">
                Navigation &amp; daily time reminder
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-white hover:bg-slate-100 border border-slate-200/90 text-slate-600 hover:text-slate-900 flex items-center justify-center transition-colors cursor-pointer shrink-0"
            aria-label="Close Menu"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* SCROLLABLE BODY */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* 1. DAILY 7:30 PM TIME UPDATE NOTIFICATION CARD */}
          <section className="rounded-2xl border border-indigo-200/80 bg-indigo-50/55 p-3.5 space-y-3">
            <div className="flex items-start justify-between gap-2.5">
              <div className="flex items-start gap-2.5 min-w-0">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                    reminderConfig.enabled
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-white text-slate-400 border-slate-200'
                  }`}
                >
                  {reminderConfig.enabled ? (
                    <BellRing className="w-4 h-4" />
                  ) : (
                    <BellOff className="w-4 h-4" />
                  )}
                </div>
                <div className="min-w-0">
                  <h3 className="text-xs sm:text-sm font-bold text-slate-900 leading-snug break-words">
                    Daily Time Update Alert
                  </h3>
                  <p className="text-[11px] text-slate-600 mt-0.5 leading-snug break-words">
                    {reminderConfig.enabled
                      ? `Daily at ${formattedReminderTime} — "Time update pannu"`
                      : 'Reminder paused'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={reminderConfig.enabled}
                onClick={handleToggleReminder}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                  reminderConfig.enabled ? 'bg-indigo-600' : 'bg-slate-300'
                }`}
                aria-label="Toggle Daily 7:30 PM Time Update Notification"
              >
                <span
                  className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow-xs transition-transform ${
                    reminderConfig.enabled ? 'translate-x-5.5' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {/* REMINDER TIME PICKER + TEST BUTTON */}
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-indigo-200/60">
              <label className="flex items-center gap-2 text-[11px] font-semibold text-slate-700">
                <span>Time:</span>
                <input
                  type="time"
                  value={formatTimeInputValue(reminderConfig.hour, reminderConfig.minute)}
                  onChange={(e) => handleTimeChange(e.target.value)}
                  className="px-2 py-1 rounded-lg bg-white border border-indigo-200 font-mono text-xs font-bold text-slate-900 outline-none focus:border-indigo-500"
                  aria-label="Daily reminder time"
                />
              </label>

              <button
                type="button"
                onClick={() => {
                  onTestReminder();
                  onClose();
                }}
                className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-indigo-600 text-indigo-700 hover:text-white border border-indigo-200/90 text-[11px] font-bold transition-colors cursor-pointer flex items-center gap-1 shrink-0"
              >
                <Bell className="w-3 h-3" />
                <span>Test Alert</span>
              </button>
            </div>

            {/* BROWSER NOTIFICATION PERMISSION STATUS / PROMPT */}
            {notificationPermission === 'default' && (
              <button
                type="button"
                onClick={onRequestNotificationPermission}
                className="w-full py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors cursor-pointer flex items-center justify-center gap-1.5"
              >
                <BellRing className="w-3.5 h-3.5" />
                <span>Allow Phone / Browser Notifications</span>
              </button>
            )}
            {notificationPermission === 'granted' && (
              <p className="text-[11px] font-medium text-emerald-700 leading-snug break-words">
                Browser notifications enabled · In-app &amp; device alert active at {formattedReminderTime}
              </p>
            )}
            {notificationPermission === 'denied' && (
              <p className="text-[11px] font-medium text-amber-800 leading-snug break-words">
                Browser notifications blocked in site settings — in-app 7:30 PM reminder banner will still alert you here.
              </p>
            )}
            {notificationPermission === 'unsupported' && (
              <p className="text-[11px] font-medium text-slate-600 leading-snug break-words">
                In-app reminder banner active daily at {formattedReminderTime}.
              </p>
            )}
          </section>

          {/* 2. NAVIGATION LINKS */}
          <section className="space-y-1">
            <h3 className="px-2 text-[11px] font-bold text-slate-500">
              Pages &amp; Tools
            </h3>
            <div className="space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavClick(item.id, item.origin)}
                    className={`w-full px-2.5 py-2.5 rounded-xl transition-colors flex items-center justify-between gap-2.5 text-left cursor-pointer ${
                      isActive
                        ? 'bg-indigo-50 text-indigo-700 border border-indigo-200/80'
                        : 'hover:bg-slate-50 text-slate-700 border border-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border ${
                          isActive
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-slate-50 text-slate-600 border-slate-200/80'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <span
                          className={`block text-xs font-bold leading-snug break-words ${
                            isActive ? 'text-indigo-800' : 'text-slate-900'
                          }`}
                        >
                          {item.label}
                        </span>
                        <span className="block text-[11px] text-slate-500 leading-snug break-words">
                          {item.subtitle}
                        </span>
                      </div>
                    </div>
                    <ChevronRight
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-indigo-500' : 'text-slate-300'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </section>

          {/* 3. QUICK ACTIONS */}
          <section className="space-y-1.5 pt-2 border-t border-slate-100">
            <h3 className="px-2 text-[11px] font-bold text-slate-500">
              Quick Actions
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSettings();
                }}
                className="p-2.5 rounded-xl bg-slate-50 hover:bg-indigo-50 border border-slate-200/85 hover:border-indigo-200 text-left transition-colors cursor-pointer flex items-center gap-2"
              >
                <Sliders className="w-4 h-4 text-indigo-600 shrink-0" />
                <span className="text-xs font-semibold text-slate-800 leading-snug break-words">
                  Salary Settings
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSalarySlip();
                }}
                className="p-2.5 rounded-xl bg-slate-50 hover:bg-indigo-50 border border-slate-200/85 hover:border-indigo-200 text-left transition-colors cursor-pointer flex items-center gap-2"
              >
                <Receipt className="w-4 h-4 text-slate-700 shrink-0" />
                <span className="text-xs font-semibold text-slate-800 leading-snug break-words">
                  Salary Slip
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onExportPdf();
                }}
                className="p-2.5 rounded-xl bg-slate-50 hover:bg-rose-50 border border-slate-200/85 hover:border-rose-200 text-left transition-colors cursor-pointer flex items-center gap-2"
              >
                <FileText className="w-4 h-4 text-rose-600 shrink-0" />
                <span className="text-xs font-semibold text-slate-800 leading-snug break-words">
                  Export PDF
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onExportExcel();
                }}
                className="p-2.5 rounded-xl bg-slate-50 hover:bg-emerald-50 border border-slate-200/85 hover:border-emerald-200 text-left transition-colors cursor-pointer flex items-center gap-2"
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="text-xs font-semibold text-slate-800 leading-snug break-words">
                  Export Excel
                </span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenAuth();
              }}
              className="w-full mt-1 py-2.5 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors cursor-pointer flex items-center justify-center gap-2"
            >
              <User className="w-3.5 h-3.5" />
              <span className="break-all leading-snug">
                {currentUser?.email ? `Account · ${currentUser.email}` : 'Sign In / Cloud Sync'}
              </span>
            </button>
          </section>
        </div>
      </div>
    </div>
  );
};
