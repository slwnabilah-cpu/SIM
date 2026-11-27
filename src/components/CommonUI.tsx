import React, { useEffect } from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

export const ToastBanner: React.FC<{
  toast: ToastMessage | null;
  onClose: () => void;
}> = ({ toast, onClose }) => {
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(onClose, 4200);
    return () => clearTimeout(timer);
  }, [toast, onClose]);

  if (!toast) return null;

  const styles =
    toast.type === 'success'
      ? 'bg-[#F0F8FF] border-[#8EC5FC] text-[#1E293B]'
      : toast.type === 'error'
        ? 'bg-[#FFF1F6] border-[#F0A4C4] text-[#881337]'
        : 'bg-white border-slate-200 text-[#1E293B]';

  const Icon =
    toast.type === 'success'
      ? CheckCircle2
      : toast.type === 'error'
        ? AlertTriangle
        : Info;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-5 right-5 z-50 flex items-center gap-3 rounded-xl border px-4 py-3 shadow-sm max-w-md ${styles}`}
    >
      <Icon className="w-5 h-5 shrink-0" aria-hidden="true" />
      <span className="text-sm font-medium">{toast.message}</span>
      <button
        type="button"
        onClick={onClose}
        aria-label="Tutup notifikasi"
        className="ml-2 p-1 rounded-lg hover:bg-black/5 transition-colors"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
};

export const Modal: React.FC<{
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidthClass?: string;
}> = ({ open, title, subtitle, onClose, children, maxWidthClass = 'max-w-lg' }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      <div
        className={`w-full ${maxWidthClass} rounded-xl border border-slate-200 bg-white shadow-lg max-h-[90vh] flex flex-col`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-4">
          <div>
            <h2 id="modal-title" className="text-lg font-semibold text-[#1E293B]">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 text-sm text-[#475569]">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="overflow-y-auto px-6 py-5">{children}</div>
      </div>
    </div>
  );
};

export const ConfirmDeleteModal: React.FC<{
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  loading?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}> = ({
  open,
  title,
  description,
  confirmLabel = 'Ya, Hapus',
  loading = false,
  onCancel,
  onConfirm,
}) => {
  return (
    <Modal open={open} title={title} onClose={onCancel} maxWidthClass="max-w-md">
      <div className="space-y-5">
        <div className="rounded-lg border border-[#F0A4C4] bg-[#FFF1F6] p-4 text-sm text-[#6B1D3B]">
          {description}
        </div>
        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-[#475569] hover:bg-slate-50 transition-colors"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className="rounded-lg border border-[#DC2626] bg-[#DC2626] px-4 py-2 text-sm font-medium text-white hover:bg-[#B91C1C] transition-colors disabled:opacity-60"
          >
            {loading ? 'Menghapus...' : confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  );
};

export const StatusLabel: React.FC<{
  status: string;
}> = ({ status }) => {
  let classes = 'bg-slate-100 text-[#475569] border-slate-200';

  if (status === 'Aktif' || status === 'Sudah Bayar' || status === 'Kosong') {
    classes = 'bg-[#F0F8FF] text-[#1E3A5F] border-[#BDE0FE]';
  } else if (status === 'Terisi') {
    classes = 'bg-[#FFF1F6] text-[#5B213B] border-[#F8C8DC]';
  } else if (status === 'Jatuh Tempo' || status === 'Perlu Perbaikan') {
    classes = 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]';
  } else if (status === 'Belum Bayar' || status === 'Masa Sewa Berakhir') {
    classes = 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]';
  }

  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${classes}`}
    >
      {status}
    </span>
  );
};

export const DemoMarker: React.FC<{ isDemo?: boolean }> = () => {
  return null;
};
