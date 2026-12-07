import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Binary,
  Scan,
  Activity,
  BrainCircuit,
  Bell,
  Milk,
  Stethoscope,
  FileSpreadsheet,
  Settings,
  Shield,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

interface SidebarProps {
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ mobileOpen, onCloseMobile }) => {
  const location = useLocation();
  const { user, unreadAlertsCount } = useAuth();

  const navItems = [
    {
      name: 'Overview',
      path: '/dashboard',
      icon: LayoutDashboard,
      active: location.pathname === '/dashboard',
    },
    {
      name: 'Animals',
      path: '/animals',
      icon: Binary,
      active: location.pathname.startsWith('/animals'),
    },
    {
      name: 'Breed Identification',
      path: '/breed-identification',
      icon: Scan,
      active: location.pathname === '/breed-identification',
    },
    {
      name: 'Health & Disease',
      path: '/health',
      icon: Activity,
      active: location.pathname.startsWith('/health'),
    },
    {
      name: 'AI Insights',
      path: '/ai-insights',
      icon: BrainCircuit,
      active: location.pathname === '/ai-insights',
    },
    {
      name: 'Alerts',
      path: '/alerts',
      icon: Bell,
      active: location.pathname === '/alerts',
      count: unreadAlertsCount > 0 ? String(unreadAlertsCount) : undefined,
    },
    {
      name: 'Milk Production',
      path: '/milk-production',
      icon: Milk,
      active: location.pathname === '/milk-production',
    },
    ...(user?.role === 'VETERINARIAN' || user?.role === 'ADMIN'
      ? [
          {
            name: 'Veterinarian Portal',
            path: '/veterinarian',
            icon: Stethoscope,
            active: location.pathname === '/veterinarian',
            badge: 'VET',
          },
        ]
      : []),
    {
      name: 'Reports',
      path: '/reports',
      icon: FileSpreadsheet,
      active: location.pathname === '/reports',
    },
    {
      name: 'Settings',
      path: '/settings',
      icon: Settings,
      active: location.pathname === '/settings',
    },
  ];

  return (
    <aside
      className={`fixed top-0 left-0 bottom-0 z-40 w-64 bg-[#0B1724] border-r border-[rgba(120,220,255,0.12)] flex flex-col justify-between transition-transform duration-300 ${
        mobileOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
      }`}
    >
      <div>
        <div className="h-20 px-6 flex items-center gap-3 border-b border-[rgba(120,220,255,0.1)]">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#2DE2E6]/20 to-[#06B6D4]/10 border border-[#2DE2E6]/30 flex items-center justify-center text-[#2DE2E6] shadow-[0_0_15px_rgba(45,226,230,0.15)]">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-display font-bold text-sm tracking-wider text-white">AI LIVESTOCK</span>
              <span className="text-[10px] bg-[#2DE2E6]/10 text-[#2DE2E6] border border-[#2DE2E6]/30 px-1.5 py-0.5 rounded font-mono">
                PRO
              </span>
            </div>
            <p className="text-[10px] text-slate-400 font-medium tracking-wider">INTELLIGENCE PLATFORM</p>
          </div>
        </div>

        <nav className="p-3 space-y-1 overflow-y-auto max-h-[calc(100vh-180px)]">
          <div className="px-3 py-1.5 text-[10px] font-semibold text-slate-400 tracking-wider uppercase">
            Platform Menu
          </div>
          {navItems.map((item) => {
            const Icon = item.icon;
            const isCurrent = item.active;

            return (
              <NavLink
                key={item.name}
                to={item.path}
                onClick={onCloseMobile}
                className={`flex items-center justify-between px-3.5 py-2 rounded-lg text-xs font-medium transition-all duration-200 ${
                  isCurrent
                    ? 'bg-[#0D1C2A] text-[#2DE2E6] border border-[#2DE2E6]/30 shadow-[0_0_12px_rgba(45,226,230,0.1)]'
                    : 'text-slate-300 hover:text-white hover:bg-[#0D1C2A]/60 border border-transparent'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Icon className={`w-4 h-4 ${isCurrent ? 'text-[#2DE2E6]' : 'text-slate-400'}`} />
                  <span>{item.name}</span>
                </div>

                <div className="flex items-center gap-1.5">
                  {item.badge && (
                    <span className="text-[9px] bg-[#2DE2E6]/10 text-[#2DE2E6] px-1.5 py-0.5 rounded border border-[#2DE2E6]/30 font-mono">
                      {item.badge}
                    </span>
                  )}
                  {item.count && (
                    <span className="text-[10px] bg-red-500/20 text-red-400 border border-red-500/30 px-2 py-0.5 rounded-full font-mono font-bold">
                      {item.count}
                    </span>
                  )}
                  {isCurrent && <div className="w-1.5 h-1.5 rounded-full bg-[#2DE2E6] shadow-[0_0_8px_#2DE2E6]" />}
                </div>
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="p-3 m-3 rounded-xl bg-gradient-to-b from-[#0D1C2A]/80 to-[#07111D] border border-[rgba(120,220,255,0.12)]">
        <div className="flex items-center justify-between mb-1.5">
          <div className="flex items-center gap-2">
            <Sparkles className="w-3.5 h-3.5 text-[#2DE2E6]" />
            <span className="text-xs font-semibold text-white">AI Vision Service</span>
          </div>
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_6px_#10B981]" />
        </div>
        <p className="text-[10px] text-slate-400 leading-tight">
          FastAPI CV Pipeline & MongoDB Analytics connected.
        </p>
      </div>
    </aside>
  );
};
