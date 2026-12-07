import React, { useCallback, useEffect, useState } from 'react';
import { Database, Search, Upload, ExternalLink, Edit3, Check, Star } from 'lucide-react';
import { AuctionSeason, Player } from '../types';
import { apiFetch } from '../utils/api';
import { formatCategory, formatCurrencyCompact, formatRole } from '../utils/format';
import { useAuth } from '../context/AuthContext';
import { soundEngine } from '../utils/sound';
import { IPL_TEAMS_META } from '../data/teams';
import { PlayerAvatar } from '../components/PlayerAvatar';

export const PlayersDatabasePage: React.FC = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';

  const [seasons, setSeasons] = useState<AuctionSeason[]>([]);
  const [seasonId, setSeasonId] = useState('');
  const [players, setPlayers] = useState<Player[]>([]);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [viewSection, setViewSection] = useState<'ALL' | 'MARQUEE'>('ALL');
  const [loading, setLoading] = useState(true);

  const [showImport, setShowImport] = useState(false);
  const [importFormat, setImportFormat] = useState<'json' | 'csv'>('json');
  const [importPayload, setImportPayload] = useState('');
  const [importResult, setImportResult] = useState<string | null>(null);

  const [editingPlayer, setEditingPlayer] = useState<Player | null>(null);
  const [editBasePrice, setEditBasePrice] = useState(100);

  const loadPlayers = useCallback(async () => {
    if (!seasonId) return;
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        seasonId,
        search,
        role: roleFilter,
        category: viewSection === 'MARQUEE' ? 'MARQUEE' : categoryFilter,
        ...(viewSection === 'MARQUEE' ? { marquee: 'true' } : {}),
      });
      const res = await apiFetch<{ players: Player[] }>(`/api/players?${qs.toString()}`);
      setPlayers(res.players);
    } finally {
      setLoading(false);
    }
  }, [seasonId, search, roleFilter, categoryFilter, viewSection]);

  useEffect(() => {
    void (async () => {
      const res = await apiFetch<{ seasons: AuctionSeason[] }>('/api/players/seasons');
      setSeasons(res.seasons);
      const mini = res.seasons.find((s) => s.code === 'IPL_2027_MINI');
      const def = mini || res.seasons.find((s) => s.isDefault) || res.seasons[0];
      if (def) setSeasonId(def.id);
    })();
  }, []);

  useEffect(() => {
    void loadPlayers();
  }, [loadPlayers]);

  const handleImport = async (e: React.FormEvent) => {
    e.preventDefault();
    setImportResult(null);
    try {
      const res = await apiFetch<{ imported: number; errors: string[] }>('/api/players/import', {
        method: 'POST',
        body: JSON.stringify({ seasonId, format: importFormat, payload: importPayload }),
      });
      setImportResult(
        `Imported ${res.imported} players.${res.errors.length ? ` Warnings: ${res.errors.join('; ')}` : ''}`
      );
      await loadPlayers();
    } catch (err: any) {
      setImportResult(`Import error: ${err.message}`);
    }
  };

  const handleSaveEdit = async () => {
    if (!editingPlayer) return;
    try {
      await apiFetch(`/api/players/${editingPlayer.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ basePriceLakhs: editBasePrice }),
      });
      setEditingPlayer(null);
      await loadPlayers();
    } catch {
      // ignore
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.28em] text-amber-400">
            OFFICIAL IPL PLAYER REGISTER
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase text-white flex items-center gap-2.5">
            <Database className="w-7 h-7 text-amber-400" /> Player Database
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Primary reference:{' '}
            <a
              href="https://www.iplt20.com/"
              target="_blank"
              rel="noreferrer"
              className="text-amber-400 hover:underline inline-flex items-center gap-1"
            >
              iplt20.com <ExternalLink className="w-3 h-3" />
            </a>{' '}
            • Base price and historical auction prices are stored separately.
          </p>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setShowImport((v) => !v);
            }}
            className="px-4 py-2.5 rounded-xl gold-gradient-btn text-slate-950 font-display text-sm font-extrabold uppercase tracking-wider flex items-center gap-2 cursor-pointer"
          >
            <Upload className="w-4 h-4" /> Import CSV / JSON
          </button>
        )}
      </div>

      {showImport && isAdmin && (
        <form onSubmit={handleImport} className="broadcast-panel rounded-2xl p-6 space-y-4 border-amber-400/40">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold uppercase text-amber-300">
              Admin Player Import ({seasons.find((s) => s.id === seasonId)?.name})
            </h2>
            <select
              value={importFormat}
              onChange={(e) => setImportFormat(e.target.value as 'json' | 'csv')}
              className="px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
            >
              <option value="json">JSON Array</option>
              <option value="csv">CSV</option>
            </select>
          </div>
          <textarea
            rows={5}
            value={importPayload}
            onChange={(e) => setImportPayload(e.target.value)}
            placeholder={
              importFormat === 'json'
                ? '[{"fullName":"Sample Player","country":"India","playingRole":"BATTER","category":"CAPPED_INDIAN","basePriceLakhs":100}]'
                : 'fullName,country,playingRole,category,basePriceLakhs\nSample Player,India,BATTER,CAPPED_INDIAN,100'
            }
            className="w-full p-3 rounded-xl bg-slate-950 border border-slate-700 text-xs font-mono-num text-white"
          />
          {importResult && <p className="text-xs text-amber-300">{importResult}</p>}
          <button
            type="submit"
            className="px-5 py-2 rounded-lg gold-gradient-btn text-slate-950 text-xs font-extrabold uppercase cursor-pointer"
          >
            Run Import
          </button>
        </form>
      )}

      {/* Section Tabs: Full Register vs Marquee Players */}
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            setViewSection('ALL');
          }}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider cursor-pointer transition ${
            viewSection === 'ALL'
              ? 'bg-amber-500/20 border border-amber-400 text-amber-300'
              : 'bg-slate-900 border border-slate-800 text-slate-400 hover:text-white'
          }`}
        >
          All Player Sets ({seasons.find((s) => s.id === seasonId)?._count?.players || players.length})
        </button>
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            setViewSection('MARQUEE');
            const marqSeason = seasons.find((s) => s.code === 'MARQUEE_PLAYERS_LIST');
            if (marqSeason && seasonId !== marqSeason.id) {
              setSeasonId(marqSeason.id);
            }
          }}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer transition ${
            viewSection === 'MARQUEE'
              ? 'gold-gradient-btn text-slate-950 font-extrabold'
              : 'bg-slate-900 border border-amber-400/40 text-amber-300 hover:bg-amber-500/10'
          }`}
        >
          <Star className="w-3.5 h-3.5" /> Marquee Players
        </button>
      </div>

      {/* Search & Filter Controls */}
      <div className="broadcast-panel rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-4 gap-3">
        <select
          value={seasonId}
          onChange={(e) => setSeasonId(e.target.value)}
          className="px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
        >
          {seasons.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} ({s._count?.players || 0})
            </option>
          ))}
        </select>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search player or country..."
            className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
          />
        </div>

        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
        >
          <option value="ALL">All Roles</option>
          <option value="BATTER">Batter</option>
          <option value="BOWLER">Bowler</option>
          <option value="ALL_ROUNDER">All-Rounder</option>
          <option value="WICKETKEEPER">Wicketkeeper</option>
        </select>

        <select
          value={viewSection === 'MARQUEE' ? 'MARQUEE' : categoryFilter}
          onChange={(e) => {
            if (e.target.value === 'MARQUEE') {
              setViewSection('MARQUEE');
            } else {
              setViewSection('ALL');
              setCategoryFilter(e.target.value);
            }
          }}
          className="px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
        >
          <option value="ALL">All Categories</option>
          <option value="MARQUEE">★ Marquee Players</option>
          <option value="CAPPED_INDIAN">Capped Indian</option>
          <option value="UNCAPPED_INDIAN">Uncapped Indian</option>
          <option value="OVERSEAS">Overseas</option>
        </select>
      </div>

      {/* Marquee Players Organized Card View (Indian Marquee Players + Overseas Marquee Players) */}
      {viewSection === 'MARQUEE' ? (
        loading ? (
          <div className="broadcast-panel rounded-2xl p-10 text-center text-sm text-slate-400">
            Loading Marquee Players...
          </div>
        ) : (
          <div className="space-y-8">
            {[
              {
                title: 'Indian Marquee Players',
                subtitle: 'Eligible capped Indian international batters, bowlers, all-rounders & wicketkeepers',
                badgeClass: 'bg-sky-500/15 border-sky-400/40 text-sky-300',
                list: players.filter((p) => !p.isOverseas),
              },
              {
                title: 'Overseas Marquee Players',
                subtitle: 'Eligible capped overseas international stars across all roles',
                badgeClass: 'bg-amber-500/15 border-amber-400/40 text-amber-300',
                list: players.filter((p) => p.isOverseas),
              },
            ].map((group) => (
              <section key={group.title} className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
                  <div>
                    <h2 className="font-display text-2xl font-extrabold uppercase text-white flex items-center gap-2">
                      <Star className="w-5 h-5 text-amber-400" />
                      {group.title}
                      <span className={`ml-1 px-2.5 py-0.5 rounded-full border text-xs font-bold ${group.badgeClass}`}>
                        {group.list.length} Players
                      </span>
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">{group.subtitle}</p>
                  </div>
                </div>

                {group.list.length === 0 ? (
                  <div className="broadcast-panel rounded-2xl p-8 text-center text-sm text-slate-400">
                    No matching players in this group.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {group.list.map((p) => {
                      const prev = p.previousTeamCode
                        ? IPL_TEAMS_META.find((t) => t.code === p.previousTeamCode)
                        : null;
                      return (
                        <div
                          key={p.id}
                          className="broadcast-panel rounded-2xl p-4 border-amber-400/25 hover:border-amber-400/60 transition flex gap-4 items-start"
                        >
                          <PlayerAvatar player={p} size="md" />
                          <div className="min-w-0 flex-1 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-[10px] font-extrabold uppercase text-amber-300">
                                {p.setCode === 'MARQUEE'
                                  ? 'MARQUEE SET'
                                  : `S${p.setNumber} • ${p.setCode}`}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                  p.isOverseas
                                    ? 'bg-purple-500/20 text-purple-200 border border-purple-400/30'
                                    : 'bg-sky-500/20 text-sky-200 border border-sky-400/30'
                                }`}
                              >
                                {p.isOverseas ? 'Overseas' : 'Indian'}
                              </span>
                              <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-200 text-[10px] font-bold uppercase">
                                {p.cuaStatus || 'Capped'}
                              </span>
                            </div>

                            <h3 className="font-display text-xl font-extrabold uppercase text-white leading-tight truncate">
                              {p.fullName}
                            </h3>
                            <p className="text-xs font-semibold text-amber-300">
                              {p.country} • {formatRole(p.playingRole)}
                            </p>

                            <div className="text-[11px] text-slate-400 space-y-0.5">
                              <p>Bat: <span className="text-slate-200">{p.battingStyle}</span></p>
                              <p>Bowl: <span className="text-slate-200">{p.bowlingStyle}</span></p>
                            </div>

                            {(p.testCaps !== null ||
                              p.odiCaps !== null ||
                              p.t20Caps !== null ||
                              p.iplCaps !== null) && (
                              <div className="flex flex-wrap gap-1.5 pt-1 text-[10px] text-slate-300">
                                {p.testCaps !== null && p.testCaps !== undefined && (
                                  <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800">
                                    Test: <strong>{p.testCaps}</strong>
                                  </span>
                                )}
                                {p.odiCaps !== null && p.odiCaps !== undefined && (
                                  <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800">
                                    ODI: <strong>{p.odiCaps}</strong>
                                  </span>
                                )}
                                {p.t20Caps !== null && p.t20Caps !== undefined && (
                                  <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800">
                                    T20I: <strong>{p.t20Caps}</strong>
                                  </span>
                                )}
                                {p.iplCaps !== null && p.iplCaps !== undefined && (
                                  <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800">
                                    IPL: <strong>{p.iplCaps}</strong>
                                  </span>
                                )}
                              </div>
                            )}

                            <div className="pt-1.5 border-t border-slate-800/80 flex items-center justify-between gap-2">
                              <span className="text-xs font-mono-num font-bold text-emerald-300">
                                Base: {formatCurrencyCompact(p.basePriceLakhs)}
                              </span>
                              {prev && (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-[10px] font-bold text-slate-200">
                                  <img src={prev.logoUrl} alt={prev.code} className="w-3.5 h-3.5 object-contain" />
                                  {prev.code}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            ))}
          </div>
        )
      ) : (
        /* Players Table */
        <div className="broadcast-panel rounded-2xl p-4 overflow-x-auto">
          {loading ? (
            <p className="text-center py-8 text-sm text-slate-400">Loading players...</p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 uppercase tracking-wider">
                  <th className="py-3 pr-3">Set / Lot</th>
                  <th className="py-3 pr-4">Player</th>
                  <th className="py-3 px-3">Country</th>
                  <th className="py-3 px-3">Role</th>
                  <th className="py-3 px-3">Category</th>
                  <th className="py-3 px-3">Base Price</th>
                  <th className="py-3 px-3">Register / Auction Details</th>
                  {isAdmin && <th className="py-3 pl-3 text-right">Edit</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {players.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-900/40">
                    <td className="py-3 pr-3 whitespace-nowrap">
                      {p.setCode === 'MARQUEE' ? (
                        <div>
                          <span className="px-2 py-0.5 rounded bg-amber-500/25 border border-amber-400/60 text-amber-200 font-bold text-[10px]">
                            MARQUEE
                          </span>
                          <span className="block text-[10px] text-slate-500 mt-0.5">
                            Opening Set
                          </span>
                        </div>
                      ) : p.setNumber && p.setCode ? (
                        <div>
                          <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-400/30 text-amber-300 font-bold text-[10px]">
                            S{p.setNumber} • {p.setCode}
                          </span>
                          <span className="block text-[10px] text-slate-500 mt-0.5 font-mono-num">
                            Lot #{p.registerOrder}
                          </span>
                        </div>
                      ) : (
                        <span className="text-slate-600">—</span>
                      )}
                    </td>
                    <td className="py-3 pr-4">
                      <p className="font-bold text-white">
                        {p.fullName}
                        {p.isMarquee && (
                          <span className="ml-1.5 px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[9px] font-bold uppercase">
                            MARQUEE
                          </span>
                        )}
                      </p>
                      <p className="text-[10px] text-slate-500">
                        {p.battingStyle} • {p.bowlingStyle}
                        {p.stateAssociation ? ` • ${p.stateAssociation}` : ''}
                      </p>
                    </td>
                    <td className="py-3 px-3 text-slate-300">{p.country}</td>
                    <td className="py-3 px-3 text-slate-200">{formatRole(p.playingRole)}</td>
                    <td className="py-3 px-3">
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-200 text-[10px] font-semibold">
                        {p.cuaStatus || formatCategory(p.category)}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-mono-num font-bold text-amber-300">
                      {formatCurrencyCompact(p.basePriceLakhs)}
                    </td>
                    <td className="py-3 px-3 text-slate-300">
                      {p.previousTeamCode && (() => {
                        const prev = IPL_TEAMS_META.find((t) => t.code === p.previousTeamCode);
                        return (
                          <span className="inline-flex items-center gap-1.5 mr-2 px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-[10px] font-bold text-white">
                            {prev && (
                              <img src={prev.logoUrl} alt={prev.code} className="w-3.5 h-3.5 object-contain" />
                            )}
                            {p.previousTeamCode}
                          </span>
                        );
                      })()}
                      {p.previousAuctionPriceLakhs !== null ? (
                        <span className="font-mono-num text-emerald-300 font-semibold">
                          {formatCurrencyCompact(p.previousAuctionPriceLakhs)}
                        </span>
                      ) : (
                        <span className="text-slate-500">Reserve Only</span>
                      )}
                      {p.previousAuctionNote && (
                        <span className="block text-[10px] text-slate-500 mt-0.5">
                          {p.previousAuctionNote}
                        </span>
                      )}
                    </td>
                    {isAdmin && (
                      <td className="py-3 pl-3 text-right">
                        {editingPlayer?.id === p.id ? (
                          <div className="inline-flex items-center gap-1">
                            <input
                              type="number"
                              value={editBasePrice}
                              onChange={(e) => setEditBasePrice(Number(e.target.value))}
                              className="w-16 px-2 py-1 rounded bg-slate-950 border border-amber-400 text-white"
                            />
                            <button
                              type="button"
                              onClick={handleSaveEdit}
                              className="p-1 rounded bg-emerald-500 text-slate-950 cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingPlayer(p);
                              setEditBasePrice(p.basePriceLakhs);
                            }}
                            className="p-1.5 rounded bg-slate-900 text-amber-300 cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
};
