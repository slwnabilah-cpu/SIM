import React, { useState } from 'react';
import {
  Download,
  Edit3,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import type { AppDataState, Payment } from '../types/kost';
import { triggerCsvDownload } from '../utils/apiClient';
import {
  exportPaymentsCsv,
  formatPeriode,
  formatRupiah,
  formatTanggal,
} from '../utils/kostLogic';
import { ConfirmDeleteModal, DemoMarker, StatusLabel } from './CommonUI';

interface PaymentsViewProps {
  data: AppDataState;
  selectedBranchId: string;
  onAddPayment: () => void;
  onEditPayment: (payment: Payment) => void;
  onDeletePayment: (id: string) => Promise<void>;
}

export const PaymentsView: React.FC<PaymentsViewProps> = ({
  data,
  selectedBranchId,
  onAddPayment,
  onEditPayment,
  onDeletePayment,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [periodFilter, setPeriodFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [deleteTarget, setDeleteTarget] = useState<Payment | null>(null);
  const [deleting, setDeleting] = useState(false);

  const branchNameMap = new Map(data.branches.map((b) => [b.id, b.name]));

  const availablePeriods = Array.from(
    new Set(data.payments.map((p) => p.period))
  )
    .sort()
    .reverse();

  const filteredPayments = data.payments
    .filter((p) => {
      if (selectedBranchId !== 'all' && p.branchId !== selectedBranchId) {
        return false;
      }
      if (
        searchQuery.trim() &&
        !p.tenantName.toLowerCase().includes(searchQuery.trim().toLowerCase())
      ) {
        return false;
      }
      if (periodFilter !== 'all' && p.period !== periodFilter) {
        return false;
      }
      if (statusFilter !== 'all' && p.status !== statusFilter) {
        return false;
      }
      return true;
    })
    .sort((a, b) => b.paymentDate.localeCompare(a.paymentDate));

  const totalPaid = filteredPayments
    .filter((p) => p.status === 'Sudah Bayar')
    .reduce((sum, p) => sum + p.amount, 0);

  const handleDownloadCsv = () => {
    const csv = exportPaymentsCsv(filteredPayments, data.branches);
    triggerCsvDownload(`pembayaran-kost-hazet-${Date.now()}.csv`, csv);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await onDeletePayment(deleteTarget.id);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Summary Strip */}
      <div className="rounded-xl border border-[#BDE0FE] bg-[#F0F8FF] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm text-[#1E3A5F]">
          Total pemasukan lunas pada tampilan ini:{' '}
          <span className="font-bold font-mono tabular-nums text-[#1E293B]">
            {formatRupiah(totalPaid)}
          </span>{' '}
          <span className="text-xs text-[#475569]">
            ({filteredPayments.length} transaksi ditampilkan)
          </span>
        </div>
        <p className="text-xs text-[#475569]">
          Transfer Bank &amp; QRIS dicatat secara manual oleh pengelola.
        </p>
      </div>

      {/* Filters & Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 flex-1">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              aria-label="Cari pembayaran berdasarkan nama penghuni"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama penghuni..."
              className="w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 py-2 text-sm text-[#1E293B]"
            />
          </div>

          <select
            aria-label="Filter periode pembayaran"
            value={periodFilter}
            onChange={(e) => setPeriodFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-[#1E293B]"
          >
            <option value="all">Semua Periode</option>
            {availablePeriods.map((per) => (
              <option key={per} value={per}>
                {formatPeriode(per)}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter status pembayaran"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-[#1E293B]"
          >
            <option value="all">Semua Status</option>
            <option value="Sudah Bayar">Sudah Bayar</option>
            <option value="Belum Bayar">Belum Bayar</option>
            <option value="Jatuh Tempo">Jatuh Tempo</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#86C5FC] bg-[#F0F8FF] px-3.5 py-2 text-sm font-medium text-[#1E3A5F] hover:bg-[#BDE0FE] transition-colors whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            Unduh CSV
          </button>
          <button
            type="button"
            onClick={onAddPayment}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#EC9EC0] bg-[#F8C8DC] px-4 py-2 text-sm font-semibold text-[#3B1D2A] hover:bg-[#F3B3CE] transition-colors whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            Tambah Pembayaran
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-[#F0F8FF] text-xs font-semibold text-[#1E3A5F]">
            <tr>
              <th className="px-4 py-3">Penghuni</th>
              <th className="px-4 py-3">Cabang · Kamar</th>
              <th className="px-4 py-3">Periode</th>
              <th className="px-4 py-3">Tgl Bayar</th>
              <th className="px-4 py-3">Metode</th>
              <th className="px-4 py-3 text-right">Jumlah</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredPayments.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-10 text-center text-[#475569]">
                  Belum ada catatan pembayaran yang cocok.
                </td>
              </tr>
            ) : (
              filteredPayments.map((p) => (
                <tr key={p.id} className="hover:bg-[#FFF1F6]/35 transition-colors">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-[#1E293B]">
                      {p.tenantName} <DemoMarker isDemo={p.isDemo} />
                    </div>
                    {p.notes && (
                      <div className="text-xs text-[#64748B] truncate max-w-[200px]">
                        {p.notes}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-[#1E293B]">
                    {branchNameMap.get(p.branchId) ?? p.branchId} · Kamar{' '}
                    {p.roomNumber}
                  </td>
                  <td className="px-4 py-3 text-xs font-medium text-[#475569]">
                    {formatPeriode(p.period)}
                  </td>
                  <td className="px-4 py-3 text-xs text-[#475569]">
                    {formatTanggal(p.paymentDate)}
                  </td>
                  <td className="px-4 py-3 text-xs text-[#1E293B]">
                    {p.method}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-[#1E293B]">
                    {formatRupiah(p.amount)}
                  </td>
                  <td className="px-4 py-3">
                    <StatusLabel status={p.status} />
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => onEditPayment(p)}
                        aria-label={`Edit pembayaran ${p.tenantName}`}
                        className="rounded-lg border border-slate-200 bg-white p-1.5 text-[#475569] hover:bg-[#FFF1F6]"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(p)}
                        aria-label={`Hapus pembayaran ${p.tenantName}`}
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
        title="Hapus Catatan Pembayaran?"
        description={`Catatan pembayaran ${deleteTarget?.tenantName ?? ''} (${formatRupiah(deleteTarget?.amount ?? 0)}) akan dihapus dari laporan pemasukan.`}
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
};
