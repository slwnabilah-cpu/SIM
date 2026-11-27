import React from 'react';
import {
  BellRing,
  Building2,
  CreditCard,
  DoorOpen,
  FileBarChart2,
  LayoutDashboard,
  LogOut,
  MapPin,
  Receipt,
  Settings,
  Users,
  X,
} from 'lucide-react';
import type { ActivePage, PublicUser } from '../types/kost';

export const MENU_ITEMS: Array<{
  id: ActivePage;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'cabang', label: 'Data Cabang', icon: MapPin },
  { id: 'penghuni', label: 'Data Penghuni', icon: Users },
  { id: 'kamar', label: 'Data Kamar', icon: DoorOpen },
  { id: 'pembayaran', label: 'Pembayaran', icon: CreditCard },
  { id: 'pengeluaran', label: 'Pengeluaran', icon: Receipt },
  { id: 'laporan', label: 'Laporan Keuangan', icon: FileBarChart2 },
  { id: 'pengingat', label: 'Pengingat Pembayaran', icon: BellRing },
  { id: 'pengaturan', label: 'Pengaturan', icon: Settings },
];

interface SidebarProps {
  businessName: string;
  activePage: ActivePage;
  user: PublicUser;
  mobileOpen: boolean;
  onSelectPage: (page: ActivePage) => void;
  onCloseMobile: () => void;
  onLogout: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  businessName,
  activePage,
  user,
  mobileOpen,
  onSelectPage,
  onCloseMobile,
  onLogout,
}) => {
  const content = (
    <div className="flex h-full flex-col justify-between bg-white border-r border-slate-200 w-64">
      <div>
        {/* Brand Identity */}
        <div className="flex items-center justify-between px-5 py-5 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F8C8DC] border border-[#EC9EC0] text-[#3B1D2A]">
              <Building2 className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-base font-bold text-[#1E293B] truncate">
                {businessName || 'Kost Hazet'}
              </p>
              <p className="text-xs text-[#475569] truncate">
                Manajemen 3 Cabang
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Tutup menu"
            className="lg:hidden rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav aria-label="Menu utama" className="px-3 py-4 space-y-1">
          {MENU_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectPage(item.id);
                  onCloseMobile();
                }}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors text-left whitespace-nowrap ${
                  isActive
                    ? 'bg-[#FFF1F6] text-[#3B1D2A] border border-[#F8C8DC]'
                    : 'text-[#475569] hover:bg-[#F0F8FF] hover:text-[#1E293B] border border-transparent'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive ? 'text-[#9D174D]' : 'text-[#64748B]'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Logged-in User Footer */}
      <div className="border-t border-slate-100 p-4 bg-[#F0F8FF]/60">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#1E293B] truncate">
              {user.name}
            </p>
            <p className="text-xs text-[#475569] truncate">
              {user.role} · {businessName || 'Kost Hazet'}
            </p>
          </div>
          <button
            type="button"
            onClick={onLogout}
            aria-label="Keluar dari sistem"
            title="Keluar"
            className="shrink-0 rounded-lg border border-slate-200 bg-white p-2 text-[#475569] hover:bg-[#FFF1F6] hover:text-[#881337] hover:border-[#F8C8DC] transition-colors"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block shrink-0 sticky top-0 h-screen">
        {content}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/35"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-50 h-full">{content}</aside>
        </div>
      )}
    </>
  );
};
