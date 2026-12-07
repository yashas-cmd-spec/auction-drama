import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Shield, ArrowRight, Users } from 'lucide-react';
import { IPL_TEAMS_META } from '../data/teams';
import { Team } from '../types';
import { apiFetch } from '../utils/api';
import { formatCurrencyCompact, formatRole, formatStatusBadge } from '../utils/format';

interface MyRoomEntry {
  id: string;
  code: string;
  name: string;
  status: string;
  myTeam: { code: string; name: string; logoUrl: string } | null;
}

export const TeamsPage: React.FC = () => {
  const navigate = useNavigate();
  const [myRooms, setMyRooms] = useState<MyRoomEntry[]>([]);
  const [apiTeams, setApiTeams] = useState<Team[]>([]);
  const [selectedTeamCode, setSelectedTeamCode] = useState<string>('CSK');

  useEffect(() => {
    void (async () => {
      try {
        const [roomsRes, teamsRes] = await Promise.all([
          apiFetch<{ rooms: MyRoomEntry[] }>('/api/rooms/mine'),
          apiFetch<{ teams: Team[] }>('/api/players/teams'),
        ]);
        setMyRooms(roomsRes.rooms);
        setApiTeams(teamsRes.teams);
      } catch {
        // ignore
      }
    })();
  }, []);

  const selectedApiTeam = apiTeams.find((t) => t.code === selectedTeamCode);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.28em] text-amber-400">
          OFFICIAL IPL FRANCHISES
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase text-white flex items-center gap-2.5">
          <Shield className="w-7 h-7 text-amber-400" /> My Teams & IPL Franchises
        </h1>
      </div>

      {/* User's Active / Recent Franchise Assignments */}
      {myRooms.filter((r) => r.myTeam).length > 0 && (
        <div className="broadcast-panel rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-xl font-bold uppercase text-amber-300">
            YOUR REPRESENTED TEAMS IN AUCTION ROOMS
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {myRooms
              .filter((r) => r.myTeam)
              .map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() =>
                    navigate(r.status === 'COMPLETED' ? `/results/${r.id}` : `/room/${r.id}`)
                  }
                  className="rounded-xl bg-slate-950/80 border border-slate-800 hover:border-amber-400/50 p-4 flex items-center justify-between gap-3 text-left cursor-pointer transition"
                >
                  <div className="flex items-center gap-3">
                    <img
                      src={r.myTeam!.logoUrl}
                      alt={r.myTeam!.code}
                      className="w-11 h-11 object-contain"
                    />
                    <div>
                      <p className="font-bold text-white text-sm">{r.myTeam!.name}</p>
                      <p className="text-xs text-slate-400">
                        {r.name} • {formatStatusBadge(r.status)}
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-amber-400" />
                </button>
              ))}
          </div>
        </div>
      )}

      {/* All 10 Franchises with Official IPL 2027 Purse & Slots */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {IPL_TEAMS_META.map((team) => {
          const official = apiTeams.find((t) => t.code === team.code)?.official2027;
          const isSelected = selectedTeamCode === team.code;
          return (
            <button
              key={team.code}
              type="button"
              onClick={() => setSelectedTeamCode(team.code)}
              className={`broadcast-panel rounded-2xl p-5 flex flex-col items-center text-center transition cursor-pointer ${
                isSelected ? 'border-amber-400 ring-1 ring-amber-400/50' : 'border-slate-800 hover:border-amber-400/40'
              }`}
              style={{ boxShadow: `0 0 28px -12px ${team.primaryColor}66` }}
            >
              <img src={team.logoUrl} alt={team.name} className="w-20 h-20 object-contain" />
              <span className="mt-2 font-display text-2xl font-extrabold text-amber-300 tracking-wider">
                {team.code}
              </span>
              <h3 className="font-bold text-sm text-white">{team.name}</h3>
              {official && (
                <div className="mt-3 w-full rounded-xl bg-slate-950/85 border border-slate-800 p-2.5 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Purse</span>
                    <span className="font-mono-num font-bold text-emerald-300">
                      {formatCurrencyCompact(official.remainingPurseLakhs)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Total Slots</span>
                    <span className="font-mono-num font-bold text-amber-300">
                      {official.totalSlots}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Overseas Slots</span>
                    <span className="font-mono-num font-bold text-sky-300">
                      {official.overseasSlots}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Retained</span>
                    <span className="font-mono-num font-semibold text-slate-200">
                      {official.retainedCount}
                    </span>
                  </div>
                </div>
              )}
              <div className="mt-3 flex items-center gap-1.5">
                <span
                  className="w-4 h-4 rounded-full border border-white/20"
                  style={{ backgroundColor: team.primaryColor }}
                />
                <span
                  className="w-4 h-4 rounded-full border border-white/20"
                  style={{ backgroundColor: team.secondaryColor }}
                />
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Franchise IPL 2027 Retained Squad */}
      {selectedApiTeam?.official2027 && (
        <div className="broadcast-panel rounded-2xl p-6 space-y-4 border-amber-400/35">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <img
                src={selectedApiTeam.logoUrl}
                alt={selectedApiTeam.code}
                className="w-12 h-12 object-contain"
              />
              <div>
                <h2 className="font-display text-2xl font-extrabold uppercase text-white flex items-center gap-2">
                  <Users className="w-5 h-5 text-amber-400" />
                  {selectedApiTeam.name} — Retained Squad ({selectedApiTeam.official2027.retainedCount})
                </h2>
                <p className="text-xs text-slate-400">
                  Purse Left: <strong className="text-emerald-300">{formatCurrencyCompact(selectedApiTeam.official2027.remainingPurseLakhs)}</strong> •{' '}
                  Available Slots: <strong className="text-amber-300">{selectedApiTeam.official2027.totalSlots}</strong> •{' '}
                  Overseas Slots: <strong className="text-sky-300">{selectedApiTeam.official2027.overseasSlots}</strong>
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {selectedApiTeam.official2027.retainedPlayers.map((rp) => (
              <div
                key={rp.fullName}
                className="rounded-xl bg-slate-950/80 border border-slate-800 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
              >
                <div>
                  <p className="font-bold text-white">
                    {rp.fullName}
                    {rp.isOverseas && (
                      <span className="ml-1.5 px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 text-[9px] font-bold">
                        OS
                      </span>
                    )}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {formatRole(rp.playingRole)} • {rp.country}
                  </p>
                </div>
                <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-[10px] font-semibold text-amber-300 shrink-0">
                  {rp.note}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
