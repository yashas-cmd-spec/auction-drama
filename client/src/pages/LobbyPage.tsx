import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  PlusCircle,
  KeyRound,
  Users,
  Globe,
  Clock,
  Trophy,
  Gavel,
  ArrowRight,
  HelpCircle,
} from 'lucide-react';
import { PublicRoomSummary } from '../types';
import { apiFetch } from '../utils/api';
import { formatCurrencyCompact, formatStatusBadge } from '../utils/format';
import { useSocket } from '../context/SocketContext';
import { BrandLogo } from '../components/BrandLogo';
import { soundEngine } from '../utils/sound';

interface MyRoomSummary {
  id: string;
  code: string;
  name: string;
  isPublic: boolean;
  status: string;
  isOwner: boolean;
  myTeam: { code: string; name: string; logoUrl: string } | null;
  joinedCount: number;
  maxParticipants: number;
  seasonName: string;
}

export const LobbyPage: React.FC = () => {
  const navigate = useNavigate();
  const { socket } = useSocket();
  const [publicRooms, setPublicRooms] = useState<PublicRoomSummary[]>([]);
  const [activeUsersCount, setActiveUsersCount] = useState(1);
  const [myRooms, setMyRooms] = useState<MyRoomSummary[]>([]);
  const [joiningId, setJoiningId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchLobbyData = useCallback(async () => {
    try {
      const [pubRes, mineRes] = await Promise.all([
        apiFetch<{ rooms: PublicRoomSummary[]; activeUsersCount: number }>('/api/rooms/public'),
        apiFetch<{ rooms: MyRoomSummary[] }>('/api/rooms/mine'),
      ]);
      setPublicRooms(pubRes.rooms);
      setActiveUsersCount(pubRes.activeUsersCount);
      setMyRooms(mineRes.rooms);
    } catch {
      // ignore transient error
    }
  }, []);

  useEffect(() => {
    void fetchLobbyData();
  }, [fetchLobbyData]);

  useEffect(() => {
    if (!socket) return;
    const onPublicUpdate = () => {
      void fetchLobbyData();
    };
    socket.on('public_rooms:updated', onPublicUpdate);
    return () => {
      socket.off('public_rooms:updated', onPublicUpdate);
    };
  }, [socket, fetchLobbyData]);

  const handleJoinPublic = async (roomId: string) => {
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
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Main Broadcast Hero */}
      <motion.section
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        className="broadcast-panel rounded-2xl p-6 sm:p-10 relative overflow-hidden border-amber-400/35"
      >
        <div className="pointer-events-none absolute -right-12 -top-12 w-72 h-72 rounded-full bg-amber-500/10 blur-3xl" />

        <div className="relative z-10 flex flex-col lg:flex-row items-center justify-between gap-8">
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6 text-center sm:text-left">
            <BrandLogo size="lg" />
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-bold tracking-wider uppercase mb-3">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                {activeUsersCount} Active Player{activeUsersCount === 1 ? '' : 's'} Online
              </div>
              <p className="text-xs font-bold uppercase tracking-[0.3em] text-amber-400">
                YCS PRESENTS – AUCTION DRAMA
              </p>
              <h1 className="mt-1 font-display text-4xl sm:text-5xl font-extrabold uppercase tracking-wide text-white leading-tight">
                BUILD YOUR DREAM <span className="gold-shimmer-text">IPL SQUAD</span>
              </h1>
              <p className="mt-2 text-base text-slate-300 max-w-xl">
                Build your dream IPL squad. Compete with friends. Win the auction.
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-3 w-full lg:w-auto shrink-0">
            <div className="flex flex-col sm:flex-row gap-3">
              <Link
                to="/create-room"
                onClick={() => soundEngine.playClick()}
                className="px-6 py-4 rounded-xl gold-gradient-btn text-slate-950 font-display text-lg font-extrabold uppercase tracking-wider flex items-center justify-center gap-2.5 transition"
              >
                <PlusCircle className="w-5 h-5" />
                CREATE AUCTION ROOM
              </Link>
              <Link
                to="/join-room"
                onClick={() => soundEngine.playClick()}
                className="px-6 py-4 rounded-xl bg-slate-900 border border-amber-400/50 text-amber-300 hover:bg-amber-500/10 font-display text-lg font-extrabold uppercase tracking-wider flex items-center justify-center gap-2.5 transition"
              >
                <KeyRound className="w-5 h-5" />
                JOIN AUCTION ROOM
              </Link>
            </div>
            <Link
              to="/create-room?mode=OFFICIAL_MINI_AUCTION"
              onClick={() => soundEngine.playClick()}
              className="px-5 py-3 rounded-xl bg-gradient-to-r from-red-600/25 via-amber-500/20 to-red-600/25 border border-amber-400/60 hover:border-amber-300 text-amber-200 font-display text-base font-extrabold uppercase tracking-wider flex items-center justify-center gap-2 transition"
            >
              <Gavel className="w-4 h-4 text-amber-400" />
              PLAY OFFICIAL IPL 2027 MINI AUCTION (282 PLAYERS • 39 SETS)
            </Link>
          </div>
        </div>
      </motion.section>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-500/15 border border-red-500/40 text-red-200 text-sm">
          {error}
        </div>
      )}

      {/* Live Public Rooms + Recently Played */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Available Public Rooms */}
        <div className="lg:col-span-8 broadcast-panel rounded-2xl p-6">
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-2.5">
              <Globe className="w-5 h-5 text-amber-400" />
              <h2 className="font-display text-2xl font-bold uppercase tracking-wide text-white">
                AVAILABLE PUBLIC ROOMS
              </h2>
            </div>
            <Link
              to="/public-rooms"
              className="text-xs font-semibold text-amber-400 hover:underline flex items-center gap-1"
            >
              View All <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {publicRooms.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-700 p-8 text-center">
              <Gavel className="w-9 h-9 text-slate-500 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-300">No live public auction rooms right now</p>
              <p className="text-xs text-slate-400 mt-1">
                Create a public room and it will appear here instantaneously for all players.
              </p>
              <Link
                to="/create-room"
                className="inline-flex items-center gap-2 mt-4 px-4 py-2 rounded-lg gold-gradient-btn text-slate-950 text-xs font-bold uppercase tracking-wider"
              >
                <PlusCircle className="w-4 h-4" /> Create First Public Room
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {publicRooms.slice(0, 6).map((room) => {
                const isJoinable =
                  (room.status === 'WAITING' || room.status === 'STARTING_SOON') &&
                  room.joinedCount < room.maxParticipants;
                return (
                  <div
                    key={room.id}
                    className="rounded-xl bg-slate-950/75 border border-slate-800 hover:border-amber-400/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display text-xl font-bold text-white uppercase tracking-wide">
                          {room.name}
                        </h3>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                            room.status === 'LIVE_AUCTION'
                              ? 'bg-red-500/20 text-red-300 border border-red-500/40'
                              : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                          }`}
                        >
                          {formatStatusBadge(room.status)}
                        </span>
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                        <span>Host: <strong className="text-slate-200">{room.ownerName}</strong></span>
                        <span className="flex items-center gap-1">
                          <Users className="w-3.5 h-3.5 text-amber-400" />
                          {room.joinedCount}/{room.maxParticipants} Joined
                        </span>
                        <span>{room.availableTeamSlots} Team Slots Free</span>
                        <span>
                          Purse:{' '}
                          {room.isTeamWisePurse
                            ? 'Team-wise (₹8.75–47.45 Cr)'
                            : formatCurrencyCompact(room.purseLakhs)}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!isJoinable || joiningId === room.id}
                      onClick={() => handleJoinPublic(room.id)}
                      className="px-4 py-2.5 rounded-lg gold-gradient-btn text-slate-950 font-display text-sm font-extrabold uppercase tracking-wider disabled:opacity-40 cursor-pointer shrink-0"
                    >
                      {joiningId === room.id
                        ? 'Joining...'
                        : isJoinable
                        ? 'Join Room'
                        : room.joinedCount >= room.maxParticipants
                        ? 'Room Full'
                        : 'In Progress'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column: Recent Rooms + How to Play */}
        <div className="lg:col-span-4 space-y-6">
          <div className="broadcast-panel rounded-2xl p-6">
            <div className="flex items-center gap-2 mb-4">
              <Clock className="w-5 h-5 text-amber-400" />
              <h2 className="font-display text-xl font-bold uppercase tracking-wide text-white">
                RECENT & ACTIVE ROOMS
              </h2>
            </div>

            {myRooms.length === 0 ? (
              <p className="text-xs text-slate-400">
                Rooms you create or join will appear here for one-click reconnection.
              </p>
            ) : (
              <div className="space-y-2.5">
                {myRooms.slice(0, 4).map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      navigate(r.status === 'COMPLETED' ? `/results/${r.id}` : `/room/${r.id}`);
                    }}
                    className="w-full text-left rounded-xl bg-slate-950/75 border border-slate-800 hover:border-amber-400/50 p-3 flex items-center justify-between gap-3 transition cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {r.myTeam ? (
                        <img src={r.myTeam.logoUrl} alt={r.myTeam.code} className="w-8 h-8 object-contain shrink-0" />
                      ) : (
                        <Trophy className="w-6 h-6 text-amber-400 shrink-0" />
                      )}
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-white truncate">{r.name}</p>
                        <p className="text-[11px] text-slate-400">
                          {r.code} • {formatStatusBadge(r.status)}
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-amber-400 shrink-0" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="broadcast-panel rounded-2xl p-6">
            <div className="flex items-center gap-2 mb-3">
              <HelpCircle className="w-5 h-5 text-amber-400" />
              <h2 className="font-display text-xl font-bold uppercase tracking-wide text-white">
                HOW TO PLAY
              </h2>
            </div>
            <ol className="space-y-2.5 text-xs text-slate-300 leading-relaxed">
              <li className="flex gap-2">
                <span className="font-bold text-amber-400">1.</span>
                Create a Public or Private room (or join via room code) and configure purse, timer, and season.
              </li>
              <li className="flex gap-2">
                <span className="font-bold text-amber-400">2.</span>
                Claim one of the 10 iconic IPL franchises in the waiting lobby.
              </li>
              <li className="flex gap-2">
                <span className="font-bold text-amber-400">3.</span>
                Once the room owner starts the auction, bid in real time before the countdown hammer falls.
              </li>
              <li className="flex gap-2">
                <span className="font-bold text-amber-400">4.</span>
                Manage overseas limits and squad roles, then compare final squads on the results stage.
              </li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
};
