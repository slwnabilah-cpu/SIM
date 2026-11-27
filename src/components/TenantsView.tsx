import React, { useState } from 'react';
import {
  Edit3,
  Eye,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import type { AppDataState, Tenant } from '../types/kost';
import {
  formatPeriode,
  formatRupiah,
  formatTanggal,
} from '../utils/kostLogic';
import {
  ConfirmDeleteModal,
  DemoMarker,
  Modal,
  StatusLabel,
} from './CommonUI';

interface TenantsViewProps {
  data: AppDataState;
  selectedBranchId: string;
  onAddTenant: () => void;
  onEditTenant: (tenant: Tenant) => void;
  onDeleteTenant: (id: string) => Promise<void>;
}

export const TenantsView: React.FC<TenantsViewProps> = ({
  data,
  selectedBranchId,
  onAddTenant,
  onEditTenant,
  onDeleteTenant,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [branchFilter, setBranchFilter] = useState<string>('follow');
  const [roomFilter, setRoomFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [detailTenant, setDetailTenant] = useState<Tenant | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Tenant | null>(null);
  const [deleting, setDeleting] = useState(false);

  const branchNameMap = new Map(data.branches.map((b) => [b.id, b.name]));
  const effectiveBranchId =
    branchFilter === 'follow' ? selectedBranchId : branchFilter;

  const filteredTenants = data.tenants.filter((t) => {
    if (effectiveBranchId !== 'all' && t.branchId !== effectiveBranchId) {
      return false;
    }
    if (
      searchQuery.trim() &&
      !t.name.toLowerCase().includes(searchQuery.trim().toLowerCase())
    ) {
      return false;
    }
    if (
      roomFilter.trim() &&
      !t.roomNumber.toLowerCase().includes(roomFilter.trim().toLowerCase())
    ) {
      return false;
    }
    if (statusFilter !== 'all' && t.paymentStatus !== statusFilter) {
      return false;
    }
    return true;
  });

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await onDeleteTenant(deleteTarget.id);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const detailPayments = detailTenant
    ? data.payments.filter((p) => p.tenantId === detailTenant.id)
    : [];

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 flex-1">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              aria-label="Cari penghuni berdasarkan nama"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama penghuni..."
              className="w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 py-2 text-sm text-[#1E293B]"
            />
          </div>

          <select
            aria-label="Filter cabang penghuni"
            value={branchFilter}
            onChange={(e) => setBranchFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-[#1E293B]"
          >
            <option value="follow">
              Ikuti Cabang Atas (
              {selectedBranchId === 'all'
                ? 'Semua'
                : branchNameMap.get(selectedBranchId)}
              )
            </option>
            <option value="all">Semua Cabang</option>
            {data.branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>

          <input
            type="text"
            aria-label="Filter nomor kamar"
            value={roomFilter}
            onChange={(e) => setRoomFilter(e.target.value)}
            placeholder="Filter no. kamar..."
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-[#1E293B]"
          />

          <select
            aria-label="Filter status pembayaran penghuni"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-[#1E293B]"
          >
            <option value="all">Semua Status</option>
            <option value="Aktif">Aktif</option>
            <option value="Belum Bayar">Belum Bayar</option>
            <option value="Jatuh Tempo">Jatuh Tempo</option>
            <option value="Masa Sewa Berakhir">Masa Sewa Berakhir</option>
          </select>
        </div>

        <button
          type="button"
          onClick={onAddTenant}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#EC9EC0] bg-[#F8C8DC] px-4 py-2 text-sm font-semibold text-[#3B1D2A] hover:bg-[#F3B3CE] transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          Tambah Penghuni
        </button>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-[#F0F8FF] text-xs font-semibold text-[#1E3A5F]">
            <tr>
              <th className="px-4 py-3">Nama Penghuni</th>
              <th className="px-4 py-3">Telepon</th>
              <th className="px-4 py-3">Cabang · Kamar</th>
              <th className="px-4 py-3">Masa Sewa</th>
              <th className="px-4 py-3 text-right">Tarif / Bulan</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredTenants.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-[#475569]">
                  Tidak ada penghuni yang sesuai dengan pencarian atau filter.
                </td>
              </tr>
            ) : (
              filteredTenants.map((t) => (
                <tr key={t.id} className="hover:bg-[#FFF1F6]/35 transition-colors">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-[#1E293B]">
                      {t.name} <DemoMarker isDemo={t.isDemo} />
                    </div>
                    {t.notes && (
                      <div className="text-xs text-[#64748B] truncate max-w-[220px]">
                        {t.notes}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-[#475569]">
                    {t.phone}
                  </td>
                  <td className="px-4 py-3 text-[#1E293B]">
                    {branchNameMap.get(t.branchId) ?? t.branchId} · Kamar{' '}
                    {t.roomNumber}
                  </td>
                  <td className="px-4 py-3 text-xs text-[#475569]">
                    <div>Mulai: {formatTanggal(t.leaseStartDate)}</div>
                    <div>Akhir: {formatTanggal(t.leaseEndDate)}</div>
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums font-medium text-[#1E293B]">
                    {formatRupiah(t.monthlyRate)}
                  </td>
                  <td className="px-4 py-3">
                    <StatusLabel status={t.paymentStatus} />
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setDetailTenant(t)}
                        aria-label={`Lihat detail ${t.name}`}
                        title="Lihat detail"
                        className="rounded-lg border border-slate-200 bg-white p-1.5 text-[#475569] hover:bg-[#F0F8FF] hover:text-[#1E3A5F]"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onEditTenant(t)}
                        aria-label={`Edit ${t.name}`}
                        title="Edit penghuni"
                        className="rounded-lg border border-slate-200 bg-white p-1.5 text-[#475569] hover:bg-[#FFF1F6] hover:text-[#3B1D2A]"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(t)}
                        aria-label={`Hapus ${t.name}`}
                        title="Hapus penghuni"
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

      {/* Tenant Detail Modal */}
      <Modal
        open={Boolean(detailTenant)}
        title={detailTenant ? `Detail Penghuni · ${detailTenant.name}` : ''}
        onClose={() => setDetailTenant(null)}
        maxWidthClass="max-w-2xl"
      >
        {detailTenant && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-xl border border-[#BDE0FE] bg-[#F0F8FF]/60 p-4 text-sm">
              <div>
                <p className="text-xs text-[#475569]">Cabang &amp; Kamar</p>
                <p className="font-semibold text-[#1E293B]">
                  {branchNameMap.get(detailTenant.branchId)} · Kamar{' '}
                  {detailTenant.roomNumber}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#475569]">Nomor Telepon</p>
                <p className="font-mono font-medium text-[#1E293B]">
                  {detailTenant.phone}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#475569]">Tanggal Masuk</p>
                <p className="font-medium text-[#1E293B]">
                  {formatTanggal(detailTenant.moveInDate)}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#475569]">Masa Sewa Aktif</p>
                <p className="font-medium text-[#1E293B]">
                  {formatTanggal(detailTenant.leaseStartDate)} –{' '}
                  {formatTanggal(detailTenant.leaseEndDate)}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#475569]">Tarif Sewa Bulanan</p>
                <p className="font-mono tabular-nums font-semibold text-[#1E293B]">
                  {formatRupiah(detailTenant.monthlyRate)}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#475569]">Status Pembayaran</p>
                <div className="mt-0.5">
                  <StatusLabel status={detailTenant.paymentStatus} />
                </div>
              </div>
              {detailTenant.notes && (
                <div className="sm:col-span-2">
                  <p className="text-xs text-[#475569]">Catatan</p>
                  <p className="text-[#1E293B]">{detailTenant.notes}</p>
                </div>
              )}
            </div>

            <div>
              <h3 className="text-sm font-semibold text-[#1E293B] mb-2">
                Riwayat Pembayaran ({detailPayments.length})
              </h3>
              <div className="rounded-lg border border-slate-200 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-[#475569]">
                    <tr>
                      <th className="px-3 py-2">Periode</th>
                      <th className="px-3 py-2">Tgl Bayar</th>
                      <th className="px-3 py-2">Metode</th>
                      <th className="px-3 py-2 text-right">Nominal</th>
                      <th className="px-3 py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {detailPayments.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-3 py-4 text-center text-[#475569]">
                          Belum ada riwayat pembayaran untuk penghuni ini.
                        </td>
                      </tr>
                    ) : (
                      detailPayments.map((p) => (
                        <tr key={p.id}>
                          <td className="px-3 py-2 font-medium text-[#1E293B]">
                            {formatPeriode(p.period)}
                          </td>
                          <td className="px-3 py-2">
                            {formatTanggal(p.paymentDate)}
                          </td>
                          <td className="px-3 py-2">{p.method}</td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums">
                            {formatRupiah(p.amount)}
                          </td>
                          <td className="px-3 py-2">
                            <StatusLabel status={p.status} />
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        title={`Hapus Penghuni ${deleteTarget?.name ?? ''}?`}
        description="Data penghuni akan dihapus dari sistem dan status kamar akan diperbarui menjadi Kosong."
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
};
