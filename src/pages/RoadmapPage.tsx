import React, { useState } from 'react';
import { DataNotice } from '../components/DataNotice';
import { CheckCircle2, ChevronDown, Clock, Download, Layers, Sliders } from 'lucide-react';
import { ROADMAP_PHASES, RoutePath } from '../data/siteData';

export type RoadmapSection = 'header' | 'progress' | 'workspace';

interface RoadmapPageProps {
  navigate: (to: RoutePath) => void;
  section?: RoadmapSection;
}

export const RoadmapPage: React.FC<RoadmapPageProps> = ({ navigate, section }) => {
  const visible = (name: RoadmapSection) => !section || section === name;
  const [view, setView] = useState<'timeline' | 'pillars' | 'stack' | 'simulator'>('timeline');
  const [expanded, setExpanded] = useState<string[]>(['PHASE 03']);
  const [simNodes, setSimNodes] = useState(8492);

  const toggle = (p: string) =>
    setExpanded((prev) => (prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]));

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(ROADMAP_PHASES, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'depai-roadmap-2024-2030.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className={section ? "max-w-7xl mx-auto px-4 sm:px-6 py-4" : "max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8"}>
      {visible('header') && <DataNotice />}
      {visible('header') && (

      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="space-y-2">
          <div className="font-mono text-xs text-cyan-400 tracking-widest">ROADMAP ĐỊNH HƯỚNG · DỰ KIẾN</div>
          <h1 className="font-display text-3xl sm:text-5xl font-bold text-white">
            Lộ Trình Phát Triển Kỹ Thuật &amp; Sản Phẩm
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => navigate('/tech')}
            className="px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-xs font-mono text-slate-200 hover:border-cyan-400/40 cursor-pointer"
          >
            Công Nghệ L1
          </button>
          <button
            onClick={() => navigate('/os')}
            className="px-4 py-2 rounded-xl bg-cyan-500/15 border border-cyan-400/40 text-xs font-mono text-cyan-300 cursor-pointer"
          >
            RobotOS 3D
          </button>
          <button
            onClick={exportJson}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-xs font-mono text-emerald-300 hover:bg-emerald-500/10 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Xuất JSON</span>
          </button>
        </div>
      </div>

      )}

      {visible('progress') && (

      <div className="cyber-card-glow rounded-2xl p-6 grid sm:grid-cols-4 gap-4 items-center">
        <div className="sm:col-span-2 space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="font-display font-bold text-white">Tiến Độ Tổng Thể Kiến Trúc</span>
            <span className="font-mono font-bold text-cyan-300">70% Hoàn Thiện</span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-white/10 overflow-hidden">
            <div className="h-full w-[70%] rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400" />
          </div>
        </div>
        <div className="font-mono text-xs space-y-1">
          <div className="text-emerald-400">● 5 Hoàn Thành</div>
          <div className="text-cyan-300">● 1 Đang Chạy</div>
        </div>
        <div className="font-mono text-xs space-y-1">
          <div className="text-slate-400">● 3 Kế Hoạch</div>
          <div className="text-white font-semibold">Tổng: 9 Hạng Mục</div>
        </div>
      </div>

      )}

      {visible('workspace') && (
      <>
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'timeline', label: '1. Dòng Thời Gian Trực Quan (Timeline)' },
          { id: 'pillars', label: '2. Ma Trận 4 Trụ Cột Kỹ Thuật (Pillars)' },
          { id: 'stack', label: '3. Cấu Trúc Phân Tầng Hệ Thống (Stack)' },
          { id: 'simulator', label: '4. Mô Phỏng Năng Lực Mở Rộng (Simulator)' },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setView(t.id as typeof view)}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-medium transition cursor-pointer ${
              view === t.id
                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/40'
                : 'bg-white/5 text-slate-400 border border-white/10 hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* View Content */}
      {view === 'simulator' ? (
        <div className="cyber-card rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex items-center gap-2 text-cyan-300 font-mono text-xs">
            <Sliders className="w-4 h-4" />
            <span>SCALABILITY &amp; M2M THROUGHPUT SIMULATOR</span>
          </div>
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-slate-300">Số lượng Edge Nodes hoạt động</span>
              <span className="font-mono font-bold text-cyan-300">{simNodes.toLocaleString()} Nodes</span>
            </div>
            <input
              type="range"
              min={1000}
              max={1000000}
              step={1000}
              value={simNodes}
              onChange={(e) => setSimNodes(Number(e.target.value))}
              className="w-full accent-cyan-400"
            />
          </div>
          <div className="grid sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-white/[0.04] border border-white/10">
              <div className="font-mono text-xs text-slate-400">ZKP PROOFS / 24H</div>
              <div className="font-display text-2xl font-bold text-purple-300 mt-1">
                {Math.round(simNodes * 150).toLocaleString()}
              </div>
            </div>
            <div className="p-4 rounded-xl bg-white/[0.04] border border-white/10">
              <div className="font-mono text-xs text-slate-400">ƯỚC TÍNH DOANH THU M2M / NĂM</div>
              <div className="font-display text-2xl font-bold text-emerald-400 mt-1">
                ${((simNodes * 295) / 1_000_000).toFixed(2)}M
              </div>
            </div>
            <div className="p-4 rounded-xl bg-white/[0.04] border border-white/10">
              <div className="font-mono text-xs text-slate-400">ĐỘ TRỄ TRUNG BÌNH</div>
              <div className="font-display text-2xl font-bold text-cyan-300 mt-1">
                {(11.5 + Math.log10(simNodes) * 0.45).toFixed(1)} ms
              </div>
            </div>
          </div>
        </div>
      ) : view === 'stack' ? (
        <div className="grid md:grid-cols-2 gap-4">
          {[
            { layer: 'Layer 4 · M2M Economy & Settlement', items: 'peaq Substrate L1, W3C DID, LayerZero V2, Base L2 Escrow' },
            { layer: 'Layer 3 · ZKP Privacy & Attestation', items: 'Circom 2.1, Groth16 BN254, Purge-by-Default SRAM Zeroize' },
            { layer: 'Layer 2 · Edge AI & Kinematics', items: 'VLA INT4, SLAM 2D/3D LiDAR, Pure Pursuit, 3D Digital Twin' },
            { layer: 'Layer 1 · Hardware & RobotOS Kernel', items: 'Linux RT-PREEMPT <18µs, Rust no_std, CAN-FD, ATECC608A' },
          ].map((s, i) => (
            <div key={i} className="cyber-card rounded-2xl p-5 flex items-start gap-3">
              <Layers className="w-5 h-5 text-cyan-400 mt-0.5 shrink-0" />
              <div>
                <div className="font-display font-bold text-white">{s.layer}</div>
                <div className="font-mono text-xs text-slate-400 mt-1">{s.items}</div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          {ROADMAP_PHASES.map((p) => {
            const isOpen = expanded.includes(p.phase);
            return (
              <div key={p.phase} className="cyber-card rounded-2xl overflow-hidden">
                <button
                  onClick={() => toggle(p.phase)}
                  className="w-full p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-left hover:bg-white/[0.03] transition cursor-pointer"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-300 border border-cyan-400/30">
                        {p.phase}
                      </span>
                      <span className="font-mono text-xs text-slate-400">{p.period}</span>
                      <span
                        className={`inline-flex items-center gap-1 font-mono text-[10px] px-2 py-0.5 rounded ${
                          p.status === 'done'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : p.status === 'in_progress'
                            ? 'bg-amber-500/15 text-amber-300'
                            : 'bg-white/10 text-slate-400'
                        }`}
                      >
                        {p.status === 'done' ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                        {p.status === 'done' ? 'HOÀN THÀNH' : p.status === 'in_progress' ? 'ĐANG CHẠY' : 'KẾ HOẠCH'}
                      </span>
                    </div>
                    <h3 className="font-display text-xl font-bold text-white">{p.title}</h3>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="font-mono text-xs text-cyan-300">{p.kpi}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                    />
                  </div>
                </button>

                {isOpen && (
                  <div className="px-5 pb-5 pt-2 border-t border-white/10 space-y-4">
                    <div className="flex flex-wrap gap-2">
                      {p.tags.map((tag) => (
                        <span
                          key={tag}
                          className="px-2.5 py-1 rounded-md bg-white/5 border border-white/10 font-mono text-[11px] text-slate-300"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                    <ul className="space-y-1.5 text-sm text-slate-300">
                      {p.deliverables.map((d, idx) => (
                        <li key={idx}>• {d}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
      </>
      )}

    </div>
  );
};
