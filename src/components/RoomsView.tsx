import React, { useState } from 'react';
import {
  Edit3,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Wrench,
} from 'lucide-react';
import type { AppDataState, Room } from '../types/kost';
import {
  formatRupiah,
  getRoomCompositeKey,
  isTenantOccupyingRoom,
} from '../utils/kostLogic';
import {
  ConfirmDeleteModal,
  DemoMarker,
  Modal,
  StatusLabel,
} from './CommonUI';

interface RoomsViewProps {
  data: AppDataState;
  selectedBranchId: string;
  onAddRoom: () => void;
  onEditRoom: (room: Room) => void;
  onDeleteRoom: (id: string) => Promise<void>;
  onAssignTenantToRoom: (branchId: string, roomNumber: string) => void;
}

export const RoomsView: React.FC<RoomsViewProps> = ({
  data,
  selectedBranchId,
  onAddRoom,
  onEditRoom,
  onDeleteRoom,
  onAssignTenantToRoom,
}) => {
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRoom, setSelectedRoom] = useState<Room | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Room | null>(null);
  const [deleting, setDeleting] = useState(false);

  const branchNameMap = new Map(data.branches.map((b) => [b.id, b.name]));

  const filteredRooms = data.rooms.filter((r) => {
    if (selectedBranchId !== 'all' && r.branchId !== selectedBranchId) {
      return false;
    }
    if (statusFilter !== 'all' && r.status !== statusFilter) {
      return false;
    }
    if (
      searchQuery.trim() &&
      !r.roomNumber.toLowerCase().includes(searchQuery.trim().toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  const getOccupant = (room: Room) => {
    const key = getRoomCompositeKey(room.branchId, room.roomNumber);
    return data.tenants.find(
      (t) =>
        isTenantOccupyingRoom(t) &&
        getRoomCompositeKey(t.branchId, t.roomNumber) === key
    );
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await onDeleteRoom(deleteTarget.id);
      if (selectedRoom?.id === deleteTarget.id) setSelectedRoom(null);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative w-full sm:w-56">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              aria-label="Cari nomor kamar"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nomor kamar..."
              className="w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 py-2 text-sm text-[#1E293B]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1">
            {(['all', 'Terisi', 'Kosong', 'Perlu Perbaikan'] as const).map(
              (st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    statusFilter === st
                      ? 'bg-[#F8C8DC] text-[#3B1D2A]'
                      : 'text-[#475569] hover:text-[#1E293B]'
                  }`}
                >
                  {st === 'all' ? 'Semua Status' : st}
                </button>
              )
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={onAddRoom}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#EC9EC0] bg-[#F8C8DC] px-4 py-2 text-sm font-semibold text-[#3B1D2A] hover:bg-[#F3B3CE] transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          Tambah Kamar
        </button>
      </div>

      {/* Room Cards Grid */}
      {filteredRooms.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-[#475569]">
          Belum ada kamar yang cocok dengan filter saat ini.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredRooms.map((room) => {
            const occupant = getOccupant(room);
            const branchName = branchNameMap.get(room.branchId) ?? room.branchId;
            const cardColors =
              room.status === 'Terisi'
                ? 'border-[#F8C8DC] bg-[#FFF1F6]/50'
                : room.status === 'Kosong'
                  ? 'border-[#BDE0FE] bg-[#F0F8FF]/60'
                  : 'border-[#FDE68A] bg-[#FFFBEB]/60';

            return (
              <button
                key={room.id}
                type="button"
                onClick={() => setSelectedRoom(room)}
                className={`text-left rounded-xl border p-4 transition-colors hover:shadow-sm ${cardColors} flex flex-col justify-between`}
              >
                <div className="space-y-2.5 w-full">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-medium text-[#475569]">
                        {branchName} <DemoMarker isDemo={room.isDemo} />
                      </p>
                      <h3 className="text-lg font-bold text-[#1E293B]">
                        Kamar {room.roomNumber}
                      </h3>
                    </div>
                    <StatusLabel status={room.status} />
                  </div>

                  <p className="text-sm font-mono tabular-nums font-semibold text-[#1E293B]">
                    {formatRupiah(room.monthlyRate)}
                    <span className="text-xs font-sans font-normal text-[#475569]">
                      {' '}
                      / bulan
                    </span>
                  </p>

                  <div className="pt-2 border-t border-slate-200/70 text-xs space-y-1">
                    <p className="text-[#1E293B]">
                      <span className="text-[#64748B]">Penghuni:</span>{' '}
                      {occupant ? occupant.name : 'Kosong'}
                    </p>
                    <p className="text-[#475569] line-clamp-2">
                      {room.facilityCondition}
                    </p>
                    {room.damageNote && (
                      <p className="text-[#92400E] font-medium flex items-start gap-1">
                        <Wrench className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                        <span>{room.damageNote}</span>
                      </p>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Room Detail & Actions Modal */}
      <Modal
        open={Boolean(selectedRoom)}
        title={
          selectedRoom
            ? `Kamar ${selectedRoom.roomNumber} · ${
                branchNameMap.get(selectedRoom.branchId) ?? selectedRoom.branchId
              }`
            : ''
        }
        subtitle="Kelola informasi kamar, status, atau catat kerusakan fasilitas."
        onClose={() => setSelectedRoom(null)}
      >
        {selectedRoom &&
          (() => {
            const occupant = getOccupant(selectedRoom);
            return (
              <div className="space-y-5">
                <div className="grid grid-cols-2 gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-sm">
                  <div>
                    <p className="text-xs text-[#475569]">Cabang</p>
                    <p className="font-semibold text-[#1E293B]">
                      {branchNameMap.get(selectedRoom.branchId)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#475569]">Status Kamar</p>
                    <div className="mt-0.5">
                      <StatusLabel status={selectedRoom.status} />
                    </div>
                  </div>
                  <div>
                    <p className="text-xs text-[#475569]">Tarif Sewa</p>
                    <p className="font-mono tabular-nums font-semibold text-[#1E293B]">
                      {formatRupiah(selectedRoom.monthlyRate)} / bulan
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#475569]">Penghuni Saat Ini</p>
                    <p className="font-medium text-[#1E293B]">
                      {occupant ? occupant.name : 'Tidak ada penghuni'}
                    </p>
                  </div>
                  <div className="col-span-2">
                    <p className="text-xs text-[#475569]">Kondisi Fasilitas</p>
                    <p className="text-[#1E293B]">
                      {selectedRoom.facilityCondition}
                    </p>
                  </div>
                  {selectedRoom.damageNote && (
                    <div className="col-span-2 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-3">
                      <p className="text-xs font-semibold text-[#92400E]">
                        Catatan Kerusakan
                      </p>
                      <p className="text-sm text-[#78350F]">
                        {selectedRoom.damageNote}
                      </p>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const r = selectedRoom;
                        setSelectedRoom(null);
                        onEditRoom(r);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#EC9EC0] bg-[#F8C8DC] px-3.5 py-2 text-xs font-semibold text-[#3B1D2A] hover:bg-[#F3B3CE]"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit / Catat Kerusakan
                    </button>

                    {!occupant && (
                      <button
                        type="button"
                        onClick={() => {
                          const bId = selectedRoom.branchId;
                          const rNum = selectedRoom.roomNumber;
                          setSelectedRoom(null);
                          onAssignTenantToRoom(bId, rNum);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#86C5FC] bg-[#BDE0FE] px-3.5 py-2 text-xs font-semibold text-[#1E3A5F] hover:bg-[#A8D5FD]"
                      >
                        <UserPlus className="h-3.5 w-3.5" />
                        Isi Penghuni Baru
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setDeleteTarget(selectedRoom)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#991B1B] hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Hapus Kamar
                  </button>
                </div>
              </div>
            );
          })()}
      </Modal>

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        title={`Hapus Kamar ${deleteTarget?.roomNumber ?? ''}?`}
        description="Pastikan kamar tidak sedang ditempati oleh penghuni aktif sebelum menghapus."
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
};
