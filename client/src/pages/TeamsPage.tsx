import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Shield, ArrowRight } from 'lucide-react';
import { IPL_TEAMS_META } from '../data/teams';
import { apiFetch } from '../utils/api';
import { formatStatusBadge } from '../utils/format';

interface MyRoomEntry {
  id: string;
  code: string;
  name: string;
  status: string;
  myTeam: { code: string; name: string; logoUrl: string } | null;
}

export const TeamsPage: React.FC = () => {
  const navigate = useNavigate();
  const [myRooms, setMyRooms] = useState<MyRoomEntry[]>([]);

  useEffect(() => {
    void (async () => {
      try {
        const res = await apiFetch<{ rooms: MyRoomEntry[] }>('/api/rooms/mine');
        setMyRooms(res.rooms);
      } catch {
        // ignore
      }
    })();
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.28em] text-amber-400">
          OFFICIAL IPL FRANCHISES
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase text-white flex items-center gap-2.5">
          <Shield className="w-7 h-7 text-amber-400" /> My Teams & IPL Franchises
        </h1>
      </div>

      {/* User's Active / Recent Franchise Assignments */}
      {myRooms.filter((r) => r.myTeam).length > 0 && (
        <div className="broadcast-panel rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-xl font-bold uppercase text-amber-300">
            YOUR REPRESENTED TEAMS IN AUCTION ROOMS
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {myRooms
              .filter((r) => r.myTeam)
              .map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() =>
                    navigate(r.status === 'COMPLETED' ? `/results/${r.id}` : `/room/${r.id}`)
                  }
                  className="rounded-xl bg-slate-950/80 border border-slate-800 hover:border-amber-400/50 p-4 flex items-center justify-between gap-3 text-left cursor-pointer transition"
                >
                  <div className="flex items-center gap-3">
                    <img
                      src={r.myTeam!.logoUrl}
                      alt={r.myTeam!.code}
                      className="w-11 h-11 object-contain"
                    />
                    <div>
                      <p className="font-bold text-white text-sm">{r.myTeam!.name}</p>
                      <p className="text-xs text-slate-400">
                        {r.name} • {formatStatusBadge(r.status)}
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-amber-400" />
                </button>
              ))}
          </div>
        </div>
      )}

      {/* All 10 Franchises */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {IPL_TEAMS_META.map((team) => (
          <div
            key={team.code}
            className="broadcast-panel rounded-2xl p-5 flex flex-col items-center text-center border-slate-800"
            style={{ boxShadow: `0 0 28px -12px ${team.primaryColor}66` }}
          >
            <img src={team.logoUrl} alt={team.name} className="w-24 h-24 object-contain" />
            <span className="mt-3 font-display text-2xl font-extrabold text-amber-300 tracking-wider">
              {team.code}
            </span>
            <h3 className="font-bold text-sm text-white">{team.name}</h3>
            <div className="mt-3 flex items-center gap-1.5">
              <span
                className="w-4 h-4 rounded-full border border-white/20"
                style={{ backgroundColor: team.primaryColor }}
              />
              <span
                className="w-4 h-4 rounded-full border border-white/20"
                style={{ backgroundColor: team.secondaryColor }}
              />
            </div>
            <p className="mt-3 text-[10px] text-slate-500">{team.sourceNote}</p>
          </div>
        ))}
      </div>
    </div>
  );
};
