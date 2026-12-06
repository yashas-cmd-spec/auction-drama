import React, { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useIntro } from '../context/IntroContext';

export const AuthCallbackPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { setSessionFromToken } = useAuth();
  const { markIntroSeenForSession } = useIntro();

  useEffect(() => {
    const token = searchParams.get('token');
    if (!token) {
      navigate('/login?error=missing_token', { replace: true });
      return;
    }
    markIntroSeenForSession();
    void setSessionFromToken(token)
      .then(() => navigate('/', { replace: true }))
      .catch(() => navigate('/login?error=invalid_token', { replace: true }));
  }, [searchParams, navigate, setSessionFromToken, markIntroSeenForSession]);

  return (
    <div className="min-h-screen stadium-bg flex items-center justify-center">
      <p className="font-display text-2xl font-bold uppercase text-amber-300">
        Signing in to YCS Presents – Auction Drama...
      </p>
    </div>
  );
};
