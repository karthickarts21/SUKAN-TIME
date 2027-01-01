import React, { useEffect } from 'react';
import { ModalPortal } from './ModalPortal';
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
    <ModalPortal onClose={onClose}>
      <div
        className="fixed inset-0 z-[90] flex justify-end bg-slate-950/50 backdrop-blur-[2px] sb-backdrop-fade"
        role="dialog"
        aria-modal="true"
        aria-label="SalaryBro Menu"
        onClick={onClose}
      >
      <div
        className="w-[88vw] max-w-sm h-full bg-white border-l border-slate-200/90 shadow-2xl flex flex-col overflow-hidden sb-slide-in-right"
        onClick={(e) => e.stopPropagation()}
      >
        {/* TOP DRAWER HEADER */}
        <div className="px-4 py-3.5 sb-hero-obsidian text-white flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-white/10 ring-1 ring-white/15 flex items-center justify-center shrink-0">
              <img
                src="/logo.png"
                alt="SalaryBro Logo"
                className="w-6 h-6 object-contain"
              />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base font-bold text-white leading-none tracking-tight">
                SalaryBro
              </h2>
              <p className="text-[11px] text-slate-300 mt-1 break-words leading-snug">
                Navigation &amp; daily reminder
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 ring-1 ring-white/15 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
            aria-label="Close Menu"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* SCROLLABLE BODY */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* 1. DAILY 7:30 PM TIME UPDATE NOTIFICATION CARD */}
          <section className="sb-card rounded-2xl p-3.5 space-y-3">
            <div className="flex items-start justify-between gap-2.5">
              <div className="flex items-start gap-2.5 min-w-0">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                    reminderConfig.enabled
                      ? 'bg-slate-900 text-emerald-400 border-slate-900'
                      : 'bg-slate-50 text-slate-400 border-slate-200'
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
                  <p className="text-[11px] text-slate-500 mt-0.5 leading-snug break-words">
                    {reminderConfig.enabled
                      ? `Daily at ${formattedReminderTime} · ${
                          (reminderConfig.soundMode || 'device') === 'device'
                            ? 'Mobile notification sound'
                            : reminderConfig.soundMode === 'both'
                            ? 'Mobile + app chime'
                            : 'App chime'
                        }`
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
                  reminderConfig.enabled ? 'bg-slate-900' : 'bg-slate-300'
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
            <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-slate-100">
              <label className="flex items-center gap-2 text-[11px] font-semibold text-slate-600">
                <span>Time:</span>
                <input
                  type="time"
                  value={formatTimeInputValue(reminderConfig.hour, reminderConfig.minute)}
                  onChange={(e) => handleTimeChange(e.target.value)}
                  className="px-2 py-1 rounded-lg bg-slate-50 border border-slate-200 font-mono text-xs font-bold text-slate-900 outline-none focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10"
                  aria-label="Daily reminder time"
                />
              </label>

              <button
                type="button"
                onClick={() => {
                  onTestReminder();
                  onClose();
                }}
                className="px-2.5 py-1.5 rounded-xl bg-slate-50 hover:bg-slate-900 text-slate-700 hover:text-white border border-slate-200 text-[11px] font-semibold transition-colors cursor-pointer flex items-center gap-1 shrink-0"
              >
                <Bell className="w-3 h-3" />
                <span>Test Alert</span>
              </button>
            </div>

            {/* SOUND MODE SELECTOR */}
            <div className="pt-2 border-t border-slate-100 space-y-1.5">
              <span className="text-[10.5px] font-semibold text-slate-500 block">
                Notification Sound
              </span>
              <div className="grid grid-cols-3 gap-1 bg-slate-100 p-0.5 rounded-xl border border-slate-200/70">
                {(
                  [
                    { id: 'device', label: 'Phone Sound' },
                    { id: 'chime', label: 'App Chime' },
                    { id: 'both', label: 'Both' },
                  ] as const
                ).map((opt) => {
                  const active = (reminderConfig.soundMode || 'device') === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        onUpdateReminderConfig({
                          ...reminderConfig,
                          soundMode: opt.id,
                        })
                      }
                      className={`py-1.5 px-1.5 rounded-lg text-[10.5px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-white text-[#090D16] shadow-2xs ring-1 ring-slate-200/70'
                          : 'text-slate-500 hover:text-[#090D16]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
              <p className="text-[10.5px] text-slate-500 leading-snug">
                Phone Sound uses your mobile&apos;s own notification tone &amp; vibration setting.
              </p>
            </div>

            {/* BROWSER NOTIFICATION PERMISSION STATUS / PROMPT */}
            {notificationPermission === 'default' && (
              <button
                type="button"
                onClick={onRequestNotificationPermission}
                className="w-full py-2 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors cursor-pointer flex items-center justify-center gap-1.5"
              >
                <BellRing className="w-3.5 h-3.5 text-emerald-400" />
                <span>Allow Mobile Notifications</span>
              </button>
            )}
            {notificationPermission === 'granted' && (
              <p className="text-[11px] font-medium text-emerald-700 leading-snug break-words">
                Mobile notifications enabled · Alert fires on your phone at {formattedReminderTime} with your device sound.
              </p>
            )}
            {notificationPermission === 'denied' && (
              <p className="text-[11px] font-medium text-amber-800 leading-snug break-words">
                Mobile notifications blocked in browser settings — allow notifications for this site to receive alerts with your phone sound.
              </p>
            )}
            {notificationPermission === 'unsupported' && (
              <p className="text-[11px] font-medium text-slate-600 leading-snug break-words">
                In-app reminder active daily at {formattedReminderTime}.
              </p>
            )}
          </section>

          {/* 2. NAVIGATION LINKS */}
          <section className="space-y-1.5">
            <h3 className="px-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-400">
              Pages &amp; Tools
            </h3>
            <div className="sb-card rounded-2xl divide-y divide-slate-100 overflow-hidden">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavClick(item.id, item.origin)}
                    className={`w-full px-3 py-2.5 transition-colors flex items-center justify-between gap-2.5 text-left cursor-pointer ${
                      isActive
                        ? 'bg-slate-900/[0.04] text-slate-900'
                        : 'hover:bg-slate-50/80 text-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border ${
                          isActive
                            ? 'bg-slate-900 text-emerald-400 border-slate-900'
                            : 'bg-slate-50 text-slate-600 border-slate-200/80'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <span className="block text-xs font-semibold leading-snug break-words text-slate-900">
                          {item.label}
                        </span>
                        <span className="block text-[11px] text-slate-500 leading-snug break-words">
                          {item.subtitle}
                        </span>
                      </div>
                    </div>
                    <ChevronRight
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-slate-900' : 'text-slate-300'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </section>

          {/* 3. QUICK ACTIONS */}
          <section className="space-y-2 pt-1">
            <h3 className="px-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-400">
              Quick Actions
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSettings();
                }}
                className="p-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200/90 text-left transition-colors cursor-pointer flex items-center gap-2"
              >
                <Sliders className="w-4 h-4 text-slate-700 shrink-0" />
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
                className="p-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200/90 text-left transition-colors cursor-pointer flex items-center gap-2"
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
                className="p-2.5 rounded-xl bg-white hover:bg-rose-50/70 border border-slate-200/90 hover:border-rose-200 text-left transition-colors cursor-pointer flex items-center gap-2"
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
                className="p-2.5 rounded-xl bg-white hover:bg-emerald-50/70 border border-slate-200/90 hover:border-emerald-200 text-left transition-colors cursor-pointer flex items-center gap-2"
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
              <User className="w-3.5 h-3.5 text-emerald-400" />
              <span className="break-all leading-snug">
                {currentUser?.email ? `Account · ${currentUser.email}` : 'Sign In / Account'}
              </span>
            </button>
          </section>
        </div>
        </div>
      </div>
    </ModalPortal>
  );
};
