import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Gavel,
  Pause,
  Play,
  Flag,
  Clock,
  Users,
  Search,
  Volume2,
  VolumeX,
  Radio,
  AlertCircle,
  Trophy,
  UserX,
  CheckCircle2,
} from 'lucide-react';
import { RoomStatePayload, Team } from '../types';
import { apiFetch } from '../utils/api';
import {
  formatCategory,
  formatCurrency,
  formatCurrencyCompact,
  formatRole,
} from '../utils/format';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useSound } from '../context/SoundContext';
import { soundEngine } from '../utils/sound';
import { WaitingRoomView } from '../components/WaitingRoomView';
import { AuctioneerStage } from '../components/AuctioneerStage';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { AuctionRoundTable } from '../components/AuctionRoundTable';
import { LotResultBanner, SoldOverlay } from '../components/SoldOverlay';
import { SquadPanel } from '../components/SquadPanel';
import { IPL_TEAMS_META } from '../data/teams';

export const RoomArenaPage: React.FC = () => {
  const { id: roomId } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { socket, connected } = useSocket();
  const { muted, toggleMute, setAmbienceOn } = useSound();

  const [roomState, setRoomState] = useState<RoomStatePayload | null>(null);
  const [teams, setTeams] = useState<Team[]>([]);
  const [loading, setLoading] = useState(true);
  const [fatalError, setFatalError] = useState<string | null>(null);
  const [bidError, setBidError] = useState<string | null>(null);
  const [bidding, setBidding] = useState(false);

  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [lastBidSeq, setLastBidSeq] = useState(0);
  const [lotResult, setLotResult] = useState<LotResultBanner | null>(null);
  const [bidToast, setBidToast] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<'SQUADS' | 'POOL' | 'FEED'>('SQUADS');
  const [poolSearch, setPoolSearch] = useState('');
  const [poolRoleFilter, setPoolRoleFilter] = useState('ALL');
  const [poolCatFilter, setPoolCatFilter] = useState('ALL');

  const lastTickRef = useRef<number>(-1);

  const loadInitialState = useCallback(async () => {
    if (!roomId) return;
    try {
      const [stateRes, teamsRes] = await Promise.all([
        apiFetch<RoomStatePayload>(`/api/rooms/${roomId}`),
        apiFetch<{ teams: Team[] }>('/api/players/teams'),
      ]);
      setClockOffsetMs(stateRes.serverNow - Date.now());
      setRoomState(stateRes);
      setTeams(teamsRes.teams);
      setFatalError(null);
    } catch (err: any) {
      setFatalError(err.message || 'Unable to access this auction room');
    } finally {
      setLoading(false);
    }
  }, [roomId]);

  useEffect(() => {
    void loadInitialState();
  }, [loadInitialState]);

  // Enable subtle stadium ambience while inside live auction arena
  useEffect(() => {
    if (roomState?.room.status === 'LIVE_AUCTION') {
      setAmbienceOn(true);
    } else {
      setAmbienceOn(false);
    }
    return () => setAmbienceOn(false);
  }, [roomState?.room.status, setAmbienceOn]);

  // Socket subscription & real-time event listeners
  useEffect(() => {
    if (!socket || !roomId) return;

    const subscribe = () => {
      socket.emit('room:subscribe', { roomId }, (ack: any) => {
        if (ack?.error) {
          setFatalError(ack.error);
        } else if (ack?.state) {
          setClockOffsetMs(ack.state.serverNow - Date.now());
          setRoomState(ack.state);
        }
      });
    };

    subscribe();
    socket.on('connect', subscribe);

    const onState = (state: RoomStatePayload) => {
      setClockOffsetMs(state.serverNow - Date.now());
      setRoomState(state);
    };

    const onBidPlaced = (payload: {
      amountLakhs: number;
      team: Team;
      bidderName: string;
      playerName: string;
    }) => {
      soundEngine.playBid();
      setLastBidSeq((n) => n + 1);
      setBidError(null);
      setBidToast(
        `${payload.team.code} bid ${formatCurrencyCompact(payload.amountLakhs)} (${payload.bidderName})`
      );
      setTimeout(() => setBidToast(null), 2600);
    };

    const onPlayerResult = (payload: LotResultBanner) => {
      setLotResult(payload);
      if (payload.status === 'SOLD') {
        soundEngine.playSoldFanfare();
      } else {
        soundEngine.playUnsold();
      }
      setTimeout(() => setLotResult(null), 3200);
    };

    const onKicked = (payload: { roomId: string; reason: string }) => {
      if (payload.roomId === roomId) {
        setFatalError(payload.reason || 'You were removed from the room by the owner.');
      }
    };

    const onClosed = (payload: { roomId: string }) => {
      if (payload.roomId === roomId) {
        setFatalError('This auction room was closed by the room owner.');
      }
    };

    const onCompleted = (payload: { roomId: string }) => {
      if (payload.roomId === roomId) {
        setTimeout(() => navigate(`/results/${roomId}`), 1500);
      }
    };

    socket.on('room:state', onState);
    socket.on('auction:bid_placed', onBidPlaced);
    socket.on('auction:player_result', onPlayerResult);
    socket.on('room:kicked', onKicked);
    socket.on('room:closed', onClosed);
    socket.on('auction:completed', onCompleted);

    return () => {
      socket.emit('room:unsubscribe', { roomId });
      socket.off('connect', subscribe);
      socket.off('room:state', onState);
      socket.off('auction:bid_placed', onBidPlaced);
      socket.off('auction:player_result', onPlayerResult);
      socket.off('room:kicked', onKicked);
      socket.off('room:closed', onClosed);
      socket.off('auction:completed', onCompleted);
    };
  }, [socket, roomId, navigate]);

  // Redirect if auction already completed
  useEffect(() => {
    if (roomState?.room.status === 'COMPLETED' && !lotResult) {
      const t = setTimeout(() => navigate(`/results/${roomId}`), 900);
      return () => clearTimeout(t);
    }
  }, [roomState?.room.status, lotResult, navigate, roomId]);

  // Server-synchronized countdown timer
  useEffect(() => {
    const auction = roomState?.auction;
    if (!auction) return;

    if (auction.status === 'PAUSED' && auction.pausedRemainingMs) {
      setSecondsLeft(Math.ceil(auction.pausedRemainingMs / 1000));
      return;
    }

    if (auction.status !== 'LIVE' || !auction.timerEndsAt) {
      setSecondsLeft(0);
      return;
    }

    const updateTick = () => {
      const serverNowEst = Date.now() + clockOffsetMs;
      const remSec = Math.max(0, Math.ceil((auction.timerEndsAt! - serverNowEst) / 1000));
      setSecondsLeft(remSec);
      if (remSec > 0 && remSec <= 5 && remSec !== lastTickRef.current) {
        lastTickRef.current = remSec;
        soundEngine.playCountdownTick(remSec <= 3);
      }
      if (remSec > 5) {
        lastTickRef.current = -1;
      }
    };

    updateTick();
    const interval = setInterval(updateTick, 200);
    return () => clearInterval(interval);
  }, [roomState?.auction, clockOffsetMs]);

  const myMember = useMemo(
    () => roomState?.room.members.find((m) => m.userId === user?.id) || null,
    [roomState, user?.id]
  );

  const myTeamSquad = useMemo(() => {
    if (!roomState?.auction || !myMember?.team) return null;
    return (
      roomState.auction.teamSquads.find((ts) => ts.teamId === myMember.team!.id) || null
    );
  }, [roomState?.auction, myMember?.team]);

  const filteredPool = useMemo(() => {
    if (!roomState?.auction) return [];
    const q = poolSearch.trim().toLowerCase();
    return roomState.auction.pool.filter((ap) => {
      if (poolRoleFilter !== 'ALL' && ap.player.playingRole !== poolRoleFilter) return false;
      if (poolCatFilter === 'MARQUEE') {
        if (!ap.player.isMarquee) return false;
      } else if (poolCatFilter === 'MARQUEE_INDIAN') {
        if (!ap.player.isMarquee || ap.player.isOverseas) return false;
      } else if (poolCatFilter === 'MARQUEE_OVERSEAS') {
        if (!ap.player.isMarquee || !ap.player.isOverseas) return false;
      } else if (poolCatFilter !== 'ALL' && ap.player.category !== poolCatFilter) {
        return false;
      }
      if (
        q &&
        !ap.player.fullName.toLowerCase().includes(q) &&
        !ap.player.country.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [roomState?.auction, poolSearch, poolRoleFilter, poolCatFilter]);

  const handlePlaceBid = () => {
    if (!socket || !roomState?.auction?.currentPlayer || !roomId) return;
    setBidError(null);
    setBidding(true);
    socket.emit(
      'auction:place_bid',
      {
        roomId,
        expectedAmountLakhs: roomState.auction.nextBidLakhs,
      },
      (ack: { ok?: boolean; error?: string }) => {
        setBidding(false);
        if (ack?.error) {
          setBidError(ack.error);
          setTimeout(() => setBidError(null), 4000);
        }
      }
    );
  };

  const handleOwnerAction = async (action: 'pause' | 'resume' | 'hammer' | 'end') => {
    if (!roomId) return;
    soundEngine.playClick();
    try {
      await apiFetch(`/api/rooms/${roomId}/${action}`, { method: 'POST' });
    } catch (err: any) {
      setBidError(err.message || `Action ${action} failed`);
    }
  };

  const handleKickLive = async (targetUserId: string) => {
    if (!roomId) return;
    soundEngine.playClick();
    try {
      await apiFetch(`/api/rooms/${roomId}/kick`, {
        method: 'POST',
        body: JSON.stringify({ targetUserId }),
      });
    } catch (err: any) {
      setBidError(err.message || 'Unable to kick participant');
    }
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center">
        <div className="text-center space-y-3">
          <Gavel className="w-10 h-10 text-amber-400 mx-auto animate-bounce" />
          <p className="font-display text-2xl font-bold uppercase tracking-wider text-white">
            Entering Auction Hall...
          </p>
        </div>
      </div>
    );
  }

  if (fatalError || !roomState) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16">
        <div className="broadcast-panel rounded-2xl p-8 text-center border-red-500/40 space-y-4">
          <AlertCircle className="w-12 h-12 text-red-400 mx-auto" />
          <h2 className="font-display text-3xl font-extrabold uppercase text-white">
            ACCESS UNAVAILABLE
          </h2>
          <p className="text-sm text-slate-300">{fatalError || 'Room not found.'}</p>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="px-6 py-3 rounded-xl gold-gradient-btn text-slate-950 font-display font-extrabold uppercase tracking-wider cursor-pointer"
          >
            Return to Main Lobby
          </button>
        </div>
      </div>
    );
  }

  // Waiting Lobby Phase
  if (roomState.room.status === 'WAITING' || roomState.room.status === 'STARTING_SOON') {
    return (
      <WaitingRoomView
        roomState={roomState}
        teams={teams}
        currentUserId={user!.id}
        onStateUpdate={setRoomState}
        onRoomClosed={() => navigate('/')}
      />
    );
  }

  const { room, auction } = roomState;
  const isOwner = room.ownerId === user?.id;
  const currentAp = auction?.currentPlayer || null;
  const currentPlayer = currentAp?.player || null;

  const isHighestBidder = Boolean(
    myMember?.team && auction?.highestBidderTeamId === myMember.team.id
  );
  const canAfford = Boolean(
    myTeamSquad && auction && myTeamSquad.purseRemainingLakhs >= auction.nextBidLakhs
  );
  const squadFull = Boolean(
    myTeamSquad && myTeamSquad.playersCount >= room.settings.maxSquadSize
  );
  const overseasFull = Boolean(
    myTeamSquad &&
      currentPlayer?.isOverseas &&
      myTeamSquad.overseasCount >= room.settings.maxOverseas
  );

  const canBid =
    Boolean(myMember?.team) &&
    auction?.status === 'LIVE' &&
    Boolean(currentPlayer) &&
    secondsLeft > 0 &&
    !isHighestBidder &&
    canAfford &&
    !squadFull &&
    !overseasFull &&
    !bidding;

  let bidBlockReason = '';
  if (!myMember?.team) bidBlockReason = 'Spectator mode (no team assigned)';
  else if (auction?.status === 'PAUSED') bidBlockReason = 'Auction is paused';
  else if (isHighestBidder) bidBlockReason = 'You hold the highest bid';
  else if (squadFull) bidBlockReason = 'No squad slots remaining';
  else if (overseasFull) bidBlockReason = 'No overseas slots remaining';
  else if (!canAfford) bidBlockReason = 'Insufficient purse';
  else if (secondsLeft <= 0) bidBlockReason = 'Closing lot...';

  const timerPct =
    room.settings.timerDurationSec > 0
      ? Math.min(100, (secondsLeft / room.settings.timerDurationSec) * 100)
      : 0;

  return (
    <div className="max-w-[1440px] mx-auto px-3 sm:px-5 py-4 space-y-4">
      <SoldOverlay result={lotResult} />

      {/* Top Broadcast Strip */}
      <div className="broadcast-panel rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 border-amber-400/35">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-red-600/20 border border-red-500/50 text-red-300 text-xs font-extrabold uppercase tracking-wider">
            <Radio className="w-3.5 h-3.5 animate-pulse" />
            {auction?.status === 'PAUSED' ? 'PAUSED' : 'LIVE AUCTION'}
          </div>
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-extrabold uppercase text-white leading-none">
              {room.name}
            </h1>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {room.season.name} • Sold: {auction?.soldCount || 0} • Unsold:{' '}
              {auction?.unsoldCount || 0} • Remaining: {auction?.remainingCount || 0}
              {!connected && ' • Reconnecting...'}
            </p>
          </div>
        </div>

        {/* Owner Live Controls & Sound */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={toggleMute}
            className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-1.5 cursor-pointer"
          >
            {muted ? <VolumeX className="w-3.5 h-3.5 text-red-400" /> : <Volume2 className="w-3.5 h-3.5 text-amber-400" />}
            {muted ? 'Muted' : 'Audio'}
          </button>

          {isOwner && auction && auction.status !== 'COMPLETED' && (
            <>
              {auction.status === 'LIVE' ? (
                <button
                  type="button"
                  onClick={() => handleOwnerAction('pause')}
                  className="px-3 py-1.5 rounded-lg bg-amber-500/15 border border-amber-400/50 text-xs font-bold uppercase text-amber-300 flex items-center gap-1.5 cursor-pointer"
                >
                  <Pause className="w-3.5 h-3.5" /> Pause
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleOwnerAction('resume')}
                  className="px-3 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/50 text-xs font-bold uppercase text-emerald-300 flex items-center gap-1.5 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" /> Resume
                </button>
              )}

              {currentPlayer && (
                <button
                  type="button"
                  onClick={() => handleOwnerAction('hammer')}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 border border-amber-400/40 text-xs font-bold uppercase text-amber-300 flex items-center gap-1.5 cursor-pointer"
                >
                  <Gavel className="w-3.5 h-3.5" /> Hammer Now
                </button>
              )}

              <button
                type="button"
                onClick={() => handleOwnerAction('end')}
                className="px-3 py-1.5 rounded-lg bg-red-500/15 border border-red-500/40 text-xs font-bold uppercase text-red-300 flex items-center gap-1.5 cursor-pointer"
              >
                <Flag className="w-3.5 h-3.5" /> End Auction
              </button>
            </>
          )}

          {room.status === 'COMPLETED' && (
            <button
              type="button"
              onClick={() => navigate(`/results/${room.id}`)}
              className="px-4 py-1.5 rounded-lg gold-gradient-btn text-slate-950 text-xs font-extrabold uppercase flex items-center gap-1.5 cursor-pointer"
            >
              <Trophy className="w-3.5 h-3.5" /> View Results
            </button>
          )}
        </div>
      </div>

      {/* Main Two-Column Arena */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Left/Center Stage (8 cols) */}
        <div className="xl:col-span-8 space-y-4">
          <AuctioneerStage
            player={currentPlayer}
            currentBidLakhs={auction?.currentBidLakhs || 0}
            highestTeam={auction?.highestBidderTeam || null}
            status={
              lotResult
                ? lotResult.status === 'SOLD'
                  ? 'HAMMER_SOLD'
                  : 'HAMMER_UNSOLD'
                : auction?.status === 'PAUSED'
                ? 'PAUSED'
                : currentPlayer
                ? 'LIVE'
                : 'WAITING'
            }
          />

          {/* Main Player & Live Bidding Stage */}
          <div className="broadcast-panel rounded-2xl p-5 sm:p-6 border-amber-400/40 relative overflow-hidden">
            {/* Timer Progress Bar */}
            <div className="absolute top-0 left-0 right-0 h-1.5 bg-slate-900">
              <div
                className={`h-full transition-all duration-200 ${
                  secondsLeft <= 5 ? 'bg-red-500' : 'bg-gradient-to-r from-amber-500 to-yellow-300'
                }`}
                style={{ width: `${timerPct}%` }}
              />
            </div>

            {currentPlayer ? (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center pt-1">
                {/* Player Portrait & Specs */}
                <div className="md:col-span-7 flex flex-col sm:flex-row items-center sm:items-start gap-5">
                  <PlayerAvatar player={currentPlayer} size="lg" />

                  <div className="text-center sm:text-left space-y-2 flex-1">
                    <div className="flex flex-wrap justify-center sm:justify-start items-center gap-2">
                      {currentPlayer.setCode === 'MARQUEE' ? (
                        <span className="px-2.5 py-0.5 rounded bg-amber-500/25 border border-amber-400 text-amber-200 text-[11px] font-extrabold uppercase tracking-wider">
                          MARQUEE PLAYERS SET
                        </span>
                      ) : (
                        currentPlayer.setNumber &&
                        currentPlayer.setCode && (
                          <span className="px-2.5 py-0.5 rounded bg-red-600/25 border border-red-400/50 text-red-200 text-[11px] font-extrabold uppercase tracking-wider">
                            SET {currentPlayer.setNumber} • {currentPlayer.setCode} • LOT #{currentPlayer.registerOrder}
                          </span>
                        )
                      )}
                      {currentPlayer.isMarquee && currentPlayer.setCode !== 'MARQUEE' && (
                        <span className="px-2.5 py-0.5 rounded bg-amber-500/25 border border-amber-400 text-amber-200 text-[11px] font-extrabold uppercase tracking-wider">
                          MARQUEE
                        </span>
                      )}
                      <span className="px-2.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-amber-300 text-[11px] font-bold uppercase tracking-wider">
                        {currentPlayer.cuaStatus || formatCategory(currentPlayer.category)}
                      </span>
                      <span className="px-2.5 py-0.5 rounded bg-slate-800 text-slate-200 text-[11px] font-bold uppercase tracking-wider">
                        {formatRole(currentPlayer.playingRole)}
                      </span>
                    </div>

                    <h2 className="font-display text-3xl sm:text-4xl font-extrabold uppercase text-white leading-none">
                      {currentPlayer.fullName}
                    </h2>

                    <p className="text-sm font-semibold text-amber-300 flex flex-wrap items-center justify-center sm:justify-start gap-2">
                      <span>
                        {currentPlayer.country}
                        {currentPlayer.stateAssociation ? ` (${currentPlayer.stateAssociation})` : ''}
                        {currentPlayer.age ? ` • Age ${currentPlayer.age}` : ''}
                      </span>
                      {currentPlayer.previousTeamCode && (() => {
                        const prevTeam = IPL_TEAMS_META.find(
                          (t) => t.code === currentPlayer.previousTeamCode
                        );
                        return (
                          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-200">
                            {prevTeam && (
                              <img
                                src={prevTeam.logoUrl}
                                alt={prevTeam.code}
                                className="w-4 h-4 object-contain"
                              />
                            )}
                            2026 Team: {currentPlayer.previousTeamCode}
                          </span>
                        );
                      })()}
                    </p>

                    {(currentPlayer.testCaps !== null ||
                      currentPlayer.odiCaps !== null ||
                      currentPlayer.t20Caps !== null ||
                      currentPlayer.iplCaps !== null) && (
                      <div className="flex flex-wrap justify-center sm:justify-start gap-2 text-[11px] text-slate-300">
                        {currentPlayer.testCaps !== null && currentPlayer.testCaps !== undefined && (
                          <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800">
                            Test: <strong>{currentPlayer.testCaps}</strong>
                          </span>
                        )}
                        {currentPlayer.odiCaps !== null && currentPlayer.odiCaps !== undefined && (
                          <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800">
                            ODI: <strong>{currentPlayer.odiCaps}</strong>
                          </span>
                        )}
                        {currentPlayer.t20Caps !== null && currentPlayer.t20Caps !== undefined && (
                          <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800">
                            T20I: <strong>{currentPlayer.t20Caps}</strong>
                          </span>
                        )}
                        {currentPlayer.iplCaps !== null && currentPlayer.iplCaps !== undefined && (
                          <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800">
                            IPL: <strong>{currentPlayer.iplCaps}</strong>
                          </span>
                        )}
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2 pt-2 text-xs">
                      <div className="rounded-lg bg-slate-950/80 border border-slate-800 px-3 py-2">
                        <span className="block text-[10px] text-slate-400 uppercase">Batting</span>
                        <span className="font-semibold text-slate-200">
                          {currentPlayer.battingStyle}
                        </span>
                      </div>
                      <div className="rounded-lg bg-slate-950/80 border border-slate-800 px-3 py-2">
                        <span className="block text-[10px] text-slate-400 uppercase">Bowling</span>
                        <span className="font-semibold text-slate-200">
                          {currentPlayer.bowlingStyle}
                        </span>
                      </div>
                    </div>

                    <div className="pt-1 flex flex-wrap justify-center sm:justify-start items-center gap-3 text-xs text-slate-400">
                      <span>
                        Base Price:{' '}
                        <strong className="text-white font-mono-num">
                          {formatCurrency(currentPlayer.basePriceLakhs)}
                        </strong>
                      </span>
                      {currentPlayer.previousAuctionPriceLakhs !== null && (
                        <span>
                          • Last Season:{' '}
                          <strong className="text-slate-200 font-mono-num">
                            {formatCurrencyCompact(currentPlayer.previousAuctionPriceLakhs)}
                          </strong>
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Live Bid Scoreboard & Countdown */}
                <div className="md:col-span-5 rounded-2xl bg-slate-950/90 border border-amber-400/35 p-5 text-center space-y-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold uppercase tracking-widest text-slate-400">
                      {auction?.highestBidderTeam ? 'CURRENT BID' : 'OPENING BASE'}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-mono-num font-bold ${
                        secondsLeft <= 5
                          ? 'bg-red-500/20 text-red-300 border border-red-500/50 animate-pulse'
                          : 'bg-slate-900 text-amber-300 border border-slate-700'
                      }`}
                    >
                      <Clock className="w-3.5 h-3.5" /> {secondsLeft}s
                    </span>
                  </div>

                  <motion.div
                    key={auction?.currentBidLakhs || currentPlayer.basePriceLakhs}
                    initial={{ scale: 0.85, opacity: 0.5 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="font-display text-4xl sm:text-5xl font-extrabold gold-shimmer-text font-mono-num tracking-tight"
                  >
                    {auction?.currentBidLakhs
                      ? formatCurrency(auction.currentBidLakhs)
                      : formatCurrency(currentPlayer.basePriceLakhs)}
                  </motion.div>

                  <div className="pt-2 border-t border-slate-800/80">
                    <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-slate-400">
                      HIGHEST BIDDER
                    </p>
                    {auction?.highestBidderTeam ? (
                      <div className="mt-2 inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-xl bg-slate-900 border border-amber-400/40">
                        <img
                          src={auction.highestBidderTeam.logoUrl}
                          alt={auction.highestBidderTeam.code}
                          className="w-7 h-7 object-contain"
                        />
                        <span className="font-display text-lg font-bold uppercase text-white">
                          {auction.highestBidderTeam.name}
                        </span>
                      </div>
                    ) : (
                      <p className="mt-1 text-sm font-semibold text-slate-400">
                        No Bids Placed Yet
                      </p>
                    )}
                  </div>

                  {/* Bid Notification Toast */}
                  <AnimatePresence>
                    {bidToast && (
                      <motion.div
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        className="py-1.5 px-3 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-semibold"
                      >
                        {bidToast}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            ) : (
              <div className="py-16 text-center text-slate-400">
                <Gavel className="w-10 h-10 text-amber-400 mx-auto mb-2 animate-pulse" />
                <p className="font-display text-2xl font-bold uppercase text-white">
                  Preparing Next Lot...
                </p>
              </div>
            )}

            {/* Live Bid Controls Bar */}
            {myMember?.team && myTeamSquad && (
              <div className="mt-5 pt-4 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <img
                    src={myMember.team.logoUrl}
                    alt={myMember.team.code}
                    className="w-11 h-11 object-contain"
                  />
                  <div>
                    <p className="text-xs font-bold uppercase text-white">
                      {myMember.team.name} ({myMember.team.code})
                    </p>
                    <p className="text-xs text-slate-400">
                      Purse Left:{' '}
                      <strong className="text-emerald-300 font-mono-num">
                        {formatCurrencyCompact(myTeamSquad.purseRemainingLakhs)}
                      </strong>{' '}
                      • Slots Left:{' '}
                      <strong className="text-amber-300 font-mono-num">
                        {myTeamSquad.availableSlots ??
                          Math.max(0, room.settings.maxSquadSize - myTeamSquad.playersCount)}
                      </strong>{' '}
                      • OS Left:{' '}
                      <strong className="text-sky-300 font-mono-num">
                        {myTeamSquad.availableOverseasSlots ??
                          Math.max(0, room.settings.maxOverseas - myTeamSquad.overseasCount)}
                      </strong>{' '}
                      • Squad: {myTeamSquad.playersCount}/{room.settings.maxSquadSize}
                    </p>
                  </div>
                </div>

                <div className="flex flex-col items-stretch sm:items-end gap-1.5 w-full sm:w-auto">
                  <button
                    type="button"
                    disabled={!canBid}
                    onClick={handlePlaceBid}
                    className="px-7 py-3.5 rounded-xl gold-gradient-btn text-slate-950 font-display text-xl font-extrabold uppercase tracking-wider flex items-center justify-center gap-2.5 disabled:opacity-40 cursor-pointer transition active:scale-95"
                  >
                    <Gavel className="w-5 h-5" />
                    {bidding
                      ? 'Placing Bid...'
                      : canBid && auction
                      ? `BID ${formatCurrencyCompact(auction.nextBidLakhs)}`
                      : bidBlockReason || 'Bid Unavailable'}
                  </button>
                  {auction && currentPlayer && (
                    <span className="text-[11px] text-slate-400 text-center sm:text-right">
                      Increment: +{formatCurrencyCompact(room.settings.bidIncrementLakhs)} • Next:{' '}
                      {formatCurrencyCompact(auction.nextBidLakhs)}
                    </span>
                  )}
                </div>
              </div>
            )}

            {bidError && (
              <div className="mt-3 p-2.5 rounded-xl bg-red-500/15 border border-red-500/40 text-red-200 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                {bidError}
              </div>
            )}
          </div>

          {/* Virtual 10-Team Round Table */}
          {auction && (
            <AuctionRoundTable
              teamSquads={auction.teamSquads}
              highestBidderTeamId={auction.highestBidderTeamId}
              currentBidLakhs={auction.currentBidLakhs}
              currentPlayer={currentPlayer}
              myTeamId={myMember?.team?.id || null}
              lastBidSeq={lastBidSeq}
            />
          )}
        </div>

        {/* Right Side Drawer / Tabs (4 cols) */}
        <div className="xl:col-span-4 space-y-4">
          {/* Tab Switcher */}
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-900/90 border border-slate-800">
            {[
              { id: 'SQUADS', label: 'Squads' },
              { id: 'POOL', label: 'Player Pool' },
              { id: 'FEED', label: 'Live Feed' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setActiveTab(t.id as 'SQUADS' | 'POOL' | 'FEED');
                }}
                className={`py-2 rounded-lg text-xs font-bold uppercase tracking-wider cursor-pointer transition ${
                  activeTab === t.id
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {activeTab === 'SQUADS' && auction && (
            <SquadPanel
              teamSquads={auction.teamSquads}
              maxSquadSize={room.settings.maxSquadSize}
              maxOverseas={room.settings.maxOverseas}
              defaultTeamId={myMember?.team?.id}
            />
          )}

          {activeTab === 'POOL' && auction && (
            <div className="broadcast-panel rounded-2xl p-4 space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={poolSearch}
                  onChange={(e) => setPoolSearch(e.target.value)}
                  placeholder="Search player or country..."
                  className="w-full pl-9 pr-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-amber-400"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <select
                  value={poolRoleFilter}
                  onChange={(e) => setPoolRoleFilter(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-200"
                >
                  <option value="ALL">All Roles</option>
                  <option value="BATTER">Batters</option>
                  <option value="BOWLER">Bowlers</option>
                  <option value="ALL_ROUNDER">All-Rounders</option>
                  <option value="WICKETKEEPER">Wicketkeepers</option>
                </select>
                <select
                  value={poolCatFilter}
                  onChange={(e) => setPoolCatFilter(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-200"
                >
                  <option value="ALL">All Categories</option>
                  <option value="MARQUEE">★ Marquee Players (All)</option>
                  <option value="MARQUEE_INDIAN">★ Indian Marquee Players</option>
                  <option value="MARQUEE_OVERSEAS">★ Overseas Marquee Players</option>
                  <option value="CAPPED_INDIAN">Capped Indian</option>
                  <option value="UNCAPPED_INDIAN">Uncapped Indian</option>
                  <option value="OVERSEAS">Overseas</option>
                </select>
              </div>

              <div className="max-h-[420px] overflow-y-auto space-y-1.5 pr-1">
                {filteredPool.map((ap) => (
                  <div
                    key={ap.id}
                    className={`rounded-lg px-3 py-2 border text-xs flex items-center justify-between gap-2 ${
                      ap.status === 'ACTIVE'
                        ? 'bg-amber-500/15 border-amber-400'
                        : 'bg-slate-950/75 border-slate-800/80'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-white truncate">
                        {ap.player.registerOrder && ap.player.registerOrder > 0
                          ? `#${ap.player.registerOrder} `
                          : ''}
                        {ap.player.fullName}
                        {ap.player.isMarquee && (
                          <span className="ml-1.5 px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[9px] font-bold uppercase">
                            MARQUEE
                          </span>
                        )}
                      </p>
                      <p className="text-[10px] text-slate-400">
                        {ap.player.setCode === 'MARQUEE'
                          ? 'Marquee Set • '
                          : ap.player.setNumber && ap.player.setCode
                          ? `Set ${ap.player.setNumber} (${ap.player.setCode}) • `
                          : ''}
                        {ap.player.country} • {formatRole(ap.player.playingRole)} • Base{' '}
                        {formatCurrencyCompact(ap.player.basePriceLakhs)}
                      </p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase shrink-0 ${
                        ap.status === 'SOLD'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : ap.status === 'UNSOLD'
                          ? 'bg-slate-800 text-slate-400'
                          : ap.status === 'ACTIVE'
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-slate-900 text-slate-300'
                      }`}
                    >
                      {ap.status === 'SOLD' && ap.winningTeam
                        ? `${ap.winningTeam.code} ${formatCurrencyCompact(ap.finalBidLakhs)}`
                        : ap.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'FEED' && (
            <div className="broadcast-panel rounded-2xl p-4 space-y-3">
              <h3 className="font-display text-lg font-bold uppercase text-white">
                LIVE AUCTION ACTIVITY
              </h3>
              <div className="max-h-[460px] overflow-y-auto space-y-2 pr-1">
                {roomState.events.map((ev) => (
                  <div
                    key={ev.id}
                    className="rounded-lg bg-slate-950/80 border border-slate-800/80 px-3 py-2 text-xs"
                  >
                    <p className="text-slate-200">{ev.message}</p>
                    <span className="text-[10px] text-slate-500">
                      {new Date(ev.createdAt).toLocaleTimeString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Connected Room Participants + Owner Kick */}
          <div className="broadcast-panel rounded-2xl p-4 space-y-2.5">
            <h3 className="font-display text-base font-bold uppercase text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-amber-400" />
              ROOM MEMBERS ({room.members.length})
            </h3>
            <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
              {room.members.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-2 text-xs px-2.5 py-1.5 rounded-lg bg-slate-950/75 border border-slate-800/70"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        m.connectionStatus === 'CONNECTED' ? 'bg-emerald-400' : 'bg-slate-500'
                      }`}
                    />
                    <span className="font-semibold text-white truncate">{m.displayName}</span>
                    {m.team && (
                      <span className="text-[10px] font-bold text-amber-300">({m.team.code})</span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {m.isOwner && <CheckCircle2 className="w-3.5 h-3.5 text-amber-400" />}
                    {isOwner && !m.isOwner && (
                      <button
                        type="button"
                        onClick={() => handleKickLive(m.userId)}
                        title={`Kick ${m.displayName}`}
                        className="p-1 rounded text-red-400 hover:bg-red-500/15 cursor-pointer"
                      >
                        <UserX className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
