import React from 'react';
import { Menu } from 'lucide-react';
import type { ActivePage, Branch } from '../types/kost';
import { MENU_ITEMS } from './Sidebar';

interface TopBarProps {
  activePage: ActivePage;
  branches: Branch[];
  selectedBranchId: string;
  onSelectBranch: (branchId: string) => void;
  onOpenMobileMenu: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  activePage,
  branches,
  selectedBranchId,
  onSelectBranch,
  onOpenMobileMenu,
}) => {
  const currentMenu = MENU_ITEMS.find((m) => m.id === activePage);

  return (
    <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 py-3.5 md:px-8">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Buka menu navigasi"
          className="lg:hidden rounded-lg border border-slate-200 bg-white p-2 text-[#475569] hover:bg-slate-50"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="min-w-0">
          <h1 className="text-lg md:text-xl font-bold text-[#1E293B] truncate">
            {currentMenu?.label ?? 'Dashboard'}
          </h1>
        </div>
      </div>

      {/* Global Branch Selector */}
      <div className="flex items-center gap-2.5 shrink-0">
        <label
          htmlFor="global-branch-select"
          className="hidden sm:inline text-xs font-medium text-[#475569] whitespace-nowrap"
        >
          Cabang aktif:
        </label>
        <select
          id="global-branch-select"
          value={selectedBranchId}
          onChange={(e) => onSelectBranch(e.target.value)}
          className="rounded-lg border border-[#BDE0FE] bg-[#F0F8FF] px-3 py-2 text-sm font-medium text-[#1E293B] focus:outline-none focus:border-[#7CC0FA] focus:ring-2 focus:ring-[#BDE0FE]/60"
        >
          <option value="all">Semua Cabang</option>
          {branches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
      </div>
    </header>
  );
};
