import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Gavel, AlertCircle } from 'lucide-react';
import { RoomStatePayload, Team } from '../types';
import { apiFetch } from '../utils/api';
import { formatCurrencyCompact } from '../utils/format';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useSound } from '../context/SoundContext';
import { soundEngine } from '../utils/sound';
import { WaitingRoomView } from '../components/WaitingRoomView';
import { LotResultBanner, SoldOverlay } from '../components/SoldOverlay';
import { VisualAuctionStage } from '../components/VisualAuctionStage';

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
    <>
      <SoldOverlay result={lotResult} />
      <VisualAuctionStage
        roomState={roomState}
        currentPlayer={currentPlayer}
        myMember={myMember}
        myTeamSquad={myTeamSquad}
        isOwner={isOwner}
        connected={connected}
        muted={muted}
        onToggleMute={toggleMute}
        secondsLeft={secondsLeft}
        timerPct={timerPct}
        lastBidSeq={lastBidSeq}
        lotResult={lotResult}
        bidToast={bidToast}
        bidError={bidError}
        bidding={bidding}
        canBid={canBid}
        bidBlockReason={bidBlockReason}
        onPlaceBid={handlePlaceBid}
        onOwnerAction={handleOwnerAction}
        onKickLive={handleKickLive}
        onNavigateResults={() => navigate(`/results/${room.id}`)}
        filteredPool={filteredPool}
        poolSearch={poolSearch}
        onPoolSearchChange={setPoolSearch}
        poolRoleFilter={poolRoleFilter}
        onPoolRoleFilterChange={setPoolRoleFilter}
        poolCatFilter={poolCatFilter}
        onPoolCatFilterChange={setPoolCatFilter}
      />
    </>
  );
};
