import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Home,
  Globe,
  PlusCircle,
  KeyRound,
  Shield,
  User as UserIcon,
  Settings,
  Volume2,
  VolumeX,
  LogOut,
  Menu,
  X,
  Database,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSound } from '../context/SoundContext';
import { useSocket } from '../context/SocketContext';
import { BrandLogo } from './BrandLogo';
import { soundEngine } from '../utils/sound';

export const Navbar: React.FC = () => {
  const { user, logout } = useAuth();
  const { muted, toggleMute } = useSound();
  const { connected } = useSocket();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { to: '/', label: 'Home', icon: Home },
    { to: '/public-rooms', label: 'Public Rooms', icon: Globe },
    { to: '/create-room', label: 'Create Room', icon: PlusCircle },
    { to: '/join-room', label: 'Join Room', icon: KeyRound },
    { to: '/teams', label: 'My Teams', icon: Shield },
    { to: '/players', label: 'Players DB', icon: Database },
    { to: '/profile', label: 'Profile', icon: UserIcon },
    { to: '/settings', label: 'Settings', icon: Settings },
  ];

  const handleLogout = async () => {
    soundEngine.playClick();
    await logout();
    navigate('/login');
  };

  return (
    <header className="sticky top-0 z-40 border-b border-amber-500/20 bg-[#060911]/90 backdrop-blur-xl">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <Link
          to="/"
          onClick={() => soundEngine.playClick()}
          className="flex items-center gap-3 shrink-0 group"
        >
          <BrandLogo size="xs" />
          <div className="leading-none">
            <span className="block text-[10px] font-bold tracking-[0.28em] text-amber-400 uppercase">
              YCS PRESENTS
            </span>
            <span className="font-display text-xl font-extrabold tracking-wider uppercase text-white group-hover:text-amber-300 transition">
              AUCTION DRAMA
            </span>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden lg:flex items-center gap-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = location.pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => soundEngine.playClick()}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold tracking-wide transition ${
                  active
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-2.5">
          <div
            className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-900 border border-slate-800 text-[11px] font-medium"
            title={connected ? 'Real-time Socket Connected' : 'Connecting...'}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                connected ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-amber-400 animate-pulse'
              }`}
            />
            <span className="text-slate-300">{connected ? 'LIVE' : 'SYNC'}</span>
          </div>

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              toggleMute();
            }}
            className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 hover:text-amber-300 hover:border-amber-400/40 transition cursor-pointer"
            title={muted ? 'Unmute Sound' : 'Mute Sound'}
          >
            {muted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4 text-amber-400" />}
          </button>

          {user && (
            <div className="hidden sm:flex items-center gap-2 pl-2 border-l border-slate-800">
              <img
                src={user.avatarUrl}
                alt={user.displayName}
                className="w-8 h-8 rounded-full border border-amber-400/50 object-cover"
              />
              <div className="leading-tight max-w-[110px]">
                <p className="text-xs font-semibold text-white truncate">{user.displayName}</p>
                <p className="text-[10px] text-amber-400/90 uppercase font-semibold">
                  {user.isGuest ? 'Guest' : user.role}
                </p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="p-1.5 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition cursor-pointer"
                title="Sign Out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="lg:hidden p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-200 cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-slate-800 bg-[#080c16] px-4 py-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = location.pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => {
                  soundEngine.playClick();
                  setMobileOpen(false);
                }}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-semibold ${
                  active ? 'bg-amber-500/20 text-amber-300' : 'text-slate-300'
                }`}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </Link>
            );
          })}
          {user && (
            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-semibold text-red-400 hover:bg-red-500/10"
            >
              <LogOut className="w-4 h-4" /> Sign Out ({user.displayName})
            </button>
          )}
        </div>
      )}
    </header>
  );
};
