import { useCallback, useEffect, useState } from 'react';
import type {
  ActivePage,
  AppDataState,
  AppSettings,
  Branch,
  Expense,
  Payment,
  PaymentMethod,
  PaymentRecordStatus,
  PublicUser,
  Room,
  Tenant,
  UserRole,
} from './types/kost';
import { apiRequest, ApiError } from './utils/apiClient';
import { AuthScreen, type OperatorOption } from './components/AuthScreen';
import { BranchesView } from './components/BranchesView';
import { ToastBanner, type ToastMessage } from './components/CommonUI';
import { DashboardView } from './components/DashboardView';
import { ExpensesView } from './components/ExpensesView';
import {
  ExpenseFormModal,
  PaymentFormModal,
  RoomFormModal,
  TenantFormModal,
} from './components/FormModals';
import { PaymentsView } from './components/PaymentsView';
import { RemindersView } from './components/RemindersView';
import { ReportsView } from './components/ReportsView';
import { RoomsView } from './components/RoomsView';
import { SettingsView } from './components/SettingsView';
import { Sidebar } from './components/Sidebar';
import { TenantsView } from './components/TenantsView';
import { TopBar } from './components/TopBar';

interface AuthStatusResponse {
  initialized: boolean;
  hasEnvPasscode: boolean;
  businessName: string;
  operators?: OperatorOption[];
}

const TODAY_ISO = '2026-11-26';

export default function App() {
  const [authStatus, setAuthStatus] = useState<AuthStatusResponse | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<PublicUser | null>(null);
  const [data, setData] = useState<AppDataState | null>(null);
  const [users, setUsers] = useState<PublicUser[]>([]);
  const [loading, setLoading] = useState(true);

  const [activePage, setActivePage] = useState<ActivePage>('dashboard');
  const [selectedBranchId, setSelectedBranchId] = useState<string>('all');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  // Shared Modals State
  const [tenantModalOpen, setTenantModalOpen] = useState(false);
  const [editingTenant, setEditingTenant] = useState<Tenant | null>(null);
  const [prefillTenantRoom, setPrefillTenantRoom] = useState<{
    branchId?: string;
    roomNumber?: string;
  }>({});

  const [roomModalOpen, setRoomModalOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<Room | null>(null);

  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [editingPayment, setEditingPayment] = useState<Payment | null>(null);

  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);

  const notify = useCallback(
    (type: ToastMessage['type'], message: string) => {
      setToast({ id: String(Date.now()), type, message });
    },
    []
  );

  const loadAuthStatus = useCallback(async () => {
    try {
      const status = await apiRequest<AuthStatusResponse>('/api/auth/status');
      setAuthStatus(status);
    } catch {
      setAuthStatus({
        initialized: false,
        hasEnvPasscode: false,
        businessName: 'Kost Hazet',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAuthStatus();
  }, [loadAuthStatus]);

  const refreshState = useCallback(
    async (activeToken: string) => {
      try {
        const res = await apiRequest<{
          data: AppDataState;
          users: PublicUser[];
        }>('/api/state', { token: activeToken });
        setData(res.data);
        setUsers(res.users);
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          setToken(null);
          setCurrentUser(null);
          setData(null);
          notify('error', 'Sesi Anda telah berakhir. Silakan masuk kembali.');
        } else {
          notify(
            'error',
            err instanceof Error ? err.message : 'Gagal memuat data aplikasi.'
          );
        }
      }
    },
    [notify]
  );

  const handleAuthSuccess = async (newToken: string, user: PublicUser) => {
    setToken(newToken);
    setCurrentUser(user);
    setAuthStatus((prev) =>
      prev ? { ...prev, initialized: true } : prev
    );
    await refreshState(newToken);
    setActivePage('dashboard');
    notify('success', `Selamat datang, ${user.name}.`);
  };

  const handleLogout = () => {
    setToken(null);
    setCurrentUser(null);
    setData(null);
    loadAuthStatus();
  };

  const runMutation = async (
    action: () => Promise<void>,
    successMsg: string
  ) => {
    if (!token) return;
    try {
      await action();
      await refreshState(token);
      notify('success', successMsg);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Terjadi kesalahan saat menyimpan.';
      notify('error', msg);
      throw err;
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white text-sm text-[#475569]">
        Memuat sistem Kost Hazet...
      </div>
    );
  }

  if (!token || !currentUser) {
    return (
      <>
        <AuthScreen
          hasEnvPasscode={authStatus?.hasEnvPasscode ?? false}
          businessName={authStatus?.businessName ?? 'Kost Hazet'}
          operators={authStatus?.operators ?? []}
          onSuccess={handleAuthSuccess}
        />
        <ToastBanner toast={toast} onClose={() => setToast(null)} />
      </>
    );
  }

  if (!data) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white text-sm text-[#475569]">
        Menyiapkan dashboard Kost Hazet...
      </div>
    );
  }

  const targetPeriod = data.settings.defaultReportPeriod || '2026-11';

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] text-[#475569]">
      <Sidebar
        businessName={data.settings.businessName}
        activePage={activePage}
        user={currentUser}
        mobileOpen={mobileMenuOpen}
        onSelectPage={setActivePage}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onLogout={handleLogout}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          activePage={activePage}
          branches={data.branches}
          selectedBranchId={selectedBranchId}
          onSelectBranch={setSelectedBranchId}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        <main className="flex-1 p-4 md:p-8 max-w-7xl w-full mx-auto">
          {activePage === 'dashboard' && (
            <DashboardView
              data={data}
              selectedBranchId={selectedBranchId}
              targetPeriod={targetPeriod}
              todayIso={TODAY_ISO}
              onNavigate={setActivePage}
              onQuickAddTenant={() => {
                setEditingTenant(null);
                setPrefillTenantRoom({});
                setTenantModalOpen(true);
              }}
              onQuickAddPayment={() => {
                setEditingPayment(null);
                setPaymentModalOpen(true);
              }}
              onQuickAddExpense={() => {
                setEditingExpense(null);
                setExpenseModalOpen(true);
              }}
              onQuickAddRoom={() => {
                setEditingRoom(null);
                setRoomModalOpen(true);
              }}
            />
          )}

          {activePage === 'cabang' && (
            <BranchesView
              data={data}
              targetPeriod={targetPeriod}
              onCreateBranch={(payload: Omit<Branch, 'id'>) =>
                runMutation(
                  () =>
                    apiRequest('/api/branches', {
                      method: 'POST',
                      token,
                      body: payload,
                    }),
                  'Cabang baru berhasil ditambahkan.'
                )
              }
              onUpdateBranch={(id: string, payload: Omit<Branch, 'id'>) =>
                runMutation(
                  () =>
                    apiRequest(`/api/branches/${id}`, {
                      method: 'PUT',
                      token,
                      body: payload,
                    }),
                  'Informasi cabang berhasil diperbarui.'
                )
              }
              onDeleteBranch={(id: string) =>
                runMutation(
                  () =>
                    apiRequest(`/api/branches/${id}`, {
                      method: 'DELETE',
                      token,
                    }),
                  'Cabang berhasil dihapus.'
                )
              }
            />
          )}

          {activePage === 'penghuni' && (
            <TenantsView
              data={data}
              selectedBranchId={selectedBranchId}
              onAddTenant={() => {
                setEditingTenant(null);
                setPrefillTenantRoom({});
                setTenantModalOpen(true);
              }}
              onEditTenant={(tenant) => {
                setEditingTenant(tenant);
                setPrefillTenantRoom({});
                setTenantModalOpen(true);
              }}
              onDeleteTenant={(id) =>
                runMutation(
                  () =>
                    apiRequest(`/api/tenants/${id}`, {
                      method: 'DELETE',
                      token,
                    }),
                  'Data penghuni berhasil dihapus.'
                )
              }
            />
          )}

          {activePage === 'kamar' && (
            <RoomsView
              data={data}
              selectedBranchId={selectedBranchId}
              onAddRoom={() => {
                setEditingRoom(null);
                setRoomModalOpen(true);
              }}
              onEditRoom={(room) => {
                setEditingRoom(room);
                setRoomModalOpen(true);
              }}
              onDeleteRoom={(id) =>
                runMutation(
                  () =>
                    apiRequest(`/api/rooms/${id}`, {
                      method: 'DELETE',
                      token,
                    }),
                  'Kamar berhasil dihapus.'
                )
              }
              onAssignTenantToRoom={(branchId, roomNumber) => {
                setEditingTenant(null);
                setPrefillTenantRoom({ branchId, roomNumber });
                setTenantModalOpen(true);
              }}
            />
          )}

          {activePage === 'pembayaran' && (
            <PaymentsView
              data={data}
              selectedBranchId={selectedBranchId}
              onAddPayment={() => {
                setEditingPayment(null);
                setPaymentModalOpen(true);
              }}
              onEditPayment={(payment) => {
                setEditingPayment(payment);
                setPaymentModalOpen(true);
              }}
              onDeletePayment={(id) =>
                runMutation(
                  () =>
                    apiRequest(`/api/payments/${id}`, {
                      method: 'DELETE',
                      token,
                    }),
                  'Catatan pembayaran berhasil dihapus.'
                )
              }
            />
          )}

          {activePage === 'pengeluaran' && (
            <ExpensesView
              data={data}
              selectedBranchId={selectedBranchId}
              onAddExpense={() => {
                setEditingExpense(null);
                setExpenseModalOpen(true);
              }}
              onEditExpense={(expense) => {
                setEditingExpense(expense);
                setExpenseModalOpen(true);
              }}
              onDeleteExpense={(id) =>
                runMutation(
                  () =>
                    apiRequest(`/api/expenses/${id}`, {
                      method: 'DELETE',
                      token,
                    }),
                  'Data pengeluaran berhasil dihapus.'
                )
              }
            />
          )}

          {activePage === 'laporan' && (
            <ReportsView
              data={data}
              selectedBranchId={selectedBranchId}
              onSelectBranch={setSelectedBranchId}
            />
          )}

          {activePage === 'pengingat' && (
            <RemindersView
              data={data}
              selectedBranchId={selectedBranchId}
              todayIso={TODAY_ISO}
            />
          )}

          {activePage === 'pengaturan' && (
            <SettingsView
              data={data}
              users={users}
              currentUser={currentUser}
              onSaveSettings={(settings: AppSettings) =>
                runMutation(
                  () =>
                    apiRequest('/api/settings', {
                      method: 'PUT',
                      token,
                      body: settings,
                    }),
                  'Pengaturan aplikasi berhasil disimpan.'
                )
              }
              onCreateUser={(payload: {
                name: string;
                role: UserRole;
              }) =>
                runMutation(
                  () =>
                    apiRequest('/api/users', {
                      method: 'POST',
                      token,
                      body: payload,
                    }),
                  'Pengelola baru berhasil ditambahkan.'
                )
              }
              onDeleteUser={(id: string) =>
                runMutation(
                  () =>
                    apiRequest(`/api/users/${id}`, {
                      method: 'DELETE',
                      token,
                    }),
                  'Pengelola berhasil dihapus.'
                )
              }
              onFetchBackup={() => apiRequest('/api/backup', { token })}
              onRestoreBackup={(payload) =>
                runMutation(
                  () =>
                    apiRequest('/api/restore', {
                      method: 'POST',
                      token,
                      body: payload,
                    }),
                  'Data berhasil dipulihkan dari file cadangan.'
                )
              }
              onResetDemo={() =>
                runMutation(
                  () =>
                    apiRequest('/api/reset-demo', {
                      method: 'POST',
                      token,
                    }),
                  'Data awal berhasil dimuat ulang.'
                )
              }
            />
          )}
        </main>
      </div>

      {/* Shared Form Modals */}
      <TenantFormModal
        open={tenantModalOpen}
        data={data}
        initialBranchId={prefillTenantRoom.branchId ?? selectedBranchId}
        initialRoomNumber={prefillTenantRoom.roomNumber}
        editingTenant={editingTenant}
        onClose={() => {
          setTenantModalOpen(false);
          setEditingTenant(null);
        }}
        onSave={(payload, editingId) =>
          runMutation(
            () =>
              apiRequest(
                editingId ? `/api/tenants/${editingId}` : '/api/tenants',
                {
                  method: editingId ? 'PUT' : 'POST',
                  token,
                  body: payload,
                }
              ),
            editingId
              ? 'Data penghuni berhasil diperbarui.'
              : 'Penghuni baru berhasil ditambahkan.'
          )
        }
      />

      <RoomFormModal
        open={roomModalOpen}
        data={data}
        initialBranchId={selectedBranchId}
        editingRoom={editingRoom}
        onClose={() => {
          setRoomModalOpen(false);
          setEditingRoom(null);
        }}
        onSave={(payload, editingId) =>
          runMutation(
            () =>
              apiRequest(
                editingId ? `/api/rooms/${editingId}` : '/api/rooms',
                {
                  method: editingId ? 'PUT' : 'POST',
                  token,
                  body: payload,
                }
              ),
            editingId
              ? 'Data kamar berhasil diperbarui.'
              : 'Kamar baru berhasil ditambahkan.'
          )
        }
      />

      <PaymentFormModal
        open={paymentModalOpen}
        data={data}
        initialBranchId={selectedBranchId}
        editingPayment={editingPayment}
        onClose={() => {
          setPaymentModalOpen(false);
          setEditingPayment(null);
        }}
        onSave={(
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
        ) =>
          runMutation(
            () =>
              apiRequest(
                editingId ? `/api/payments/${editingId}` : '/api/payments',
                {
                  method: editingId ? 'PUT' : 'POST',
                  token,
                  body: payload,
                }
              ),
            editingId
              ? 'Catatan pembayaran berhasil diperbarui.'
              : 'Pembayaran berhasil dicatat dan laporan telah diperbarui.'
          )
        }
      />

      <ExpenseFormModal
        open={expenseModalOpen}
        data={data}
        initialBranchId={selectedBranchId}
        editingExpense={editingExpense}
        onClose={() => {
          setExpenseModalOpen(false);
          setEditingExpense(null);
        }}
        onSave={(payload, editingId) =>
          runMutation(
            () =>
              apiRequest(
                editingId ? `/api/expenses/${editingId}` : '/api/expenses',
                {
                  method: editingId ? 'PUT' : 'POST',
                  token,
                  body: payload,
                }
              ),
            editingId
              ? 'Pengeluaran berhasil diperbarui.'
              : 'Pengeluaran berhasil dicatat ke laporan keuangan.'
          )
        }
      />

      <ToastBanner toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
