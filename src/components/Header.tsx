import React from 'react';
import {
  BarChart3,
  Clock,
  Home,
  User,
  Wallet,
} from 'lucide-react';
import { MobileTab } from './MobileBottomNav';

interface HeaderProps {
  selectedMonth: string;
  selectedYear: number;
  onSelectMonth: (month: string, year?: number) => void;
  hasSavedData: boolean;
  activeTab?: MobileTab;
  subViewOrigin?: 'home' | 'profile';
  onChangeTab?: (tab: MobileTab) => void;
}

export const Header: React.FC<HeaderProps> = ({
  selectedMonth,
  selectedYear,
  hasSavedData,
  activeTab = 'home',
  subViewOrigin = 'home',
  onChangeTab,
}) => {
  const showSavedStatus = hasSavedData && activeTab === 'attendance';

  return (
    <header className="w-full pb-3 border-b border-slate-200/80">
      <div className="flex items-center justify-between gap-2.5 w-full">
        {/* BRANDING */}
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src="/logo.png"
            alt="SalaryBro Logo"
            className="w-8 h-8 object-contain shrink-0 bg-transparent border-0 shadow-none outline-none"
          />
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="font-display text-lg sm:text-xl font-bold tracking-tight text-slate-900 leading-none whitespace-nowrap">
              SalaryBro
            </h1>
          </div>
        </div>

        {/* CENTER (DESKTOP xl+): PRIMARY NAVIGATION */}
        {onChangeTab && (
          <nav
            className="hidden xl:flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200/80 gap-1"
            aria-label="Primary Navigation"
          >
            {(() => {
              const isProfileSubView =
                subViewOrigin === 'profile' &&
                (activeTab === 'salary' ||
                  activeTab === 'loans' ||
                  activeTab === 'yearly' ||
                  activeTab === 'planner' ||
                  activeTab === 'expenses');
              return [
                { id: 'home' as MobileTab, label: 'Home', icon: Home, isActive: activeTab === 'home' },
                {
                  id: 'attendance' as MobileTab,
                  label: 'Attendance',
                  icon: Clock,
                  isActive: activeTab === 'attendance' || activeTab === 'monthLog',
                },
                {
                  id: 'salary' as MobileTab,
                  label: 'Salary',
                  icon: Wallet,
                  isActive:
                    !isProfileSubView &&
                    (activeTab === 'salary' ||
                      activeTab === 'loans' ||
                      activeTab === 'planner' ||
                      activeTab === 'expenses'),
                },
                {
                  id: 'yearly' as MobileTab,
                  label: 'Yearly',
                  icon: BarChart3,
                  isActive: !isProfileSubView && activeTab === 'yearly',
                },
                {
                  id: 'profile' as MobileTab,
                  label: 'Profile',
                  icon: User,
                  isActive: activeTab === 'profile' || isProfileSubView,
                },
              ];
            })().map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onChangeTab(item.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                    item.isActive
                      ? 'bg-white text-indigo-700 shadow-2xs ring-1 ring-slate-200/70'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        )}

        {/* RIGHT ZONE: LIVE MONTH STATUS BADGE */}
        <div className="flex items-center gap-2 ml-auto">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-gradient-to-r from-slate-50 to-indigo-50/50 border border-slate-200/90 text-xs font-mono font-semibold text-slate-800 shadow-2xs">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="capitalize">{selectedMonth} {selectedYear}</span>
          </div>
        </div>
      </div>
    </header>
  );
};
