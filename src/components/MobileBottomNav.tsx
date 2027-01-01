import React from 'react';
import { CalendarDays, Clock, Home, ShieldCheck, User } from 'lucide-react';

export type MobileTab = 'home' | 'attendance' | 'monthLog' | 'salary' | 'loans' | 'yearly' | 'planner' | 'expenses' | 'profile' | 'admin';

interface MobileBottomNavProps {
  activeTab: MobileTab;
  onChangeTab: (tab: MobileTab) => void;
  subViewOrigin?: 'home' | 'profile';
  isAdmin?: boolean;
  loggedDaysCount?: number;
  totalDaysCount?: number;
}

const SUB_VIEW_TABS: MobileTab[] = ['salary', 'loans', 'yearly', 'planner', 'expenses'];

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeTab,
  onChangeTab,
  subViewOrigin = 'profile',
  isAdmin = false,
}) => {
  const effectiveActiveTab: MobileTab =
    activeTab === 'admin'
      ? isAdmin
        ? 'admin'
        : subViewOrigin
      : SUB_VIEW_TABS.includes(activeTab)
      ? subViewOrigin
      : activeTab;

  const tabs: {
    id: MobileTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'attendance', label: 'Daily', icon: Clock },
    { id: 'monthLog', label: 'Log', icon: CalendarDays },
    ...(isAdmin ? [{ id: 'admin' as MobileTab, label: 'Admin', icon: ShieldCheck }] : []),
    { id: 'profile', label: 'Profile', icon: User },
  ];

  return (
    <nav
      className="fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-xl border-t border-slate-200/80 px-2 pt-1 pb-[max(0.45rem,env(safe-area-inset-bottom))] xl:hidden"
      aria-label="Mobile Bottom Navigation"
    >
      <div
        className={`grid ${isAdmin ? 'grid-cols-5' : 'grid-cols-4'} gap-0.5 max-w-md mx-auto`}
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = effectiveActiveTab === tab.id;
          const isAdminTab = tab.id === 'admin';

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
                isActive
                  ? isAdminTab
                    ? 'text-emerald-700'
                    : 'text-[#090D16]'
                  : isAdminTab
                  ? 'text-emerald-600/80 hover:text-emerald-700'
                  : 'text-slate-400 hover:text-slate-700'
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
                  isActive
                    ? isAdminTab
                      ? 'text-emerald-700 stroke-[2.25]'
                      : 'text-[#090D16] stroke-[2.25]'
                    : 'stroke-[1.7]'
                }`}
              />
              <span
                className={`text-[10.5px] tracking-tight leading-none whitespace-nowrap ${
                  isActive
                    ? isAdminTab
                      ? 'font-bold text-emerald-700'
                      : 'font-bold text-[#090D16]'
                    : 'font-medium text-slate-500'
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
