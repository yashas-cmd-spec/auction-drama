import React, { useState } from 'react';
import { TeamSquadEntry } from '../types';
import { formatCurrencyCompact, formatRole } from '../utils/format';

interface SquadPanelProps {
  teamSquads: TeamSquadEntry[];
  maxSquadSize: number;
  maxOverseas: number;
  defaultTeamId?: string | null;
}

export const SquadPanel: React.FC<SquadPanelProps> = ({
  teamSquads,
  maxSquadSize,
  maxOverseas,
  defaultTeamId,
}) => {
  const [selectedTeamId, setSelectedTeamId] = useState<string>(
    defaultTeamId || teamSquads[0]?.teamId || ''
  );

  const active =
    teamSquads.find((t) => t.teamId === selectedTeamId) || teamSquads[0] || null;

  if (!active) return null;

  const roles = {
    BATTER: active.players.filter((p) => p.player.playingRole === 'BATTER').length,
    BOWLER: active.players.filter((p) => p.player.playingRole === 'BOWLER').length,
    ALL_ROUNDER: active.players.filter((p) => p.player.playingRole === 'ALL_ROUNDER').length,
    WICKETKEEPER: active.players.filter((p) => p.player.playingRole === 'WICKETKEEPER').length,
  };

  return (
    <div className="broadcast-panel rounded-2xl p-4 space-y-4">
      <div className="flex flex-wrap gap-1.5">
        {teamSquads.map((ts) => (
          <button
            key={ts.teamId}
            type="button"
            onClick={() => setSelectedTeamId(ts.teamId)}
            className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1.5 cursor-pointer transition ${
              active.teamId === ts.teamId
                ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                : 'bg-slate-950/80 border-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            <img src={ts.team.logoUrl} alt={ts.team.code} className="w-4 h-4 object-contain" />
            {ts.team.code}
            <span className="text-[10px] opacity-75">({ts.playersCount})</span>
          </button>
        ))}
      </div>

      {/* Team Summary Header */}
      <div className="rounded-xl bg-slate-950/80 border border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <img src={active.team.logoUrl} alt={active.team.name} className="w-12 h-12 object-contain" />
          <div>
            <h4 className="font-display text-xl font-bold uppercase text-white">
              {active.team.name}
            </h4>
            <p className="text-xs text-slate-400">
              Squad: {active.playersCount}/{maxSquadSize} • Overseas: {active.overseasCount}/{maxOverseas}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 text-right">
          <div>
            <p className="text-[10px] uppercase tracking-wider text-slate-400">Remaining Purse</p>
            <p className="font-mono-num text-base font-bold text-emerald-300">
              {formatCurrencyCompact(active.purseRemainingLakhs)}
            </p>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-wider text-slate-400">Total Spent</p>
            <p className="font-mono-num text-base font-bold text-amber-300">
              {formatCurrencyCompact(active.totalSpentLakhs)}
            </p>
          </div>
        </div>
      </div>

      {/* Role Distribution */}
      <div className="grid grid-cols-4 gap-2 text-center text-xs">
        <div className="rounded-lg bg-slate-950/70 border border-slate-800 p-2">
          <span className="block text-[10px] text-slate-400">BAT</span>
          <span className="font-bold text-white">{roles.BATTER}</span>
        </div>
        <div className="rounded-lg bg-slate-950/70 border border-slate-800 p-2">
          <span className="block text-[10px] text-slate-400">BOWL</span>
          <span className="font-bold text-white">{roles.BOWLER}</span>
        </div>
        <div className="rounded-lg bg-slate-950/70 border border-slate-800 p-2">
          <span className="block text-[10px] text-slate-400">AR</span>
          <span className="font-bold text-white">{roles.ALL_ROUNDER}</span>
        </div>
        <div className="rounded-lg bg-slate-950/70 border border-slate-800 p-2">
          <span className="block text-[10px] text-slate-400">WK</span>
          <span className="font-bold text-white">{roles.WICKETKEEPER}</span>
        </div>
      </div>

      {/* Purchased Players List */}
      <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1">
        {active.players.length === 0 ? (
          <p className="text-xs text-slate-500 text-center py-4">
            No players signed by {active.team.code} yet.
          </p>
        ) : (
          active.players.map((item) => (
            <div
              key={item.auctionPlayerId}
              className="rounded-lg bg-slate-950/75 border border-slate-800/80 px-3 py-2 flex items-center justify-between text-xs"
            >
              <div>
                <p className="font-semibold text-white">
                  {item.player.fullName}{' '}
                  {item.player.isOverseas && (
                    <span className="ml-1 px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 text-[9px] font-bold">
                      OS
                    </span>
                  )}
                </p>
                <p className="text-[11px] text-slate-400">
                  {formatRole(item.player.playingRole)} • {item.player.country}
                </p>
              </div>
              <span className="font-mono-num font-bold text-amber-300">
                {formatCurrencyCompact(item.finalBidLakhs)}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
