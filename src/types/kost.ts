export type BranchId = string;

export type RoomStatus = 'Terisi' | 'Kosong' | 'Perlu Perbaikan';

export type TenantPaymentStatus =
  | 'Aktif'
  | 'Belum Bayar'
  | 'Jatuh Tempo'
  | 'Masa Sewa Berakhir';

export type PaymentMethod = 'Transfer Bank' | 'QRIS' | 'Tunai';

export type PaymentRecordStatus = 'Belum Bayar' | 'Sudah Bayar' | 'Jatuh Tempo';

export type ExpenseCategory =
  | 'Listrik'
  | 'Air'
  | 'Kebersihan'
  | 'Perbaikan Fasilitas'
  | 'Perlengkapan Kost'
  | 'Biaya Operasional Lainnya';

export type UserRole = 'Pemilik' | 'Pengelola Keluarga';

export interface Branch {
  id: BranchId;
  name: string;
  address: string;
  phone: string;
  notes: string;
  isDemo?: boolean;
}

export interface Room {
  id: string;
  branchId: BranchId;
  roomNumber: string;
  monthlyRate: number;
  status: RoomStatus;
  facilityCondition: string;
  damageNote: string;
  isDemo?: boolean;
}

export interface Tenant {
  id: string;
  branchId: BranchId;
  roomNumber: string;
  name: string;
  phone: string;
  moveInDate: string; // YYYY-MM-DD
  leaseStartDate: string; // YYYY-MM-DD
  leaseEndDate: string; // YYYY-MM-DD
  monthlyRate: number;
  paymentStatus: TenantPaymentStatus;
  notes: string;
  isDemo?: boolean;
}

export interface Payment {
  id: string;
  tenantId: string;
  tenantName: string;
  branchId: BranchId;
  roomNumber: string;
  period: string; // YYYY-MM
  paymentDate: string; // YYYY-MM-DD
  amount: number;
  method: PaymentMethod;
  status: PaymentRecordStatus;
  notes: string;
  isDemo?: boolean;
}

export interface Expense {
  id: string;
  date: string; // YYYY-MM-DD
  branchId: BranchId;
  category: ExpenseCategory;
  description: string;
  amount: number;
  method: PaymentMethod;
  notes: string;
  isDemo?: boolean;
}

export interface AppSettings {
  businessName: string;
  defaultReportPeriodType: 'bulanan' | 'tahunan';
  defaultReportPeriod: string; // YYYY-MM
  dueReminderDays: number;
  leaseEndingWarningDays: number;
}

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: string;
}

export interface AppDataState {
  settings: AppSettings;
  branches: Branch[];
  rooms: Room[];
  tenants: Tenant[];
  payments: Payment[];
  expenses: Expense[];
}

export interface AppBackupPayload {
  version: number;
  exportedAt: string;
  data: AppDataState;
}

export type ActivePage =
  | 'dashboard'
  | 'cabang'
  | 'penghuni'
  | 'kamar'
  | 'pembayaran'
  | 'pengeluaran'
  | 'laporan'
  | 'pengingat'
  | 'pengaturan';
