import React, { useState } from 'react';
import { ArrowRight, Building2, Lock, ShieldCheck, UserCheck } from 'lucide-react';
import type { PublicUser, UserRole } from '../types/kost';
import { apiRequest, ApiError } from '../utils/apiClient';

export interface OperatorOption {
  id: string;
  name: string;
  role: UserRole;
}

interface AuthScreenProps {
  hasEnvPasscode: boolean;
  businessName: string;
  operators: OperatorOption[];
  onSuccess: (token: string, user: PublicUser) => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  hasEnvPasscode,
  businessName,
  operators,
  onSuccess,
}) => {
  const [selectedUserId, setSelectedUserId] = useState<string>(
    operators[0]?.id ?? ''
  );
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleEnter = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (hasEnvPasscode && !password) {
      setError('Masukkan kode akses terlebih dahulu.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiRequest<{ token: string; user: PublicUser }>(
        '/api/auth/enter',
        {
          method: 'POST',
          body: {
            userId: selectedUserId || operators[0]?.id || undefined,
            password: hasEnvPasscode ? password : undefined,
          },
        }
      );
      onSuccess(res.token, res.user);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Gagal membuka dashboard. Silakan coba lagi.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4 md:p-8">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-2 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm items-stretch">
        {/* Left Visual Panel */}
        <div className="bg-[#FFF1F6] p-6 md:p-8 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-[#F8C8DC]/60">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F8C8DC] border border-[#EC9EC0] text-[#3B1D2A]">
                <Building2 className="h-5 w-5" />
              </div>
              <div>
                <p className="text-lg font-bold text-[#1E293B] leading-tight">
                  {businessName || 'Kost Hazet'}
                </p>
                <p className="text-xs text-[#475569]">
                  Sistem Manajemen Kost 3 Cabang
                </p>
              </div>
            </div>

            <div className="overflow-hidden rounded-xl border border-[#F8C8DC] bg-white">
              <img
                src="/assets/aistudio/WhatsApp_Image_2026-11-27_at_16.04.15_a12c16ec.jpeg"
                alt="Foto bangunan Kost Hazet"
                className="w-full aspect-video object-cover object-center"
              />
            </div>
          </div>

          <div className="mt-6 space-y-2 text-sm text-[#475569]">
            <p className="font-semibold text-[#1E293B]">
              Satu tempat untuk memantau seluruh cabang:
            </p>
            <p>Minasa Upa · Tamalate · Aroepala</p>
            <p className="text-xs leading-relaxed">
              Pantau kamar kosong, tagihan penghuni, pemasukan sewa, dan pengeluaran operasional secara langsung tanpa catatan terpisah.
            </p>
          </div>
        </div>

        {/* Right Entry Panel */}
        <div className="p-6 md:p-10 flex flex-col justify-center bg-white">
          <div className="mb-6">
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1E3A5F] bg-[#F0F8FF] border border-[#BDE0FE] rounded-md px-2.5 py-1 mb-3">
              <ShieldCheck className="w-3.5 h-3.5" />
              {hasEnvPasscode ? 'Akses Terlindungi' : 'Akses Langsung Pengelola'}
            </div>
            <h1 className="text-2xl font-bold text-[#1E293B]">
              Selamat Datang di {businessName || 'Kost Hazet'}
            </h1>
            <p className="mt-1.5 text-sm text-[#475569]">
              {hasEnvPasscode
                ? 'Masukkan kode akses untuk membuka dashboard Kost Hazet.'
                : 'Langsung masuk ke sistem untuk mengelola cabang Minasa Upa, Tamalate, dan Aroepala tanpa perlu email atau kata sandi.'}
            </p>
          </div>

          <form onSubmit={handleEnter} className="space-y-4">
            {!hasEnvPasscode && operators.length > 1 && (
              <div>
                <label
                  htmlFor="operator-select"
                  className="block text-sm font-medium text-[#1E293B] mb-1.5"
                >
                  Masuk Sebagai
                </label>
                <div className="relative">
                  <UserCheck className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <select
                    id="operator-select"
                    value={selectedUserId || operators[0]?.id || ''}
                    onChange={(e) => setSelectedUserId(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 py-2.5 text-sm text-[#1E293B] focus:outline-none focus:border-[#7CC0FA] focus:ring-2 focus:ring-[#BDE0FE]/60"
                  >
                    {operators.map((op) => (
                      <option key={op.id} value={op.id}>
                        {op.name} ({op.role})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {hasEnvPasscode && (
              <div>
                <label
                  htmlFor="auth-password"
                  className="block text-sm font-medium text-[#1E293B] mb-1.5"
                >
                  Kode Akses Pemilik
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan kode akses"
                    className="w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 py-2.5 text-sm text-[#1E293B] focus:outline-none focus:border-[#7CC0FA] focus:ring-2 focus:ring-[#BDE0FE]/60"
                  />
                </div>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="rounded-lg border border-[#F0A4C4] bg-[#FFF1F6] px-3.5 py-2.5 text-sm text-[#881337]"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-[#EC9EC0] bg-[#F8C8DC] px-4 py-3 text-sm font-semibold text-[#3B1D2A] hover:bg-[#F3B3CE] transition-colors disabled:opacity-60"
            >
              <span>
                {submitting ? 'Membuka Dashboard...' : 'Masuk ke Dashboard'}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
