import React, { useState } from 'react';
import {
  Download,
  RotateCcw,
  Save,
  Trash2,
  Upload,
  UserPlus,
} from 'lucide-react';
import type {
  AppDataState,
  AppSettings,
  PublicUser,
  UserRole,
} from '../types/kost';
import { triggerJsonDownload } from '../utils/apiClient';
import { validateBackupPayload } from '../utils/kostLogic';
import { ConfirmDeleteModal, Modal } from './CommonUI';

interface SettingsViewProps {
  data: AppDataState;
  users: PublicUser[];
  currentUser: PublicUser;
  onSaveSettings: (settings: AppSettings) => Promise<void>;
  onCreateUser: (payload: {
    name: string;
    role: UserRole;
  }) => Promise<void>;
  onDeleteUser: (id: string) => Promise<void>;
  onFetchBackup: () => Promise<unknown>;
  onRestoreBackup: (payload: unknown) => Promise<void>;
  onResetDemo: () => Promise<void>;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  data,
  users,
  currentUser,
  onSaveSettings,
  onCreateUser,
  onDeleteUser,
  onFetchBackup,
  onRestoreBackup,
  onResetDemo,
}) => {
  const [businessName, setBusinessName] = useState(data.settings.businessName);
  const [defaultPeriodType, setDefaultPeriodType] = useState<
    'bulanan' | 'tahunan'
  >(data.settings.defaultReportPeriodType);
  const [defaultPeriod, setDefaultPeriod] = useState(
    data.settings.defaultReportPeriod
  );
  const [dueReminderDays, setDueReminderDays] = useState(
    String(data.settings.dueReminderDays)
  );
  const [leaseEndingDays, setLeaseEndingDays] = useState(
    String(data.settings.leaseEndingWarningDays)
  );
  const [savingSettings, setSavingSettings] = useState(false);

  // Add user state
  const [newUserName, setNewUserName] = useState('');
  const [newUserRole, setNewUserRole] =
    useState<UserRole>('Pengelola Keluarga');
  const [userError, setUserError] = useState('');
  const [creatingUser, setCreatingUser] = useState(false);
  const [deleteUserTarget, setDeleteUserTarget] = useState<PublicUser | null>(
    null
  );

  // Backup / Restore state
  const [pendingRestorePayload, setPendingRestorePayload] = useState<
    unknown | null
  >(null);
  const [restorePreviewText, setRestorePreviewText] = useState('');
  const [restoreError, setRestoreError] = useState('');
  const [restoring, setRestoring] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const handleSaveGeneral = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!businessName.trim()) return;
    setSavingSettings(true);
    try {
      await onSaveSettings({
        businessName: businessName.trim(),
        defaultReportPeriodType: defaultPeriodType,
        defaultReportPeriod: defaultPeriod,
        dueReminderDays: Number(dueReminderDays) || 7,
        leaseEndingWarningDays: Number(leaseEndingDays) || 14,
      });
    } finally {
      setSavingSettings(false);
    }
  };

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setUserError('');
    if (!newUserName.trim()) {
      setUserError('Nama pengelola wajib diisi.');
      return;
    }
    setCreatingUser(true);
    try {
      await onCreateUser({
        name: newUserName.trim(),
        role: newUserRole,
      });
      setNewUserName('');
    } catch (err) {
      setUserError(
        err instanceof Error ? err.message : 'Gagal menambahkan pengelola.'
      );
    } finally {
      setCreatingUser(false);
    }
  };

  const handleDownloadBackup = async () => {
    const payload = await onFetchBackup();
    triggerJsonDownload(`cadangan-kost-hazet-${Date.now()}.json`, payload);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setRestoreError('');
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const check = validateBackupPayload(parsed);
      if (!check.valid || !check.data) {
        setRestoreError(check.error || 'Format cadangan tidak valid.');
        return;
      }
      const d = check.data.data;
      setPendingRestorePayload(parsed);
      setRestorePreviewText(
        `Cadangan berisi ${d.branches.length} cabang, ${d.rooms.length} kamar, ${d.tenants.length} penghuni, ${d.payments.length} pembayaran, dan ${d.expenses.length} pengeluaran.`
      );
    } catch {
      setRestoreError('File bukan JSON yang valid.');
    } finally {
      e.target.value = '';
    }
  };

  const handleConfirmRestore = async () => {
    if (!pendingRestorePayload) return;
    setRestoring(true);
    try {
      await onRestoreBackup(pendingRestorePayload);
      setPendingRestorePayload(null);
    } finally {
      setRestoring(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      {/* 1. Usaha & Periode Laporan */}
      <form
        onSubmit={handleSaveGeneral}
        className="rounded-xl border border-slate-200 bg-white p-6 space-y-4"
      >
        <div>
          <h2 className="text-base font-bold text-[#1E293B]">
            Identitas Usaha &amp; Periode Laporan
          </h2>
          <p className="text-xs text-[#475569]">
            Atur nama usaha, periode laporan bawaan, dan ambang batas pengingat sewa.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="setting-business-name"
              className="block text-xs font-medium text-[#1E293B] mb-1"
            >
              Nama Usaha *
            </label>
            <input
              id="setting-business-name"
              type="text"
              required
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-[#1E293B]"
            />
          </div>

          <div>
            <label
              htmlFor="setting-report-type"
              className="block text-xs font-medium text-[#1E293B] mb-1"
            >
              Jenis Periode Laporan Bawaan
            </label>
            <select
              id="setting-report-type"
              value={defaultPeriodType}
              onChange={(e) =>
                setDefaultPeriodType(e.target.value as 'bulanan' | 'tahunan')
              }
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-[#1E293B]"
            >
              <option value="bulanan">Bulanan</option>
              <option value="tahunan">Tahunan</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="setting-default-period"
              className="block text-xs font-medium text-[#1E293B] mb-1"
            >
              Bulan Laporan Aktif
            </label>
            <input
              id="setting-default-period"
              type="month"
              value={defaultPeriod}
              onChange={(e) => setDefaultPeriod(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-[#1E293B]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="setting-due-days"
                className="block text-xs font-medium text-[#1E293B] mb-1"
              >
                Pengingat Jatuh Tempo (hari)
              </label>
              <input
                id="setting-due-days"
                type="number"
                min="1"
                max="30"
                value={dueReminderDays}
                onChange={(e) => setDueReminderDays(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono text-[#1E293B]"
              />
            </div>
            <div>
              <label
                htmlFor="setting-lease-days"
                className="block text-xs font-medium text-[#1E293B] mb-1"
              >
                Peringatan Akhir Sewa (hari)
              </label>
              <input
                id="setting-lease-days"
                type="number"
                min="1"
                max="60"
                value={leaseEndingDays}
                onChange={(e) => setLeaseEndingDays(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono text-[#1E293B]"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingSettings}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#EC9EC0] bg-[#F8C8DC] px-4 py-2 text-sm font-semibold text-[#3B1D2A] hover:bg-[#F3B3CE] transition-colors"
          >
            <Save className="h-4 w-4" />
            {savingSettings ? 'Menyimpan...' : 'Simpan Pengaturan'}
          </button>
        </div>
      </form>

      {/* 2. Pengelola Kost */}
      <div className="rounded-xl border border-[#BDE0FE] bg-white p-6 space-y-4">
        <div>
          <h2 className="text-base font-bold text-[#1E293B]">
            Pengelola Kost Keluarga &amp; Pemilik
          </h2>
          <p className="text-xs text-[#475569]">
            Tambahkan anggota keluarga yang membantu pengelolaan kost tanpa perlu email atau kata sandi.
          </p>
        </div>

        <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
          {users.map((u) => (
            <div
              key={u.id}
              className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-sm"
            >
              <div className="min-w-0">
                <p className="font-semibold text-[#1E293B] truncate">
                  {u.name}
                </p>
                <p className="text-xs text-[#475569] truncate">{u.role}</p>
              </div>
              {currentUser.role === 'Pemilik' && u.id !== currentUser.id && (
                <button
                  type="button"
                  onClick={() => setDeleteUserTarget(u)}
                  aria-label={`Hapus pengelola ${u.name}`}
                  className="rounded-lg border border-slate-200 p-1.5 text-[#475569] hover:bg-red-50 hover:text-red-700"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          ))}
        </div>

        {currentUser.role === 'Pemilik' && (
          <form onSubmit={handleAddUser} className="space-y-3 pt-2 border-t border-slate-100">
            <p className="text-xs font-semibold text-[#1E293B]">
              Tambah Pengelola Keluarga
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                placeholder="Nama pengelola"
                value={newUserName}
                onChange={(e) => setNewUserName(e.target.value)}
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-[#1E293B]"
              />
              <select
                value={newUserRole}
                onChange={(e) => setNewUserRole(e.target.value as UserRole)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-[#1E293B]"
              >
                <option value="Pengelola Keluarga">Pengelola Keluarga</option>
                <option value="Pemilik">Pemilik</option>
              </select>
            </div>
            {userError && (
              <p className="text-xs text-[#991B1B]">{userError}</p>
            )}
            <button
              type="submit"
              disabled={creatingUser}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#86C5FC] bg-[#F0F8FF] px-3.5 py-2 text-xs font-semibold text-[#1E3A5F] hover:bg-[#BDE0FE]"
            >
              <UserPlus className="h-3.5 w-3.5" />
              {creatingUser ? 'Menambahkan...' : 'Tambah Pengelola'}
            </button>
          </form>
        )}
      </div>

      {/* 3. Pencadangan & Pemulihan Data */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div>
          <h2 className="text-base font-bold text-[#1E293B]">
            Pencadangan &amp; Pemulihan Data
          </h2>
          <p className="text-xs text-[#475569]">
            Simpan salinan seluruh data cabang, kamar, penghuni, pembayaran, dan pengeluaran dalam format JSON, atau pulihkan dari file cadangan sebelumnya.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleDownloadBackup}
            className="inline-flex items-center gap-2 rounded-lg border border-[#86C5FC] bg-[#F0F8FF] px-4 py-2 text-sm font-semibold text-[#1E3A5F] hover:bg-[#BDE0FE]"
          >
            <Download className="h-4 w-4" />
            Unduh Cadangan Data (JSON)
          </button>

          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#EC9EC0] bg-[#FFF1F6] px-4 py-2 text-sm font-semibold text-[#3B1D2A] hover:bg-[#F8C8DC]">
            <Upload className="h-4 w-4" />
            <span>Pulihkan dari Cadangan</span>
            <input
              type="file"
              accept="application/json,.json"
              onChange={handleFileChange}
              className="sr-only"
            />
          </label>

          <button
            type="button"
            onClick={() => setConfirmResetOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-[#475569] hover:bg-slate-50"
          >
            <RotateCcw className="h-4 w-4" />
            Muat Ulang Data Awal
          </button>
        </div>

        {restoreError && (
          <div className="rounded-lg border border-[#F0A4C4] bg-[#FFF1F6] px-3.5 py-2.5 text-sm text-[#881337]">
            {restoreError}
          </div>
        )}
      </div>

      {/* Restore Confirmation Modal */}
      <Modal
        open={Boolean(pendingRestorePayload)}
        title="Konfirmasi Pemulihan Data"
        onClose={() => setPendingRestorePayload(null)}
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-sm text-[#1E293B]">{restorePreviewText}</p>
          <p className="text-xs text-[#991B1B] bg-[#FFF1F6] border border-[#F0A4C4] rounded-lg p-3">
            Memulihkan cadangan akan menggantikan seluruh data cabang, kamar, penghuni, dan transaksi yang ada saat ini (akun login Anda tetap aman).
          </p>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setPendingRestorePayload(null)}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-[#475569]"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={restoring}
              onClick={handleConfirmRestore}
              className="rounded-lg border border-[#EC9EC0] bg-[#F8C8DC] px-4 py-2 text-sm font-semibold text-[#3B1D2A] hover:bg-[#F3B3CE]"
            >
              {restoring ? 'Memulihkan...' : 'Ya, Pulihkan Data'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Delete User Confirmation */}
      <ConfirmDeleteModal
        open={Boolean(deleteUserTarget)}
        title={`Hapus Akun ${deleteUserTarget?.name ?? ''}?`}
        description="Akun pengguna ini tidak lagi dapat masuk ke sistem Kost Hazet."
        onCancel={() => setDeleteUserTarget(null)}
        onConfirm={async () => {
          if (!deleteUserTarget) return;
          await onDeleteUser(deleteUserTarget.id);
          setDeleteUserTarget(null);
        }}
      />

      {/* Reset Confirmation */}
      <ConfirmDeleteModal
        open={confirmResetOpen}
        title="Muat Ulang Data Awal?"
        description="Seluruh data usaha akan dikembalikan ke data awal untuk Minasa Upa, Tamalate, dan Aroepala."
        confirmLabel="Ya, Muat Ulang"
        onCancel={() => setConfirmResetOpen(false)}
        onConfirm={async () => {
          await onResetDemo();
          setConfirmResetOpen(false);
        }}
      />
    </div>
  );
};
