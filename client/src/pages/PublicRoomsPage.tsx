import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Globe, Users, RefreshCw, PlusCircle } from 'lucide-react';
import { PublicRoomSummary } from '../types';
import { apiFetch } from '../utils/api';
import { formatCurrencyCompact, formatStatusBadge } from '../utils/format';
import { useSocket } from '../context/SocketContext';
import { soundEngine } from '../utils/sound';

export const PublicRoomsPage: React.FC = () => {
  const navigate = useNavigate();
  const { socket } = useSocket();
  const [rooms, setRooms] = useState<PublicRoomSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [joiningId, setJoiningId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadRooms = useCallback(async () => {
    try {
      const res = await apiFetch<{ rooms: PublicRoomSummary[] }>('/api/rooms/public');
      setRooms(res.rooms);
    } catch (err: any) {
      setError(err.message || 'Failed to load public rooms');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRooms();
  }, [loadRooms]);

  useEffect(() => {
    if (!socket) return;
    const onUpdate = () => void loadRooms();
    socket.on('public_rooms:updated', onUpdate);
    return () => {
      socket.off('public_rooms:updated', onUpdate);
    };
  }, [socket, loadRooms]);

  const handleJoin = async (roomId: string) => {
    soundEngine.playClick();
    setError(null);
    setJoiningId(roomId);
    try {
      await apiFetch(`/api/rooms/${roomId}/join`, { method: 'POST' });
      navigate(`/room/${roomId}`);
    } catch (err: any) {
      setError(err.message || 'Unable to join room');
    } finally {
      setJoiningId(null);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.28em] text-amber-400">
            REAL-TIME DIRECTORY
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase text-white flex items-center gap-2.5">
            <Globe className="w-7 h-7 text-amber-400" /> Public Auction Rooms
          </h1>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              void loadRooms();
            }}
            className="px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-semibold text-slate-200 hover:border-amber-400/50 flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              navigate('/create-room');
            }}
            className="px-4 py-2 rounded-xl gold-gradient-btn text-slate-950 font-display text-sm font-extrabold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" /> Create Room
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-500/15 border border-red-500/40 text-red-200 text-sm">
          {error}
        </div>
      )}

      {loading ? (
        <div className="broadcast-panel rounded-2xl p-12 text-center text-slate-400 text-sm">
          Loading live public auction rooms...
        </div>
      ) : rooms.length === 0 ? (
        <div className="broadcast-panel rounded-2xl p-12 text-center">
          <p className="font-display text-2xl font-bold text-white uppercase">
            No Public Rooms Active
          </p>
          <p className="text-sm text-slate-400 mt-1">
            Start a new public auction room to invite players across the lobby.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {rooms.map((room) => {
            const isJoinable =
              (room.status === 'WAITING' || room.status === 'STARTING_SOON') &&
              room.joinedCount < room.maxParticipants;
            return (
              <div
                key={room.id}
                className="broadcast-panel rounded-2xl p-5 flex flex-col justify-between gap-4 border-slate-800 hover:border-amber-400/40 transition"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="font-display text-2xl font-bold text-white uppercase tracking-wide">
                        {room.name}
                      </h2>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Owner: <span className="text-slate-200 font-semibold">{room.ownerName}</span> • {room.seasonName}
                      </p>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-md text-[11px] font-bold uppercase tracking-wider ${
                        room.status === 'LIVE_AUCTION'
                          ? 'bg-red-500/20 text-red-300 border border-red-500/40'
                          : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/40'
                      }`}
                    >
                      {formatStatusBadge(room.status)}
                    </span>
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-lg bg-slate-950/80 border border-slate-800 p-2.5">
                      <p className="text-[10px] uppercase tracking-wider text-slate-400">Players</p>
                      <p className="font-display text-lg font-bold text-white flex items-center justify-center gap-1">
                        <Users className="w-4 h-4 text-amber-400" />
                        {room.joinedCount}/{room.maxParticipants}
                      </p>
                    </div>
                    <div className="rounded-lg bg-slate-950/80 border border-slate-800 p-2.5">
                      <p className="text-[10px] uppercase tracking-wider text-slate-400">Free Teams</p>
                      <p className="font-display text-lg font-bold text-amber-300">
                        {room.availableTeamSlots}
                      </p>
                    </div>
                    <div className="rounded-lg bg-slate-950/80 border border-slate-800 p-2.5">
                      <p className="text-[10px] uppercase tracking-wider text-slate-400">Purse</p>
                      <p className="font-display text-lg font-bold text-emerald-300">
                        {room.isTeamWisePurse ? 'Team-wise' : formatCurrencyCompact(room.purseLakhs)}
                      </p>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!isJoinable || joiningId === room.id}
                  onClick={() => handleJoin(room.id)}
                  className="w-full py-3 rounded-xl gold-gradient-btn text-slate-950 font-display text-base font-extrabold uppercase tracking-wider disabled:opacity-40 cursor-pointer"
                >
                  {joiningId === room.id
                    ? 'Joining Room...'
                    : isJoinable
                    ? 'Join Auction Room'
                    : room.joinedCount >= room.maxParticipants
                    ? 'Room Full'
                    : 'Auction Already Started'}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
