import React, { createContext, useContext, useEffect, useState } from 'react';
import { soundEngine } from '../utils/sound';

interface SoundContextValue {
  muted: boolean;
  volume: number;
  ambienceOn: boolean;
  toggleMute: () => void;
  setVolume: (v: number) => void;
  setAmbienceOn: (on: boolean) => void;
}

const SoundContext = createContext<SoundContextValue | null>(null);

export const SoundProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [muted, setMuted] = useState<boolean>(() => {
    try {
      return localStorage.getItem('ycs_sound_muted') === 'true';
    } catch {
      return false;
    }
  });
  const [volume, setVolumeState] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('ycs_sound_volume');
      return saved ? Number(saved) : 0.7;
    } catch {
      return 0.7;
    }
  });
  const [ambienceOn, setAmbienceOn] = useState<boolean>(false);

  useEffect(() => {
    soundEngine.setMuted(muted);
    try {
      localStorage.setItem('ycs_sound_muted', String(muted));
    } catch {
      // ignore
    }
  }, [muted]);

  useEffect(() => {
    soundEngine.setVolume(volume);
    try {
      localStorage.setItem('ycs_sound_volume', String(volume));
    } catch {
      // ignore
    }
  }, [volume]);

  useEffect(() => {
    if (ambienceOn && !muted) {
      soundEngine.startAmbience();
    } else {
      soundEngine.stopAmbience();
    }
  }, [ambienceOn, muted]);

  const toggleMute = () => setMuted((m) => !m);
  const setVolume = (v: number) => setVolumeState(v);

  return (
    <SoundContext.Provider
      value={{ muted, volume, ambienceOn, toggleMute, setVolume, setAmbienceOn }}
    >
      {children}
    </SoundContext.Provider>
  );
};

export function useSound() {
  const ctx = useContext(SoundContext);
  if (!ctx) throw new Error('useSound must be used inside SoundProvider');
  return ctx;
}
