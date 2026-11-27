import React, { useState } from 'react';
import {
  AlertCircle,
  CreditCard,
  DoorOpen,
  Plus,
  Receipt,
  UserPlus,
  Wrench,
} from 'lucide-react';
import type { ActivePage, AppDataState } from '../types/kost';
import {
  calculateBranchOccupancySeries,
  calculateDashboardSummary,
  calculateMonthlySeries,
  formatPeriode,
  formatRupiah,
  formatTanggal,
  getAttentionItems,
} from '../utils/kostLogic';
import {
  BranchOccupancyChart,
  MonthlyIncomeExpenseChart,
} from './Charts';
import { StatusLabel } from './CommonUI';

interface DashboardViewProps {
  data: AppDataState;
  selectedBranchId: string;
  targetPeriod: string;
  todayIso: string;
  onNavigate: (page: ActivePage) => void;
  onQuickAddTenant: () => void;
  onQuickAddPayment: () => void;
  onQuickAddExpense: () => void;
  onQuickAddRoom: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  data,
  selectedBranchId,
  targetPeriod,
  todayIso,
  onNavigate,
  onQuickAddTenant,
  onQuickAddPayment,
  onQuickAddExpense,
  onQuickAddRoom,
}) => {
  const [attentionTab, setAttentionTab] = useState<
    'unpaid' | 'due' | 'lease' | 'repair'
  >('unpaid');

  const summary = calculateDashboardSummary(
    data,
    selectedBranchId,
    targetPeriod,
    todayIso,
    data.settings.dueReminderDays
  );
  const monthlySeries = calculateMonthlySeries(
    data,
    selectedBranchId,
    targetPeriod,
    6
  );
  const occupancySeries = calculateBranchOccupancySeries(data);
  const attention = getAttentionItems(
    data,
    selectedBranchId,
    todayIso,
    data.settings.dueReminderDays,
    data.settings.leaseEndingWarningDays
  );

  const branchNameMap = new Map(data.branches.map((b) => [b.id, b.name]));
  const activeBranchName =
    selectedBranchId === 'all'
      ? 'Semua Cabang (Gabungan)'
      : branchNameMap.get(selectedBranchId) ?? selectedBranchId;

  const emptyRoomsList = data.rooms.filter(
    (r) =>
      r.status === 'Kosong' &&
      (selectedBranchId === 'all' || r.branchId === selectedBranchId)
  );

  return (
    <div className="space-y-6">
      {/* Context Bar + Quick Actions */}
      <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-[#475569]">
            Ringkasan kondisi <span className="font-semibold text-[#1E293B]">{activeBranchName}</span> · Periode {formatPeriode(targetPeriod)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onQuickAddTenant}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#EC9EC0] bg-[#F8C8DC] px-3 py-2 text-xs font-semibold text-[#3B1D2A] hover:bg-[#F3B3CE] transition-colors whitespace-nowrap"
          >
            <UserPlus className="h-3.5 w-3.5" />
            Tambah Penghuni
          </button>
          <button
            type="button"
            onClick={onQuickAddPayment}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#86C5FC] bg-[#BDE0FE] px-3 py-2 text-xs font-semibold text-[#1E3A5F] hover:bg-[#A8D5FD] transition-colors whitespace-nowrap"
          >
            <CreditCard className="h-3.5 w-3.5" />
            Tambah Pembayaran
          </button>
          <button
            type="button"
            onClick={onQuickAddExpense}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#1E293B] hover:bg-[#FFF1F6] hover:border-[#F8C8DC] transition-colors whitespace-nowrap"
          >
            <Receipt className="h-3.5 w-3.5" />
            Tambah Pengeluaran
          </button>
          <button
            type="button"
            onClick={onQuickAddRoom}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#1E293B] hover:bg-[#F0F8FF] hover:border-[#BDE0FE] transition-colors whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            Tambah Kamar
          </button>
        </div>
      </div>

      {/* 8 KPI Cards with Requested Blue/Pink Mapping */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Total Kamar: Kartu Biru Muda */}
        <div
          data-testid="kpi-total-rooms"
          className="rounded-xl border border-[#BDE0FE] bg-[#F0F8FF] p-5"
        >
          <p className="text-xs font-medium text-[#1E3A5F]">Total Kamar</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#1E293B]">
            {summary.totalRooms}
          </p>
          <p className="mt-1 text-xs text-[#475569]">
            {activeBranchName}
          </p>
        </div>

        {/* Kamar Terisi: Kartu Pink Muda */}
        <div
          data-testid="kpi-occupied-rooms"
          className="rounded-xl border border-[#F8C8DC] bg-[#FFF1F6] p-5"
        >
          <p className="text-xs font-medium text-[#5B213B]">Kamar Terisi</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#1E293B]">
            {summary.occupiedRooms}
          </p>
          <p className="mt-1 text-xs text-[#475569]">
            {summary.totalRooms > 0
              ? `${Math.round((summary.occupiedRooms / summary.totalRooms) * 100)}% tingkat hunian`
              : 'Belum ada kamar'}
          </p>
        </div>

        {/* Kamar Kosong: Kartu Biru Muda */}
        <div
          data-testid="kpi-empty-rooms"
          className="rounded-xl border border-[#BDE0FE] bg-[#F0F8FF] p-5"
        >
          <p className="text-xs font-medium text-[#1E3A5F]">Kamar Kosong</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#1E293B]">
            {summary.emptyRooms}
          </p>
          <p className="mt-1 text-xs text-[#475569]">
            {summary.repairRooms > 0
              ? `${summary.repairRooms} kamar perlu perbaikan`
              : 'Siap disewakan'}
          </p>
        </div>

        {/* Penghuni Aktif: Kartu Pink Muda */}
        <div
          data-testid="kpi-active-tenants"
          className="rounded-xl border border-[#F8C8DC] bg-[#FFF1F6] p-5"
        >
          <p className="text-xs font-medium text-[#5B213B]">Total Penghuni Aktif</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#1E293B]">
            {summary.activeTenants}
          </p>
          <p className="mt-1 text-xs text-[#475569]">
            Menempati kamar aktif
          </p>
        </div>

        {/* Pemasukan Bulan Ini: Kartu Biru Muda */}
        <div
          data-testid="kpi-monthly-income"
          className="rounded-xl border border-[#BDE0FE] bg-[#F0F8FF] p-5"
        >
          <p className="text-xs font-medium text-[#1E3A5F]">Pemasukan Bulan Ini</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#1E293B]">
            {formatRupiah(summary.monthlyIncome)}
          </p>
          <p className="mt-1 text-xs text-[#475569]">
            Status Sudah Bayar · {formatPeriode(targetPeriod)}
          </p>
        </div>

        {/* Pengeluaran Bulan Ini: Kartu Pink Muda */}
        <div
          data-testid="kpi-monthly-expense"
          className="rounded-xl border border-[#F8C8DC] bg-[#FFF1F6] p-5"
        >
          <p className="text-xs font-medium text-[#5B213B]">Pengeluaran Bulan Ini</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#1E293B]">
            {formatRupiah(summary.monthlyExpense)}
          </p>
          <p className="mt-1 text-xs text-[#475569]">
            Biaya operasional · {formatPeriode(targetPeriod)}
          </p>
        </div>

        {/* Penghuni Belum Bayar: Kartu Pink Muda */}
        <div
          data-testid="kpi-unpaid-tenants"
          className="rounded-xl border border-[#F0A4C4] bg-[#FFF1F6] p-5"
        >
          <p className="text-xs font-medium text-[#5B213B]">Penghuni Belum Membayar</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#1E293B]">
            {summary.unpaidTenantsCount}
          </p>
          <p className="mt-1 text-xs text-[#475569]">
            Status Belum Bayar atau Jatuh Tempo
          </p>
        </div>

        {/* Mendekati Jatuh Tempo: Kartu Biru Muda */}
        <div
          data-testid="kpi-due-soon"
          className="rounded-xl border border-[#BDE0FE] bg-[#F0F8FF] p-5"
        >
          <p className="text-xs font-medium text-[#1E3A5F]">Mendekati Jatuh Tempo</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#1E293B]">
            {summary.dueSoonCount}
          </p>
          <p className="mt-1 text-xs text-[#475569]">
            Perlu pengingat sewa segera
          </p>
        </div>
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 rounded-xl border border-slate-200 bg-white p-5">
          <MonthlyIncomeExpenseChart data={monthlySeries} />
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <BranchOccupancyChart data={occupancySeries} />
        </div>
      </div>

      {/* Bottom Operational Row: Perlu Perhatian + Informasi Kamar Kosong */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Perlu Perhatian */}
        <div className="xl:col-span-2 rounded-xl border border-[#F8C8DC] bg-[#FFF1F6]/50 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-[#9D174D]" />
              <h2 className="text-base font-semibold text-[#1E293B]">
                Perlu Perhatian
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-white p-1 border border-slate-200">
              <button
                type="button"
                onClick={() => setAttentionTab('unpaid')}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  attentionTab === 'unpaid'
                    ? 'bg-[#F8C8DC] text-[#3B1D2A]'
                    : 'text-[#475569] hover:text-[#1E293B]'
                }`}
              >
                Belum Bayar ({attention.unpaidTenants.length})
              </button>
              <button
                type="button"
                onClick={() => setAttentionTab('due')}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  attentionTab === 'due'
                    ? 'bg-[#F8C8DC] text-[#3B1D2A]'
                    : 'text-[#475569] hover:text-[#1E293B]'
                }`}
              >
                Jatuh Tempo ({attention.dueSoonTenants.length})
              </button>
              <button
                type="button"
                onClick={() => setAttentionTab('lease')}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  attentionTab === 'lease'
                    ? 'bg-[#F8C8DC] text-[#3B1D2A]'
                    : 'text-[#475569] hover:text-[#1E293B]'
                }`}
              >
                Sewa Berakhir ({attention.leaseEndingTenants.length})
              </button>
              <button
                type="button"
                onClick={() => setAttentionTab('repair')}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  attentionTab === 'repair'
                    ? 'bg-[#F8C8DC] text-[#3B1D2A]'
                    : 'text-[#475569] hover:text-[#1E293B]'
                }`}
              >
                Perbaikan ({attention.repairRooms.length})
              </button>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white divide-y divide-slate-100">
            {attentionTab === 'unpaid' &&
              (attention.unpaidTenants.length === 0 ? (
                <p className="p-4 text-sm text-[#475569]">
                  Tidak ada penghuni dengan status belum membayar.
                </p>
              ) : (
                attention.unpaidTenants.map((t) => (
                  <div
                    key={t.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#1E293B]">
                        {t.name}
                      </p>
                      <p className="text-xs text-[#475569]">
                        {branchNameMap.get(t.branchId)} · Kamar {t.roomNumber} · Akhir sewa {formatTanggal(t.leaseEndDate)}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-mono tabular-nums font-medium text-[#1E293B]">
                        {formatRupiah(t.monthlyRate)}
                      </span>
                      <StatusLabel status={t.paymentStatus} />
                    </div>
                  </div>
                ))
              ))}

            {attentionTab === 'due' &&
              (attention.dueSoonTenants.length === 0 ? (
                <p className="p-4 text-sm text-[#475569]">
                  Tidak ada pembayaran yang mendekati jatuh tempo.
                </p>
              ) : (
                attention.dueSoonTenants.map((t) => (
                  <div
                    key={t.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#1E293B]">
                        {t.name}
                      </p>
                      <p className="text-xs text-[#475569]">
                        {branchNameMap.get(t.branchId)} · Kamar {t.roomNumber} · Jatuh tempo {formatTanggal(t.leaseEndDate)}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-mono tabular-nums font-medium text-[#1E293B]">
                        {formatRupiah(t.monthlyRate)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onNavigate('pengingat')}
                        className="rounded-md border border-[#EC9EC0] bg-[#FFF1F6] px-2.5 py-1 text-xs font-medium text-[#3B1D2A] hover:bg-[#F8C8DC]"
                      >
                        Kirim Pengingat
                      </button>
                    </div>
                  </div>
                ))
              ))}

            {attentionTab === 'lease' &&
              (attention.leaseEndingTenants.length === 0 ? (
                <p className="p-4 text-sm text-[#475569]">
                  Tidak ada masa sewa yang hampir berakhir dalam waktu dekat.
                </p>
              ) : (
                attention.leaseEndingTenants.map((t) => (
                  <div
                    key={t.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#1E293B]">
                        {t.name}
                      </p>
                      <p className="text-xs text-[#475569]">
                        {branchNameMap.get(t.branchId)} · Kamar {t.roomNumber} · Berakhir {formatTanggal(t.leaseEndDate)}
                      </p>
                    </div>
                    <StatusLabel status={t.paymentStatus} />
                  </div>
                ))
              ))}

            {attentionTab === 'repair' &&
              (attention.repairRooms.length === 0 ? (
                <p className="p-4 text-sm text-[#475569]">
                  Seluruh fasilitas kamar dalam kondisi baik.
                </p>
              ) : (
                attention.repairRooms.map((r) => (
                  <div
                    key={r.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                  >
                    <div className="flex items-start gap-2.5">
                      <Wrench className="h-4 w-4 text-[#92400E] mt-0.5 shrink-0" />
                      <div>
                        <p className="text-sm font-semibold text-[#1E293B]">
                          {branchNameMap.get(r.branchId)} · Kamar {r.roomNumber}
                        </p>
                        <p className="text-xs text-[#475569]">
                          {r.damageNote || r.facilityCondition}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate('kamar')}
                      className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-[#1E293B] hover:bg-slate-50"
                    >
                      Kelola Kamar
                    </button>
                  </div>
                ))
              ))}
          </div>
        </div>

        {/* Informasi Kamar Kosong (Kartu Biru Muda) */}
        <div className="rounded-xl border border-[#BDE0FE] bg-[#F0F8FF] p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <DoorOpen className="h-5 w-5 text-[#1E3A5F]" />
                <h2 className="text-base font-semibold text-[#1E293B]">
                  Kamar Kosong Siap Huni
                </h2>
              </div>
              <span className="text-xs font-mono font-semibold text-[#1E3A5F]">
                {emptyRoomsList.length} kamar
              </span>
            </div>

            {emptyRoomsList.length === 0 ? (
              <p className="text-sm text-[#475569] bg-white rounded-lg border border-[#BDE0FE] p-4">
                Semua kamar pada pilihan cabang saat ini sudah terisi atau dalam perbaikan.
              </p>
            ) : (
              <div className="space-y-2">
                {emptyRoomsList.slice(0, 5).map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between rounded-lg border border-[#BDE0FE] bg-white px-3.5 py-2.5"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#1E293B]">
                        Kamar {r.roomNumber}
                      </p>
                      <p className="text-xs text-[#475569]">
                        {branchNameMap.get(r.branchId)}
                      </p>
                    </div>
                    <span className="text-xs font-mono tabular-nums font-medium text-[#1E3A5F]">
                      {formatRupiah(r.monthlyRate)}/bln
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onNavigate('kamar')}
            className="mt-4 w-full rounded-lg border border-[#86C5FC] bg-white px-4 py-2 text-xs font-semibold text-[#1E3A5F] hover:bg-[#BDE0FE]/40 transition-colors"
          >
            Lihat Semua Kamar
          </button>
        </div>
      </div>
    </div>
  );
};
