import React, { useState } from 'react';
import {
  Box,
  Building2,
  ChevronDown,
  ChevronUp,
  Code2,
  Columns2,
  Command,
  Cpu,
  Globe,
  GraduationCap,
  Map,
  Terminal,
  Users,
  Wallet,
} from 'lucide-react';
import { RoutePath } from '../data/siteData';

export type ModalType = 'none' | 'command' | 'twin3d' | 'sandbox' | 'wallet' | 'telemetry';

interface SuperAppDockProps {
  route: RoutePath;
  navigate: (to: RoutePath) => void;
  openModal: (m: ModalType) => void;
  dualMode: boolean;
  setDualMode: (v: boolean) => void;
}

export const SuperAppDock: React.FC<SuperAppDockProps> = ({
  route,
  navigate,
  openModal,
  dualMode,
  setDualMode,
}) => {
  const [collapsed, setCollapsed] = useState(false);

  if (collapsed) {
    return (
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50">
        <button
          onClick={() => setCollapsed(false)}
          className="flex items-center gap-2 px-4 py-2 rounded-full bg-[#071122]/95 border border-cyan-500/40 text-xs font-mono text-cyan-300 shadow-lg hover:bg-cyan-500/15 transition cursor-pointer"
        >
          <ChevronUp className="w-3.5 h-3.5" />
          <span>SuperApp Dock</span>
        </button>
      </div>
    );
  }

  const items = [
    { icon: <GraduationCap className="w-4 h-4" />, label: 'Đào tạo Academy', active: route === '/academy', onClick: () => navigate('/academy') },
    { icon: <Building2 className="w-4 h-4" />, label: 'Doanh Nghiệp', active: route === '/corporate', onClick: () => navigate('/corporate') },
    { icon: <Cpu className="w-4 h-4" />, label: 'Công Nghệ Lõi & ZKP', active: route === '/tech', onClick: () => navigate('/tech') },
    { icon: <Map className="w-4 h-4" />, label: 'Lộ Trình 2024-30', active: route === '/roadmap', onClick: () => navigate('/roadmap') },
    { icon: <Users className="w-4 h-4" />, label: 'Về Chúng Tôi', active: route === '/about', onClick: () => navigate('/about') },
    { icon: <Box className="w-4 h-4 text-cyan-300" />, label: '3D Digital Twin (Alt+3D)', active: false, onClick: () => openModal('twin3d') },
    { icon: <Code2 className="w-4 h-4 text-emerald-300" />, label: 'Code Sandbox (Alt+C)', active: false, onClick: () => openModal('sandbox') },
    { icon: <Wallet className="w-4 h-4 text-amber-300" />, label: 'Web3 & Machine DID (Alt+W)', active: false, onClick: () => openModal('wallet') },
    { icon: <Terminal className="w-4 h-4 text-purple-300" />, label: 'DePAI_OS 3D LIVE', active: route === '/os', onClick: () => navigate('/os') },
  ];

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 max-w-[96vw]">
      <div className="flex items-center gap-1 sm:gap-1.5 px-2.5 py-2 rounded-2xl bg-[#060f1e]/92 border border-cyan-500/30 shadow-[0_8px_32px_rgba(0,0,0,0.65)] backdrop-blur-xl overflow-x-auto">
        <button
          onClick={() => openModal('command')}
          title="Mở Bảng Lệnh Siêu Ứng Dụng (⌘K)"
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-cyan-500/15 border border-cyan-400/35 text-cyan-300 font-mono text-xs font-semibold hover:bg-cyan-500/25 transition shrink-0 cursor-pointer"
        >
          <Command className="w-3.5 h-3.5" />
          <span>K</span>
        </button>

        <div className="w-px h-6 bg-white/10 mx-0.5 shrink-0" />

        {items.map((item, idx) => (
          <button
            key={idx}
            onClick={item.onClick}
            title={item.label}
            className={`p-2 rounded-xl transition shrink-0 cursor-pointer ${
              item.active
                ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/40'
                : 'text-slate-300 hover:text-white hover:bg-white/10 border border-transparent'
            }`}
          >
            {item.icon}
          </button>
        ))}

        <div className="w-px h-6 bg-white/10 mx-0.5 shrink-0" />

        <button
          onClick={() => openModal('telemetry')}
          title="Super App Widget Hub • Real-Time Telemetry"
          className="relative p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition shrink-0 cursor-pointer"
        >
          <Globe className="w-4 h-4" />
          <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-purple-400 animate-pulse" />
        </button>

        <button
          onClick={() => setDualMode(!dualMode)}
          title="Dual Workspace Studio (Split Screen)"
          className={`p-2 rounded-xl transition shrink-0 cursor-pointer ${
            dualMode
              ? 'bg-purple-500/25 text-purple-200 border border-purple-400/40'
              : 'text-slate-300 hover:text-white hover:bg-white/10'
          }`}
        >
          <Columns2 className="w-4 h-4" />
        </button>

        <button
          onClick={() => setCollapsed(true)}
          title="Thu gọn SuperApp Dock"
          className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition shrink-0 cursor-pointer"
        >
          <ChevronDown className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
