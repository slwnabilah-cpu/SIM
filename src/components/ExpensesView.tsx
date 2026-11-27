import React, { useState } from 'react';
import { Edit3, Plus, Search, Trash2 } from 'lucide-react';
import type { AppDataState, Expense } from '../types/kost';
import {
  EXPENSE_CATEGORIES,
  formatRupiah,
  formatTanggal,
} from '../utils/kostLogic';
import { ConfirmDeleteModal, DemoMarker } from './CommonUI';

interface ExpensesViewProps {
  data: AppDataState;
  selectedBranchId: string;
  onAddExpense: () => void;
  onEditExpense: (expense: Expense) => void;
  onDeleteExpense: (id: string) => Promise<void>;
}

export const ExpensesView: React.FC<ExpensesViewProps> = ({
  data,
  selectedBranchId,
  onAddExpense,
  onEditExpense,
  onDeleteExpense,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [monthFilter, setMonthFilter] = useState('all');
  const [deleteTarget, setDeleteTarget] = useState<Expense | null>(null);
  const [deleting, setDeleting] = useState(false);

  const branchNameMap = new Map(data.branches.map((b) => [b.id, b.name]));
  const availableMonths = Array.from(
    new Set(data.expenses.map((e) => e.date.slice(0, 7)))
  )
    .sort()
    .reverse();

  const filteredExpenses = data.expenses
    .filter((e) => {
      if (selectedBranchId !== 'all' && e.branchId !== selectedBranchId) {
        return false;
      }
      if (categoryFilter !== 'all' && e.category !== categoryFilter) {
        return false;
      }
      if (monthFilter !== 'all' && !e.date.startsWith(monthFilter)) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const match =
          e.description.toLowerCase().includes(q) ||
          e.category.toLowerCase().includes(q) ||
          e.notes.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    })
    .sort((a, b) => b.date.localeCompare(a.date));

  const totalAmount = filteredExpenses.reduce((sum, e) => sum + e.amount, 0);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await onDeleteExpense(deleteTarget.id);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Summary Strip */}
      <div className="rounded-xl border border-[#F8C8DC] bg-[#FFF1F6] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm text-[#5B213B]">
          Total pengeluaran pada tampilan ini:{' '}
          <span className="font-bold font-mono tabular-nums text-[#1E293B]">
            {formatRupiah(totalAmount)}
          </span>{' '}
          <span className="text-xs text-[#475569]">
            ({filteredExpenses.length} transaksi)
          </span>
        </div>
        <p className="text-xs text-[#475569]">
          Otomatis masuk ke laporan keuangan cabang &amp; gabungan.
        </p>
      </div>

      {/* Filters & Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 flex-1">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              aria-label="Cari pengeluaran"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari keterangan pengeluaran..."
              className="w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 py-2 text-sm text-[#1E293B]"
            />
          </div>

          <select
            aria-label="Filter kategori pengeluaran"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-[#1E293B]"
          >
            <option value="all">Semua Kategori</option>
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter bulan pengeluaran"
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-[#1E293B]"
          >
            <option value="all">Semua Bulan</option>
            {availableMonths.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={onAddExpense}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#EC9EC0] bg-[#F8C8DC] px-4 py-2 text-sm font-semibold text-[#3B1D2A] hover:bg-[#F3B3CE] transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          Tambah Pengeluaran
        </button>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-[#FFF1F6] text-xs font-semibold text-[#5B213B]">
            <tr>
              <th className="px-4 py-3">Tanggal</th>
              <th className="px-4 py-3">Cabang</th>
              <th className="px-4 py-3">Kategori</th>
              <th className="px-4 py-3">Keterangan</th>
              <th className="px-4 py-3">Metode</th>
              <th className="px-4 py-3 text-right">Jumlah</th>
              <th className="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredExpenses.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-[#475569]">
                  Belum ada catatan pengeluaran yang cocok.
                </td>
              </tr>
            ) : (
              filteredExpenses.map((e) => (
                <tr key={e.id} className="hover:bg-[#F0F8FF]/40 transition-colors">
                  <td className="px-4 py-3 text-xs text-[#475569] whitespace-nowrap">
                    {formatTanggal(e.date)}
                  </td>
                  <td className="px-4 py-3 font-medium text-[#1E293B] whitespace-nowrap">
                    {branchNameMap.get(e.branchId) ?? e.branchId}
                  </td>
                  <td className="px-4 py-3 text-xs font-medium text-[#1E293B]">
                    {e.category}
                  </td>
                  <td className="px-4 py-3">
                    <div className="text-[#1E293B]">
                      {e.description} <DemoMarker isDemo={e.isDemo} />
                    </div>
                    {e.notes && (
                      <div className="text-xs text-[#64748B] truncate max-w-[240px]">
                        {e.notes}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-[#475569]">
                    {e.method}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-[#1E293B]">
                    {formatRupiah(e.amount)}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => onEditExpense(e)}
                        aria-label={`Edit pengeluaran ${e.description}`}
                        className="rounded-lg border border-slate-200 bg-white p-1.5 text-[#475569] hover:bg-[#FFF1F6]"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(e)}
                        aria-label={`Hapus pengeluaran ${e.description}`}
                        className="rounded-lg border border-slate-200 bg-white p-1.5 text-[#475569] hover:bg-red-50 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        title="Hapus Pengeluaran?"
        description={`Transaksi "${deleteTarget?.description ?? ''}" sebesar ${formatRupiah(deleteTarget?.amount ?? 0)} akan dihapus dari laporan pengeluaran.`}
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
};
