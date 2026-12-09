import React, { useEffect, useState } from 'react';
import { Player } from '../types';
import { resolvePlayerPhotoUrl } from '../utils/playerPhoto';

interface PlayerAvatarProps {
  player: Player;
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'hero';
  className?: string;
}

const COUNTRY_COLORS: Record<string, { bg: string; accent: string }> = {
  India: { bg: '#0c2340', accent: '#38bdf8' },
  Australia: { bg: '#143311', accent: '#facc15' },
  England: { bg: '#0f1f4b', accent: '#f87171' },
  'South Africa': { bg: '#0d3321', accent: '#eab308' },
  'New Zealand': { bg: '#111827', accent: '#e2e8f0' },
  'West Indies': { bg: '#3b0a1e', accent: '#fb7185' },
  'Sri Lanka': { bg: '#0b2447', accent: '#f59e0b' },
  Afghanistan: { bg: '#1e293b', accent: '#38bdf8' },
  Zimbabwe: { bg: '#3b1212', accent: '#facc15' },
  USA: { bg: '#172554', accent: '#ef4444' },
};

export const PlayerAvatar: React.FC<PlayerAvatarProps> = ({
  player,
  size = 'lg',
  className = '',
}) => {
  const [resolvedUrl, setResolvedUrl] = useState<string | null>(player.photoUrl || null);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    let active = true;
    setImgFailed(false);
    setResolvedUrl(player.photoUrl || null);

    if (!player.photoUrl) {
      void resolvePlayerPhotoUrl(player.fullName, player.photoUrl).then((url) => {
        if (active && url) {
          setResolvedUrl(url);
        }
      });
    }

    return () => {
      active = false;
    };
  }, [player.id, player.fullName, player.photoUrl]);

  const initials = player.fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  const dim =
    size === 'hero'
      ? 'w-44 h-56 sm:w-52 sm:h-64 lg:w-60 lg:h-72'
      : size === 'xl'
      ? 'w-40 h-48 sm:w-48 sm:h-56 lg:w-52 lg:h-64'
      : size === 'lg'
      ? 'w-36 h-44 sm:w-44 sm:h-52'
      : size === 'md'
      ? 'w-20 h-24'
      : 'w-14 h-16';

  if (resolvedUrl && !imgFailed) {
    return (
      <div
        className={`${dim} rounded-2xl overflow-hidden border-2 border-amber-400/75 bg-[#12072b] shadow-2xl shrink-0 ${className}`}
      >
        <img
          src={resolvedUrl}
          alt={player.fullName}
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover object-top"
        />
      </div>
    );
  }

  const theme = COUNTRY_COLORS[player.country] || { bg: '#16213e', accent: '#d4af37' };

  return (
    <div
      className={`${dim} relative rounded-2xl overflow-hidden border-2 border-amber-400/55 shadow-2xl shrink-0 flex flex-col items-center justify-center ${className}`}
      style={{
        background: `linear-gradient(170deg, ${theme.bg} 0%, #0b101d 68%, #060911 100%)`,
      }}
    >
      <div
        className="absolute inset-0 opacity-30"
        style={{
          background: `radial-gradient(circle at 50% 20%, ${theme.accent}, transparent 65%)`,
        }}
      />
      <svg viewBox="0 0 120 140" className="w-full h-full relative z-10 p-1">
        {/* Broadcast Athlete Bust */}
        <circle cx="60" cy="40" r="20" fill="#1e293b" stroke="#d4af37" strokeWidth="2.5" />
        <path
          d="M20 132 C20 88, 36 72, 60 72 C84 72, 100 88, 100 132 Z"
          fill="#1e293b"
          stroke={theme.accent}
          strokeWidth="2.2"
        />
        {/* Jersey Collar Accent */}
        <path d="M46 72 L60 88 L74 72" fill="none" stroke="#d4af37" strokeWidth="2.5" />
        {/* Role Emblem Badge on Chest */}
        <circle cx="82" cy="105" r="10" fill="#0f172a" stroke="#d4af37" strokeWidth="1.5" />
        {player.playingRole === 'BOWLER' && (
          <circle cx="82" cy="105" r="4.5" fill="#dc2626" stroke="#fca5a5" strokeWidth="1" />
        )}
        {player.playingRole === 'BATTER' && (
          <rect x="80" y="99" width="4" height="12" rx="1" fill="#facc15" transform="rotate(25 82 105)" />
        )}
        {player.playingRole === 'ALL_ROUNDER' && (
          <>
            <rect x="79" y="99" width="3.5" height="11" rx="1" fill="#facc15" transform="rotate(20 81 105)" />
            <circle cx="85" cy="107" r="3" fill="#dc2626" />
          </>
        )}
        {player.playingRole === 'WICKETKEEPER' && (
          <path d="M77 107 C77 101, 87 101, 87 107 L85 110 L79 110 Z" fill="#38bdf8" />
        )}
        <text
          x="60"
          y="47"
          textAnchor="middle"
          fill="#f6e299"
          fontSize="18"
          fontWeight="800"
          fontFamily="Barlow Condensed, sans-serif"
        >
          {initials}
        </text>
        <text
          x="52"
          y="112"
          textAnchor="middle"
          fill="#f8fafc"
          fontSize="12"
          fontWeight="800"
          letterSpacing="1.5"
          fontFamily="Barlow Condensed, sans-serif"
        >
          {player.country.slice(0, 3).toUpperCase()}
        </text>
      </svg>
    </div>
  );
};
