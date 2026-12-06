import React, { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX, SkipForward, Play } from 'lucide-react';
import { useSound } from '../context/SoundContext';
import { soundEngine } from '../utils/sound';
import { BrandLogo } from './BrandLogo';

interface IntroSequenceProps {
  onComplete: () => void;
}

const INTRO_VIDEO_SRC = '/assets/branding/gemini_generated_video_abd0d5a4.mp4';

export const IntroSequence: React.FC<IntroSequenceProps> = ({ onComplete }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const { muted, volume } = useSound();

  const [videoMuted, setVideoMuted] = useState<boolean>(muted);
  const [needsInteraction, setNeedsInteraction] = useState<boolean>(false);
  const [progress, setProgress] = useState<number>(0);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    video.volume = volume;
    video.muted = muted;
    setVideoMuted(muted);

    const startPlayback = async () => {
      try {
        await video.play();
        setNeedsInteraction(false);
      } catch {
        // Browser blocked unmuted autoplay on initial load: fall back to muted autoplay cleanly
        try {
          video.muted = true;
          setVideoMuted(true);
          await video.play();
          setNeedsInteraction(false);
        } catch {
          setNeedsInteraction(true);
        }
      }
    };

    void startPlayback();
  }, [muted, volume]);

  const handleToggleVideoSound = async () => {
    const video = videoRef.current;
    if (!video) return;
    const nextMuted = !videoMuted;
    video.muted = nextMuted;
    video.volume = volume;
    setVideoMuted(nextMuted);
    if (video.paused) {
      await video.play().catch(() => {});
    }
  };

  const handleManualPlay = async () => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = videoMuted;
    await video.play().catch(() => {});
    setNeedsInteraction(false);
  };

  const handleTimeUpdate = () => {
    const video = videoRef.current;
    if (!video || !video.duration) return;
    setProgress(Math.min(100, (video.currentTime / video.duration) * 100));
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#04060c] flex items-center justify-center overflow-hidden">
      {/* Fullscreen Intro Video */}
      <video
        ref={videoRef}
        src={INTRO_VIDEO_SRC}
        playsInline
        autoPlay
        preload="auto"
        onTimeUpdate={handleTimeUpdate}
        onEnded={onComplete}
        onError={onComplete}
        className="w-full h-full object-contain md:object-cover select-none"
      />

      {/* Subtle Vignette Overlay for Broadcast Controls Readability */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/55" />

      {/* Top-Left Brand Watermark */}
      <div className="pointer-events-none absolute top-5 left-5 z-20 flex items-center gap-3">
        <BrandLogo size="xs" />
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.28em] text-amber-400">
            YCS PRESENTS
          </p>
          <p className="font-display text-lg font-extrabold uppercase tracking-wider text-white leading-none">
            AUCTION DRAMA
          </p>
        </div>
      </div>

      {/* Top-Right Controls: Sound & Skip */}
      <div className="absolute top-5 right-5 z-20 flex items-center gap-2.5">
        <button
          type="button"
          onClick={handleToggleVideoSound}
          className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-slate-950/85 border border-slate-700/80 text-xs font-semibold tracking-wider uppercase text-slate-100 hover:border-amber-400/70 transition cursor-pointer backdrop-blur-md"
        >
          {videoMuted ? (
            <>
              <VolumeX className="w-4 h-4 text-red-400" />
              Unmute Audio
            </>
          ) : (
            <>
              <Volume2 className="w-4 h-4 text-amber-400" />
              Sound On
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onComplete();
          }}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-500/20 border border-amber-400/60 text-xs font-bold tracking-widest uppercase text-amber-300 hover:bg-amber-500/30 transition cursor-pointer backdrop-blur-md"
        >
          Skip Intro <SkipForward className="w-4 h-4" />
        </button>
      </div>

      {/* Fallback Play Button if Browser Blocks Autoplay */}
      {needsInteraction && (
        <button
          type="button"
          onClick={handleManualPlay}
          className="absolute z-30 px-7 py-4 rounded-2xl gold-gradient-btn text-slate-950 font-display text-xl font-extrabold uppercase tracking-wider flex items-center gap-2.5 shadow-2xl cursor-pointer"
        >
          <Play className="w-6 h-6" /> Play Intro
        </button>
      )}

      {/* Bottom Progress Bar */}
      <div className="pointer-events-none absolute bottom-0 left-0 right-0 z-20">
        <div className="px-6 pb-3 flex items-center justify-between text-[11px] uppercase tracking-[0.22em] text-slate-300/85 font-semibold">
          <span>“Where Every Bid Creates History.”</span>
          <span>Intro Preview</span>
        </div>
        <div className="h-1 bg-slate-900/90">
          <div
            className="h-full bg-gradient-to-r from-amber-500 to-yellow-300 transition-all duration-150"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
    </div>
  );
};
