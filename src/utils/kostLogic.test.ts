import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWhatsAppReminderMessage,
  calculateBranchOccupancySeries,
  calculateDashboardSummary,
  calculateFinancialReport,
  canAssignTenantToRoom,
  normalizePhoneForWhatsApp,
  validateBackupPayload,
} from './kostLogic';
import type { AppDataState } from '../types/kost';

const sampleData: AppDataState = {
  settings: {
    businessName: 'Kost Hazet',
    defaultReportPeriodType: 'bulanan',
    defaultReportPeriod: '2026-11',
    dueReminderDays: 7,
    leaseEndingWarningDays: 14,
  },
  branches: [
    {
      id: 'minasa-upa',
      name: 'Minasa Upa',
      address: 'Jl. Minasa Upa No. 12',
      phone: '0811000111',
      notes: '',
      isDemo: true,
    },
    {
      id: 'tamalate',
      name: 'Tamalate',
      address: 'Jl. Tamalate No. 28',
      phone: '0811000222',
      notes: '',
      isDemo: true,
    },
  ],
  rooms: [
    {
      id: 'r-mu-01',
      branchId: 'minasa-upa',
      roomNumber: '01',
      monthlyRate: 1200000,
      status: 'Terisi',
      facilityCondition: 'Baik',
      damageNote: '',
      isDemo: true,
    },
    {
      id: 'r-tm-01',
      branchId: 'tamalate',
      roomNumber: '01',
      monthlyRate: 1350000,
      status: 'Kosong',
      facilityCondition: 'Baik',
      damageNote: '',
      isDemo: true,
    },
  ],
  tenants: [
    {
      id: 't-1',
      branchId: 'minasa-upa',
      roomNumber: '01',
      name: 'Rina Demo',
      phone: '081234567890',
      moveInDate: '2026-08-01',
      leaseStartDate: '2026-11-01',
      leaseEndDate: '2026-12-01',
      monthlyRate: 1200000,
      paymentStatus: 'Aktif',
      notes: '',
      isDemo: true,
    },
  ],
  payments: [
    {
      id: 'p-1',
      tenantId: 't-1',
      tenantName: 'Rina Demo',
      branchId: 'minasa-upa',
      roomNumber: '01',
      period: '2026-11',
      paymentDate: '2026-11-02',
      amount: 1200000,
      method: 'Transfer Bank',
      status: 'Sudah Bayar',
      notes: '',
      isDemo: true,
    },
    {
      id: 'p-2',
      tenantId: 't-2',
      tenantName: 'Budi Demo',
      branchId: 'tamalate',
      roomNumber: '02',
      period: '2026-11',
      paymentDate: '2026-11-05',
      amount: 1350000,
      method: 'Tunai',
      status: 'Belum Bayar',
      notes: '',
      isDemo: true,
    },
  ],
  expenses: [
    {
      id: 'e-1',
      date: '2026-11-10',
      branchId: 'minasa-upa',
      category: 'Listrik',
      description: 'Token listrik',
      amount: 350000,
      method: 'Transfer Bank',
      notes: '',
      isDemo: true,
    },
  ],
};

test('same room number across different branches is independent', () => {
  const checkTamalate = canAssignTenantToRoom(
    sampleData.tenants,
    'tamalate',
    '01'
  );
  assert.equal(checkTamalate.allowed, true);

  const checkMinasaUpa = canAssignTenantToRoom(
    sampleData.tenants,
    'minasa-upa',
    '01'
  );
  assert.equal(checkMinasaUpa.allowed, false);
  assert.equal(checkMinasaUpa.conflictingTenant?.id, 't-1');
});

test('editing the same tenant in their current room is allowed', () => {
  const checkEditSelf = canAssignTenantToRoom(
    sampleData.tenants,
    'minasa-upa',
    '01',
    't-1'
  );
  assert.equal(checkEditSelf.allowed, true);
});

test('financial report calculates Saldo = Total Pemasukan - Total Pengeluaran without unpaid entries', () => {
  const report = calculateFinancialReport(
    sampleData,
    'all',
    'bulanan',
    '2026-11'
  );
  assert.equal(report.totalIncome, 1200000);
  assert.equal(report.totalExpense, 350000);
  assert.equal(report.balance, 850000);
  assert.equal(report.ledger.length, 2);
  assert.equal(report.ledger[1]?.runningBalance, 850000);
});

test('dashboard summary filters strictly by selected branch', () => {
  const tamalateSummary = calculateDashboardSummary(
    sampleData,
    'tamalate',
    '2026-11',
    '2026-11-26'
  );
  assert.equal(tamalateSummary.totalRooms, 1);
  assert.equal(tamalateSummary.occupiedRooms, 0);
  assert.equal(tamalateSummary.emptyRooms, 1);
  assert.equal(tamalateSummary.monthlyIncome, 0);
  assert.equal(tamalateSummary.monthlyExpense, 0);
});

test('branch occupancy series computes accurate rates', () => {
  const series = calculateBranchOccupancySeries(sampleData);
  assert.equal(series[0]?.occupancyRate, 100);
  assert.equal(series[1]?.occupancyRate, 0);
});

test('WhatsApp normalization and reminder message format cleanly', () => {
  assert.equal(normalizePhoneForWhatsApp('0812-3456-7890'), '6281234567890');
  const msg = buildWhatsAppReminderMessage({
    tenantName: 'Rina',
    branchName: 'Minasa Upa',
    roomNumber: '01',
    dueDateIso: '2026-12-01',
    amount: 1200000,
  });
  assert.ok(msg.includes('Rp1.200.000'));
  assert.ok(msg.includes('Minasa Upa'));
});

test('backup validation rejects malformed payloads and accepts valid backup', () => {
  assert.equal(validateBackupPayload(null).valid, false);
  assert.equal(
    validateBackupPayload({ version: 1, exportedAt: '2026-11-26', data: sampleData })
      .valid,
    true
  );
});
