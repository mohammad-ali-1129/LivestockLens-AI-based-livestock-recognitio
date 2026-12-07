import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Bell, ChevronDown, Activity, Menu, Building2, UserCheck, LogOut } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

interface HeaderProps {
  onToggleMobileSidebar?: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onToggleMobileSidebar }) => {
  const navigate = useNavigate();
  const { user, farms, activeFarmId, activeFarmName, setActiveFarmId, unreadAlertsCount, logout } = useAuth();
  const [searchValue, setSearchValue] = useState('');
  const [farmMenuOpen, setFarmMenuOpen] = useState(false);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchValue.trim();
    navigate(q ? `/animals?search=${encodeURIComponent(q)}` : '/animals');
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const avatarSrc =
    user?.profileImage ||
    user?.avatarUrl ||
    'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=200';

  return (
    <header className="h-20 bg-[#0B1724]/90 backdrop-blur-md border-b border-[rgba(120,220,255,0.12)] sticky top-0 z-30 px-4 md:px-8 flex items-center justify-between">
      <div className="flex items-center gap-4">
        <button
          onClick={onToggleMobileSidebar}
          className="md:hidden p-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800"
          aria-label="Open sidebar"
        >
          <Menu className="w-5 h-5" />
        </button>

        {/* Functional Farm Switcher */}
        <div className="relative hidden sm:block">
          <button
            type="button"
            onClick={() => setFarmMenuOpen((prev) => !prev)}
            className="flex items-center gap-2.5 px-3.5 py-1.5 rounded-lg bg-[#0D1C2A] border border-[rgba(120,220,255,0.12)] hover:border-[#2DE2E6]/40 transition-colors"
          >
            <Building2 className="w-4 h-4 text-[#2DE2E6]" />
            <div className="text-left">
              <p className="text-[10px] text-slate-400 font-medium leading-none uppercase tracking-wider">Active Location</p>
              <p className="text-xs font-semibold text-white leading-tight mt-0.5 max-w-[180px] truncate">
                {activeFarmName}
              </p>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 ml-1" />
          </button>

          {farmMenuOpen && (
            <div className="absolute left-0 mt-2 w-64 rounded-xl bg-[#0D1C2A] border border-[rgba(120,220,255,0.2)] shadow-2xl p-1.5 z-50">
              {farms.length === 0 ? (
                <div className="px-3 py-2 text-xs text-slate-400">No farms assigned</div>
              ) : (
                farms.map((farm) => (
                  <button
                    key={farm.id}
                    type="button"
                    onClick={() => {
                      setActiveFarmId(farm.id);
                      setFarmMenuOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-lg text-xs transition-colors ${
                      farm.id === activeFarmId
                        ? 'bg-[#2DE2E6]/15 text-[#2DE2E6] font-semibold'
                        : 'text-slate-300 hover:bg-[#07111D]'
                    }`}
                  >
                    <div>{farm.name}</div>
                    <div className="text-[10px] text-slate-400">{farm.location}</div>
                  </button>
                ))
              )}
            </div>
          )}
        </div>

        {/* Global Search Bar */}
        <form onSubmit={handleSearchSubmit} className="relative w-44 sm:w-64 md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchValue}
            onChange={(e) => setSearchValue(e.target.value)}
            placeholder="Search animals, RFID, breed..."
            className="w-full bg-[#0D1C2A] border border-[rgba(120,220,255,0.12)] rounded-lg pl-9 pr-3 py-1.5 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-[#2DE2E6] focus:ring-1 focus:ring-[#2DE2E6] transition-all"
          />
        </form>
      </div>

      {/* Right Header Actions */}
      <div className="flex items-center gap-3 sm:gap-4">
        <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-950/40 border border-emerald-500/30 text-emerald-400 text-xs font-mono">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_8px_#10B981]" />
          <Activity className="w-3.5 h-3.5 text-emerald-400" />
          <span>PLATFORM ONLINE</span>
        </div>

        <button
          type="button"
          onClick={() => navigate('/alerts')}
          aria-label="View alerts"
          className="relative p-2 rounded-lg bg-[#0D1C2A] border border-[rgba(120,220,255,0.12)] text-slate-300 hover:text-white hover:border-[#2DE2E6]/40 cursor-pointer transition-colors"
        >
          <Bell className="w-4 h-4" />
          {unreadAlertsCount > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-mono font-bold flex items-center justify-center">
              {unreadAlertsCount}
            </span>
          )}
        </button>

        {/* User Profile & Logout */}
        <div className="flex items-center gap-3 pl-2 sm:pl-3 border-l border-[rgba(120,220,255,0.12)]">
          <div className="relative">
            <img
              src={avatarSrc}
              alt={user?.name || 'User'}
              className="w-9 h-9 rounded-full object-cover border border-[#2DE2E6]/40 ring-2 ring-emerald-500/20"
            />
            <div className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-400 border-2 border-[#0B1724]" />
          </div>
          <div className="hidden sm:block text-left">
            <div className="flex items-center gap-1">
              <span className="text-xs font-semibold text-white">{user?.name}</span>
              <UserCheck className="w-3 h-3 text-[#2DE2E6]" />
            </div>
            <p className="text-[10px] text-slate-400 font-mono">{user?.role}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Sign Out"
            aria-label="Sign Out"
            className="p-2 rounded-lg bg-[#0D1C2A] border border-[rgba(120,220,255,0.12)] text-slate-400 hover:text-red-400 hover:border-red-500/40 transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
};
