import React, { useState } from 'react';
import { Activity, Box, CheckCircle2, Code2, Command, Play, Wallet, X } from 'lucide-react';
import { RoutePath } from '../data/siteData';
import { ModalType } from './SuperAppDock';

interface GlobalModalsProps {
  modal: ModalType;
  close: () => void;
  navigate: (to: RoutePath) => void;
}

export const GlobalModals: React.FC<GlobalModalsProps> = ({ modal, close, navigate }) => {
  const [cmdQuery, setCmdQuery] = useState('');
  const [robotType, setRobotType] = useState<'6-DOF' | 'AMR'>('6-DOF');
  const [renderStyle, setRenderStyle] = useState<'Solid' | 'Wire' | 'Holo'>('Holo');
  const [sandboxPreset, setSandboxPreset] = useState(0);
  const [sandboxRan, setSandboxRan] = useState(false);
  const [rpcNet, setRpcNet] = useState('peaq Krest Testnet');
  const [connectedWallet, setConnectedWallet] = useState<string | null>(null);

  if (modal === 'none') return null;

  const commands: { label: string; hint: string; action: () => void }[] = [
    { label: 'Tổng Quan Doanh Nghiệp (Corporate)', hint: '#/corporate', action: () => { navigate('/corporate'); close(); } },
    { label: 'Công Nghệ Lõi L1 & ZKP Whitepaper', hint: '#/tech', action: () => { navigate('/tech'); close(); } },
    { label: 'Lộ Trình Phát Triển 2024-2030', hint: '#/roadmap', action: () => { navigate('/roadmap'); close(); } },
    { label: 'RobotOS 3D LIVE Cockpit', hint: '#/os', action: () => { navigate('/os'); close(); } },
    { label: 'Học Viện DePAI Master Academy (108 Bài)', hint: '#/academy', action: () => { navigate('/academy'); close(); } },
    { label: 'Cổng Đối Tác Node (60 Cụm)', hint: '#/partner', action: () => { navigate('/partner'); close(); } },
    { label: 'Về Chúng Tôi (About Us & Contact)', hint: '#/about', action: () => { navigate('/about'); close(); } },
    { label: 'CMS Quản Trị Viên', hint: '#/admin', action: () => { navigate('/admin'); close(); } },
  ].filter((c) => !cmdQuery.trim() || c.label.toLowerCase().includes(cmdQuery.toLowerCase()));

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4" onClick={close}>
      <div
        className="w-full max-w-2xl rounded-2xl bg-[#060f1e] border border-cyan-500/40 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between bg-white/[0.02]">
          <div className="flex items-center gap-2 font-mono text-xs font-bold text-cyan-300">
            {modal === 'command' && <><Command className="w-4 h-4" /> BẢNG LỆNH SIÊU ỨNG DỤNG (⌘K)</>}
            {modal === 'twin3d' && <><Box className="w-4 h-4" /> 3D DIGITAL TWIN • ROBOT KINEMATICS SIMULATOR</>}
            {modal === 'sandbox' && <><Code2 className="w-4 h-4" /> INTERACTIVE CODE SANDBOX &amp; TEST SUITE</>}
            {modal === 'wallet' && <><Wallet className="w-4 h-4" /> CỔNG KẾT NỐI WEB3 &amp; MACHINE DID</>}
            {modal === 'telemetry' && <><Activity className="w-4 h-4" /> SUPER APP WIDGET HUB • REAL-TIME TELEMETRY</>}
          </div>
          <button onClick={close} className="text-slate-400 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {modal === 'command' && (
            <>
              <input
                autoFocus
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                placeholder="Tìm phân hệ, bài học, lệnh hệ thống..."
                className="w-full px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm text-white focus:outline-none focus:border-cyan-400"
              />
              <div className="space-y-1.5 max-h-72 overflow-y-auto">
                {commands.map((c) => (
                  <button
                    key={c.hint}
                    onClick={c.action}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.03] hover:bg-cyan-500/15 border border-white/5 hover:border-cyan-400/35 flex items-center justify-between text-left transition cursor-pointer"
                  >
                    <span className="text-sm text-slate-200">{c.label}</span>
                    <span className="font-mono text-[11px] text-cyan-400">{c.hint}</span>
                  </button>
                ))}
              </div>
            </>
          )}

          {modal === 'twin3d' && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2 font-mono text-xs">
                {(['6-DOF', 'AMR'] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => setRobotType(t)}
                    className={`px-3 py-1.5 rounded-lg border cursor-pointer ${
                      robotType === t ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200' : 'bg-white/5 border-white/10 text-slate-400'
                    }`}
                  >
                    {t === '6-DOF' ? 'Robot 6-DOF' : 'Xe Tự Hành AMR'}
                  </button>
                ))}
                {(['Solid', 'Wire', 'Holo'] as const).map((s) => (
                  <button
                    key={s}
                    onClick={() => setRenderStyle(s)}
                    className={`px-3 py-1.5 rounded-lg border cursor-pointer ${
                      renderStyle === s ? 'bg-purple-500/20 border-purple-400 text-purple-200' : 'bg-white/5 border-white/10 text-slate-400'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
              <div className="h-56 rounded-xl bg-[#010409] border border-cyan-500/25 flex flex-col items-center justify-center font-mono text-xs text-cyan-300 space-y-2">
                <Box className="w-12 h-12 text-cyan-400 animate-pulse" />
                <div>MODEL: {robotType} · RENDER: {renderStyle.toUpperCase()} · 60 FPS</div>
                <div className="text-slate-400">J1: 42.1° · J2: -18.5° · J3: 90.0° · Torque: 12.4 Nm</div>
              </div>
            </div>
          )}

          {modal === 'sandbox' && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2 font-mono text-xs">
                {['Forward Kinematics 2D/3D', 'Ring Buffer O(1)', 'Volatile Purge-by-Default'].map((p, i) => (
                  <button
                    key={p}
                    onClick={() => { setSandboxPreset(i); setSandboxRan(false); }}
                    className={`px-3 py-1.5 rounded-lg border cursor-pointer ${
                      sandboxPreset === i ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200' : 'bg-white/5 border-white/10 text-slate-400'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
              <button
                onClick={() => setSandboxRan(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 font-mono text-xs font-bold cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" /> Chạy Kiểm Thử ARM Cortex-M
              </button>
              {sandboxRan && (
                <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-400/35 font-mono text-xs text-emerald-300 space-y-1">
                  <div>✓ 3/3 Test Cases PASSED · 48 CPU Cycles · 1.2 µs · Heap: 0 Bytes</div>
                </div>
              )}
            </div>
          )}

          {modal === 'wallet' && (
            <div className="space-y-4">
              <div>
                <div className="font-mono text-xs text-slate-400 mb-2">CHỌN MẠNG RPC</div>
                <div className="grid grid-cols-2 gap-2 font-mono text-xs">
                  {['peaq Krest Testnet', 'DePAI Hà Nội RPC', 'Substrate Local Node', 'In-Memory RPC Mock'].map((r) => (
                    <button
                      key={r}
                      onClick={() => setRpcNet(r)}
                      className={`p-2.5 rounded-xl border text-left cursor-pointer ${
                        rpcNet === r ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200' : 'bg-white/5 border-white/10 text-slate-400'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <div className="font-mono text-xs text-slate-400 mb-2">KẾT NỐI VÍ WEB3</div>
                <div className="grid grid-cols-2 gap-2 font-mono text-xs">
                  {['Polkadot{.js}', 'Talisman', 'SubWallet', 'MetaMask / Rabby'].map((w) => (
                    <button
                      key={w}
                      onClick={() => setConnectedWallet(w)}
                      className="p-3 rounded-xl bg-white/5 border border-white/10 hover:border-amber-400/50 text-white text-left cursor-pointer"
                    >
                      {w}
                    </button>
                  ))}
                </div>
              </div>
              {connectedWallet && (
                <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-400/40 font-mono text-xs text-emerald-300 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Đã kết nối {connectedWallet} trên {rpcNet} (did:peaq:5GrwvaEF...)</span>
                </div>
              )}
            </div>
          )}

          {modal === 'telemetry' && (
            <div className="grid sm:grid-cols-2 gap-3 font-mono text-xs">
              <div className="p-4 rounded-xl bg-white/[0.04] border border-white/10 space-y-1">
                <div className="text-cyan-400">6-DOF JOINT TELEMETRY</div>
                <div className="text-white">J1..J6 Torque: 12.4 Nm (Nominal)</div>
                <div className="text-slate-400">Control Loop: 1,000 Hz · 4.8 µs Jitter</div>
              </div>
              <div className="p-4 rounded-xl bg-white/[0.04] border border-white/10 space-y-1">
                <div className="text-emerald-400">WASM HEAP / STACK PROFILER</div>
                <div className="text-white">Static Arena: 412 / 4096 Bytes</div>
                <div className="text-slate-400">Dynamic Malloc: 0 Calls (Zero-Malloc)</div>
              </div>
              <div className="p-4 rounded-xl bg-white/[0.04] border border-white/10 space-y-1">
                <div className="text-purple-400">PEAQ DID &amp; POPW STATS</div>
                <div className="text-white">8,492 Active Nodes · 1.28M ZKP/24h</div>
                <div className="text-slate-400">Revenue Pool: $2.42M+ USDC</div>
              </div>
              <div className="p-4 rounded-xl bg-white/[0.04] border border-white/10 space-y-1">
                <div className="text-amber-400">SYSTEM HA &amp; FAILOVER</div>
                <div className="text-white">Active-Active: Hòa Lạc ↔ Đà Nẵng</div>
                <div className="text-slate-400">SLA Uptime: 99.98%</div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
