import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { KeyRound, AlertCircle, ArrowRight } from 'lucide-react';
import { RoomStatePayload } from '../types';
import { apiFetch } from '../utils/api';
import { soundEngine } from '../utils/sound';

export const JoinRoomPage: React.FC = () => {
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleaned = code.trim().toUpperCase();
    if (cleaned.length < 4) {
      setError('Please enter a valid room code (e.g., X7K9P2).');
      return;
    }

    setLoading(true);
    try {
      soundEngine.playBid();
      const res = await apiFetch<RoomStatePayload>('/api/rooms/join-code', {
        method: 'POST',
        body: JSON.stringify({ code: cleaned }),
      });
      navigate(`/room/${res.room.id}`);
    } catch (err: any) {
      setError(err.message || 'Invalid room code. Unable to enter.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto px-4 py-14">
      <div className="broadcast-panel rounded-2xl p-6 sm:p-8 border-amber-400/35">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-11 h-11 rounded-xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-center">
            <KeyRound className="w-6 h-6 text-amber-400" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-amber-400">
              PRIVATE OR PUBLIC ACCESS
            </p>
            <h1 className="font-display text-3xl font-extrabold uppercase text-white">
              JOIN AUCTION ROOM
            </h1>
          </div>
        </div>

        <p className="text-xs text-slate-400 mb-6">
          Enter the 6-character room code shared by the room host to enter the waiting lobby.
        </p>

        {error && (
          <div className="mb-4 p-3.5 rounded-xl bg-red-500/15 border border-red-500/40 text-red-200 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-400 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleJoin} className="space-y-4">
          <div>
            <label
              htmlFor="room-code"
              className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5"
            >
              Room Code
            </label>
            <input
              id="room-code"
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="ENTER CODE (E.G. A9B4C2)"
              maxLength={12}
              className="w-full px-4 py-3.5 rounded-xl bg-slate-950 border border-slate-700 text-center font-mono-num text-xl font-bold tracking-[0.3em] text-amber-300 placeholder-slate-600 focus:outline-none focus:border-amber-400 uppercase"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 rounded-xl gold-gradient-btn text-slate-950 font-display text-lg font-extrabold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {loading ? 'Verifying Room Code...' : 'Enter Room'}
            <ArrowRight className="w-5 h-5" />
          </button>
        </form>
      </div>
    </div>
  );
};
