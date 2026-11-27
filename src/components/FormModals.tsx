import React, { useEffect, useState } from 'react';
import type {
  AppDataState,
  Expense,
  ExpenseCategory,
  Payment,
  PaymentMethod,
  PaymentRecordStatus,
  Room,
  RoomStatus,
  Tenant,
  TenantPaymentStatus,
} from '../types/kost';
import {
  EXPENSE_CATEGORIES,
  PAYMENT_METHODS,
  canAssignTenantToRoom,
  formatRupiah,
  getRoomCompositeKey,
} from '../utils/kostLogic';
import { Modal } from './CommonUI';

/* ---------------- TENANT MODAL ---------------- */
export const TenantFormModal: React.FC<{
  open: boolean;
  data: AppDataState;
  initialBranchId?: string;
  initialRoomNumber?: string;
  editingTenant?: Tenant | null;
  onClose: () => void;
  onSave: (payload: Omit<Tenant, 'id'>, editingId?: string) => Promise<void>;
}> = ({
  open,
  data,
  initialBranchId,
  initialRoomNumber,
  editingTenant,
  onClose,
  onSave,
}) => {
  const defaultBranchId =
    editingTenant?.branchId ??
    (initialBranchId && initialBranchId !== 'all'
      ? initialBranchId
      : data.branches[0]?.id ?? '');

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [branchId, setBranchId] = useState(defaultBranchId);
  const [roomNumber, setRoomNumber] = useState('');
  const [moveInDate, setMoveInDate] = useState('2026-11-26');
  const [leaseStartDate, setLeaseStartDate] = useState('2026-11-26');
  const [leaseEndDate, setLeaseEndDate] = useState('2026-12-26');
  const [monthlyRate, setMonthlyRate] = useState('300000');
  const [paymentStatus, setPaymentStatus] =
    useState<TenantPaymentStatus>('Aktif');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const branchRooms = data.rooms.filter((r) => r.branchId === branchId);

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editingTenant) {
      setName(editingTenant.name);
      setPhone(editingTenant.phone);
      setBranchId(editingTenant.branchId);
      setRoomNumber(editingTenant.roomNumber);
      setMoveInDate(editingTenant.moveInDate);
      setLeaseStartDate(editingTenant.leaseStartDate);
      setLeaseEndDate(editingTenant.leaseEndDate);
      setMonthlyRate(String(editingTenant.monthlyRate));
      setPaymentStatus(editingTenant.paymentStatus);
      setNotes(editingTenant.notes);
    } else {
      const bId =
        initialBranchId && initialBranchId !== 'all'
          ? initialBranchId
          : data.branches[0]?.id ?? '';
      const roomsInBranch = data.rooms.filter((r) => r.branchId === bId);
      const preferredRoom =
        roomsInBranch.find((r) => r.roomNumber === initialRoomNumber) ??
        roomsInBranch.find((r) => r.status === 'Kosong') ??
        roomsInBranch[0];
      setName('');
      setPhone('');
      setBranchId(bId);
      setRoomNumber(preferredRoom?.roomNumber ?? '');
      setMoveInDate('2026-11-26');
      setLeaseStartDate('2026-11-26');
      setLeaseEndDate('2026-12-26');
      setMonthlyRate(String(preferredRoom?.monthlyRate ?? 300000));
      setPaymentStatus('Aktif');
      setNotes('');
    }
  }, [open, editingTenant, initialBranchId, initialRoomNumber, data]);

  const handleBranchChange = (nextBranchId: string) => {
    setBranchId(nextBranchId);
    const roomsInNext = data.rooms.filter((r) => r.branchId === nextBranchId);
    const firstEmpty =
      roomsInNext.find((r) => r.status === 'Kosong') ?? roomsInNext[0];
    setRoomNumber(firstEmpty?.roomNumber ?? '');
    if (firstEmpty) {
      setMonthlyRate(String(firstEmpty.monthlyRate));
    }
  };

  const handleRoomChange = (nextRoomNumber: string) => {
    setRoomNumber(nextRoomNumber);
    const found = branchRooms.find((r) => r.roomNumber === nextRoomNumber);
    if (found && !editingTenant) {
      setMonthlyRate(String(found.monthlyRate));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const rateNum = Number(monthlyRate);
    if (!name.trim() || !phone.trim() || !branchId || !roomNumber) {
      setError('Nama, nomor telepon, cabang, dan kamar wajib diisi.');
      return;
    }
    if (!Number.isFinite(rateNum) || rateNum <= 0) {
      setError('Tarif sewa bulanan harus berupa angka lebih dari 0.');
      return;
    }
    if (leaseEndDate < leaseStartDate) {
      setError('Tanggal akhir sewa tidak boleh lebih awal dari tanggal mulai.');
      return;
    }

    if (paymentStatus !== 'Masa Sewa Berakhir') {
      const check = canAssignTenantToRoom(
        data.tenants,
        branchId,
        roomNumber,
        editingTenant?.id
      );
      if (!check.allowed) {
        setError(check.reason || 'Kamar sudah terisi penghuni aktif.');
        return;
      }
    }

    setSaving(true);
    try {
      await onSave(
        {
          name: name.trim(),
          phone: phone.trim(),
          branchId,
          roomNumber,
          moveInDate,
          leaseStartDate,
          leaseEndDate,
          monthlyRate: rateNum,
          paymentStatus,
          notes: notes.trim(),
        },
        editingTenant?.id
      );
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal menyimpan data penghuni.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      title={editingTenant ? 'Edit Data Penghuni' : 'Tambah Penghuni Baru'}
      subtitle="Satu kamar hanya dapat ditempati satu penghuni aktif pada waktu yang sama."
      onClose={onClose}
      maxWidthClass="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="tenant-name"
              className="block text-xs font-medium text-[#1E293B] mb-1"
            >
              Nama Penghuni *
            </label>
            <input
              id="tenant-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nama lengkap penghuni"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-[#1E293B]"
            />
          </div>
          <div>
            <label
              htmlFor="tenant-phone"
              className="block text-xs font-medium text-[#1E293B] mb-1"
            >
              Nomor Telepon / WhatsApp *
            </label>
            <input
              id="tenant-phone"
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="0812xxxxxxxx"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-[#1E293B]"
            />
          </div>

          <div>
            <label
              htmlFor="tenant-branch"
              className="block text-xs font-medium text-[#1E293B] mb-1"
            >
              Cabang *
            </label>
            <select
              id="tenant-branch"
              value={branchId}
              onChange={(e) => handleBranchChange(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-[#1E293B]"
            >
              {data.branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="tenant-room"
              className="block text-xs font-medium text-[#1E293B] mb-1"
            >
              Nomor Kamar *
            </label>
            <select
              id="tenant-room"
              value={roomNumber}
              onChange={(e) => handleRoomChange(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-[#1E293B]"
            >
              {branchRooms.length === 0 ? (
                <option value="">Belum ada kamar di cabang ini</option>
              ) : (
                branchRooms.map((r) => (
                  <option key={r.id} value={r.roomNumber}>
                    Kamar {r.roomNumber} ({r.status} · {formatRupiah(r.monthlyRate)})
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label
              htmlFor="tenant-movein"
              className="block text-xs font-medium text-[#1E293B] mb-1"
            >
              Tanggal Masuk *
            </label>
            <input
              id="tenant-movein"
              type="date"
              required
              value={moveInDate}
              onChange={(e) => setMoveInDate(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-[#1E293B]"
            />
          </div>

          <div>
            <label
              htmlFor="tenant-rate"
              className="block text-xs font-medium text-[#1E293B] mb-1"
            >
              Tarif Sewa Bulanan (Rp) *
            </label>
            <input
              id="tenant-rate"
              type="number"
              min="1"
              step="1"
              required
              value={monthlyRate}
              onChange={(e) => setMonthlyRate(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono tabular-nums text-[#1E293B]"
            />
          </div>

          <div>
            <label
              htmlFor="tenant-start"
              className="block text-xs font-medium text-[#1E293B] mb-1"
            >
              Tanggal Mulai Sewa *
            </label>
            <input
              id="tenant-start"
              type="date"
              required
              value={leaseStartDate}
              onChange={(e) => setLeaseStartDate(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-[#1E293B]"
            />
          </div>

          <div>
            <label
              htmlFor="tenant-end"
              className="block text-xs font-medium text-[#1E293B] mb-1"
            >
              Tanggal Akhir Sewa *
            </label>
            <input
              id="tenant-end"
              type="date"
              required
              value={leaseEndDate}
              onChange={(e) => setLeaseEndDate(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-[#1E293B]"
            />
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="tenant-status"
              className="block text-xs font-medium text-[#1E293B] mb-1"
            >
              Status Pembayaran / Sewa
            </label>
            <select
              id="tenant-status"
              value={paymentStatus}
              onChange={(e) =>
                setPaymentStatus(e.target.value as TenantPaymentStatus)
              }
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-[#1E293B]"
            >
              <option value="Aktif">Aktif</option>
              <option value="Belum Bayar">Belum Bayar</option>
              <option value="Jatuh Tempo">Jatuh Tempo</option>
              <option value="Masa Sewa Berakhir">Masa Sewa Berakhir</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="tenant-notes"
              className="block text-xs font-medium text-[#1E293B] mb-1"
            >
              Catatan Tambahan
            </label>
            <textarea
              id="tenant-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Catatan sewa, kendaraan, atau keterangan non-sensitif"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-[#1E293B]"
            />
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-lg border border-[#F0A4C4] bg-[#FFF1F6] px-3.5 py-2.5 text-sm text-[#881337]"
          >
            {error}
          </div>
        )}

        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-[#475569] hover:bg-slate-50"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg border border-[#EC9EC0] bg-[#F8C8DC] px-4 py-2 text-sm font-semibold text-[#3B1D2A] hover:bg-[#F3B3CE] disabled:opacity-60"
          >
            {saving ? 'Menyimpan...' : 'Simpan Penghuni'}
          </button>
        </div>
      </form>
    </Modal>
  );
};

/* ---------------- ROOM MODAL ---------------- */
export const RoomFormModal: React.FC<{
  open: boolean;
  data: AppDataState;
  initialBranchId?: string;
  editingRoom?: Room | null;
  onClose: () => void;
  onSave: (payload: Omit<Room, 'id'>, editingId?: string) => Promise<void>;
}> = ({ open, data, initialBranchId, editingRoom, onClose, onSave }) => {
  const [branchId, setBranchId] = useState('');
  const [roomNumber, setRoomNumber] = useState('');
  const [monthlyRate, setMonthlyRate] = useState('300000');
  const [status, setStatus] = useState<RoomStatus>('Kosong');
  const [facilityCondition, setFacilityCondition] = useState('Baik');
  const [damageNote, setDamageNote] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editingRoom) {
      setBranchId(editingRoom.branchId);
      setRoomNumber(editingRoom.roomNumber);
      setMonthlyRate(String(editingRoom.monthlyRate));
      setStatus(editingRoom.status);
      setFacilityCondition(editingRoom.facilityCondition);
      setDamageNote(editingRoom.damageNote);
    } else {
      setBranchId(
        initialBranchId && initialBranchId !== 'all'
          ? initialBranchId
          : data.branches[0]?.id ?? ''
      );
      setRoomNumber('');
      setMonthlyRate('300000');
      setStatus('Kosong');
      setFacilityCondition('Baik (Kipas Angin, Kasur, Lemari)');
      setDamageNote('');
    }
  }, [open, editingRoom, initialBranchId, data.branches]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const rateNum = Number(monthlyRate);
    if (!branchId || !roomNumber.trim()) {
      setError('Cabang dan nomor kamar wajib diisi.');
      return;
    }
    if (!Number.isFinite(rateNum) || rateNum <= 0) {
      setError('Tarif sewa harus lebih besar dari 0.');
      return;
    }

    const key = getRoomCompositeKey(branchId, roomNumber);
    const duplicate = data.rooms.find(
      (r) =>
        r.id !== editingRoom?.id &&
        getRoomCompositeKey(r.branchId, r.roomNumber) === key
    );
    if (duplicate) {
      setError(`Kamar ${roomNumber.trim()} sudah terdaftar pada cabang ini.`);
      return;
    }

    setSaving(true);
    try {
      await onSave(
        {
          branchId,
          roomNumber: roomNumber.trim(),
          monthlyRate: rateNum,
          status,
          facilityCondition: facilityCondition.trim() || 'Baik',
          damageNote: damageNote.trim(),
        },
        editingRoom?.id
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan kamar.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      title={editingRoom ? `Edit Kamar ${editingRoom.roomNumber}` : 'Tambah Kamar Baru'}
      subtitle="Identitas kamar dibedakan per cabang (contoh: Kamar 01 Minasa Upa berbeda dengan Kamar 01 Tamalate)."
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="room-branch"
              className="block text-xs font-medium text-[#1E293B] mb-1"
            >
              Cabang *
            </label>
            <select
              id="room-branch"
              value={branchId}
              onChange={(e) => setBranchId(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-[#1E293B]"
            >
              {data.branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              htmlFor="room-number"
              className="block text-xs font-medium text-[#1E293B] mb-1"
            >
              Nomor Kamar *
            </label>
            <input
              id="room-number"
              type="text"
              required
              value={roomNumber}
              onChange={(e) => setRoomNumber(e.target.value)}
              placeholder="Contoh: 07 atau A1"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-[#1E293B]"
            />
          </div>

          <div>
            <label
              htmlFor="room-rate"
              className="block text-xs font-medium text-[#1E293B] mb-1"
            >
              Tarif Sewa Bulanan (Rp) *
            </label>
            <input
              id="room-rate"
              type="number"
              min="1"
              step="1"
              required
              value={monthlyRate}
              onChange={(e) => setMonthlyRate(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono tabular-nums text-[#1E293B]"
            />
          </div>

          <div>
            <label
              htmlFor="room-status"
              className="block text-xs font-medium text-[#1E293B] mb-1"
            >
              Status Kamar
            </label>
            <select
              id="room-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as RoomStatus)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-[#1E293B]"
            >
              <option value="Kosong">Kosong</option>
              <option value="Terisi">Terisi</option>
              <option value="Perlu Perbaikan">Perlu Perbaikan</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="room-facility"
              className="block text-xs font-medium text-[#1E293B] mb-1"
            >
              Kondisi Fasilitas
            </label>
            <input
              id="room-facility"
              type="text"
              value={facilityCondition}
              onChange={(e) => setFacilityCondition(e.target.value)}
              placeholder="Contoh: Baik (Kipas Angin, Kamar Mandi Dalam, Lemari)"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-[#1E293B]"
            />
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="room-damage"
              className="block text-xs font-medium text-[#1E293B] mb-1"
            >
              Catatan Kerusakan (jika ada)
            </label>
            <textarea
              id="room-damage"
              rows={2}
              value={damageNote}
              onChange={(e) => setDamageNote(e.target.value)}
              placeholder="Catat keluhan atau kerusakan fasilitas yang perlu diperbaiki"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-[#1E293B]"
            />
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-lg border border-[#F0A4C4] bg-[#FFF1F6] px-3.5 py-2.5 text-sm text-[#881337]"
          >
            {error}
          </div>
        )}

        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-[#475569] hover:bg-slate-50"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg border border-[#EC9EC0] bg-[#F8C8DC] px-4 py-2 text-sm font-semibold text-[#3B1D2A] hover:bg-[#F3B3CE] disabled:opacity-60"
          >
            {saving ? 'Menyimpan...' : 'Simpan Kamar'}
          </button>
        </div>
      </form>
    </Modal>
  );
};

/* ---------------- PAYMENT MODAL ---------------- */
export const PaymentFormModal: React.FC<{
  open: boolean;
  data: AppDataState;
  initialBranchId?: string;
  editingPayment?: Payment | null;
  onClose: () => void;
  onSave: (
    payload: {
      tenantId: string;
      period: string;
      paymentDate: string;
      amount: number;
      method: PaymentMethod;
      status: PaymentRecordStatus;
      notes: string;
    },
    editingId?: string
  ) => Promise<void>;
}> = ({ open, data, initialBranchId, editingPayment, onClose, onSave }) => {
  const availableTenants =
    initialBranchId && initialBranchId !== 'all' && !editingPayment
      ? data.tenants.filter((t) => t.branchId === initialBranchId)
      : data.tenants;

  const [tenantId, setTenantId] = useState('');
  const [period, setPeriod] = useState('2026-11');
  const [paymentDate, setPaymentDate] = useState('2026-11-26');
  const [amount, setAmount] = useState('300000');
  const [method, setMethod] = useState<PaymentMethod>('Transfer Bank');
  const [status, setStatus] = useState<PaymentRecordStatus>('Sudah Bayar');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const branchNameMap = new Map(data.branches.map((b) => [b.id, b.name]));

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editingPayment) {
      setTenantId(editingPayment.tenantId);
      setPeriod(editingPayment.period);
      setPaymentDate(editingPayment.paymentDate);
      setAmount(String(editingPayment.amount));
      setMethod(editingPayment.method);
      setStatus(editingPayment.status);
      setNotes(editingPayment.notes);
    } else {
      const firstTenant = availableTenants[0] ?? data.tenants[0];
      setTenantId(firstTenant?.id ?? '');
      setPeriod('2026-11');
      setPaymentDate('2026-11-26');
      setAmount(String(firstTenant?.monthlyRate ?? 300000));
      setMethod('Transfer Bank');
      setStatus('Sudah Bayar');
      setNotes('');
    }
  }, [open, editingPayment, initialBranchId, data.tenants]);

  const handleTenantChange = (nextId: string) => {
    setTenantId(nextId);
    const t = data.tenants.find((item) => item.id === nextId);
    if (t) setAmount(String(t.monthlyRate));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const numAmount = Number(amount);
    if (!tenantId) {
      setError('Pilih penghuni terlebih dahulu.');
      return;
    }
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      setError('Nominal pembayaran harus lebih dari 0.');
      return;
    }

    setSaving(true);
    try {
      await onSave(
        {
          tenantId,
          period,
          paymentDate,
          amount: numAmount,
          method,
          status,
          notes: notes.trim(),
        },
        editingPayment?.id
      );
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal mencatat pembayaran.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      title={editingPayment ? 'Edit Catatan Pembayaran' : 'Catat Pembayaran Sewa'}
      subtitle="Pencatatan dilakukan secara manual. Status 'Sudah Bayar' otomatis memperbarui status penghuni dan laporan pemasukan cabang."
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label
              htmlFor="payment-tenant"
              className="block text-xs font-medium text-[#1E293B] mb-1"
            >
              Penghuni *
            </label>
            <select
              id="payment-tenant"
              value={tenantId}
              disabled={Boolean(editingPayment)}
              onChange={(e) => handleTenantChange(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-[#1E293B] disabled:bg-slate-50"
            >
              {availableTenants.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} · {branchNameMap.get(t.branchId) ?? t.branchId} (Kamar{' '}
                  {t.roomNumber})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="payment-period"
              className="block text-xs font-medium text-[#1E293B] mb-1"
            >
              Periode Sewa *
            </label>
            <input
              id="payment-period"
              type="month"
              required
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-[#1E293B]"
            />
          </div>

          <div>
            <label
              htmlFor="payment-date"
              className="block text-xs font-medium text-[#1E293B] mb-1"
            >
              Tanggal Pembayaran *
            </label>
            <input
              id="payment-date"
              type="date"
              required
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-[#1E293B]"
            />
          </div>

          <div>
            <label
              htmlFor="payment-amount"
              className="block text-xs font-medium text-[#1E293B] mb-1"
            >
              Jumlah Pembayaran (Rp) *
            </label>
            <input
              id="payment-amount"
              type="number"
              min="1"
              step="1"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono tabular-nums text-[#1E293B]"
            />
          </div>

          <div>
            <label
              htmlFor="payment-method"
              className="block text-xs font-medium text-[#1E293B] mb-1"
            >
              Metode Pembayaran
            </label>
            <select
              id="payment-method"
              value={method}
              onChange={(e) => setMethod(e.target.value as PaymentMethod)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-[#1E293B]"
            >
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="payment-status"
              className="block text-xs font-medium text-[#1E293B] mb-1"
            >
              Status Pembayaran
            </label>
            <select
              id="payment-status"
              value={status}
              onChange={(e) =>
                setStatus(e.target.value as PaymentRecordStatus)
              }
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-[#1E293B]"
            >
              <option value="Sudah Bayar">Sudah Bayar</option>
              <option value="Belum Bayar">Belum Bayar</option>
              <option value="Jatuh Tempo">Jatuh Tempo</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="payment-notes"
              className="block text-xs font-medium text-[#1E293B] mb-1"
            >
              Catatan Transaksi
            </label>
            <textarea
              id="payment-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Contoh: Diterima via transfer BCA a.n. pemilik (dicatat manual)"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-[#1E293B]"
            />
          </div>
        </div>

        <p className="text-xs text-[#475569] bg-[#F0F8FF] border border-[#BDE0FE] rounded-lg px-3 py-2">
          Catatan: Pencatatan Transfer Bank dan QRIS dilakukan secara manual oleh pengelola setelah memeriksa bukti pembayaran.
        </p>

        {error && (
          <div
            role="alert"
            className="rounded-lg border border-[#F0A4C4] bg-[#FFF1F6] px-3.5 py-2.5 text-sm text-[#881337]"
          >
            {error}
          </div>
        )}

        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-[#475569] hover:bg-slate-50"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg border border-[#EC9EC0] bg-[#F8C8DC] px-4 py-2 text-sm font-semibold text-[#3B1D2A] hover:bg-[#F3B3CE] disabled:opacity-60"
          >
            {saving ? 'Menyimpan...' : 'Simpan Pembayaran'}
          </button>
        </div>
      </form>
    </Modal>
  );
};

/* ---------------- EXPENSE MODAL ---------------- */
export const ExpenseFormModal: React.FC<{
  open: boolean;
  data: AppDataState;
  initialBranchId?: string;
  editingExpense?: Expense | null;
  onClose: () => void;
  onSave: (payload: Omit<Expense, 'id'>, editingId?: string) => Promise<void>;
}> = ({ open, data, initialBranchId, editingExpense, onClose, onSave }) => {
  const [date, setDate] = useState('2026-11-26');
  const [branchId, setBranchId] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('Listrik');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('Transfer Bank');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editingExpense) {
      setDate(editingExpense.date);
      setBranchId(editingExpense.branchId);
      setCategory(editingExpense.category);
      setDescription(editingExpense.description);
      setAmount(String(editingExpense.amount));
      setMethod(editingExpense.method);
      setNotes(editingExpense.notes);
    } else {
      setDate('2026-11-26');
      setBranchId(
        initialBranchId && initialBranchId !== 'all'
          ? initialBranchId
          : data.branches[0]?.id ?? ''
      );
      setCategory('Listrik');
      setDescription('');
      setAmount('');
      setMethod('Transfer Bank');
      setNotes('');
    }
  }, [open, editingExpense, initialBranchId, data.branches]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const numAmount = Number(amount);
    if (!date || !branchId || !description.trim()) {
      setError('Tanggal, cabang, dan keterangan pengeluaran wajib diisi.');
      return;
    }
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      setError('Jumlah pengeluaran harus lebih besar dari 0.');
      return;
    }

    setSaving(true);
    try {
      await onSave(
        {
          date,
          branchId,
          category,
          description: description.trim(),
          amount: numAmount,
          method,
          notes: notes.trim(),
        },
        editingExpense?.id
      );
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal menyimpan pengeluaran.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      title={
        editingExpense
          ? 'Edit Pengeluaran Operasional'
          : 'Tambah Pengeluaran Operasional'
      }
      subtitle="Pengeluaran otomatis masuk ke laporan keuangan cabang dan laporan gabungan."
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="expense-date"
              className="block text-xs font-medium text-[#1E293B] mb-1"
            >
              Tanggal Transaksi *
            </label>
            <input
              id="expense-date"
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-[#1E293B]"
            />
          </div>

          <div>
            <label
              htmlFor="expense-branch"
              className="block text-xs font-medium text-[#1E293B] mb-1"
            >
              Cabang *
            </label>
            <select
              id="expense-branch"
              value={branchId}
              onChange={(e) => setBranchId(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-[#1E293B]"
            >
              {data.branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="expense-category"
              className="block text-xs font-medium text-[#1E293B] mb-1"
            >
              Kategori Pengeluaran *
            </label>
            <select
              id="expense-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-[#1E293B]"
            >
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="expense-method"
              className="block text-xs font-medium text-[#1E293B] mb-1"
            >
              Metode Pembayaran
            </label>
            <select
              id="expense-method"
              value={method}
              onChange={(e) => setMethod(e.target.value as PaymentMethod)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-[#1E293B]"
            >
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="expense-desc"
              className="block text-xs font-medium text-[#1E293B] mb-1"
            >
              Keterangan *
            </label>
            <input
              id="expense-desc"
              type="text"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Contoh: Pembelian token listrik koridor"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-[#1E293B]"
            />
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="expense-amount"
              className="block text-xs font-medium text-[#1E293B] mb-1"
            >
              Jumlah Pengeluaran (Rp) *
            </label>
            <input
              id="expense-amount"
              type="number"
              min="1"
              step="1"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="Contoh: 250000"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono tabular-nums text-[#1E293B]"
            />
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="expense-notes"
              className="block text-xs font-medium text-[#1E293B] mb-1"
            >
              Catatan Tambahan
            </label>
            <textarea
              id="expense-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Nomor nota atau keterangan tambahan"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-[#1E293B]"
            />
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-lg border border-[#F0A4C4] bg-[#FFF1F6] px-3.5 py-2.5 text-sm text-[#881337]"
          >
            {error}
          </div>
        )}

        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-[#475569] hover:bg-slate-50"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg border border-[#EC9EC0] bg-[#F8C8DC] px-4 py-2 text-sm font-semibold text-[#3B1D2A] hover:bg-[#F3B3CE] disabled:opacity-60"
          >
            {saving ? 'Menyimpan...' : 'Simpan Pengeluaran'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
