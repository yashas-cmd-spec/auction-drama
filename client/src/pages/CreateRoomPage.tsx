import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { PlusCircle, Globe, Lock, AlertCircle, Sliders, ListOrdered, Sparkles } from 'lucide-react';
import { AuctionSeason, RoomStatePayload } from '../types';
import { apiFetch } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { soundEngine } from '../utils/sound';

export const CreateRoomPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const [seasons, setSeasons] = useState<AuctionSeason[]>([]);

  const initialMode =
    searchParams.get('mode') === 'OFFICIAL_MINI_AUCTION'
      ? 'OFFICIAL_MINI_AUCTION'
      : 'STANDARD';

  const [auctionMode, setAuctionMode] = useState<'STANDARD' | 'OFFICIAL_MINI_AUCTION'>(initialMode);
  const [name, setName] = useState(
    initialMode === 'OFFICIAL_MINI_AUCTION'
      ? 'Official IPL Mini Auction Room'
      : 'IPL Mega Auction Room'
  );
  const [isPublic, setIsPublic] = useState(true);
  const [maxParticipants, setMaxParticipants] = useState(10);
  const [minParticipants, setMinParticipants] = useState(2);
  const [seasonId, setSeasonId] = useState('');
  const [purseCrores, setPurseCrores] = useState(125);
  const [minSquadSize, setMinSquadSize] = useState(18);
  const [maxSquadSize, setMaxSquadSize] = useState(25);
  const [maxOverseas, setMaxOverseas] = useState(8);
  const [bidIncrementLakhs, setBidIncrementLakhs] = useState(25);
  const [timerDurationSec, setTimerDurationSec] = useState(20);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([
    'CAPPED_INDIAN',
    'UNCAPPED_INDIAN',
    'OVERSEAS',
  ]);
  const [allowDuplicateTeams, setAllowDuplicateTeams] = useState(false);
  const [allowGuests, setAllowGuests] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const res = await apiFetch<{ seasons: AuctionSeason[] }>('/api/players/seasons');
        setSeasons(res.seasons);
        const miniSeason = res.seasons.find((s) => s.code === 'IPL_2027_MINI');
        const def =
          initialMode === 'OFFICIAL_MINI_AUCTION' && miniSeason
            ? miniSeason
            : res.seasons.find((s) => s.isDefault) || res.seasons[0];
        if (def) {
          setSeasonId(def.id);
          setPurseCrores(Math.round(def.purseLakhs / 100));
          setMinSquadSize(def.minSquadSize);
          setMaxSquadSize(def.maxSquadSize);
          setMaxOverseas(def.maxOverseas);
          setBidIncrementLakhs(def.defaultIncrementLakhs);
        }
      } catch {
        // ignore
      }
    })();
  }, [initialMode]);

  const handleModeSwitch = (mode: 'STANDARD' | 'OFFICIAL_MINI_AUCTION') => {
    soundEngine.playClick();
    setAuctionMode(mode);
    if (mode === 'OFFICIAL_MINI_AUCTION') {
      const mini = seasons.find((s) => s.code === 'IPL_2027_MINI');
      if (mini) handleSeasonChange(mini.id);
      if (name === 'IPL Mega Auction Room') setName('Official IPL Mini Auction Room');
    } else {
      const def = seasons.find((s) => s.isDefault) || seasons[0];
      if (def) handleSeasonChange(def.id);
      if (name === 'Official IPL Mini Auction Room') setName('IPL Mega Auction Room');
    }
  };

  const handleSeasonChange = (id: string) => {
    setSeasonId(id);
    const s = seasons.find((x) => x.id === id);
    if (s) {
      setPurseCrores(Math.round(s.purseLakhs / 100));
      setMinSquadSize(s.minSquadSize);
      setMaxSquadSize(s.maxSquadSize);
      setMaxOverseas(s.maxOverseas);
      setBidIncrementLakhs(s.defaultIncrementLakhs);
    }
  };

  const toggleCategory = (cat: string) => {
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!seasonId) {
      setError('Please select an auction season.');
      return;
    }
    if (selectedCategories.length === 0) {
      setError('Select at least one player category filter.');
      return;
    }

    setSubmitting(true);
    try {
      soundEngine.playBid();
      const res = await apiFetch<RoomStatePayload>('/api/rooms', {
        method: 'POST',
        body: JSON.stringify({
          name,
          isPublic,
          auctionMode,
          maxParticipants,
          minParticipants,
          seasonId,
          purseLakhs: Math.round(purseCrores * 100),
          minSquadSize,
          maxSquadSize,
          maxOverseas,
          bidIncrementLakhs,
          timerDurationSec,
          categoryFilter:
            auctionMode === 'OFFICIAL_MINI_AUCTION' || selectedCategories.length === 3
              ? 'ALL'
              : selectedCategories,
          allowDuplicateTeams,
          allowGuests: user?.isGuest ? true : allowGuests,
        }),
      });
      navigate(`/room/${res.room.id}`);
    } catch (err: any) {
      setError(err.message || 'Unable to create auction room');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
      <div className="mb-6">
        <p className="text-xs font-bold uppercase tracking-[0.28em] text-amber-400">
          HOST AN IPL AUCTION
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase text-white flex items-center gap-2.5">
          <PlusCircle className="w-7 h-7 text-amber-400" /> Create Auction Room
        </h1>
      </div>

      <form onSubmit={handleSubmit} className="broadcast-panel rounded-2xl p-6 sm:p-8 space-y-6">
        {error && (
          <div className="p-3.5 rounded-xl bg-red-500/15 border border-red-500/40 text-red-200 text-sm flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
            {error}
          </div>
        )}

        {/* Playable Auction Mode Selector */}
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">
            Auction Game Mode
          </label>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => handleModeSwitch('OFFICIAL_MINI_AUCTION')}
              className={`p-4 rounded-xl border text-left transition cursor-pointer ${
                auctionMode === 'OFFICIAL_MINI_AUCTION'
                  ? 'bg-amber-500/15 border-amber-400 shadow-[0_0_24px_rgba(212,175,55,0.22)]'
                  : 'bg-slate-950/80 border-slate-800 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-display text-lg font-extrabold uppercase text-amber-300 flex items-center gap-2">
                  <ListOrdered className="w-4 h-4" /> Official Mini Auction Mode
                </span>
                <span className="px-2 py-0.5 rounded bg-red-500/20 border border-red-500/40 text-[10px] font-bold uppercase text-red-300">
                  Marquee + 39 Sets
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-1.5">
                Official IPL 2027 Mini Auction with team-wise purses (₹8.75–47.45 Cr), retained squads, overseas slot limits, Marquee Players + Sets 1–39.
              </p>
            </button>

            <button
              type="button"
              onClick={() => handleModeSwitch('STANDARD')}
              className={`p-4 rounded-xl border text-left transition cursor-pointer ${
                auctionMode === 'STANDARD'
                  ? 'bg-amber-500/15 border-amber-400 shadow-[0_0_24px_rgba(212,175,55,0.22)]'
                  : 'bg-slate-950/80 border-slate-800 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-display text-lg font-extrabold uppercase text-white flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-400" /> Standard Simulation Mode
                </span>
                <span className="px-2 py-0.5 rounded bg-slate-800 text-[10px] font-bold uppercase text-slate-300">
                  Custom Pools
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1.5">
                Customizable IPL 2026 / 2025 marquee & squad simulation with optional category filters and dynamic tier ordering.
              </p>
            </button>
          </div>
        </div>

        {/* Room Visibility & Name */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
              Room Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              minLength={3}
              maxLength={50}
              className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-700 text-white focus:outline-none focus:border-amber-400 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
              Room Type
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setIsPublic(true);
                }}
                className={`py-3 px-3 rounded-xl border text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer transition ${
                  isPublic
                    ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                    : 'bg-slate-950 border-slate-800 text-slate-400'
                }`}
              >
                <Globe className="w-4 h-4" /> Public
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setIsPublic(false);
                }}
                className={`py-3 px-3 rounded-xl border text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer transition ${
                  !isPublic
                    ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                    : 'bg-slate-950 border-slate-800 text-slate-400'
                }`}
              >
                <Lock className="w-4 h-4" /> Private Code
              </button>
            </div>
          </div>
        </div>

        {/* Season & Capacity */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
              Auction Season Dataset
            </label>
            <select
              value={seasonId}
              onChange={(e) => handleSeasonChange(e.target.value)}
              className="w-full px-3.5 py-3 rounded-xl bg-slate-950 border border-slate-700 text-white focus:outline-none focus:border-amber-400 text-sm"
            >
              {seasons.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s._count?.players || 0} players)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
              Max Participants (2–10)
            </label>
            <input
              type="number"
              min={2}
              max={10}
              value={maxParticipants}
              onChange={(e) => setMaxParticipants(Number(e.target.value))}
              className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-700 text-white text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
              Min Players to Start
            </label>
            <input
              type="number"
              min={2}
              max={maxParticipants}
              value={minParticipants}
              onChange={(e) => setMinParticipants(Number(e.target.value))}
              className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-700 text-white text-sm"
            />
          </div>
        </div>

        {/* Financial & Squad Rules */}
        <div className="pt-2 border-t border-slate-800">
          <p className="text-xs font-bold uppercase tracking-widest text-amber-400 mb-4 flex items-center gap-2">
            <Sliders className="w-4 h-4" /> Official Auction Rules Configuration
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {auctionMode === 'OFFICIAL_MINI_AUCTION' ||
            seasons.find((s) => s.id === seasonId)?.code === 'IPL_2027_MINI' ? (
              <div className="col-span-2 sm:col-span-3 lg:col-span-4 rounded-xl bg-amber-500/10 border border-amber-400/35 px-4 py-2.5 flex flex-col justify-center">
                <p className="text-xs font-bold text-amber-300 uppercase tracking-wider">
                  Official IPL 2027 Team-Wise Purse & Slots Active
                </p>
                <p className="text-[11px] text-slate-300 mt-0.5">
                  Each franchise starts with its real IPL 2027 remaining purse (₹8.75 Cr – ₹47.45 Cr), retained squad, and official open/overseas slots (Max 25 Squad / Max 8 Overseas).
                </p>
              </div>
            ) : (
              <>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                    Purse (₹ Crore)
                  </label>
                  <input
                    type="number"
                    min={10}
                    max={500}
                    value={purseCrores}
                    onChange={(e) => setPurseCrores(Number(e.target.value))}
                    className="w-full px-3 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-white text-sm"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                    Min Squad
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={25}
                    value={minSquadSize}
                    onChange={(e) => setMinSquadSize(Number(e.target.value))}
                    className="w-full px-3 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-white text-sm"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                    Max Squad
                  </label>
                  <input
                    type="number"
                    min={5}
                    max={30}
                    value={maxSquadSize}
                    onChange={(e) => setMaxSquadSize(Number(e.target.value))}
                    className="w-full px-3 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-white text-sm"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                    Max Overseas
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={12}
                    value={maxOverseas}
                    onChange={(e) => setMaxOverseas(Number(e.target.value))}
                    className="w-full px-3 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-white text-sm"
                  />
                </div>
              </>
            )}

            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                Increment (Lakhs)
              </label>
              <select
                value={bidIncrementLakhs}
                onChange={(e) => setBidIncrementLakhs(Number(e.target.value))}
                className="w-full px-3 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-white text-sm"
              >
                <option value={10}>₹10 L</option>
                <option value={25}>₹25 L</option>
                <option value={50}>₹50 L</option>
                <option value={100}>₹1 Cr</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                Timer (Sec)
              </label>
              <select
                value={timerDurationSec}
                onChange={(e) => setTimerDurationSec(Number(e.target.value))}
                className="w-full px-3 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-white text-sm"
              >
                <option value={10}>10s (Blitz)</option>
                <option value={15}>15s (Fast)</option>
                <option value={20}>20s (Standard)</option>
                <option value={30}>30s (Tactical)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Category Filters & Toggles */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2 border-t border-slate-800">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">
              Player Category Filters
            </label>
            {auctionMode === 'OFFICIAL_MINI_AUCTION' ||
            seasons.find((s) => s.id === seasonId)?.code === 'IPL_2027_MINI' ? (
              <p className="text-xs text-amber-300/90 bg-amber-500/10 border border-amber-400/30 rounded-xl px-3.5 py-2.5">
                Marquee Players set + all 282 register players across Sets 1–39 are locked in exact official order (no omissions).
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {[
                  { key: 'CAPPED_INDIAN', label: 'Capped Indian' },
                  { key: 'UNCAPPED_INDIAN', label: 'Uncapped Indian' },
                  { key: 'OVERSEAS', label: 'Overseas' },
                ].map((c) => {
                  const active = selectedCategories.includes(c.key);
                  return (
                    <button
                      key={c.key}
                      type="button"
                      onClick={() => toggleCategory(c.key)}
                      className={`px-3 py-2 rounded-lg border text-xs font-semibold cursor-pointer transition ${
                        active
                          ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                          : 'bg-slate-950 border-slate-800 text-slate-400'
                      }`}
                    >
                      {c.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="space-y-3">
            <label className="flex items-center gap-3 text-xs text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={allowDuplicateTeams}
                onChange={(e) => setAllowDuplicateTeams(e.target.checked)}
                className="rounded accent-amber-500"
              />
              Allow duplicate IPL team selection within this room
            </label>

            <label className="flex items-center gap-3 text-xs text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={user?.isGuest ? true : allowGuests}
                disabled={Boolean(user?.isGuest)}
                onChange={(e) => setAllowGuests(e.target.checked)}
                className="rounded accent-amber-500"
              />
              Allow guest players to join this auction room
            </label>
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-4 rounded-xl gold-gradient-btn text-slate-950 font-display text-xl font-extrabold uppercase tracking-wider cursor-pointer disabled:opacity-50"
        >
          {submitting ? 'Creating Auction Room...' : 'Create Room & Enter Waiting Lobby'}
        </button>
      </form>
    </div>
  );
};
