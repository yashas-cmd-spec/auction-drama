import React from 'react';
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SoundProvider } from './context/SoundContext';
import { SocketProvider } from './context/SocketContext';
import { IntroProvider } from './context/IntroContext';
import { Navbar } from './components/Navbar';
import { LoginPage } from './pages/LoginPage';
import { AuthCallbackPage } from './pages/AuthCallbackPage';
import { LobbyPage } from './pages/LobbyPage';
import { PublicRoomsPage } from './pages/PublicRoomsPage';
import { CreateRoomPage } from './pages/CreateRoomPage';
import { JoinRoomPage } from './pages/JoinRoomPage';
import { RoomArenaPage } from './pages/RoomArenaPage';
import { ResultsPage } from './pages/ResultsPage';
import { PlayersDatabasePage } from './pages/PlayersDatabasePage';
import { TeamsPage } from './pages/TeamsPage';
import { ProfileSettingsPage } from './pages/ProfileSettingsPage';

const ProtectedShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen stadium-bg flex items-center justify-center">
        <p className="font-display text-2xl font-bold uppercase tracking-wider text-amber-300">
          Loading Auction Drama...
        </p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="min-h-screen stadium-bg flex flex-col">
      <Navbar />
      <main className="flex-1">{children}</main>
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <SoundProvider>
        <AuthProvider>
          <SocketProvider>
            <IntroProvider>
              <Routes>
                <Route path="/login" element={<LoginPage />} />
                <Route path="/auth-callback" element={<AuthCallbackPage />} />

                <Route
                  path="/"
                element={
                  <ProtectedShell>
                    <LobbyPage />
                  </ProtectedShell>
                }
              />
              <Route
                path="/public-rooms"
                element={
                  <ProtectedShell>
                    <PublicRoomsPage />
                  </ProtectedShell>
                }
              />
              <Route
                path="/create-room"
                element={
                  <ProtectedShell>
                    <CreateRoomPage />
                  </ProtectedShell>
                }
              />
              <Route
                path="/join-room"
                element={
                  <ProtectedShell>
                    <JoinRoomPage />
                  </ProtectedShell>
                }
              />
              <Route
                path="/room/:id"
                element={
                  <ProtectedShell>
                    <RoomArenaPage />
                  </ProtectedShell>
                }
              />
              <Route
                path="/results/:id"
                element={
                  <ProtectedShell>
                    <ResultsPage />
                  </ProtectedShell>
                }
              />
              <Route
                path="/players"
                element={
                  <ProtectedShell>
                    <PlayersDatabasePage />
                  </ProtectedShell>
                }
              />
              <Route
                path="/teams"
                element={
                  <ProtectedShell>
                    <TeamsPage />
                  </ProtectedShell>
                }
              />
              <Route
                path="/profile"
                element={
                  <ProtectedShell>
                    <ProfileSettingsPage />
                  </ProtectedShell>
                }
              />
              <Route
                path="/settings"
                element={
                  <ProtectedShell>
                    <ProfileSettingsPage />
                  </ProtectedShell>
                }
              />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </IntroProvider>
          </SocketProvider>
        </AuthProvider>
      </SoundProvider>
    </BrowserRouter>
  );
};

export default App;
