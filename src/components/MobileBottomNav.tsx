import React from 'react';
import { CalendarDays, Clock, Home, User } from 'lucide-react';

export type MobileTab = 'home' | 'attendance' | 'monthLog' | 'salary' | 'loans' | 'yearly' | 'planner' | 'expenses' | 'profile' | 'admin';

interface MobileBottomNavProps {
  activeTab: MobileTab;
  onChangeTab: (tab: MobileTab) => void;
  subViewOrigin?: 'home' | 'profile';
  loggedDaysCount?: number;
  totalDaysCount?: number;
}

const SUB_VIEW_TABS: MobileTab[] = ['salary', 'loans', 'yearly', 'planner', 'expenses', 'admin'];

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeTab,
  onChangeTab,
  subViewOrigin = 'profile',
}) => {
  const effectiveActiveTab: MobileTab = SUB_VIEW_TABS.includes(activeTab)
    ? subViewOrigin
    : activeTab;

  const tabs = [
    { id: 'home' as MobileTab, label: 'Home', icon: Home },
    { id: 'attendance' as MobileTab, label: 'Daily', icon: Clock },
    { id: 'monthLog' as MobileTab, label: 'Log', icon: CalendarDays },
    { id: 'profile' as MobileTab, label: 'Profile', icon: User },
  ];

  return (
    <nav
      className="fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-xl border-t border-slate-200/80 px-3 pt-1 pb-[max(0.45rem,env(safe-area-inset-bottom))] xl:hidden"
      aria-label="Mobile Bottom Navigation"
    >
      <div className="grid grid-cols-4 gap-1 max-w-md mx-auto">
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
              className={`relative min-h-[46px] py-1.5 px-1 rounded-xl flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer select-none active:scale-[0.96] ${
                isActive ? 'text-[#090D16]' : 'text-slate-400 hover:text-slate-700'
              }`}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 left-1/2 -translate-x-1/2 w-6 h-[2.5px] rounded-full bg-emerald-600"
                />
              )}
              <Icon
                className={`w-[19px] h-[19px] ${
                  isActive ? 'text-[#090D16] stroke-[2.25]' : 'stroke-[1.7]'
                }`}
              />
              <span
                className={`text-[10.5px] tracking-tight leading-none whitespace-nowrap ${
                  isActive ? 'font-bold text-[#090D16]' : 'font-medium text-slate-500'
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
