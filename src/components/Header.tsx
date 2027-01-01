import React, { useEffect, useRef, useState } from 'react';
import { User as FirebaseUser } from 'firebase/auth';
import {
  BarChart3,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Fuel,
  HandCoins,
  Home,
  Receipt,
  ShieldCheck,
  Sliders,
  Target,
  User,
  Wallet,
} from 'lucide-react';
import { MONTHS } from '../utils/storage';
import { MobileTab } from './MobileBottomNav';

interface HeaderProps {
  selectedMonth: string;
  selectedYear: number;
  onSelectMonth: (month: string, year?: number) => void;
  hasSavedData: boolean;
  activeTab?: MobileTab;
  subViewOrigin?: 'home' | 'profile';
  onChangeTab?: (tab: MobileTab) => void;
  isAdmin?: boolean;
  currentUser?: FirebaseUser | null;
  onOpenSettings?: () => void;
  onOpenSalarySlip?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  selectedMonth,
  selectedYear,
  onSelectMonth,
  activeTab = 'home',
  onChangeTab,
  isAdmin = false,
  currentUser = null,
  onOpenSettings,
  onOpenSalarySlip,
}) => {
  const [isMonthPickerOpen, setIsMonthPickerOpen] = useState(false);
  const [isMobileMonthPickerOpen, setIsMobileMonthPickerOpen] = useState(false);
  const [isToolsOpen, setIsToolsOpen] = useState(false);
  const [pickerYear, setPickerYear] = useState(selectedYear);
  const pickerRef = useRef<HTMLDivElement>(null);
  const mobilePickerRef = useRef<HTMLDivElement>(null);
  const toolsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setPickerYear(selectedYear);
  }, [selectedYear]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (pickerRef.current && !pickerRef.current.contains(target)) {
        setIsMonthPickerOpen(false);
      }
      if (mobilePickerRef.current && !mobilePickerRef.current.contains(target)) {
        setIsMobileMonthPickerOpen(false);
      }
      if (toolsRef.current && !toolsRef.current.contains(target)) {
        setIsToolsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
    };
  }, []);

  const formattedMonth =
    selectedMonth.charAt(0).toUpperCase() + selectedMonth.slice(1).toLowerCase();

  const currentIdx = MONTHS.indexOf(selectedMonth as (typeof MONTHS)[number]);

  const handleStepMonth = (delta: number) => {
    const baseIdx = currentIdx >= 0 ? currentIdx : 0;
    const nextTotal = baseIdx + delta;
    if (nextTotal < 0) {
      onSelectMonth(MONTHS[11], selectedYear - 1);
    } else if (nextTotal > 11) {
      onSelectMonth(MONTHS[0], selectedYear + 1);
    } else {
      onSelectMonth(MONTHS[nextTotal], selectedYear);
    }
  };

  const primaryDockItems: {
    id: MobileTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'attendance', label: 'Daily', icon: Clock },
    { id: 'monthLog', label: 'Log', icon: CalendarDays },
    { id: 'salary', label: 'Salary', icon: Wallet },
    { id: 'yearly', label: 'Yearly', icon: BarChart3 },
  ];

  const toolMenuItems: {
    id: MobileTab;
    label: string;
    desc: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    {
      id: 'planner',
      label: 'Target & OT Planner',
      desc: 'Plan hours & bills for salary goal',
      icon: Target,
    },
    {
      id: 'loans',
      label: 'Advance & Loans',
      desc: 'Track salary advances & EMIs',
      icon: HandCoins,
    },
    {
      id: 'expenses',
      label: 'Notes & Expenses',
      desc: 'Petrol, travel claims & daily notes',
      icon: Fuel,
    },
  ];

  const isToolActive =
    activeTab === 'planner' || activeTab === 'loans' || activeTab === 'expenses';

  const displayName =
    currentUser?.displayName ||
    (currentUser?.email ? currentUser.email.split('@')[0] : 'Account');
  const avatarInitial = (displayName[0] || 'S').toUpperCase();

  const navigate = (tab: MobileTab) => {
    if (onChangeTab) onChangeTab(tab);
    setIsToolsOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <header className="w-full">
      {/* MOBILE & TABLET HEADER (< xl) */}
      <div className="flex xl:hidden items-center justify-between gap-4 w-full pb-3.5 border-b border-slate-200/80">
        <div className="flex items-center gap-2.5 shrink-0">
          <img
            src="/logo.png"
            alt="SalaryBro"
            className="w-7 h-7 object-contain shrink-0"
          />
          <span className="text-[18px] font-extrabold tracking-tight text-[#090D16] leading-none whitespace-nowrap">
            SalaryBro
          </span>
        </div>

        <div ref={mobilePickerRef} className="relative ml-auto shrink-0">
          <button
            type="button"
            onClick={() => {
              setPickerYear(selectedYear);
              setIsMobileMonthPickerOpen((v) => !v);
            }}
            aria-label="Open calendar month picker"
            aria-expanded={isMobileMonthPickerOpen}
            className="inline-flex items-center gap-2 text-[13px] font-semibold text-slate-600 hover:text-[#090D16] tabular-nums whitespace-nowrap bg-transparent border-0 p-0 cursor-pointer transition-colors"
          >
            <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
            </span>
            <span>
              {formattedMonth} {selectedYear}
            </span>
          </button>

          {isMobileMonthPickerOpen && (
            <div className="absolute right-0 top-[calc(100%+10px)] z-50 w-[264px] bg-white border border-slate-200/90 rounded-2xl shadow-2xl p-3 sb-pop-in">
              <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-slate-100">
                <button
                  type="button"
                  onClick={() => setPickerYear((y) => y - 1)}
                  className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-[#090D16] cursor-pointer"
                  aria-label="Previous Year"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-sm font-extrabold text-[#090D16] tabular-nums">
                  {pickerYear}
                </span>
                <button
                  type="button"
                  onClick={() => setPickerYear((y) => y + 1)}
                  className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-[#090D16] cursor-pointer"
                  aria-label="Next Year"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {MONTHS.map((m) => {
                  const isSelected = m === selectedMonth && pickerYear === selectedYear;
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        onSelectMonth(m, pickerYear);
                        setIsMobileMonthPickerOpen(false);
                      }}
                      className={`py-2 px-2 rounded-xl text-[12px] font-bold transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#090D16] text-emerald-400'
                          : 'bg-slate-50 hover:bg-slate-100 text-slate-700'
                      }`}
                    >
                      {m.slice(0, 3)}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* PC / DESKTOP: MODERN FLOATING OBSIDIAN COMMAND BAR (xl+) */}
      <div className="hidden xl:flex items-center justify-between gap-4 w-full sb-hero-obsidian rounded-2xl px-4 py-2.5 text-white">
        {/* Left: Brand Identity */}
        <button
          type="button"
          onClick={() => navigate('home')}
          className="flex items-center gap-2.5 shrink-0 cursor-pointer group"
        >
          <div className="w-9 h-9 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center shrink-0 transition-transform group-hover:scale-105">
            <img
              src="/logo.png"
              alt="SalaryBro"
              className="w-5.5 h-5.5 object-contain"
            />
          </div>
          <span className="text-[17px] font-extrabold tracking-[-0.025em] text-white leading-none whitespace-nowrap">
            SalaryBro
          </span>
        </button>

        {/* Center: Sleek Navigation Dock */}
        <nav
          aria-label="Primary Navigation"
          className="flex items-center gap-1 bg-white/[0.06] border border-white/10 rounded-xl p-1"
        >
          {primaryDockItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`px-3.5 py-1.5 rounded-lg text-[12.5px] inline-flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-white text-[#090D16] font-bold shadow-sm'
                    : 'text-slate-300 hover:text-white hover:bg-white/10 font-medium'
                }`}
              >
                <Icon
                  className={`w-3.5 h-3.5 ${
                    isActive ? 'text-emerald-600' : 'text-slate-400'
                  }`}
                />
                <span>{item.label}</span>
              </button>
            );
          })}

          {/* Tools Popover */}
          <div ref={toolsRef} className="relative">
            <button
              type="button"
              onClick={() => setIsToolsOpen((v) => !v)}
              className={`px-3.5 py-1.5 rounded-lg text-[12.5px] inline-flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                isToolActive
                  ? 'bg-white text-[#090D16] font-bold shadow-sm'
                  : 'text-slate-300 hover:text-white hover:bg-white/10 font-medium'
              }`}
            >
              <span>Tools</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${
                  isToolsOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {isToolsOpen && (
              <div className="absolute left-0 top-[calc(100%+10px)] z-50 w-[268px] bg-[#0D131F] border border-white/15 rounded-2xl shadow-2xl p-2 sb-pop-in">
                {toolMenuItems.map((tool) => {
                  const Icon = tool.icon;
                  const active = activeTab === tool.id;
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => navigate(tool.id)}
                      className={`w-full px-3 py-2.5 rounded-xl flex items-center gap-3 text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-emerald-500/20 text-white'
                          : 'hover:bg-white/10 text-slate-200'
                      }`}
                    >
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                          active
                            ? 'bg-emerald-500 text-[#052E16]'
                            : 'bg-white/10 text-emerald-300'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <span className="block text-[12.5px] font-bold leading-snug">
                          {tool.label}
                        </span>
                        <span className="block text-[10.5px] text-slate-400 leading-snug truncate">
                          {tool.desc}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Direct Admin shortcut — strictly hidden for non-admin accounts */}
          {isAdmin && (
            <button
              type="button"
              onClick={() => navigate('admin')}
              className={`px-3.5 py-1.5 rounded-lg text-[12.5px] inline-flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'admin'
                  ? 'bg-emerald-400 text-[#052E16] font-extrabold shadow-sm'
                  : 'text-emerald-300 hover:text-emerald-200 hover:bg-emerald-500/15 font-semibold'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Admin</span>
            </button>
          )}
        </nav>

        {/* Right: Period Switcher + Quick Actions + Avatar */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Interactive Month / Year Switcher */}
          <div
            ref={pickerRef}
            className="relative flex items-center bg-white/[0.06] border border-white/10 rounded-xl p-0.5"
          >
            <button
              type="button"
              onClick={() => handleStepMonth(-1)}
              className="w-7 h-7 rounded-lg hover:bg-white/15 text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              title="Previous Month"
              aria-label="Previous Month"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setIsMonthPickerOpen((v) => !v)}
              className="px-2.5 h-7 rounded-lg hover:bg-white/10 inline-flex items-center gap-1.5 text-[12.5px] font-bold text-white tabular-nums whitespace-nowrap transition-colors cursor-pointer"
              title="Pick Month & Year"
            >
              <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
              </span>
              <span>
                {formattedMonth.slice(0, 3)} {selectedYear}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleStepMonth(1)}
              className="w-7 h-7 rounded-lg hover:bg-white/15 text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              title="Next Month"
              aria-label="Next Month"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>

            {isMonthPickerOpen && (
              <div className="absolute right-0 top-[calc(100%+10px)] z-50 w-[264px] bg-[#0D131F] border border-white/15 rounded-2xl shadow-2xl p-3 sb-pop-in">
                <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-white/10">
                  <button
                    type="button"
                    onClick={() => setPickerYear((y) => y - 1)}
                    className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
                    aria-label="Previous Year"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <span className="text-sm font-extrabold text-white tabular-nums">
                    {pickerYear}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPickerYear((y) => y + 1)}
                    className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
                    aria-label="Next Year"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {MONTHS.map((m) => {
                    const isSelected = m === selectedMonth && pickerYear === selectedYear;
                    return (
                      <button
                        key={m}
                        type="button"
                        onClick={() => {
                          onSelectMonth(m, pickerYear);
                          setIsMonthPickerOpen(false);
                        }}
                        className={`py-1.5 px-2 rounded-lg text-[11.5px] font-bold transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-emerald-500 text-[#052E16]'
                            : 'bg-white/5 hover:bg-white/15 text-slate-200'
                        }`}
                      >
                        {m.slice(0, 3)}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {onOpenSalarySlip && (
            <button
              type="button"
              onClick={onOpenSalarySlip}
              className="w-9 h-9 rounded-xl bg-white/[0.06] hover:bg-white/15 border border-white/10 text-emerald-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              title="Salary Slip"
              aria-label="Salary Slip"
            >
              <Receipt className="w-4 h-4" />
            </button>
          )}

          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="w-9 h-9 rounded-xl bg-white/[0.06] hover:bg-white/15 border border-white/10 text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              title="Salary Settings"
              aria-label="Salary Settings"
            >
              <Sliders className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={() => navigate('profile')}
            className={`w-9 h-9 rounded-xl border flex items-center justify-center text-xs font-extrabold transition-all cursor-pointer ${
              activeTab === 'profile'
                ? 'bg-emerald-400 border-emerald-300 text-[#052E16]'
                : 'bg-white/10 hover:bg-white/20 border-white/15 text-white'
            }`}
            title={`${displayName} · Profile`}
            aria-label="Profile"
          >
            {currentUser ? avatarInitial : <User className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </header>
  );
};
