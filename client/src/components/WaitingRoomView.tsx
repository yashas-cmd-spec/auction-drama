import React, { useState } from 'react';
import {
  Copy,
  Check,
  Crown,
  UserX,
  Play,
  Sliders,
  CheckCircle2,
  AlertCircle,
  XCircle,
} from 'lucide-react';
import { RoomStatePayload, Team } from '../types';
import { apiFetch } from '../utils/api';
import { formatCurrencyCompact } from '../utils/format';
import { soundEngine } from '../utils/sound';

interface WaitingRoomViewProps {
  roomState: RoomStatePayload;
  teams: Team[];
  currentUserId: string;
  onStateUpdate: (s: RoomStatePayload) => void;
  onRoomClosed: () => void;
}

export const WaitingRoomView: React.FC<WaitingRoomViewProps> = ({
  roomState,
  teams,
  currentUserId,
  onStateUpdate,
  onRoomClosed,
}) => {
  const { room } = roomState;
  const isOwner = room.ownerId === currentUserId;
  const myMember = room.members.find((m) => m.userId === currentUserId);

  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showStartConfirm, setShowStartConfirm] = useState(false);
  const [showSettingsEdit, setShowSettingsEdit] = useState(false);

  const [editTimer, setEditTimer] = useState(room.settings.timerDurationSec);
  const [editIncrement, setEditIncrement] = useState(room.settings.bidIncrementLakhs);
  const [editDupTeams, setEditDupTeams] = useState(room.settings.allowDuplicateTeams);

  const copyCode = async () => {
    soundEngine.playClick();
    try {
      await navigator.clipboard.writeText(room.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const selectTeam = async (teamId: string) => {
    soundEngine.playClick();
    setError(null);
    try {
      const updated = await apiFetch<RoomStatePayload>(`/api/rooms/${room.id}/team`, {
        method: 'POST',
        body: JSON.stringify({ teamId }),
      });
      onStateUpdate(updated);
    } catch (err: any) {
      setError(err.message || 'Unable to select team');
    }
  };

  const toggleReady = async () => {
    soundEngine.playClick();
    setError(null);
    try {
      const updated = await apiFetch<RoomStatePayload>(`/api/rooms/${room.id}/ready`, {
        method: 'POST',
      });
      onStateUpdate(updated);
    } catch (err: any) {
      setError(err.message || 'Unable to update ready status');
    }
  };

  const handleKick = async (targetUserId: string) => {
    soundEngine.playClick();
    setError(null);
    try {
      await apiFetch(`/api/rooms/${room.id}/kick`, {
        method: 'POST',
        body: JSON.stringify({ targetUserId }),
      });
    } catch (err: any) {
      setError(err.message || 'Unable to kick participant');
    }
  };

  const handleSaveSettings = async () => {
    soundEngine.playClick();
    setError(null);
    try {
      const updated = await apiFetch<RoomStatePayload>(`/api/rooms/${room.id}/settings`, {
        method: 'PATCH',
        body: JSON.stringify({
          timerDurationSec: editTimer,
          bidIncrementLakhs: editIncrement,
          allowDuplicateTeams: editDupTeams,
        }),
      });
      onStateUpdate(updated);
      setShowSettingsEdit(false);
    } catch (err: any) {
      setError(err.message || 'Unable to save settings');
    }
  };

  const allSelectedTeam = room.members.every((m) => Boolean(m.team));
  const enoughPlayers = room.members.length >= room.settings.minParticipants;
  const canStart = isOwner && enoughPlayers && allSelectedTeam;

  const handleStartAuction = async () => {
    soundEngine.playSoldFanfare();
    setBusy(true);
    setError(null);
    try {
      const updated = await apiFetch<RoomStatePayload>(`/api/rooms/${room.id}/start`, {
        method: 'POST',
      });
      onStateUpdate(updated);
      setShowStartConfirm(false);
    } catch (err: any) {
      setError(err.message || 'Cannot start auction');
      setShowStartConfirm(false);
    } finally {
      setBusy(false);
    }
  };

  const handleCloseRoom = async () => {
    soundEngine.playClick();
    try {
      await apiFetch(`/api/rooms/${room.id}/close`, { method: 'POST' });
      onRoomClosed();
    } catch (err: any) {
      setError(err.message || 'Failed to close room');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Room Header Banner */}
      <div className="broadcast-panel rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5 border-amber-400/35">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="px-2.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-amber-300 text-[11px] font-bold uppercase tracking-wider">
              {room.isPublic ? 'Public Room' : 'Private Room'}
            </span>
            <span className="px-2.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-[11px] font-bold uppercase tracking-wider">
              Waiting Lobby
            </span>
            <span className="text-xs text-slate-400">{room.season.name}</span>
          </div>
          <h1 className="mt-2 font-display text-3xl sm:text-4xl font-extrabold uppercase text-white">
            {room.name}
          </h1>
          <p className="text-xs text-slate-400 mt-1">{room.settings.rulesSummary}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Room Code Box */}
          <div className="flex items-center gap-3 px-4 py-2.5 rounded-xl bg-slate-950 border border-amber-400/40">
            <div>
              <span className="block text-[10px] uppercase tracking-widest text-slate-400">
                Room Code
              </span>
              <span className="font-mono-num text-xl font-extrabold tracking-[0.22em] text-amber-300">
                {room.code}
              </span>
            </div>
            <button
              type="button"
              onClick={copyCode}
              className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-amber-300 transition cursor-pointer"
              title="Copy Room Code"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
            </button>
          </div>

          {isOwner && (
            <>
              <button
                type="button"
                onClick={() => setShowSettingsEdit((v) => !v)}
                className="px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs font-bold uppercase tracking-wider text-slate-200 hover:border-amber-400/50 flex items-center gap-1.5 cursor-pointer"
              >
                <Sliders className="w-4 h-4 text-amber-400" /> Settings
              </button>
              <button
                type="button"
                onClick={handleCloseRoom}
                className="px-3.5 py-2.5 rounded-xl bg-red-500/10 border border-red-500/40 text-xs font-bold uppercase tracking-wider text-red-300 hover:bg-red-500/20 flex items-center gap-1.5 cursor-pointer"
              >
                <XCircle className="w-4 h-4" /> Close Room
              </button>
            </>
          )}
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-500/15 border border-red-500/40 text-red-200 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
          {error}
        </div>
      )}

      {showSettingsEdit && isOwner && (
        <div className="broadcast-panel rounded-2xl p-5 border-amber-400/40 space-y-4">
          <h3 className="font-display text-lg font-bold uppercase text-amber-300">
            Update Auction Settings
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Timer Duration</label>
              <select
                value={editTimer}
                onChange={(e) => setEditTimer(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white text-sm"
              >
                <option value={10}>10 Seconds</option>
                <option value={15}>15 Seconds</option>
                <option value={20}>20 Seconds</option>
                <option value={30}>30 Seconds</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Bid Increment</label>
              <select
                value={editIncrement}
                onChange={(e) => setEditIncrement(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white text-sm"
              >
                <option value={10}>₹10 Lakhs</option>
                <option value={25}>₹25 Lakhs</option>
                <option value={50}>₹50 Lakhs</option>
                <option value={100}>₹1 Crore</option>
              </select>
            </div>
            <div className="flex items-end">
              <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer pb-2">
                <input
                  type="checkbox"
                  checked={editDupTeams}
                  onChange={(e) => setEditDupTeams(e.target.checked)}
                  className="accent-amber-500"
                />
                Allow Duplicate Teams
              </label>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowSettingsEdit(false)}
              className="px-4 py-2 rounded-lg bg-slate-900 text-xs text-slate-300 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSaveSettings}
              className="px-4 py-2 rounded-lg gold-gradient-btn text-slate-950 text-xs font-bold uppercase cursor-pointer"
            >
              Save Changes
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: 10 IPL Franchise Team Selector */}
        <div className="lg:col-span-7 broadcast-panel rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-2xl font-bold uppercase text-white">
                SELECT YOUR IPL FRANCHISE
              </h2>
              <p className="text-xs text-slate-400">
                {room.isTeamWiseMiniAuction
                  ? 'Team-wise IPL 2027 Purses & Slots'
                  : `Purse: ${formatCurrencyCompact(room.settings.purseLakhs)}`}{' '}
                •{' '}
                {room.settings.allowDuplicateTeams
                  ? 'Duplicate teams allowed'
                  : 'One franchise per participant'}
              </p>
            </div>
            {myMember?.team && (
              <span className="px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/50 text-xs font-bold text-amber-300">
                Representing {myMember.team.code}
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {teams.map((team) => {
              const claimedBy = room.members.find((m) => m.team?.id === team.id);
              const isMine = myMember?.team?.id === team.id;
              const isTakenByOther =
                !room.settings.allowDuplicateTeams &&
                Boolean(claimedBy && claimedBy.userId !== currentUserId);

              return (
                <button
                  key={team.id}
                  type="button"
                  disabled={isTakenByOther}
                  onClick={() => selectTeam(team.id)}
                  className={`relative rounded-xl p-3 border text-center flex flex-col items-center transition cursor-pointer ${
                    isMine
                      ? 'bg-amber-500/20 border-amber-400 shadow-[0_0_24px_rgba(212,175,55,0.35)] scale-[1.03]'
                      : isTakenByOther
                      ? 'bg-slate-950/50 border-slate-800/60 opacity-45 cursor-not-allowed'
                      : 'bg-slate-950/80 border-slate-800 hover:border-amber-400/60'
                  }`}
                >
                  <img src={team.logoUrl} alt={team.name} className="w-14 h-14 object-contain" />
                  <span className="mt-2 font-display text-sm font-extrabold tracking-wider text-white">
                    {team.code}
                  </span>
                  <span className="text-[10px] text-slate-400 line-clamp-1">{team.shortName}</span>
                  {room.officialTeams2027?.[team.code] && (
                    <div className="mt-1.5 w-full rounded-lg bg-slate-900/90 border border-slate-800 px-1.5 py-1 text-[10px] leading-tight">
                      <span className="block font-mono-num font-bold text-emerald-300">
                        {formatCurrencyCompact(room.officialTeams2027[team.code].remainingPurseLakhs)}
                      </span>
                      <span className="block text-slate-400 font-mono-num">
                        {room.officialTeams2027[team.code].totalSlots} Slots •{' '}
                        {room.officialTeams2027[team.code].overseasSlots} OS
                      </span>
                    </div>
                  )}
                  {claimedBy && (
                    <span
                      className={`mt-1.5 px-2 py-0.5 rounded text-[9px] font-bold truncate max-w-full ${
                        isMine ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {isMine ? 'YOU' : claimedBy.displayName}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Participants & Start Auction Control */}
        <div className="lg:col-span-5 broadcast-panel rounded-2xl p-6 flex flex-col justify-between gap-5">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-2xl font-bold uppercase text-white">
                PARTICIPANTS ({room.members.length}/{room.maxParticipants})
              </h2>
              {!isOwner && (
                <button
                  type="button"
                  onClick={toggleReady}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider cursor-pointer transition ${
                    myMember?.isReady
                      ? 'bg-emerald-500/20 border border-emerald-400 text-emerald-300'
                      : 'bg-slate-900 border border-slate-700 text-slate-300 hover:border-amber-400/50'
                  }`}
                >
                  {myMember?.isReady ? 'Ready ✓' : 'Mark Ready'}
                </button>
              )}
            </div>

            <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
              {room.members.map((m) => (
                <div
                  key={m.id}
                  className="rounded-xl bg-slate-950/80 border border-slate-800 px-3.5 py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="relative shrink-0">
                      <img
                        src={m.avatarUrl || '/assets/branding/Website LOGO.png'}
                        alt={m.displayName}
                        className="w-9 h-9 rounded-full object-cover border border-slate-700"
                      />
                      <span
                        className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-slate-950 ${
                          m.connectionStatus === 'CONNECTED' ? 'bg-emerald-400' : 'bg-slate-500'
                        }`}
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-bold text-white truncate">
                          {m.displayName}
                        </span>
                        {m.isOwner && (
                          <span title="Room Owner">
                            <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400">
                        {m.team ? `${m.team.name} (${m.team.code})` : 'Selecting team...'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {m.team && (
                      <img src={m.team.logoUrl} alt={m.team.code} className="w-7 h-7 object-contain" />
                    )}
                    {m.isReady && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
                    {isOwner && !m.isOwner && (
                      <button
                        type="button"
                        onClick={() => handleKick(m.userId)}
                        title={`Kick ${m.displayName}`}
                        className="p-1.5 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 hover:bg-red-500/20 cursor-pointer"
                      >
                        <UserX className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Owner Start Auction Control / Non-Owner Wait Message */}
          <div className="pt-4 border-t border-slate-800">
            {isOwner ? (
              <div className="space-y-3">
                {(!enoughPlayers || !allSelectedTeam) && (
                  <p className="text-xs text-amber-300/90">
                    {!enoughPlayers
                      ? `Waiting for at least ${room.settings.minParticipants} participants to join.`
                      : 'Every participant must select an IPL franchise before starting.'}
                  </p>
                )}
                <button
                  type="button"
                  disabled={!canStart || busy}
                  onClick={() => setShowStartConfirm(true)}
                  className="w-full py-3.5 rounded-xl gold-gradient-btn text-slate-950 font-display text-xl font-extrabold uppercase tracking-wider flex items-center justify-center gap-2 disabled:opacity-40 cursor-pointer"
                >
                  <Play className="w-5 h-5" /> Start Auction
                </button>
              </div>
            ) : (
              <div className="rounded-xl bg-slate-950/90 border border-amber-400/25 p-4 text-center">
                <p className="text-sm font-semibold text-amber-300">
                  Waiting for the room owner to start the auction.
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Make sure you have selected your IPL franchise on the left.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Confirmation Dialog before Start Auction */}
      {showStartConfirm && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="broadcast-panel rounded-2xl max-w-md w-full p-6 border-amber-400/50 space-y-4">
            <h3 className="font-display text-2xl font-extrabold uppercase text-white">
              CONFIRM AUCTION START
            </h3>
            <p className="text-sm text-slate-300">
              Starting the auction locks the room against new participants and launches the live
              bidding stage for <strong>{room.members.length} franchises</strong> ({room.season.name}).
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowStartConfirm(false)}
                className="px-4 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-bold uppercase text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleStartAuction}
                className="px-5 py-2 rounded-xl gold-gradient-btn text-slate-950 text-xs font-extrabold uppercase tracking-wider cursor-pointer"
              >
                {busy ? 'Starting...' : 'Lock & Start Auction'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
