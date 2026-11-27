import React from 'react';
import type {
  BranchComparisonItem,
  BranchOccupancyPoint,
  MonthlySeriesPoint,
} from '../utils/kostLogic';
import { formatRupiah } from '../utils/kostLogic';

function niceMax(val: number): number {
  if (val <= 0) return 1000000;
  const magnitude = Math.pow(10, Math.floor(Math.log10(val)));
  const normalized = val / magnitude;
  const step = normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
  return step * magnitude;
}

export const MonthlyIncomeExpenseChart: React.FC<{
  data: MonthlySeriesPoint[];
}> = ({ data }) => {
  const maxVal = niceMax(
    Math.max(...data.flatMap((d) => [d.income, d.expense]), 1000000)
  );
  const chartHeight = 190;
  const chartWidth = 560;
  const padLeft = 72;
  const padRight = 16;
  const padTop = 14;
  const padBottom = 32;
  const plotW = chartWidth - padLeft - padRight;
  const plotH = chartHeight - padTop - padBottom;
  const groupW = data.length > 0 ? plotW / data.length : plotW;
  const barW = Math.min(22, Math.max(10, groupW * 0.28));

  const ticks = [0, 0.5, 1];

  return (
    <div className="w-full">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-[#1E293B]">
            Grafik Pemasukan &amp; Pengeluaran Bulanan
          </h3>
          <p className="text-xs text-[#475569]">
            Perbandingan 6 bulan terakhir (dihitung dari transaksi tersimpan)
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs text-[#475569]">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-3 w-3 rounded-sm bg-[#BDE0FE] border border-[#7CC0FA]" />
            Pemasukan
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-3 w-3 rounded-sm bg-[#F8C8DC] border border-[#EC9EC0]" />
            Pengeluaran
          </span>
        </div>
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${chartWidth} ${chartHeight}`}
          className="w-full h-52 min-w-[420px]"
          role="img"
          aria-label="Grafik Pemasukan dan Pengeluaran Bulanan"
        >
          {ticks.map((t) => {
            const y = padTop + plotH - t * plotH;
            const labelVal = Math.round(maxVal * t);
            return (
              <g key={t}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={chartWidth - padRight}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeDasharray={t === 0 ? undefined : '3 3'}
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  fontSize="10"
                  fill="#64748B"
                  className="font-mono"
                >
                  {labelVal === 0
                    ? '0'
                    : `${(labelVal / 1000000).toFixed(labelVal % 1000000 === 0 ? 0 : 1)}jt`}
                </text>
              </g>
            );
          })}

          {data.map((d, idx) => {
            const cx = padLeft + idx * groupW + groupW / 2;
            const incH = (d.income / maxVal) * plotH;
            const expH = (d.expense / maxVal) * plotH;
            const incY = padTop + plotH - incH;
            const expY = padTop + plotH - expH;

            return (
              <g key={d.period}>
                <rect
                  x={cx - barW - 2}
                  y={incY}
                  width={barW}
                  height={Math.max(2, incH)}
                  rx={4}
                  fill="#BDE0FE"
                  stroke="#86C5FC"
                >
                  <title>{`${d.label}: Pemasukan ${formatRupiah(d.income)}`}</title>
                </rect>
                <rect
                  x={cx + 2}
                  y={expY}
                  width={barW}
                  height={Math.max(2, expH)}
                  rx={4}
                  fill="#F8C8DC"
                  stroke="#EC9EC0"
                >
                  <title>{`${d.label}: Pengeluaran ${formatRupiah(d.expense)}`}</title>
                </rect>
                <text
                  x={cx}
                  y={chartHeight - 10}
                  textAnchor="middle"
                  fontSize="11"
                  fill="#475569"
                  fontWeight="500"
                >
                  {d.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};

export const BranchOccupancyChart: React.FC<{
  data: BranchOccupancyPoint[];
}> = ({ data }) => {
  return (
    <div className="w-full space-y-4">
      <div>
        <h3 className="text-base font-semibold text-[#1E293B]">
          Tingkat Keterisian Kamar per Cabang
        </h3>
        <p className="text-xs text-[#475569]">
          Perbandingan kamar terisi, kosong, dan perlu perbaikan
        </p>
      </div>

      {data.length === 0 ? (
        <p className="text-sm text-[#475569]">Belum ada data cabang.</p>
      ) : (
        <div className="space-y-3.5">
          {data.map((item) => {
            const total = item.totalRooms || 1;
            const occupiedPct = Math.round((item.occupiedRooms / total) * 100);
            const emptyPct = Math.round((item.emptyRooms / total) * 100);
            const repairPct = Math.max(0, 100 - occupiedPct - emptyPct);

            return (
              <div key={item.branchId} className="space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-[#1E293B]">
                    {item.branchName}
                  </span>
                  <span className="text-xs font-mono tabular-nums text-[#475569]">
                    {item.occupiedRooms}/{item.totalRooms} terisi ({item.occupancyRate}%)
                  </span>
                </div>
                <div
                  className="flex h-3.5 w-full overflow-hidden rounded-md border border-slate-200 bg-slate-50"
                  role="img"
                  aria-label={`${item.branchName}: ${item.occupiedRooms} terisi, ${item.emptyRooms} kosong, ${item.repairRooms} perlu perbaikan`}
                >
                  {item.occupiedRooms > 0 && (
                    <div
                      style={{ width: `${occupiedPct}%` }}
                      className="bg-[#F8C8DC] h-full"
                      title={`Terisi: ${item.occupiedRooms}`}
                    />
                  )}
                  {item.emptyRooms > 0 && (
                    <div
                      style={{ width: `${emptyPct}%` }}
                      className="bg-[#BDE0FE] h-full"
                      title={`Kosong: ${item.emptyRooms}`}
                    />
                  )}
                  {item.repairRooms > 0 && (
                    <div
                      style={{ width: `${repairPct}%` }}
                      className="bg-[#FDE68A] h-full"
                      title={`Perlu Perbaikan: ${item.repairRooms}`}
                    />
                  )}
                </div>
                <div className="flex flex-wrap gap-3 text-[11px] text-[#475569]">
                  <span>Terisi: {item.occupiedRooms}</span>
                  <span>·</span>
                  <span>Kosong: {item.emptyRooms}</span>
                  {item.repairRooms > 0 && (
                    <>
                      <span>·</span>
                      <span>Perbaikan: {item.repairRooms}</span>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-[#475569]">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-sm bg-[#F8C8DC] border border-[#EC9EC0]" />
          Terisi
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-sm bg-[#BDE0FE] border border-[#86C5FC]" />
          Kosong
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-sm bg-[#FDE68A] border border-[#F59E0B]" />
          Perlu Perbaikan
        </span>
      </div>
    </div>
  );
};

export const BranchFinanceComparisonChart: React.FC<{
  data: BranchComparisonItem[];
}> = ({ data }) => {
  const maxVal = niceMax(
    Math.max(...data.flatMap((d) => [d.income, d.expense]), 1000000)
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-[#1E293B]">
            Perbandingan Keuangan Antar Cabang
          </h3>
          <p className="text-xs text-[#475569]">
            Pemasukan vs pengeluaran sesuai periode laporan yang dipilih
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs text-[#475569]">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-3 w-3 rounded-sm bg-[#BDE0FE] border border-[#7CC0FA]" />
            Pemasukan
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-3 w-3 rounded-sm bg-[#F8C8DC] border border-[#EC9EC0]" />
            Pengeluaran
          </span>
        </div>
      </div>

      <div className="space-y-4">
        {data.map((row) => {
          const incPct = Math.min(100, Math.round((row.income / maxVal) * 100));
          const expPct = Math.min(100, Math.round((row.expense / maxVal) * 100));

          return (
            <div key={row.branchId} className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="font-semibold text-[#1E293B]">
                  {row.branchName}
                </span>
                <span className="text-xs font-mono tabular-nums text-[#475569]">
                  Saldo: {formatRupiah(row.balance)}
                </span>
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="w-24 text-xs text-[#475569]">Pemasukan</span>
                  <div className="flex-1 h-4 rounded bg-slate-100 overflow-hidden">
                    <div
                      className="h-full bg-[#BDE0FE] border-r border-[#7CC0FA]"
                      style={{ width: `${incPct}%` }}
                    />
                  </div>
                  <span className="w-28 text-right text-xs font-mono tabular-nums text-[#1E293B]">
                    {formatRupiah(row.income)}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-24 text-xs text-[#475569]">Pengeluaran</span>
                  <div className="flex-1 h-4 rounded bg-slate-100 overflow-hidden">
                    <div
                      className="h-full bg-[#F8C8DC] border-r border-[#EC9EC0]"
                      style={{ width: `${expPct}%` }}
                    />
                  </div>
                  <span className="w-28 text-right text-xs font-mono tabular-nums text-[#1E293B]">
                    {formatRupiah(row.expense)}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
