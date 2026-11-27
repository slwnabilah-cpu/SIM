import React, { useState } from 'react';
import { Check, Copy, ExternalLink, MessageCircle } from 'lucide-react';
import type { AppDataState, Tenant } from '../types/kost';
import {
  buildWhatsAppReminderMessage,
  buildWhatsAppUrl,
  daysBetweenIso,
  formatRupiah,
  formatTanggal,
  getAttentionItems,
} from '../utils/kostLogic';
import { Modal, StatusLabel } from './CommonUI';

interface RemindersViewProps {
  data: AppDataState;
  selectedBranchId: string;
  todayIso: string;
}

export const RemindersView: React.FC<RemindersViewProps> = ({
  data,
  selectedBranchId,
  todayIso,
}) => {
  const [previewTenant, setPreviewTenant] = useState<Tenant | null>(null);
  const [messageDraft, setMessageDraft] = useState('');
  const [copied, setCopied] = useState(false);

  const branchNameMap = new Map(data.branches.map((b) => [b.id, b.name]));

  const attention = getAttentionItems(
    data,
    selectedBranchId,
    todayIso,
    data.settings.dueReminderDays,
    data.settings.leaseEndingWarningDays
  );

  // Combine unique tenants needing reminder with clear category reason
  const reminderMap = new Map<
    string,
    { tenant: Tenant; category: string; urgency: number }
  >();

  for (const t of attention.unpaidTenants) {
    reminderMap.set(t.id, {
      tenant: t,
      category:
        t.paymentStatus === 'Belum Bayar'
          ? 'Melewati Jatuh Tempo / Belum Bayar'
          : 'Mendekati / Jatuh Tempo',
      urgency: 1,
    });
  }
  for (const t of attention.dueSoonTenants) {
    if (!reminderMap.has(t.id)) {
      reminderMap.set(t.id, {
        tenant: t,
        category: 'Mendekati Tanggal Jatuh Tempo',
        urgency: 2,
      });
    }
  }
  for (const t of attention.leaseEndingTenants) {
    if (!reminderMap.has(t.id)) {
      reminderMap.set(t.id, {
        tenant: t,
        category: 'Masa Sewa Hampir Berakhir',
        urgency: 3,
      });
    }
  }

  const reminderList = Array.from(reminderMap.values()).sort(
    (a, b) => a.urgency - b.urgency
  );

  const openWhatsAppPreview = (tenant: Tenant) => {
    const branchName = branchNameMap.get(tenant.branchId) ?? tenant.branchId;
    const defaultMsg = buildWhatsAppReminderMessage({
      tenantName: tenant.name.replace(/\s*\(Data Demo\)\s*/gi, ''),
      branchName,
      roomNumber: tenant.roomNumber,
      dueDateIso: tenant.leaseEndDate,
      amount: tenant.monthlyRate,
      businessName: data.settings.businessName,
    });
    setPreviewTenant(tenant);
    setMessageDraft(defaultMsg);
    setCopied(false);
  };

  const handleCopyMessage = async () => {
    try {
      await navigator.clipboard.writeText(messageDraft);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-[#BDE0FE] bg-[#F0F8FF] p-4 text-sm text-[#1E3A5F]">
        <p className="font-semibold">Cara Kerja Pengingat WhatsApp</p>
        <p className="mt-1 text-xs text-[#475569]">
          Tombol &ldquo;Kirim Pengingat WhatsApp&rdquo; akan menyiapkan pesan sopan sesuai data penghuni lalu membuka aplikasi/web WhatsApp Anda. Pesan hanya terkirim setelah Anda menekan tombol kirim di WhatsApp.
        </p>
      </div>

      {reminderList.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-[#475569]">
          Semua penghuni pada pilihan cabang ini berstatus aktif dan belum ada tagihan mendekati jatuh tempo.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {reminderList.map(({ tenant, category }) => {
            const branchName =
              branchNameMap.get(tenant.branchId) ?? tenant.branchId;
            const daysDiff = daysBetweenIso(todayIso, tenant.leaseEndDate);
            const timingNote =
              daysDiff < 0
                ? `Lewat ${Math.abs(daysDiff)} hari`
                : daysDiff === 0
                  ? 'Jatuh tempo hari ini'
                  : `${daysDiff} hari lagi`;

            return (
              <div
                key={tenant.id}
                className="rounded-xl border border-[#F8C8DC] bg-white p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-medium text-[#9D174D]">
                        {category}
                      </p>
                      <h3 className="text-base font-bold text-[#1E293B]">
                        {tenant.name}
                      </h3>
                    </div>
                    <StatusLabel status={tenant.paymentStatus} />
                  </div>

                  <div className="grid grid-cols-2 gap-3 rounded-lg bg-[#FFF1F6]/60 p-3 text-xs">
                    <div>
                      <p className="text-[#64748B]">Cabang &amp; Kamar</p>
                      <p className="font-semibold text-[#1E293B]">
                        {branchName} · Kamar {tenant.roomNumber}
                      </p>
                    </div>
                    <div>
                      <p className="text-[#64748B]">Nomor Telepon</p>
                      <p className="font-mono font-medium text-[#1E293B]">
                        {tenant.phone}
                      </p>
                    </div>
                    <div>
                      <p className="text-[#64748B]">Tagihan</p>
                      <p className="font-mono tabular-nums font-semibold text-[#1E293B]">
                        {formatRupiah(tenant.monthlyRate)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[#64748B]">Jatuh Tempo</p>
                      <p className="font-medium text-[#1E293B]">
                        {formatTanggal(tenant.leaseEndDate)} ({timingNote})
                      </p>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => openWhatsAppPreview(tenant)}
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#EC9EC0] bg-[#F8C8DC] px-4 py-2.5 text-sm font-semibold text-[#3B1D2A] hover:bg-[#F3B3CE] transition-colors"
                >
                  <MessageCircle className="h-4 w-4" />
                  Kirim Pengingat WhatsApp
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* WhatsApp Message Preview Modal */}
      <Modal
        open={Boolean(previewTenant)}
        title={
          previewTenant
            ? `Siapkan Pengingat WhatsApp · ${previewTenant.name}`
            : ''
        }
        subtitle="Tinjau atau ubah isi pesan sebelum membuka WhatsApp."
        onClose={() => setPreviewTenant(null)}
      >
        {previewTenant && (
          <div className="space-y-4">
            <div>
              <label
                htmlFor="wa-message-draft"
                className="block text-xs font-medium text-[#1E293B] mb-1.5"
              >
                Isi Pesan WhatsApp
              </label>
              <textarea
                id="wa-message-draft"
                rows={5}
                value={messageDraft}
                onChange={(e) => setMessageDraft(e.target.value)}
                className="w-full rounded-lg border border-slate-200 p-3 text-sm text-[#1E293B] leading-relaxed"
              />
            </div>

            <p className="text-xs text-[#475569]">
              Nomor tujuan: <span className="font-mono">{previewTenant.phone}</span> · Pesan belum terkirim sebelum Anda menekan tombol kirim di WhatsApp.
            </p>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <button
                type="button"
                onClick={handleCopyMessage}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-[#1E293B] hover:bg-slate-50"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-700" />
                    Teks Disalin
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Salin Teks Pesan
                  </>
                )}
              </button>

              <a
                href={buildWhatsAppUrl(previewTenant.phone, messageDraft)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-lg border border-[#EC9EC0] bg-[#F8C8DC] px-4 py-2 text-sm font-semibold text-[#3B1D2A] hover:bg-[#F3B3CE] transition-colors"
              >
                <ExternalLink className="h-4 w-4" />
                Buka WhatsApp Sekarang
              </a>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
