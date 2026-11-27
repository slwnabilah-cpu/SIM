import React, { useState } from 'react';
import { Download } from 'lucide-react';
import type { AppDataState } from '../types/kost';
import { triggerCsvDownload } from '../utils/apiClient';
import {
  calculateFinancialReport,
  exportFinancialLedgerCsv,
  formatPeriode,
  formatRupiah,
  formatTanggal,
} from '../utils/kostLogic';
import { BranchFinanceComparisonChart } from './Charts';

interface ReportsViewProps {
  data: AppDataState;
  selectedBranchId: string;
  onSelectBranch: (branchId: string) => void;
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  data,
  selectedBranchId,
  onSelectBranch,
}) => {
  const [periodType, setPeriodType] = useState<'bulanan' | 'tahunan'>(
    data.settings.defaultReportPeriodType
  );
  const [monthValue, setMonthValue] = useState(
    data.settings.defaultReportPeriod || '2026-11'
  );
  const [yearValue, setYearValue] = useState(
    (data.settings.defaultReportPeriod || '2026-11').slice(0, 4)
  );

  const targetPeriod = periodType === 'tahunan' ? yearValue : monthValue;

  const report = calculateFinancialReport(
    data,
    selectedBranchId,
    periodType,
    targetPeriod
  );

  const branchNameMap = new Map(data.branches.map((b) => [b.id, b.name]));
  const activeScopeName =
    selectedBranchId === 'all'
      ? 'Gabungan Seluruh Cabang'
      : `Cabang ${branchNameMap.get(selectedBranchId) ?? selectedBranchId}`;

  const availableYears = Array.from(
    new Set([
      '2026',
      ...data.payments.map((p) => p.period.slice(0, 4)),
      ...data.expenses.map((e) => e.date.slice(0, 4)),
    ])
  )
    .sort()
    .reverse();

  const handleDownloadCsv = () => {
    const csv = exportFinancialLedgerCsv(report.ledger);
    triggerCsvDownload(
      `laporan-keuangan-${selectedBranchId}-${targetPeriod}.csv`,
      csv
    );
  };

  return (
    <div className="space-y-6">
      {/* Controls Bar */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          {/* Scope Selector */}
          <div className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              onClick={() => onSelectBranch('all')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                selectedBranchId === 'all'
                  ? 'bg-[#F8C8DC] text-[#3B1D2A]'
                  : 'text-[#475569] hover:text-[#1E293B]'
              }`}
            >
              Gabungan
            </button>
            {data.branches.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => onSelectBranch(b.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  selectedBranchId === b.id
                    ? 'bg-[#F8C8DC] text-[#3B1D2A]'
                    : 'text-[#475569] hover:text-[#1E293B]'
                }`}
              >
                {b.name}
              </button>
            ))}
          </div>

          {/* Monthly vs Annual */}
          <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              onClick={() => setPeriodType('bulanan')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                periodType === 'bulanan'
                  ? 'bg-[#BDE0FE] text-[#1E3A5F]'
                  : 'text-[#475569] hover:text-[#1E293B]'
              }`}
            >
              Bulanan
            </button>
            <button
              type="button"
              onClick={() => setPeriodType('tahunan')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                periodType === 'tahunan'
                  ? 'bg-[#BDE0FE] text-[#1E3A5F]'
                  : 'text-[#475569] hover:text-[#1E293B]'
              }`}
            >
              Tahunan
            </button>
          </div>

          {periodType === 'bulanan' ? (
            <input
              type="month"
              aria-label="Pilih bulan laporan"
              value={monthValue}
              onChange={(e) => setMonthValue(e.target.value)}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-[#1E293B]"
            />
          ) : (
            <select
              aria-label="Pilih tahun laporan"
              value={yearValue}
              onChange={(e) => setYearValue(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-[#1E293B]"
            >
              {availableYears.map((yr) => (
                <option key={yr} value={yr}>
                  Tahun {yr}
                </option>
              ))}
            </select>
          )}
        </div>

        <button
          type="button"
          onClick={handleDownloadCsv}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#86C5FC] bg-[#F0F8FF] px-4 py-2 text-sm font-semibold text-[#1E3A5F] hover:bg-[#BDE0FE] transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="h-4 w-4" />
          Unduh Laporan CSV
        </button>
      </div>

      {/* 3 Primary Financial Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div
          data-testid="report-total-income"
          className="rounded-xl border border-[#BDE0FE] bg-[#F0F8FF] p-5"
        >
          <p className="text-xs font-medium text-[#1E3A5F]">
            Total Pemasukan · {activeScopeName}
          </p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#1E293B]">
            {formatRupiah(report.totalIncome)}
          </p>
          <p className="mt-1 text-xs text-[#475569]">
            Dari {report.paidCount} pembayaran berstatus Sudah Bayar
          </p>
        </div>

        <div
          data-testid="report-total-expense"
          className="rounded-xl border border-[#F8C8DC] bg-[#FFF1F6] p-5"
        >
          <p className="text-xs font-medium text-[#5B213B]">
            Total Pengeluaran · {activeScopeName}
          </p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#1E293B]">
            {formatRupiah(report.totalExpense)}
          </p>
          <p className="mt-1 text-xs text-[#475569]">
            Dari {report.expenseCount} transaksi pengeluaran operasional
          </p>
        </div>

        <div
          data-testid="report-balance"
          className="rounded-xl border border-slate-200 bg-white p-5"
        >
          <p className="text-xs font-medium text-[#475569]">
            Saldo (Selisih Pemasukan &amp; Pengeluaran)
          </p>
          <p
            className={`mt-2 text-2xl font-bold font-mono tabular-nums ${
              report.balance >= 0 ? 'text-[#1E293B]' : 'text-[#991B1B]'
            }`}
          >
            {formatRupiah(report.balance)}
          </p>
          <p className="mt-1 text-xs text-[#475569]">
            Rumus: Saldo = Total Pemasukan - Total Pengeluaran
          </p>
        </div>
      </div>

      {/* Comparison Chart + Category Recap */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 rounded-xl border border-slate-200 bg-white p-5">
          <BranchFinanceComparisonChart data={report.branchComparison} />
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div>
            <h3 className="text-base font-semibold text-[#1E293B]">
              Rekap Pengeluaran per Kategori
            </h3>
            <p className="text-xs text-[#475569]">
              Periode{' '}
              {periodType === 'bulanan'
                ? formatPeriode(targetPeriod)
                : `Tahun ${targetPeriod}`}
            </p>
          </div>

          {report.expenseByCategory.length === 0 ? (
            <p className="text-sm text-[#475569]">
              Belum ada pengeluaran pada periode ini.
            </p>
          ) : (
            <div className="space-y-2.5">
              {report.expenseByCategory.map((cat) => (
                <div
                  key={cat.category}
                  className="flex items-center justify-between text-sm border-b border-slate-100 pb-2 last:border-b-0"
                >
                  <span className="text-[#1E293B]">{cat.category}</span>
                  <span className="font-mono tabular-nums font-medium text-[#1E293B]">
                    {formatRupiah(cat.amount)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Ledger Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
        <div className="border-b border-slate-100 px-5 py-3.5 flex items-center justify-between">
          <h3 className="text-base font-semibold text-[#1E293B]">
            Rincian Transaksi Keuangan ({report.ledger.length})
          </h3>
          <span className="text-xs text-[#475569]">
            Diurutkan berdasarkan tanggal transaksi
          </span>
        </div>

        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-[#F0F8FF] text-xs font-semibold text-[#1E3A5F]">
            <tr>
              <th className="px-4 py-3">Tanggal</th>
              <th className="px-4 py-3">Cabang</th>
              <th className="px-4 py-3">Keterangan</th>
              <th className="px-4 py-3 text-right">Pemasukan</th>
              <th className="px-4 py-3 text-right">Pengeluaran</th>
              <th className="px-4 py-3 text-right">Saldo</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {report.ledger.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-[#475569]">
                  Belum ada transaksi pemasukan atau pengeluaran pada periode yang dipilih.
                </td>
              </tr>
            ) : (
              report.ledger.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 text-xs text-[#475569] whitespace-nowrap">
                    {formatTanggal(row.date)}
                  </td>
                  <td className="px-4 py-3 font-medium text-[#1E293B] whitespace-nowrap">
                    {row.branchName}
                  </td>
                  <td className="px-4 py-3 text-[#1E293B]">
                    {row.description}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-[#1E3A5F]">
                    {row.income > 0 ? formatRupiah(row.income) : '—'}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-[#5B213B]">
                    {row.expense > 0 ? formatRupiah(row.expense) : '—'}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-[#1E293B]">
                    {formatRupiah(row.runningBalance)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
