import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Play,
  Volume2,
  VolumeX,
  UserCheck,
  AlertCircle,
  Sparkles,
  Gavel,
  SkipForward,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSound } from '../context/SoundContext';
import { useIntro } from '../context/IntroContext';
import { soundEngine } from '../utils/sound';
import { BrandLogo } from '../components/BrandLogo';
import { IPL_TEAMS_META } from '../data/teams';

export const LoginPage: React.FC = () => {
  const { user, providers, loginAsGuest } = useAuth();
  const { muted, toggleMute } = useSound();
  const { replayIntro, markIntroSeenForSession } = useIntro();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [guestName, setGuestName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [googleNotice, setGoogleNotice] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      navigate('/', { replace: true });
    }
  }, [user, navigate]);

  useEffect(() => {
    const errParam = searchParams.get('error');
    if (errParam) {
      setError(`Authentication notice: ${errParam.replace(/_/g, ' ')}`);
      markIntroSeenForSession();
    }
  }, [searchParams, markIntroSeenForSession]);

  const handleReplayIntro = () => {
    soundEngine.playClick();
    replayIntro();
  };

  const handleGoogleLogin = () => {
    soundEngine.playClick();
    setGoogleNotice(null);
    setError(null);
    if (!providers.googleEnabled) {
      setGoogleNotice(
        'Google OAuth credentials (GOOGLE_CLIENT_ID & GOOGLE_CLIENT_SECRET) are not configured yet in .env. Please add them to enable live Google sign-in, or continue as a Guest below.'
      );
      return;
    }
    window.location.href = '/api/auth/google';
  };

  const handleGuestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmed = guestName.trim();
    if (trimmed.length < 2) {
      setError('Please enter a display name (at least 2 characters).');
      return;
    }
    setSubmitting(true);
    try {
      soundEngine.playBid();
      await loginAsGuest(trimmed);
      navigate('/');
    } catch (err: any) {
      setError(err.message || 'Unable to sign in as guest');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen stadium-bg flex flex-col justify-between px-4 py-6 sm:px-8">
      {/* Top Bar */}
      <div className="max-w-6xl w-full mx-auto flex items-center justify-between">
        <div className="flex items-center gap-3">
          <BrandLogo size="sm" />
          <div>
            <p className="text-[10px] font-bold tracking-[0.28em] text-amber-400 uppercase">
              YCS PRESENTS
            </p>
            <p className="font-display text-xl font-extrabold tracking-wider text-white uppercase">
              AUCTION DRAMA
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleReplayIntro}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900/90 border border-slate-700 text-xs font-semibold text-amber-300 hover:border-amber-400/60 transition cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" /> Replay Intro
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              toggleMute();
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900/90 border border-slate-700 text-xs font-semibold text-slate-200 hover:border-amber-400/60 transition cursor-pointer"
          >
            {muted ? <VolumeX className="w-3.5 h-3.5 text-red-400" /> : <Volume2 className="w-3.5 h-3.5 text-amber-400" />}
            {muted ? 'Sound Off' : 'Sound On'}
          </button>
        </div>
      </div>

      {/* Main Auth Stage */}
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55 }}
        className="max-w-5xl w-full mx-auto my-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
      >
        {/* Left Branding & Intro Summary */}
        <div className="lg:col-span-6 space-y-5 text-center lg:text-left">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-400/30 text-amber-300 text-xs font-bold tracking-widest uppercase">
            <Sparkles className="w-3.5 h-3.5" />
            OFFICIAL IPL AUCTION SIMULATION
          </div>

          <div className="flex flex-col sm:flex-row items-center lg:items-start gap-5">
            <BrandLogo size="lg" />
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.3em] text-amber-400">
                YCS PRESENTS
              </p>
              <h1 className="font-display text-4xl sm:text-5xl font-extrabold uppercase tracking-wide gold-shimmer-text leading-none mt-1">
                AUCTION DRAMA
              </h1>
              <p className="mt-2 text-sm sm:text-base font-medium text-slate-300">
                “Where Every Bid Creates History.”
              </p>
            </div>
          </div>

          <p className="text-sm text-slate-300 leading-relaxed">
            Step into the IPL auction hall with friends in real-time multiplayer. Manage your
            franchise purse, outbid rivals on marquee stars and uncapped gems, watch the auctioneer
            drop the hammer, and build a championship-winning squad.
          </p>

          {/* 10 Team Mini Strip */}
          <div className="pt-2">
            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-slate-400 mb-2.5">
              10 OFFICIAL IPL FRANCHISES
            </p>
            <div className="flex flex-wrap justify-center lg:justify-start gap-2">
              {IPL_TEAMS_META.map((team) => (
                <div
                  key={team.code}
                  title={team.name}
                  className="w-10 h-10 rounded-lg bg-slate-900/80 border border-slate-800 p-1.5 flex items-center justify-center"
                >
                  <img src={team.logoUrl} alt={team.code} className="w-full h-full object-contain" />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Login Panel */}
        <div className="lg:col-span-6 broadcast-panel rounded-2xl p-6 sm:p-8 border-amber-400/30">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="font-display text-2xl font-bold uppercase tracking-wide text-white">
                ENTER THE AUCTION HALL
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Sign in with Google or choose a display name as a guest
              </p>
            </div>
            <Gavel className="w-7 h-7 text-amber-400" />
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-red-500/15 border border-red-500/40 text-red-200 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
              <span>{error}</span>
            </div>
          )}

          {googleNotice && (
            <div className="mb-4 p-3 rounded-xl bg-amber-500/15 border border-amber-400/40 text-amber-200 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
              <span>{googleNotice}</span>
            </div>
          )}

          {/* Google OAuth Button */}
          <button
            type="button"
            onClick={handleGoogleLogin}
            className="w-full py-3 px-4 rounded-xl bg-white text-slate-900 font-semibold text-sm flex items-center justify-center gap-3 hover:bg-slate-100 transition shadow-lg cursor-pointer"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
            Continue with Google
            {!providers.googleEnabled && (
              <span className="text-[10px] px-2 py-0.5 rounded bg-slate-200 text-slate-600 uppercase font-bold">
                Needs OAuth Key
              </span>
            )}
          </button>

          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-slate-800" />
            <span className="text-[11px] font-bold uppercase tracking-widest text-slate-500">
              OR PLAY AS GUEST
            </span>
            <div className="h-px flex-1 bg-slate-800" />
          </div>

          <form onSubmit={handleGuestSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="guest-name"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5"
              >
                Choose Your Auction Display Name
              </label>
              <input
                id="guest-name"
                type="text"
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                placeholder="e.g. Captain Yashas"
                maxLength={28}
                className="w-full px-4 py-3 rounded-xl bg-slate-950/90 border border-slate-700 text-white placeholder-slate-500 focus:outline-none focus:border-amber-400 transition text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 px-5 rounded-xl gold-gradient-btn text-slate-950 font-display text-lg font-extrabold uppercase tracking-wider flex items-center justify-center gap-2 transition disabled:opacity-50 cursor-pointer"
            >
              <UserCheck className="w-5 h-5" />
              {submitting ? 'Entering Auction Lobby...' : 'Continue as Guest'}
            </button>
          </form>

          <div className="mt-5 pt-4 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
            <span>Returning players keep session automatically</span>
            <button
              type="button"
              onClick={handleReplayIntro}
              className="text-amber-400 hover:underline flex items-center gap-1 cursor-pointer"
            >
              Watch Intro <SkipForward className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </motion.div>

      <footer className="max-w-6xl w-full mx-auto text-center text-xs text-slate-500">
        YCS PRESENTS – AUCTION DRAMA • Real-Time Multiplayer IPL Auction Simulation
      </footer>
    </div>
  );
};
