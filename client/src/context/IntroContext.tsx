import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { IntroSequence } from '../components/IntroSequence';

const INTRO_SESSION_KEY = 'ycs_intro_session_shown';
const INTRO_AWAY_THRESHOLD_MS = 5 * 60 * 1000; // 5 minutes

interface IntroContextValue {
  showIntro: boolean;
  replayIntro: () => void;
  markIntroSeenForSession: () => void;
}

const IntroContext = createContext<IntroContextValue>({
  showIntro: false,
  replayIntro: () => {},
  markIntroSeenForSession: () => {},
});

export const IntroProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [showIntro, setShowIntro] = useState<boolean>(() => {
    try {
      if (typeof window !== 'undefined' && window.location.pathname === '/auth-callback') {
        return false;
      }
      // sessionStorage clears automatically when the browser/tab is closed and reopened
      return sessionStorage.getItem(INTRO_SESSION_KEY) !== 'true';
    } catch {
      return true;
    }
  });

  const lastActiveAtRef = useRef<number>(Date.now());
  const showIntroRef = useRef<boolean>(showIntro);
  showIntroRef.current = showIntro;

  const markIntroSeenForSession = useCallback(() => {
    lastActiveAtRef.current = Date.now();
    try {
      sessionStorage.setItem(INTRO_SESSION_KEY, 'true');
    } catch {
      // ignore
    }
    setShowIntro(false);
  }, []);

  const replayIntro = useCallback(() => {
    setShowIntro(true);
  }, []);

  useEffect(() => {
    const checkAwayAndTrigger = () => {
      if (showIntroRef.current) return;
      const elapsed = Date.now() - lastActiveAtRef.current;
      if (elapsed >= INTRO_AWAY_THRESHOLD_MS) {
        setShowIntro(true);
      } else {
        lastActiveAtRef.current = Date.now();
      }
    };

    const recordActivity = () => {
      if (showIntroRef.current) return;
      const now = Date.now();
      if (now - lastActiveAtRef.current >= INTRO_AWAY_THRESHOLD_MS) {
        setShowIntro(true);
      } else {
        lastActiveAtRef.current = now;
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        checkAwayAndTrigger();
      }
    };

    const handleFocus = () => {
      checkAwayAndTrigger();
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleFocus);
    window.addEventListener('pointerdown', recordActivity, { passive: true });
    window.addEventListener('keydown', recordActivity, { passive: true });
    window.addEventListener('touchstart', recordActivity, { passive: true });

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('pointerdown', recordActivity);
      window.removeEventListener('keydown', recordActivity);
      window.removeEventListener('touchstart', recordActivity);
    };
  }, []);

  return (
    <IntroContext.Provider value={{ showIntro, replayIntro, markIntroSeenForSession }}>
      {children}
      {showIntro && <IntroSequence onComplete={markIntroSeenForSession} />}
    </IntroContext.Provider>
  );
};

export function useIntro() {
  return useContext(IntroContext);
}
