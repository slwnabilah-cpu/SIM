import React, { useState } from 'react';
import {
  ArrowLeft,
  Edit3,
  MapPin,
  Phone,
  Plus,
  Trash2,
} from 'lucide-react';
import type { AppDataState, Branch } from '../types/kost';
import {
  calculateBranchSummaries,
  formatPeriode,
  formatRupiah,
  formatTanggal,
  isTenantOccupyingRoom,
} from '../utils/kostLogic';
import { ConfirmDeleteModal, DemoMarker, Modal, StatusLabel } from './CommonUI';

interface BranchesViewProps {
  data: AppDataState;
  targetPeriod: string;
  onCreateBranch: (payload: Omit<Branch, 'id'>) => Promise<void>;
  onUpdateBranch: (id: string, payload: Omit<Branch, 'id'>) => Promise<void>;
  onDeleteBranch: (id: string) => Promise<void>;
}

export const BranchesView: React.FC<BranchesViewProps> = ({
  data,
  targetPeriod,
  onCreateBranch,
  onUpdateBranch,
  onDeleteBranch,
}) => {
  const [detailBranchId, setDetailBranchId] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState<
    'kamar' | 'penghuni' | 'pembayaran' | 'pengeluaran'
  >('kamar');

  const [formOpen, setFormOpen] = useState(false);
  const [editingBranch, setEditingBranch] = useState<Branch | null>(null);
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Branch | null>(null);
  const [deleting, setDeleting] = useState(false);

  const summaries = calculateBranchSummaries(data, targetPeriod);

  const openAdd = () => {
    setEditingBranch(null);
    setName('');
    setAddress('');
    setPhone('');
    setNotes('');
    setFormError('');
    setFormOpen(true);
  };

  const openEdit = (branch: Branch) => {
    setEditingBranch(branch);
    setName(branch.name);
    setAddress(branch.address);
    setPhone(branch.phone);
    setNotes(branch.notes);
    setFormError('');
    setFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!name.trim() || !address.trim()) {
      setFormError('Nama cabang dan alamat wajib diisi.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        address: address.trim(),
        phone: phone.trim(),
        notes: notes.trim(),
      };
      if (editingBranch) {
        await onUpdateBranch(editingBranch.id, payload);
      } else {
        await onCreateBranch(payload);
      }
      setFormOpen(false);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Gagal menyimpan cabang.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await onDeleteBranch(deleteTarget.id);
      if (detailBranchId === deleteTarget.id) {
        setDetailBranchId(null);
      }
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  // Detail view for a single branch (isolated strictly to that branch)
  if (detailBranchId) {
    const branchSummary = summaries.find(
      (s) => s.branch.id === detailBranchId
    );
    if (!branchSummary) {
      setDetailBranchId(null);
      return null;
    }

    const branchRooms = data.rooms.filter((r) => r.branchId === detailBranchId);
    const branchTenants = data.tenants.filter(
      (t) => t.branchId === detailBranchId
    );
    const branchPayments = data.payments.filter(
      (p) => p.branchId === detailBranchId
    );
    const branchExpenses = data.expenses.filter(
      (e) => e.branchId === detailBranchId
    );

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setDetailBranchId(null)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-[#1E293B] hover:bg-slate-50"
            >
              <ArrowLeft className="h-4 w-4" />
              Kembali ke Daftar Cabang
            </button>
            <div>
              <h2 className="text-xl font-bold text-[#1E293B]">
                Cabang {branchSummary.branch.name}{' '}
                <DemoMarker isDemo={branchSummary.branch.isDemo} />
              </h2>
              <p className="text-xs text-[#475569]">
                {branchSummary.branch.address}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => openEdit(branchSummary.branch)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#EC9EC0] bg-[#FFF1F6] px-3.5 py-2 text-xs font-semibold text-[#3B1D2A] hover:bg-[#F8C8DC]"
          >
            <Edit3 className="h-3.5 w-3.5" />
            Edit Informasi Cabang
          </button>
        </div>

        {/* Branch isolated KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl border border-[#BDE0FE] bg-[#F0F8FF] p-4">
            <p className="text-xs text-[#1E3A5F]">Kamar</p>
            <p className="mt-1 text-xl font-bold font-mono tabular-nums text-[#1E293B]">
              {branchSummary.occupiedRooms}/{branchSummary.totalRooms} terisi
            </p>
            <p className="text-xs text-[#475569]">
              {branchSummary.emptyRooms} kosong
            </p>
          </div>
          <div className="rounded-xl border border-[#F8C8DC] bg-[#FFF1F6] p-4">
            <p className="text-xs text-[#5B213B]">Penghuni Aktif</p>
            <p className="mt-1 text-xl font-bold font-mono tabular-nums text-[#1E293B]">
              {branchSummary.totalTenants}
            </p>
            <p className="text-xs text-[#475569]">Hanya cabang ini</p>
          </div>
          <div className="rounded-xl border border-[#BDE0FE] bg-[#F0F8FF] p-4">
            <p className="text-xs text-[#1E3A5F]">
              Pemasukan ({formatPeriode(targetPeriod)})
            </p>
            <p className="mt-1 text-xl font-bold font-mono tabular-nums text-[#1E293B]">
              {formatRupiah(branchSummary.monthlyIncome)}
            </p>
          </div>
          <div className="rounded-xl border border-[#F8C8DC] bg-[#FFF1F6] p-4">
            <p className="text-xs text-[#5B213B]">
              Pengeluaran ({formatPeriode(targetPeriod)})
            </p>
            <p className="mt-1 text-xl font-bold font-mono tabular-nums text-[#1E293B]">
              {formatRupiah(branchSummary.monthlyExpense)}
            </p>
          </div>
        </div>

        {/* Detail Tabs */}
        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1 w-fit">
          {(
            [
              { id: 'kamar', label: `Kamar (${branchRooms.length})` },
              { id: 'penghuni', label: `Penghuni (${branchTenants.length})` },
              {
                id: 'pembayaran',
                label: `Pembayaran (${branchPayments.length})`,
              },
              {
                id: 'pengeluaran',
                label: `Pengeluaran (${branchExpenses.length})`,
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setDetailTab(tab.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                detailTab === tab.id
                  ? 'bg-[#F8C8DC] text-[#3B1D2A]'
                  : 'text-[#475569] hover:text-[#1E293B]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab Contents */}
        <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
          {detailTab === 'kamar' && (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 bg-[#F0F8FF]/60 text-xs text-[#475569]">
                <tr>
                  <th className="px-4 py-3 font-medium">No. Kamar</th>
                  <th className="px-4 py-3 font-medium">Tarif / Bulan</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Penghuni</th>
                  <th className="px-4 py-3 font-medium">Kondisi Fasilitas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {branchRooms.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-[#475569]">
                      Belum ada data kamar di cabang ini.
                    </td>
                  </tr>
                ) : (
                  branchRooms.map((r) => {
                    const occupant = branchTenants.find(
                      (t) =>
                        isTenantOccupyingRoom(t) &&
                        t.roomNumber === r.roomNumber
                    );
                    return (
                      <tr key={r.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-semibold text-[#1E293B]">
                          Kamar {r.roomNumber} <DemoMarker isDemo={r.isDemo} />
                        </td>
                        <td className="px-4 py-3 font-mono tabular-nums">
                          {formatRupiah(r.monthlyRate)}
                        </td>
                        <td className="px-4 py-3">
                          <StatusLabel status={r.status} />
                        </td>
                        <td className="px-4 py-3 text-[#1E293B]">
                          {occupant ? occupant.name : '—'}
                        </td>
                        <td className="px-4 py-3 text-xs text-[#475569]">
                          {r.damageNote ? `${r.facilityCondition} (${r.damageNote})` : r.facilityCondition}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          )}

          {detailTab === 'penghuni' && (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 bg-[#FFF1F6]/60 text-xs text-[#475569]">
                <tr>
                  <th className="px-4 py-3 font-medium">Nama Penghuni</th>
                  <th className="px-4 py-3 font-medium">Kamar</th>
                  <th className="px-4 py-3 font-medium">Telepon</th>
                  <th className="px-4 py-3 font-medium">Akhir Sewa</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {branchTenants.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-[#475569]">
                      Belum ada penghuni di cabang ini.
                    </td>
                  </tr>
                ) : (
                  branchTenants.map((t) => (
                    <tr key={t.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-semibold text-[#1E293B]">
                        {t.name}
                      </td>
                      <td className="px-4 py-3">Kamar {t.roomNumber}</td>
                      <td className="px-4 py-3 font-mono text-xs">{t.phone}</td>
                      <td className="px-4 py-3 text-xs">
                        {formatTanggal(t.leaseEndDate)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusLabel status={t.paymentStatus} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}

          {detailTab === 'pembayaran' && (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 bg-[#F0F8FF]/60 text-xs text-[#475569]">
                <tr>
                  <th className="px-4 py-3 font-medium">Tanggal</th>
                  <th className="px-4 py-3 font-medium">Penghuni</th>
                  <th className="px-4 py-3 font-medium">Periode</th>
                  <th className="px-4 py-3 font-medium text-right">Jumlah</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {branchPayments.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-[#475569]">
                      Belum ada transaksi pembayaran di cabang ini.
                    </td>
                  </tr>
                ) : (
                  branchPayments.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 text-xs">
                        {formatTanggal(p.paymentDate)}
                      </td>
                      <td className="px-4 py-3 font-medium text-[#1E293B]">
                        {p.tenantName} · Kamar {p.roomNumber}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {formatPeriode(p.period)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        {formatRupiah(p.amount)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusLabel status={p.status} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}

          {detailTab === 'pengeluaran' && (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 bg-[#FFF1F6]/60 text-xs text-[#475569]">
                <tr>
                  <th className="px-4 py-3 font-medium">Tanggal</th>
                  <th className="px-4 py-3 font-medium">Kategori</th>
                  <th className="px-4 py-3 font-medium">Keterangan</th>
                  <th className="px-4 py-3 font-medium text-right">Jumlah</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {branchExpenses.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-6 text-center text-[#475569]">
                      Belum ada pengeluaran di cabang ini.
                    </td>
                  </tr>
                ) : (
                  branchExpenses.map((e) => (
                    <tr key={e.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 text-xs">
                        {formatTanggal(e.date)}
                      </td>
                      <td className="px-4 py-3 font-medium text-[#1E293B]">
                        {e.category}
                      </td>
                      <td className="px-4 py-3 text-[#475569]">
                        {e.description}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        {formatRupiah(e.amount)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm text-[#475569]">
            Kelola cabang Kost Hazet dan pantau ringkasan kamar serta keuangan tiap lokasi.
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#EC9EC0] bg-[#F8C8DC] px-4 py-2 text-sm font-semibold text-[#3B1D2A] hover:bg-[#F3B3CE] transition-colors"
        >
          <Plus className="h-4 w-4" />
          Tambah Cabang
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {summaries.map((item, idx) => {
          const isBlueAccent = idx % 2 === 0;
          return (
            <div
              key={item.branch.id}
              className={`rounded-xl border bg-white p-5 flex flex-col justify-between ${
                isBlueAccent ? 'border-[#BDE0FE]' : 'border-[#F8C8DC]'
              }`}
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold text-[#1E293B]">
                      {item.branch.name}{' '}
                      <DemoMarker isDemo={item.branch.isDemo} />
                    </h2>
                    <p className="mt-1 flex items-start gap-1.5 text-xs text-[#475569]">
                      <MapPin className="h-3.5 w-3.5 mt-0.5 shrink-0 text-slate-400" />
                      <span>{item.branch.address}</span>
                    </p>
                    {item.branch.phone && (
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-[#475569]">
                        <Phone className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span>{item.branch.phone}</span>
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 text-sm pt-2 border-t border-slate-100">
                  <div>
                    <p className="text-xs text-[#475569]">Total Kamar</p>
                    <p className="font-mono tabular-nums font-semibold text-[#1E293B]">
                      {item.totalRooms} kamar
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#475569]">Terisi / Kosong</p>
                    <p className="font-mono tabular-nums font-semibold text-[#1E293B]">
                      {item.occupiedRooms} terisi · {item.emptyRooms} kosong
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#475569]">Total Penghuni</p>
                    <p className="font-mono tabular-nums font-semibold text-[#1E293B]">
                      {item.totalTenants} orang
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#475569]">Perlu Perbaikan</p>
                    <p className="font-mono tabular-nums font-semibold text-[#1E293B]">
                      {item.repairRooms} kamar
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100 text-sm">
                  <div className="rounded-lg bg-[#F0F8FF] px-3 py-2">
                    <p className="text-[11px] text-[#1E3A5F]">Pemasukan Bulan Ini</p>
                    <p className="font-mono tabular-nums font-semibold text-[#1E293B]">
                      {formatRupiah(item.monthlyIncome)}
                    </p>
                  </div>
                  <div className="rounded-lg bg-[#FFF1F6] px-3 py-2">
                    <p className="text-[11px] text-[#5B213B]">Pengeluaran Bulan Ini</p>
                    <p className="font-mono tabular-nums font-semibold text-[#1E293B]">
                      {formatRupiah(item.monthlyExpense)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setDetailBranchId(item.branch.id)}
                  className="flex-1 rounded-lg border border-[#86C5FC] bg-[#F0F8FF] px-3 py-2 text-xs font-semibold text-[#1E3A5F] hover:bg-[#BDE0FE] transition-colors"
                >
                  Lihat Detail
                </button>
                <button
                  type="button"
                  onClick={() => openEdit(item.branch)}
                  aria-label={`Edit cabang ${item.branch.name}`}
                  className="rounded-lg border border-slate-200 bg-white p-2 text-[#475569] hover:bg-slate-50"
                >
                  <Edit3 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(item.branch)}
                  aria-label={`Hapus cabang ${item.branch.name}`}
                  className="rounded-lg border border-slate-200 bg-white p-2 text-[#475569] hover:bg-[#FFF1F6] hover:text-[#991B1B]"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add/Edit Branch Modal */}
      <Modal
        open={formOpen}
        title={editingBranch ? `Edit Cabang ${editingBranch.name}` : 'Tambah Cabang Baru'}
        onClose={() => setFormOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="branch-name"
              className="block text-xs font-medium text-[#1E293B] mb-1"
            >
              Nama Cabang *
            </label>
            <input
              id="branch-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Pettarani"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-[#1E293B]"
            />
          </div>
          <div>
            <label
              htmlFor="branch-address"
              className="block text-xs font-medium text-[#1E293B] mb-1"
            >
              Alamat Lengkap *
            </label>
            <input
              id="branch-address"
              type="text"
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Alamat cabang"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-[#1E293B]"
            />
          </div>
          <div>
            <label
              htmlFor="branch-phone"
              className="block text-xs font-medium text-[#1E293B] mb-1"
            >
              Nomor Pengelola Cabang
            </label>
            <input
              id="branch-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="0812xxxxxxxx"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-[#1E293B]"
            />
          </div>
          <div>
            <label
              htmlFor="branch-notes"
              className="block text-xs font-medium text-[#1E293B] mb-1"
            >
              Catatan
            </label>
            <textarea
              id="branch-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-[#1E293B]"
            />
          </div>

          {formError && (
            <div className="rounded-lg border border-[#F0A4C4] bg-[#FFF1F6] px-3 py-2 text-sm text-[#881337]">
              {formError}
            </div>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-[#475569]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg border border-[#EC9EC0] bg-[#F8C8DC] px-4 py-2 text-sm font-semibold text-[#3B1D2A] hover:bg-[#F3B3CE]"
            >
              {saving ? 'Menyimpan...' : 'Simpan Cabang'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        title={`Hapus Cabang ${deleteTarget?.name ?? ''}?`}
        description="Cabang hanya dapat dihapus jika sudah tidak memiliki kamar atau penghuni."
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
};
