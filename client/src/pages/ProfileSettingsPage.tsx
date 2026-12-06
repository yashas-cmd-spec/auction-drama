import React, { useState } from 'react';
import { User as UserIcon, Volume2, VolumeX, Play, Save, Check } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSound } from '../context/SoundContext';
import { useIntro } from '../context/IntroContext';
import { soundEngine } from '../utils/sound';

export const ProfileSettingsPage: React.FC = () => {
  const { user, updateDisplayName } = useAuth();
  const { muted, toggleMute, volume, setVolume } = useSound();
  const { replayIntro } = useIntro();

  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await updateDisplayName(displayName);
      soundEngine.playBid();
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (err: any) {
      setError(err.message || 'Unable to update display name');
    }
  };

  const handleReplayIntro = () => {
    soundEngine.playClick();
    replayIntro();
  };

  if (!user) return null;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.28em] text-amber-400">
          ACCOUNT & BROADCAST PREFERENCES
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase text-white flex items-center gap-2.5">
          <UserIcon className="w-7 h-7 text-amber-400" /> Profile & Settings
        </h1>
      </div>

      {/* Profile Card */}
      <form onSubmit={handleSave} className="broadcast-panel rounded-2xl p-6 space-y-5">
        <div className="flex items-center gap-4">
          <img
            src={user.avatarUrl}
            alt={user.displayName}
            className="w-16 h-16 rounded-full border-2 border-amber-400/60 object-cover"
          />
          <div>
            <h2 className="font-display text-2xl font-bold text-white uppercase">
              {user.displayName}
            </h2>
            <p className="text-xs text-slate-400">
              Auth: {user.authProvider} • ID: <span className="font-mono-num">{user.id}</span>
            </p>
          </div>
        </div>

        {error && <p className="text-xs text-red-400">{error}</p>}

        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
            Display Name
          </label>
          <div className="flex gap-3">
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              minLength={2}
              maxLength={28}
              className="flex-1 px-4 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white text-sm"
            />
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl gold-gradient-btn text-slate-950 font-display text-sm font-extrabold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
            >
              {saved ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
              {saved ? 'Saved' : 'Save'}
            </button>
          </div>
        </div>
      </form>

      {/* Audio & Cinematic Intro Settings */}
      <div className="broadcast-panel rounded-2xl p-6 space-y-5">
        <h2 className="font-display text-xl font-bold uppercase text-white">
          AUDIO & BROADCAST CONTROLS
        </h2>

        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold text-white">Master Broadcast Audio</p>
            <p className="text-xs text-slate-400">
              Auction hammer, bid alerts, countdown ticks, and stadium ambience
            </p>
          </div>
          <button
            type="button"
            onClick={toggleMute}
            className="px-4 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-bold uppercase flex items-center gap-2 cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4 text-amber-400" />}
            {muted ? 'Muted' : 'Enabled'}
          </button>
        </div>

        <div>
          <div className="flex justify-between text-xs text-slate-300 mb-1">
            <span>Master Volume</span>
            <span className="font-mono-num">{Math.round(volume * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={volume}
            onChange={(e) => setVolume(Number(e.target.value))}
            className="w-full accent-amber-500"
          />
        </div>

        <div className="pt-4 border-t border-slate-800 flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold text-white">Cinematic Introduction</p>
            <p className="text-xs text-slate-400">
              Replay the YCS Presents – Auction Drama opening broadcast sequence
            </p>
          </div>
          <button
            type="button"
            onClick={handleReplayIntro}
            className="px-4 py-2 rounded-xl bg-amber-500/15 border border-amber-400/50 text-xs font-bold uppercase text-amber-300 flex items-center gap-1.5 cursor-pointer"
          >
            <Play className="w-4 h-4" /> Replay Intro
          </button>
        </div>
      </div>
    </div>
  );
};
