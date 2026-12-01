import React from 'react';
import { CalendarDays, Clock, Home, User } from 'lucide-react';

export type MobileTab = 'home' | 'attendance' | 'monthLog' | 'salary' | 'loans' | 'yearly' | 'planner' | 'expenses' | 'profile';

interface MobileBottomNavProps {
  activeTab: MobileTab;
  onChangeTab: (tab: MobileTab) => void;
  subViewOrigin?: 'home' | 'profile';
  loggedDaysCount?: number;
  totalDaysCount?: number;
}

const SUB_VIEW_TABS: MobileTab[] = ['salary', 'loans', 'yearly', 'planner', 'expenses'];

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeTab,
  onChangeTab,
  subViewOrigin = 'profile',
  loggedDaysCount = 0,
}) => {
  const effectiveActiveTab: MobileTab = SUB_VIEW_TABS.includes(activeTab)
    ? subViewOrigin
    : activeTab;

  const tabs = [
    {
      id: 'home' as MobileTab,
      label: 'Home',
      icon: Home,
      badge: null,
    },
    {
      id: 'attendance' as MobileTab,
      label: 'Attendance',
      icon: Clock,
      badge: null,
    },
    {
      id: 'monthLog' as MobileTab,
      label: 'Month Log',
      icon: CalendarDays,
      badge: loggedDaysCount > 0 ? `${loggedDaysCount}d` : null,
    },
    {
      id: 'profile' as MobileTab,
      label: 'Profile',
      icon: User,
      badge: null,
    },
  ];

  return (
    <nav
      className="fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-xl border-t border-slate-200/80 shadow-[0_-6px_20px_rgba(15,23,42,0.06)] px-2.5 py-1.5 xl:hidden pb-[max(0.45rem,env(safe-area-inset-bottom))]"
      aria-label="Mobile Bottom Navigation"
    >
      <div className="grid grid-cols-4 gap-1.5 max-w-lg mx-auto">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = effectiveActiveTab === tab.id;

          return (
            <button
              key={tab.id}
              type="button"
              aria-current={isActive ? 'page' : undefined}
              onClick={() => {
                onChangeTab(tab.id);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`relative min-h-[44px] py-1.5 px-1 rounded-xl flex flex-col items-center justify-center gap-1 transition-all duration-150 cursor-pointer select-none active:scale-95 ${
                isActive
                  ? 'text-indigo-600 font-bold bg-indigo-50/90'
                  : 'text-slate-500 font-medium hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <div className="relative">
                <Icon
                  className={`w-[18px] h-[18px] transition-transform duration-150 ${
                    isActive ? 'scale-105 text-indigo-600 stroke-[2.25]' : 'stroke-[1.75]'
                  }`}
                />
                {tab.badge && (
                  <span
                    className={`absolute -top-1.5 -right-3 text-[8px] font-bold px-1 py-0.2 rounded-full leading-tight font-mono ${
                      isActive
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </div>
              <span
                className={`text-[10px] tracking-tight leading-none whitespace-nowrap ${
                  isActive ? 'font-bold text-indigo-700' : 'font-medium text-slate-500'
                }`}
              >
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};

