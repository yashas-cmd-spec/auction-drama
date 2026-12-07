import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Trophy, Download, ArrowLeft, Award, Users } from 'lucide-react';
import { apiFetch } from '../utils/api';
import { formatCurrencyCompact, formatRole } from '../utils/format';
import { Player, RetainedPlayer, Team } from '../types';
import { soundEngine } from '../utils/sound';

interface ResultsResponse {
  room: {
    id: string;
    code: string;
    name: string;
    season: { name: string };
  };
  summary: {
    totalSold: number;
    totalUnsold: number;
    totalSpentLakhs: number;
    mostExpensive: { player: Player; team: Team | null; amountLakhs: number } | null;
    highestOverseas: { player: Player; team: Team | null; amountLakhs: number } | null;
    highestIndian: { player: Player; team: Team | null; amountLakhs: number } | null;
  };
  teamSummaries: {
    id: string;
    team: Team;
    purseTotalLakhs: number;
    purseRemainingLakhs: number;
    totalSpentLakhs: number;
    playersCount: number;
    overseasCount: number;
    availableSlots?: number;
    availableOverseasSlots?: number;
    retainedPlayers?: RetainedPlayer[];
    squadPlayers: { player: Player; finalBidLakhs: number }[];
    roleDistribution: Record<string, number>;
  }[];
  transactions: {
    id: string;
    status: string;
    amountLakhs: number;
    player: Player;
    team: Team | null;
    createdAt: string;
  }[];
}

export const ResultsPage: React.FC = () => {
  const { id: roomId } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [data, setData] = useState<ResultsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedTeamId, setSelectedTeamId] = useState<string>('');

  useEffect(() => {
    if (!roomId) return;
    void (async () => {
      try {
        const res = await apiFetch<ResultsResponse>(`/api/auctions/${roomId}/results`);
        setData(res);
        setSelectedTeamId(res.teamSummaries[0]?.team.id || '');
      } catch {
        // ignore
      } finally {
        setLoading(false);
      }
    })();
  }, [roomId]);

  const downloadSummary = () => {
    if (!data) return;
    soundEngine.playClick();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `auction-drama-${data.room.code}-results.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-16 text-center text-slate-400">
        Loading official auction results...
      </div>
    );
  }

  if (!data) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center space-y-4">
        <p className="text-slate-300">Auction results not found.</p>
        <button
          type="button"
          onClick={() => navigate('/')}
          className="px-5 py-2.5 rounded-xl gold-gradient-btn text-slate-950 font-bold text-sm"
        >
          Back to Lobby
        </button>
      </div>
    );
  }

  const activeTeam =
    data.teamSummaries.find((t) => t.team.id === selectedTeamId) || data.teamSummaries[0];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Header */}
      <div className="broadcast-panel rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-amber-400/40">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.28em] text-amber-400">
            POST-AUCTION SUMMARY • {data.room.season.name}
          </p>
          <h1 className="mt-1 font-display text-4xl font-extrabold uppercase text-white flex items-center gap-3">
            <Trophy className="w-8 h-8 text-amber-400" />
            {data.room.name}
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Sold: {data.summary.totalSold} • Unsold: {data.summary.totalUnsold} • Total Spent:{' '}
            {formatCurrencyCompact(data.summary.totalSpentLakhs)}
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs font-bold uppercase text-slate-200 flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" /> Lobby
          </button>
          <button
            type="button"
            onClick={downloadSummary}
            className="px-5 py-2.5 rounded-xl gold-gradient-btn text-slate-950 font-display text-sm font-extrabold uppercase tracking-wider flex items-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4" /> Download Summary
          </button>
        </div>
      </div>

      {/* Headline Awards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          { label: 'Most Expensive Player', item: data.summary.mostExpensive },
          { label: 'Highest Overseas Purchase', item: data.summary.highestOverseas },
          { label: 'Highest Indian Purchase', item: data.summary.highestIndian },
        ].map((card) => (
          <div key={card.label} className="broadcast-panel rounded-2xl p-5 border-amber-400/30">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-400">
              <Award className="w-4 h-4" /> {card.label}
            </div>
            {card.item ? (
              <div className="mt-3 flex items-center justify-between gap-3">
                <div>
                  <p className="font-display text-2xl font-extrabold uppercase text-white">
                    {card.item.player.fullName}
                  </p>
                  <p className="text-xs text-slate-400">
                    {card.item.team?.name || '—'} • {card.item.player.country}
                  </p>
                </div>
                <div className="text-right">
                  {card.item.team && (
                    <img
                      src={card.item.team.logoUrl}
                      alt={card.item.team.code}
                      className="w-9 h-9 object-contain ml-auto mb-1"
                    />
                  )}
                  <p className="font-mono-num text-lg font-extrabold text-amber-300">
                    {formatCurrencyCompact(card.item.amountLakhs)}
                  </p>
                </div>
              </div>
            ) : (
              <p className="mt-3 text-sm text-slate-500">No qualifying purchases</p>
            )}
          </div>
        ))}
      </div>

      {/* 10-Team Comparison Table */}
      <div className="broadcast-panel rounded-2xl p-6 space-y-4">
        <h2 className="font-display text-2xl font-bold uppercase text-white flex items-center gap-2">
          <Users className="w-5 h-5 text-amber-400" /> 10-Team Final Squad Comparison
        </h2>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 uppercase tracking-wider">
                <th className="py-2.5 pr-4">Franchise</th>
                <th className="py-2.5 px-3">Players</th>
                <th className="py-2.5 px-3">Slots Left</th>
                <th className="py-2.5 px-3">OS Left</th>
                <th className="py-2.5 px-3">Spent</th>
                <th className="py-2.5 px-3">Purse Left</th>
                <th className="py-2.5 pl-3 text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {data.teamSummaries.map((ts) => (
                <tr key={ts.id} className="hover:bg-slate-900/50">
                  <td className="py-3 pr-4 flex items-center gap-2.5">
                    <img src={ts.team.logoUrl} alt={ts.team.code} className="w-7 h-7 object-contain" />
                    <span className="font-bold text-white">{ts.team.name}</span>
                  </td>
                  <td className="py-3 px-3 font-mono-num text-slate-200">{ts.playersCount}</td>
                  <td className="py-3 px-3 font-mono-num text-amber-300">
                    {ts.availableSlots !== undefined ? ts.availableSlots : '—'}
                  </td>
                  <td className="py-3 px-3 font-mono-num text-sky-300">
                    {ts.availableOverseasSlots !== undefined ? ts.availableOverseasSlots : ts.overseasCount}
                  </td>
                  <td className="py-3 px-3 font-mono-num text-amber-300 font-bold">
                    {formatCurrencyCompact(ts.totalSpentLakhs)}
                  </td>
                  <td className="py-3 px-3 font-mono-num text-emerald-300 font-bold">
                    {formatCurrencyCompact(ts.purseRemainingLakhs)}
                  </td>
                  <td className="py-3 pl-3 text-right">
                    <button
                      type="button"
                      onClick={() => setSelectedTeamId(ts.team.id)}
                      className="px-3 py-1 rounded-lg bg-amber-500/15 border border-amber-400/40 text-amber-300 font-bold cursor-pointer"
                    >
                      View Squad
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Selected Team Roster + Full Auction History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {activeTeam && (
          <div className="broadcast-panel rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-3">
              <img src={activeTeam.team.logoUrl} alt={activeTeam.team.code} className="w-11 h-11 object-contain" />
              <div>
                <h3 className="font-display text-2xl font-bold uppercase text-white">
                  {activeTeam.team.name} Squad
                </h3>
                <p className="text-xs text-slate-400">
                  BAT {activeTeam.roleDistribution.BATTER} • BOWL{' '}
                  {activeTeam.roleDistribution.BOWLER} • AR{' '}
                  {activeTeam.roleDistribution.ALL_ROUNDER} • WK{' '}
                  {activeTeam.roleDistribution.WICKETKEEPER}
                </p>
              </div>
            </div>

            {activeTeam.squadPlayers.length === 0 && (!activeTeam.retainedPlayers || activeTeam.retainedPlayers.length === 0) ? (
              <p className="text-xs text-slate-500">No players acquired by this franchise.</p>
            ) : (
              <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                {activeTeam.squadPlayers.map((sp, i) => (
                  <div
                    key={i}
                    className="rounded-xl bg-slate-950/80 border border-emerald-500/30 px-3.5 py-2.5 flex items-center justify-between text-xs"
                  >
                    <div>
                      <p className="font-bold text-white">
                        {sp.player.fullName}
                        <span className="ml-1.5 px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[9px] font-bold">
                          BOUGHT
                        </span>
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {formatRole(sp.player.playingRole)} • {sp.player.country}
                      </p>
                    </div>
                    <span className="font-mono-num font-bold text-amber-300">
                      {formatCurrencyCompact(sp.finalBidLakhs)}
                    </span>
                  </div>
                ))}
                {(activeTeam.retainedPlayers || []).map((rp) => (
                  <div
                    key={`ret-${rp.fullName}`}
                    className="rounded-xl bg-slate-950/60 border border-slate-800 px-3.5 py-2.5 flex items-center justify-between text-xs"
                  >
                    <div>
                      <p className="font-bold text-slate-200">
                        {rp.fullName}
                        <span className="ml-1.5 px-1.5 py-0.5 rounded bg-slate-800 text-amber-300 text-[9px] font-bold">
                          RETAINED
                        </span>
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {formatRole(rp.playingRole)} • {rp.country}
                      </p>
                    </div>
                    <span className="text-[10px] font-semibold text-slate-400">{rp.note}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="broadcast-panel rounded-2xl p-6 space-y-4">
          <h3 className="font-display text-2xl font-bold uppercase text-white">
            COMPLETE AUCTION HISTORY
          </h3>
          <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
            {data.transactions.map((tx) => (
              <div
                key={tx.id}
                className="rounded-xl bg-slate-950/80 border border-slate-800 px-3.5 py-2.5 flex items-center justify-between text-xs"
              >
                <div>
                  <p className="font-bold text-white">{tx.player.fullName}</p>
                  <p className="text-[11px] text-slate-400">
                    {tx.status === 'SOLD' && tx.team
                      ? `Sold to ${tx.team.name}`
                      : 'Went Unsold'}
                  </p>
                </div>
                <span
                  className={`font-mono-num font-bold ${
                    tx.status === 'SOLD' ? 'text-emerald-300' : 'text-slate-500'
                  }`}
                >
                  {tx.status === 'SOLD' ? formatCurrencyCompact(tx.amountLakhs) : 'UNSOLD'}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
