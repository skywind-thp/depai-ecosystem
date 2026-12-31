import React, { useState } from 'react';
import { BookOpen, Building2, ChevronDown, ChevronUp, Command, Cpu, Map, Terminal } from 'lucide-react';
import type { ModalType, RoutePath } from '../shared/types/ui';
import { DOCK_ROUTES } from '../app/routes';

export type { ModalType };

interface SuperAppDockProps {
  route: RoutePath;
  navigate: (to: RoutePath) => void;
  openModal: (modal: ModalType) => void;
}

const DOCK_ICONS: Partial<Record<RoutePath, React.ComponentType<{ className?: string }>>> = {
  '/corporate': Building2,
  '/tech': Cpu,
  '/os': Terminal,
  '/academy': BookOpen,
  '/roadmap': Map,
};

const ITEMS = DOCK_ROUTES.map((item) => ({
  path: item.path,
  label: item.path === '/os' ? 'RobotOS demo' : item.label.VI,
  icon: DOCK_ICONS[item.path] || Building2,
}));

export const SuperAppDock: React.FC<SuperAppDockProps> = ({ route, navigate, openModal }) => {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className="quick-dock" aria-label="Truy cập nhanh">
      {collapsed ? (
        <button type="button" onClick={() => setCollapsed(false)} className="dock-expand" aria-label="Mở thanh truy cập nhanh">
          <ChevronUp className="h-4 w-4" /> <span>Truy cập nhanh</span>
        </button>
      ) : (
        <div className="dock-surface">
          <button type="button" onClick={() => openModal('command')} className="dock-command" title="Mở bảng lệnh (Ctrl/⌘ + K)" aria-label="Mở bảng lệnh">
            <Command className="h-4 w-4" /><span className="hidden sm:inline">Tìm nhanh</span>
          </button>
          <span className="dock-divider" aria-hidden="true" />
          {ITEMS.map(({ path, label, icon: Icon }) => (
            <button key={path} type="button" onClick={() => navigate(path)} title={label} aria-label={label} aria-current={route === path ? 'page' : undefined} className={`dock-item ${route === path ? 'dock-item-active' : ''}`}>
              <Icon className="h-4 w-4" /><span className="hidden 2xl:inline">{label}</span>
            </button>
          ))}
          <button type="button" onClick={() => setCollapsed(true)} className="dock-collapse" title="Thu gọn" aria-label="Thu gọn thanh truy cập nhanh"><ChevronDown className="h-4 w-4" /></button>
        </div>
      )}
    </div>
  );
};
