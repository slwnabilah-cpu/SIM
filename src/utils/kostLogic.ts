import type {
  AppBackupPayload,
  AppDataState,
  Branch,
  Expense,
  Payment,
  Room,
  Tenant,
} from '../types/kost';

export const EXPENSE_CATEGORIES = [
  'Listrik',
  'Air',
  'Kebersihan',
  'Perbaikan Fasilitas',
  'Perlengkapan Kost',
  'Biaya Operasional Lainnya',
] as const;

export const PAYMENT_METHODS = ['Transfer Bank', 'QRIS', 'Tunai'] as const;

const BULAN_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const BULAN_SINGKAT_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

export function formatRupiah(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const sign = safe < 0 ? '-' : '';
  const absFormatted = Math.abs(safe).toLocaleString('id-ID');
  return `${sign}Rp${absFormatted}`;
}

export function formatTanggal(isoDate: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate || '-';
  const [y, m, d] = isoDate.split('-').map(Number);
  return `${d} ${BULAN_SINGKAT_ID[m - 1] ?? ''} ${y}`;
}

export function formatPeriode(period: string): string {
  if (!period || !/^\d{4}-\d{2}$/.test(period)) return period || '-';
  const [y, m] = period.split('-').map(Number);
  return `${BULAN_ID[m - 1] ?? m} ${y}`;
}

export function getRoomCompositeKey(branchId: string, roomNumber: string): string {
  return `${branchId}::${roomNumber.trim().toLowerCase()}`;
}

export function isTenantOccupyingRoom(tenant: Tenant): boolean {
  return tenant.paymentStatus !== 'Masa Sewa Berakhir';
}

export function canAssignTenantToRoom(
  tenants: Tenant[],
  branchId: string,
  roomNumber: string,
  excludeTenantId?: string
): { allowed: boolean; conflictingTenant?: Tenant; reason?: string } {
  const targetKey = getRoomCompositeKey(branchId, roomNumber);
  const conflict = tenants.find(
    (t) =>
      t.id !== excludeTenantId &&
      isTenantOccupyingRoom(t) &&
      getRoomCompositeKey(t.branchId, t.roomNumber) === targetKey
  );

  if (conflict) {
    return {
      allowed: false,
      conflictingTenant: conflict,
      reason: `Kamar ${roomNumber} pada cabang ini masih ditempati oleh ${conflict.name}. Satu kamar tidak dapat ditempati dua penghuni aktif secara bersamaan.`,
    };
  }

  return { allowed: true };
}

export function daysBetweenIso(fromIso: string, toIso: string): number {
  const fromMs = Date.parse(`${fromIso}T00:00:00Z`);
  const toMs = Date.parse(`${toIso}T00:00:00Z`);
  if (Number.isNaN(fromMs) || Number.isNaN(toMs)) return 0;
  return Math.round((toMs - fromMs) / 86400000);
}

export function normalizePhoneForWhatsApp(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) {
    return `62${digits.slice(1)}`;
  }
  if (digits.startsWith('62')) {
    return digits;
  }
  return `62${digits}`;
}

export function buildWhatsAppReminderMessage(params: {
  tenantName: string;
  branchName: string;
  roomNumber: string;
  dueDateIso: string;
  amount: number;
  businessName?: string;
}): string {
  const tanggal = formatTanggal(params.dueDateIso);
  const tarif = Math.round(params.amount).toLocaleString('id-ID');
  const brand = params.businessName || 'Kost Hazet';
  return `Halo, Kak ${params.tenantName}. Kami dari ${brand} (Cabang ${params.branchName}, Kamar ${params.roomNumber}) ingin mengingatkan bahwa pembayaran kost untuk periode ini akan jatuh tempo pada ${tanggal}. Jumlah pembayaran sebesar Rp${tarif}. Jika sudah melakukan pembayaran, pesan ini bisa diabaikan ya. Terima kasih.`;
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const normalized = normalizePhoneForWhatsApp(phone);
  if (!normalized) return '#';
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

export interface DashboardSummary {
  totalRooms: number;
  occupiedRooms: number;
  emptyRooms: number;
  repairRooms: number;
  activeTenants: number;
  monthlyIncome: number;
  monthlyExpense: number;
  unpaidTenantsCount: number;
  dueSoonCount: number;
}

export function filterByBranch<T extends { branchId: string }>(
  items: T[],
  selectedBranchId: string
): T[] {
  if (!selectedBranchId || selectedBranchId === 'all') return items;
  return items.filter((item) => item.branchId === selectedBranchId);
}

export function calculateDashboardSummary(
  data: AppDataState,
  selectedBranchId: string,
  targetPeriod: string,
  todayIso: string,
  dueWarningDays = 7
): DashboardSummary {
  const rooms = filterByBranch(data.rooms, selectedBranchId);
  const tenants = filterByBranch(data.tenants, selectedBranchId);
  const payments = filterByBranch(data.payments, selectedBranchId);
  const expenses = filterByBranch(data.expenses, selectedBranchId);

  const occupiedRooms = rooms.filter((r) => r.status === 'Terisi').length;
  const emptyRooms = rooms.filter((r) => r.status === 'Kosong').length;
  const repairRooms = rooms.filter((r) => r.status === 'Perlu Perbaikan').length;

  const activeTenants = tenants.filter(isTenantOccupyingRoom).length;

  const monthlyIncome = payments
    .filter((p) => p.status === 'Sudah Bayar' && p.period === targetPeriod)
    .reduce((sum, p) => sum + p.amount, 0);

  const monthlyExpense = expenses
    .filter((e) => e.date.startsWith(targetPeriod))
    .reduce((sum, e) => sum + e.amount, 0);

  const unpaidTenantsCount = tenants.filter(
    (t) => t.paymentStatus === 'Belum Bayar' || t.paymentStatus === 'Jatuh Tempo'
  ).length;

  const dueSoonCount = tenants.filter((t) => {
    if (t.paymentStatus === 'Jatuh Tempo' || t.paymentStatus === 'Belum Bayar') {
      return true;
    }
    if (t.paymentStatus === 'Aktif') {
      const diff = daysBetweenIso(todayIso, t.leaseEndDate);
      return diff >= 0 && diff <= dueWarningDays;
    }
    return false;
  }).length;

  return {
    totalRooms: rooms.length,
    occupiedRooms,
    emptyRooms,
    repairRooms,
    activeTenants,
    monthlyIncome,
    monthlyExpense,
    unpaidTenantsCount,
    dueSoonCount,
  };
}

export interface MonthlySeriesPoint {
  period: string;
  label: string;
  income: number;
  expense: number;
}

export function shiftMonthPeriod(period: string, deltaMonths: number): string {
  const [y, m] = period.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1 + deltaMonths, 1));
  const ny = date.getUTCFullYear();
  const nm = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${ny}-${nm}`;
}

export function calculateMonthlySeries(
  data: AppDataState,
  selectedBranchId: string,
  anchorPeriod: string,
  monthsCount = 6
): MonthlySeriesPoint[] {
  const payments = filterByBranch(data.payments, selectedBranchId);
  const expenses = filterByBranch(data.expenses, selectedBranchId);
  const result: MonthlySeriesPoint[] = [];

  for (let i = monthsCount - 1; i >= 0; i--) {
    const period = shiftMonthPeriod(anchorPeriod, -i);
    const [, monthStr] = period.split('-');
    const monthIndex = Number(monthStr) - 1;
    const label = `${BULAN_SINGKAT_ID[monthIndex] ?? monthStr}`;

    const income = payments
      .filter((p) => p.status === 'Sudah Bayar' && p.period === period)
      .reduce((sum, p) => sum + p.amount, 0);

    const expense = expenses
      .filter((e) => e.date.startsWith(period))
      .reduce((sum, e) => sum + e.amount, 0);

    result.push({ period, label, income, expense });
  }

  return result;
}

export interface BranchOccupancyPoint {
  branchId: string;
  branchName: string;
  totalRooms: number;
  occupiedRooms: number;
  emptyRooms: number;
  repairRooms: number;
  occupancyRate: number;
}

export function calculateBranchOccupancySeries(
  data: AppDataState
): BranchOccupancyPoint[] {
  return data.branches.map((branch) => {
    const branchRooms = data.rooms.filter((r) => r.branchId === branch.id);
    const totalRooms = branchRooms.length;
    const occupiedRooms = branchRooms.filter((r) => r.status === 'Terisi').length;
    const emptyRooms = branchRooms.filter((r) => r.status === 'Kosong').length;
    const repairRooms = branchRooms.filter(
      (r) => r.status === 'Perlu Perbaikan'
    ).length;
    const occupancyRate =
      totalRooms > 0 ? Math.round((occupiedRooms / totalRooms) * 100) : 0;

    return {
      branchId: branch.id,
      branchName: branch.name,
      totalRooms,
      occupiedRooms,
      emptyRooms,
      repairRooms,
      occupancyRate,
    };
  });
}

export interface BranchCardSummary {
  branch: Branch;
  totalRooms: number;
  occupiedRooms: number;
  emptyRooms: number;
  repairRooms: number;
  totalTenants: number;
  monthlyIncome: number;
  monthlyExpense: number;
}

export function calculateBranchSummaries(
  data: AppDataState,
  targetPeriod: string
): BranchCardSummary[] {
  return data.branches.map((branch) => {
    const rooms = data.rooms.filter((r) => r.branchId === branch.id);
    const tenants = data.tenants.filter(
      (t) => t.branchId === branch.id && isTenantOccupyingRoom(t)
    );
    const monthlyIncome = data.payments
      .filter(
        (p) =>
          p.branchId === branch.id &&
          p.status === 'Sudah Bayar' &&
          p.period === targetPeriod
      )
      .reduce((sum, p) => sum + p.amount, 0);
    const monthlyExpense = data.expenses
      .filter(
        (e) => e.branchId === branch.id && e.date.startsWith(targetPeriod)
      )
      .reduce((sum, e) => sum + e.amount, 0);

    return {
      branch,
      totalRooms: rooms.length,
      occupiedRooms: rooms.filter((r) => r.status === 'Terisi').length,
      emptyRooms: rooms.filter((r) => r.status === 'Kosong').length,
      repairRooms: rooms.filter((r) => r.status === 'Perlu Perbaikan').length,
      totalTenants: tenants.length,
      monthlyIncome,
      monthlyExpense,
    };
  });
}

export interface AttentionBuckets {
  unpaidTenants: Tenant[];
  dueSoonTenants: Tenant[];
  leaseEndingTenants: Tenant[];
  repairRooms: Room[];
}

export function getAttentionItems(
  data: AppDataState,
  selectedBranchId: string,
  todayIso: string,
  dueWarningDays = 7,
  leaseEndingDays = 14
): AttentionBuckets {
  const tenants = filterByBranch(data.tenants, selectedBranchId);
  const rooms = filterByBranch(data.rooms, selectedBranchId);

  const unpaidTenants = tenants.filter(
    (t) => t.paymentStatus === 'Belum Bayar' || t.paymentStatus === 'Jatuh Tempo'
  );

  const dueSoonTenants = tenants.filter((t) => {
    if (t.paymentStatus === 'Jatuh Tempo') return true;
    if (t.paymentStatus !== 'Aktif') return false;
    const diff = daysBetweenIso(todayIso, t.leaseEndDate);
    return diff >= 0 && diff <= dueWarningDays;
  });

  const leaseEndingTenants = tenants.filter((t) => {
    if (t.paymentStatus === 'Masa Sewa Berakhir') return true;
    const diff = daysBetweenIso(todayIso, t.leaseEndDate);
    return diff <= leaseEndingDays;
  });

  const repairRooms = rooms.filter((r) => r.status === 'Perlu Perbaikan');

  return {
    unpaidTenants,
    dueSoonTenants,
    leaseEndingTenants,
    repairRooms,
  };
}

export interface LedgerEntry {
  id: string;
  date: string;
  branchId: string;
  branchName: string;
  description: string;
  income: number;
  expense: number;
  runningBalance: number;
  isDemo?: boolean;
}

export interface BranchComparisonItem {
  branchId: string;
  branchName: string;
  income: number;
  expense: number;
  balance: number;
}

export interface FinancialReport {
  totalIncome: number;
  totalExpense: number;
  balance: number;
  paidCount: number;
  expenseCount: number;
  expenseByCategory: Array<{ category: string; amount: number }>;
  branchComparison: BranchComparisonItem[];
  ledger: LedgerEntry[];
}

export function calculateFinancialReport(
  data: AppDataState,
  selectedBranchId: string,
  periodType: 'bulanan' | 'tahunan',
  targetPeriod: string // YYYY-MM for bulanan, YYYY for tahunan
): FinancialReport {
  const prefix =
    periodType === 'tahunan' ? targetPeriod.slice(0, 4) : targetPeriod.slice(0, 7);

  const branchNameMap = new Map(data.branches.map((b) => [b.id, b.name]));

  // Deduplicate by unique transaction ID to guarantee no double-counting
  const seenPaymentIds = new Set<string>();
  const paidPayments: Payment[] = [];
  for (const p of filterByBranch(data.payments, selectedBranchId)) {
    if (seenPaymentIds.has(p.id)) continue;
    seenPaymentIds.add(p.id);
    if (p.status === 'Sudah Bayar' && p.period.startsWith(prefix)) {
      paidPayments.push(p);
    }
  }

  const seenExpenseIds = new Set<string>();
  const matchedExpenses: Expense[] = [];
  for (const e of filterByBranch(data.expenses, selectedBranchId)) {
    if (seenExpenseIds.has(e.id)) continue;
    seenExpenseIds.add(e.id);
    if (e.date.startsWith(prefix)) {
      matchedExpenses.push(e);
    }
  }

  const totalIncome = paidPayments.reduce((sum, p) => sum + p.amount, 0);
  const totalExpense = matchedExpenses.reduce((sum, e) => sum + e.amount, 0);
  const balance = totalIncome - totalExpense;

  const categoryTotals = new Map<string, number>();
  for (const e of matchedExpenses) {
    categoryTotals.set(
      e.category,
      (categoryTotals.get(e.category) ?? 0) + e.amount
    );
  }
  const expenseByCategory = Array.from(categoryTotals.entries())
    .map(([category, amount]) => ({ category, amount }))
    .sort((a, b) => b.amount - a.amount);

  const branchComparison: BranchComparisonItem[] = data.branches.map((b) => {
    const bInc = data.payments
      .filter(
        (p) =>
          p.branchId === b.id &&
          p.status === 'Sudah Bayar' &&
          p.period.startsWith(prefix)
      )
      .reduce((s, p) => s + p.amount, 0);
    const bExp = data.expenses
      .filter((e) => e.branchId === b.id && e.date.startsWith(prefix))
      .reduce((s, e) => s + e.amount, 0);
    return {
      branchId: b.id,
      branchName: b.name,
      income: bInc,
      expense: bExp,
      balance: bInc - bExp,
    };
  });

  const rawEntries: Array<Omit<LedgerEntry, 'runningBalance'>> = [
    ...paidPayments.map((p) => ({
      id: `pay-${p.id}`,
      date: p.paymentDate,
      branchId: p.branchId,
      branchName: branchNameMap.get(p.branchId) ?? p.branchId,
      description: `Sewa Kamar ${p.roomNumber} · ${p.tenantName} (${formatPeriode(p.period)})`,
      income: p.amount,
      expense: 0,
      isDemo: p.isDemo,
    })),
    ...matchedExpenses.map((e) => ({
      id: `exp-${e.id}`,
      date: e.date,
      branchId: e.branchId,
      branchName: branchNameMap.get(e.branchId) ?? e.branchId,
      description: `${e.category} · ${e.description}`,
      income: 0,
      expense: e.amount,
      isDemo: e.isDemo,
    })),
  ].sort((a, b) => a.date.localeCompare(b.date));

  let runningBalance = 0;
  const ledger: LedgerEntry[] = rawEntries.map((entry) => {
    runningBalance += entry.income - entry.expense;
    return { ...entry, runningBalance };
  });

  return {
    totalIncome,
    totalExpense,
    balance,
    paidCount: paidPayments.length,
    expenseCount: matchedExpenses.length,
    expenseByCategory,
    branchComparison,
    ledger,
  };
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportPaymentsCsv(
  payments: Payment[],
  branches: Branch[]
): string {
  const branchMap = new Map(branches.map((b) => [b.id, b.name]));
  const headers = [
    'Penghuni',
    'Cabang',
    'Nomor Kamar',
    'Periode',
    'Tanggal Bayar',
    'Jumlah (Rp)',
    'Metode',
    'Status',
    'Catatan',
  ];
  const rows = payments.map((p) => [
    p.tenantName,
    branchMap.get(p.branchId) ?? p.branchId,
    p.roomNumber,
    p.period,
    p.paymentDate,
    p.amount,
    p.method,
    p.status,
    p.notes,
  ]);
  return [headers, ...rows]
    .map((r) => r.map(escapeCsvCell).join(','))
    .join('\n');
}

export function exportFinancialLedgerCsv(ledger: LedgerEntry[]): string {
  const headers = [
    'Tanggal',
    'Cabang',
    'Keterangan',
    'Pemasukan (Rp)',
    'Pengeluaran (Rp)',
    'Saldo (Rp)',
  ];
  const rows = ledger.map((l) => [
    l.date,
    l.branchName,
    l.description,
    l.income,
    l.expense,
    l.runningBalance,
  ]);
  return [headers, ...rows]
    .map((r) => r.map(escapeCsvCell).join(','))
    .join('\n');
}

export function validateBackupPayload(payload: unknown): {
  valid: boolean;
  error?: string;
  data?: AppBackupPayload;
} {
  if (!payload || typeof payload !== 'object') {
    return { valid: false, error: 'Format file cadangan tidak valid.' };
  }
  const obj = payload as Record<string, unknown>;
  const candidate = (obj.data ?? obj) as Record<string, unknown>;

  if (
    !candidate ||
    !candidate.settings ||
    !Array.isArray(candidate.branches) ||
    !Array.isArray(candidate.rooms) ||
    !Array.isArray(candidate.tenants) ||
    !Array.isArray(candidate.payments) ||
    !Array.isArray(candidate.expenses)
  ) {
    return {
      valid: false,
      error:
        'Struktur cadangan tidak lengkap. Pastikan file berasal dari fitur pencadangan Kost Hazet.',
    };
  }

  return {
    valid: true,
    data: {
      version: typeof obj.version === 'number' ? obj.version : 1,
      exportedAt:
        typeof obj.exportedAt === 'string'
          ? obj.exportedAt
          : new Date().toISOString(),
      data: candidate as unknown as AppDataState,
    },
  };
}
