import React, { useEffect, useRef, useState } from 'react';
import { DataNotice } from '../components/DataNotice';
import {
  Activity,
  Bot,
  CheckCircle2,
  Cpu,
  Download,
  LogOut,
  MessageSquare,
  Play,
  Radar,
  Send,
  ShieldCheck,
  Terminal,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { ROBOT_NODES, RoutePath } from '../data/siteData';

interface RobotOSPageProps {
  navigate: (to: RoutePath) => void;
}

type OsTab = 'twin' | 'bridge' | 'zkp' | 'blueprint' | 'milestones';

export const RobotOSPage: React.FC<RobotOSPageProps> = ({ navigate }) => {
  const [tab, setTab] = useState<OsTab>('twin');
  const [osLang, setOsLang] = useState<'VI' | 'EN' | '中文'>('VI');
  const [sfx, setSfx] = useState(false);
  const [clock, setClock] = useState(() => new Date().toLocaleTimeString());
  const [selectedNode, setSelectedNode] = useState(0);
  const [camMode, setCamMode] = useState<'3D ORBIT' | 'LÁT CẮT' | 'FPV HUD' | 'LiDAR'>('3D ORBIT');
  const [paused, setPaused] = useState(false);
  const [cliInput, setCliInput] = useState('');
  const [logs, setLogs] = useState<string[]>([
    '[ZKP] Demo Groth16 proof π (128B) · BN254 · 4.1ms',
    '[M2M] Simulated escrow release 0.42 USDC -> did:peaq:5GrwvaEF...',
    '[ROBOT] BARISTA-01 RT-PREEMPT jitter: 4.8 µs (NOMINAL)',
    '[NODE] Hoa-Lac-HN-01 synced 4,100 edge peers',
  ]);
  const [ramCells, setRamCells] = useState<string[]>(() => Array.from({ length: 48 }, () => '0xFF'));
  const [merkleVerified, setMerkleVerified] = useState(false);
  const [m2mTxs, setM2mTxs] = useState([
    { id: '0x9a4f...12e8', from: 'BARISTA-01', chain: 'peaq L1 → Base L2', amount: '1.85 USDC', status: 'SIMULATED' },
    { id: '0x7c1b...88a2', from: 'AMR-KHO-02', chain: 'peaq L1 → Base L2', amount: '12.40 USDC', status: 'FINALIZED' },
    { id: '0x3d8e...41f0', from: 'CAREBOT-04', chain: 'peaq L1 → Base L2', amount: '4.50 USDC', status: 'FINALIZED' },
  ]);
  const [zkpProofIdx, setZkpProofIdx] = useState(0);
  const [pairingOk, setPairingOk] = useState<boolean | null>(null);
  const [oracleOpen, setOracleOpen] = useState(false);
  const [oracleInput, setOracleInput] = useState('');
  const [oracleMsgs, setOracleMsgs] = useState<{ role: 'ai' | 'user'; text: string }[]>([
    {
      role: 'ai',
      text: 'AI ORACLE [GEMINI_3_FLASH] trực tuyến. Hỏi về Telemetry RobotOS, ZKP Groth16, Machine DID hoặc SLAM 2D/3D.',
    },
  ]);

  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const t = setInterval(() => setClock(new Date().toLocaleTimeString()), 1000);
    return () => clearInterval(t);
  }, []);

  // Streaming telemetry logs
  useEffect(() => {
    if (paused) return;
    const samples = [
      '[ZKP] Purge-by-Default SRAM 0x2000_0000 -> 0x00 (0B retained)',
      '[M2M] LayerZero V2 DVN confirmed Base L2 Escrow batch #4821',
      '[ROBOT] AMR-KHO-02 LiDAR SLAM loop closure: error 0.002m',
      '[NODE] Da-Nang-DN-02 heartbeat OK · SLA demo value',
    ];
    const t = setInterval(() => {
      const msg = samples[Math.floor(Math.random() * samples.length)];
      setLogs((prev) => [msg, ...prev].slice(0, 18));
    }, 2600);
    return () => clearInterval(t);
  }, [paused]);

  // Interactive 3D wireframe canvas
  useEffect(() => {
    if (tab !== 'twin') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let raf = 0;
    let angle = 0;

    const render = () => {
      angle += 0.015;
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Grid floor
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.14)';
      ctx.lineWidth = 1;
      for (let i = -6; i <= 6; i++) {
        ctx.beginPath();
        ctx.moveTo(w / 2 + i * 32, h * 0.72);
        ctx.lineTo(w / 2 + i * 64, h * 0.96);
        ctx.stroke();
      }

      // Rotating 3D cube / robot kinematics wireframe
      const cx = w / 2;
      const cy = h * 0.45;
      const size = camMode === 'FPV HUD' ? 78 : 62;
      const verts = [
        [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1],
        [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1],
      ];
      const proj = verts.map(([x, y, z]) => {
        const rx = x * Math.cos(angle) - z * Math.sin(angle);
        const rz = x * Math.sin(angle) + z * Math.cos(angle);
        const ry = y * Math.cos(0.45) - rz * Math.sin(0.45);
        const depth = 3.2 / (3.2 - (y * Math.sin(0.45) + rz * Math.cos(0.45)) * 0.35);
        return [cx + rx * size * depth, cy + ry * size * depth];
      });

      const edges = [
        [0, 1], [1, 2], [2, 3], [3, 0],
        [4, 5], [5, 6], [6, 7], [7, 4],
        [0, 4], [1, 5], [2, 6], [3, 7],
      ];

      ctx.strokeStyle = camMode === 'LiDAR' ? '#10b981' : '#22d3ee';
      ctx.lineWidth = 2;
      edges.forEach(([a, b]) => {
        ctx.beginPath();
        ctx.moveTo(proj[a][0], proj[a][1]);
        ctx.lineTo(proj[b][0], proj[b][1]);
        ctx.stroke();
      });

      // LiDAR point cloud dots
      if (camMode === 'LiDAR') {
        ctx.fillStyle = 'rgba(16, 185, 129, 0.75)';
        for (let i = 0; i < 42; i++) {
          const a = angle * 2 + (i * Math.PI * 2) / 42;
          const r = 95 + Math.sin(i * 3 + angle) * 18;
          ctx.fillRect(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.55, 3, 3);
        }
      }

      raf = requestAnimationFrame(render);
    };
    render();
    return () => cancelAnimationFrame(raf);
  }, [tab, camMode, selectedNode]);

  const runCli = (cmd: string) => {
    const clean = cmd.trim().toLowerCase();
    if (!clean) return;
    if (clean === 'lidar') setCamMode('LiDAR');
    if (clean === 'fpv') setCamMode('FPV HUD');
    if (clean === '3d') setCamMode('3D ORBIT');
    if (clean === 'explode') setCamMode('LÁT CẮT');
    if (clean === 'purge') setRamCells(Array.from({ length: 48 }, () => '0x00'));
    setLogs((prev) => [`[CLI] > ${clean} ... OK`, ...prev].slice(0, 18));
    setCliInput('');
  };

  const simulateM2M = () => {
    const node = ROBOT_NODES[selectedNode];
    const amt = (Math.random() * 8 + 0.5).toFixed(2);
    const tx = {
      id: `0x${Math.random().toString(16).slice(2, 6)}...${Math.random().toString(16).slice(2, 6)}`,
      from: node.id,
      chain: 'peaq L1 → Base L2',
      amount: `${amt} USDC`,
      status: 'FINALIZED',
    };
    setM2mTxs((prev) => [tx, ...prev.slice(0, 6)]);
  };

  const sendOracle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!oracleInput.trim()) return;
    const q = oracleInput.trim();
    setOracleMsgs((prev) => [
      ...prev,
      { role: 'user', text: q },
      {
        role: 'ai',
        text: `[TELEMETRY] Node ${ROBOT_NODES[selectedNode].id} đang hoạt động ổn định (${ROBOT_NODES[selectedNode].latency}). Bằng chứng Groth16 128B hợp lệ, SRAM Purge-by-Default = 0.00 Bytes.`,
      },
    ]);
    setOracleInput('');
  };

  const node = ROBOT_NODES[selectedNode];

  return (
    <div className="min-h-screen bg-[#02060d] text-slate-100 flex flex-col pb-20">\n      <div className="px-4 pt-3"><DataNotice compact /></div>
      {/* Top Cockpit Bar */}
      <header className="border-b border-cyan-500/25 bg-[#040b18] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
          <span className="font-mono text-xs sm:text-sm font-bold text-cyan-300">
            THIENPHONG [DePAI_OS] <span className="text-slate-400 font-normal">SIMULATION BUILD</span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
          {[
            { id: 'twin', label: '[1. 3D_DIGITAL_TWIN]' },
            { id: 'bridge', label: '[2. CẦU_ĐA_CHUỖI_M2M]' },
            { id: 'zkp', label: '[3. CHỨNG_CHỈ_ZKP]' },
            { id: 'blueprint', label: '[4. BẢN_VẼ_LÕI]' },
            { id: 'milestones', label: '[5. CỘT_MỐC_HỆ_THỐNG]' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id as OsTab)}
              className={`px-2.5 py-1 rounded border transition cursor-pointer ${
                tab === t.id
                  ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                  : 'bg-white/[0.03] border-white/10 text-slate-400 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 font-mono text-xs">
          <button
            onClick={() => setSfx(!sfx)}
            className="p-1.5 rounded bg-white/5 border border-white/10 text-slate-300 hover:text-cyan-300 cursor-pointer"
            title="SFX Toggle"
          >
            {sfx ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
          </button>
          <div className="flex rounded bg-white/5 border border-white/10 overflow-hidden">
            {(['VI', 'EN', '中文'] as const).map((l) => (
              <button
                key={l}
                onClick={() => setOsLang(l)}
                className={`px-2 py-1 text-[10px] cursor-pointer ${
                  osLang === l ? 'bg-cyan-500 text-slate-950 font-bold' : 'text-slate-400'
                }`}
              >
                {l}
              </button>
            ))}
          </div>
          <span className="text-cyan-300 hidden sm:inline">{clock}</span>
          <button
            onClick={() => navigate('/corporate')}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-rose-500/15 border border-rose-500/40 text-rose-300 hover:bg-rose-500/25 cursor-pointer"
          >
            <LogOut className="w-3 h-3" />
            <span>[ EXIT ]</span>
          </button>
        </div>
      </header>

      {/* Main Cockpit Body */}
      <main className="flex-1 p-4 max-w-[1600px] w-full mx-auto">
        {tab === 'twin' && (
          <div className="grid lg:grid-cols-12 gap-4">
            {/* Left: Live Streaming Terminal */}
            <div className="lg:col-span-3 cyber-card rounded-2xl p-4 flex flex-col justify-between gap-3">
              <div className="space-y-3">
                <div className="flex items-center justify-between font-mono text-xs">
                  <span className="text-cyan-300 flex items-center gap-1.5">
                    <Terminal className="w-3.5 h-3.5" /> [DÒNG_LỆNH_TRỰC_TIẾP]
                  </span>
                  <div className="flex gap-1">
                    <button
                      onClick={() => setPaused(!paused)}
                      className="px-2 py-0.5 rounded bg-white/5 border border-white/10 text-[10px] text-slate-300 cursor-pointer"
                    >
                      {paused ? 'TIẾP TỤC' : 'TẠM DỪNG'}
                    </button>
                    <button
                      onClick={() => setLogs([])}
                      className="px-2 py-0.5 rounded bg-white/5 border border-white/10 text-[10px] text-slate-300 cursor-pointer"
                    >
                      XÓA
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1 font-mono text-[10px]">
                  {['3d', 'explode', 'fpv', 'lidar', 'purge'].map((c) => (
                    <button
                      key={c}
                      onClick={() => runCli(c)}
                      className="px-2 py-0.5 rounded bg-cyan-500/10 border border-cyan-400/30 text-cyan-300 hover:bg-cyan-500/20 cursor-pointer"
                    >
                      {c}
                    </button>
                  ))}
                </div>

                <div className="h-64 overflow-y-auto bg-[#010409] rounded-xl p-3 border border-white/10 font-mono text-[11px] space-y-1.5 text-slate-300">
                  {logs.map((l, i) => (
                    <div key={i} className="leading-snug">
                      {l}
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    runCli(cliInput);
                  }}
                  className="flex gap-1.5"
                >
                  <input
                    value={cliInput}
                    onChange={(e) => setCliInput(e.target.value)}
                    placeholder="Nhập lệnh (lidar, purge, fpv)..."
                    className="flex-1 px-2.5 py-1.5 rounded-lg bg-white/5 border border-white/10 font-mono text-xs text-white focus:outline-none focus:border-cyan-400"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded-lg bg-cyan-500 text-slate-950 font-mono text-xs font-bold cursor-pointer"
                  >
                    RUN
                  </button>
                </form>
                <div className="grid grid-cols-3 gap-1.5 font-mono text-[10px] text-center pt-1">
                  <div className="p-1.5 rounded bg-white/5 text-cyan-300">248 pkts/s</div>
                  <div className="p-1.5 rounded bg-white/5 text-emerald-300">DEMO NODES</div>
                  <div className="p-1.5 rounded bg-white/5 text-purple-300">1.28M+ ZKP</div>
                </div>
              </div>
            </div>

            {/* Center: 3D Digital Twin Canvas */}
            <div className="lg:col-span-6 cyber-card-glow rounded-2xl p-4 flex flex-col justify-between gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5 font-mono text-[11px]">
                  {(['3D ORBIT', 'LÁT CẮT', 'FPV HUD', 'LiDAR'] as const).map((m) => (
                    <button
                      key={m}
                      onClick={() => setCamMode(m)}
                      className={`px-2.5 py-1 rounded border cursor-pointer ${
                        camMode === m
                          ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200'
                          : 'bg-white/5 border-white/10 text-slate-400'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
                <span className="font-mono text-[11px] text-emerald-300">Canvas demo · FPS not benchmarked</span>
              </div>

              <div className="relative rounded-xl bg-[#01050c] border border-cyan-500/20 overflow-hidden flex items-center justify-center">
                <canvas ref={canvasRef} width={560} height={300} className="w-full h-[300px] object-contain" />
                <div className="absolute top-3 left-3 font-mono text-[11px] text-cyan-300">
                  ACTIVE NODE: {node.id} · {node.name}
                </div>
                <div className="absolute bottom-3 left-3 font-mono text-[10px] text-slate-400">
                  DID: {node.did.slice(0, 32)}...
                </div>
              </div>

              {/* 4 Switchable Robot Nodes */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {ROBOT_NODES.map((n, idx) => (
                  <button
                    key={n.id}
                    onClick={() => setSelectedNode(idx)}
                    className={`p-2.5 rounded-xl border text-left font-mono text-xs transition cursor-pointer ${
                      selectedNode === idx
                        ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                        : 'bg-white/[0.03] border-white/10 text-slate-400 hover:text-white'
                    }`}
                  >
                    <div className="font-bold">{n.short}</div>
                    <div className="text-[10px] text-emerald-400 mt-0.5">{n.latency}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Right: Tactical Radar & Diagnostics */}
            <div className="lg:col-span-3 cyber-card rounded-2xl p-4 space-y-4">
              <div className="flex items-center justify-between font-mono text-xs">
                <span className="text-emerald-300 flex items-center gap-1.5">
                  <Radar className="w-4 h-4" /> [RADAR_CHIẾN_THUẬT]
                </span>
                <span className="text-slate-400">21.0285°N</span>
              </div>

              <div className="relative h-44 rounded-xl bg-[#01050c] border border-emerald-500/25 flex items-center justify-center overflow-hidden">
                <div className="w-32 h-32 rounded-full border border-emerald-400/30 flex items-center justify-center relative">
                  <div className="w-16 h-16 rounded-full border border-emerald-400/40" />
                  <div
                    className="absolute inset-0 rounded-full animate-radar"
                    style={{
                      background: 'conic-gradient(from 0deg, rgba(16,185,129,0.35) 0deg, transparent 80deg)',
                    }}
                  />
                  <span className="absolute top-3 right-6 w-2 h-2 rounded-full bg-cyan-400" />
                  <span className="absolute bottom-5 left-5 w-2 h-2 rounded-full bg-amber-400" />
                </div>
              </div>

              <div className="space-y-2 font-mono text-xs">
                <div className="p-3 rounded-xl bg-white/[0.04] border border-white/10 space-y-1">
                  <div className="text-slate-400 text-[10px]">VỊ TRÍ &amp; NHIỆM VỤ</div>
                  <div className="text-white font-semibold">{node.location}</div>
                  <div className="text-cyan-300 text-[11px]">{node.task}</div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="p-2.5 rounded-xl bg-white/[0.04] border border-white/10">
                    <div className="text-[10px] text-slate-400">NHIỆT ĐỘ</div>
                    <div className="text-amber-300 font-bold">{node.temp}</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white/[0.04] border border-white/10">
                    <div className="text-[10px] text-slate-400">DOANH THU 24H</div>
                    <div className="text-emerald-400 font-bold">{node.revenue}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === 'bridge' && (
          <div className="cyber-card rounded-2xl p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="font-mono text-xs text-cyan-400">LAYERZERO V2 DVN · CROSS-CHAIN ESCROW</div>
                <h2 className="font-display text-2xl font-bold text-white">Cầu Đa Chuỗi M2M (peaq L1 → Base L2)</h2>
              </div>
              <button
                onClick={simulateM2M}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-cyan-500 text-slate-950 font-mono text-xs font-bold hover:brightness-110 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                <span>MÔ PHỎNG GIAO DỊCH M2M (SIMULATE)</span>
              </button>
            </div>

            <div className="grid sm:grid-cols-3 gap-4 font-mono">
              <div className="p-4 rounded-xl bg-white/[0.04] border border-cyan-400/30">
                <div className="text-xs text-slate-400">ESCROW VAULT (USDC)</div>
                <div className="text-2xl font-bold text-emerald-400 mt-1">$14,820.50 USDC</div>
              </div>
              <div className="p-4 rounded-xl bg-white/[0.04] border border-purple-400/30">
                <div className="text-xs text-slate-400">STAKED COLLATERAL</div>
                <div className="text-2xl font-bold text-purple-300 mt-1">894,200 PEAQ</div>
              </div>
              <div className="p-4 rounded-xl bg-white/[0.04] border border-white/10">
                <div className="text-xs text-slate-400">BRIDGE LATENCY</div>
                <div className="text-2xl font-bold text-cyan-300 mt-1">6.0s Finality</div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left font-mono text-xs">
                <thead className="text-slate-400 border-b border-white/10">
                  <tr>
                    <th className="p-3">TX HASH</th>
                    <th className="p-3">MACHINE NODE</th>
                    <th className="p-3">ROUTE</th>
                    <th className="p-3">AMOUNT</th>
                    <th className="p-3">STATUS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {m2mTxs.map((tx, i) => (
                    <tr key={i}>
                      <td className="p-3 text-cyan-300">{tx.id}</td>
                      <td className="p-3 text-white">{tx.from}</td>
                      <td className="p-3 text-slate-400">{tx.chain}</td>
                      <td className="p-3 text-emerald-400 font-bold">{tx.amount}</td>
                      <td className="p-3 text-emerald-300">{tx.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'zkp' && (
          <div className="cyber-card rounded-2xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2 font-mono text-xs">
                {['1. TIÊU HỦY RAM', '2. THANH TOÁN BARISTA', '3. HIPAA RADAR mmWave'].map((label, i) => (
                  <button
                    key={label}
                    onClick={() => {
                      setZkpProofIdx(i);
                      setPairingOk(null);
                    }}
                    className={`px-3 py-1.5 rounded-lg border cursor-pointer ${
                      zkpProofIdx === i
                        ? 'bg-purple-500/20 border-purple-400 text-purple-200'
                        : 'bg-white/5 border-white/10 text-slate-400'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setPairingOk(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-mono text-xs font-bold cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>KIỂM TOÁN PAIRING</span>
                </button>
                <button
                  onClick={() => {
                    const blob = new Blob([JSON.stringify({ curve: 'bn254', protocol: 'groth16', proofSize: '128B' }, null, 2)], { type: 'application/json' });
                    const u = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = u;
                    a.download = 'zkp-proof.json';
                    a.click();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 font-mono text-xs text-slate-200 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>JSON</span>
                </button>
              </div>
            </div>

            {pairingOk && (
              <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-400/40 font-mono text-xs text-emerald-300 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" />
                <span>BN254 Pairing Check PASSED (e(A, B) == e(α, β) · e(L, γ) · e(C, δ)) · 1.8 ms</span>
              </div>
            )}

            <pre className="p-4 rounded-xl bg-[#010409] border border-white/10 font-mono text-xs text-cyan-200 overflow-x-auto">
{JSON.stringify(
  {
    protocol: 'groth16',
    curve: 'bn254',
    circuit: ['purge_sram_v2.circom', 'barista_m2m_v1.circom', 'hipaa_mmwave_v2.circom'][zkpProofIdx],
    attestation: 'ARM TrustZone / Intel SGX EAL6+',
    proof_bytes: 128,
    raw_sensor_retained_bytes: 0,
    pi_a: ['0x19f8a4c2...91b0', '0x04e2b911...77c3'],
  },
  null,
  2
)}
            </pre>
          </div>
        )}

        {tab === 'blueprint' && (
          <div className="cyber-card rounded-2xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="font-mono text-xs text-rose-400">VOLATILE SRAM SIMULATOR (48 CELLS)</div>
                <h2 className="font-display text-2xl font-bold text-white">Bản Vẽ Lõi &amp; Tiêu Hủy Bộ Nhớ Khả Biến</h2>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setRamCells(Array.from({ length: 48 }, () => '0x00'))}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-500 text-white font-mono text-xs font-bold hover:brightness-110 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>KÍCH HOẠT TIÊU HỦY RAM (FORCE_PURGE)</span>
                </button>
                <button
                  onClick={() => setRamCells(Array.from({ length: 48 }, () => '0xFF'))}
                  className="px-3 py-2 rounded-xl bg-white/5 border border-white/10 font-mono text-xs text-slate-300 cursor-pointer"
                >
                  RELOAD 0xFF
                </button>
              </div>
            </div>

            <div className="grid grid-cols-6 sm:grid-cols-12 gap-2 font-mono text-xs">
              {ramCells.map((val, i) => (
                <div
                  key={i}
                  className={`py-2 text-center rounded-lg border ${
                    val === '0x00'
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                      : 'bg-rose-500/15 border-rose-500/35 text-rose-300'
                  }`}
                >
                  {val}
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'milestones' && (
          <div className="cyber-card rounded-2xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="font-mono text-xs text-cyan-400">MERKLE TREE STATE ROOT VERIFICATION</div>
                <h2 className="font-display text-2xl font-bold text-white">Cột Mốc Hệ Thống Đã Xác Minh On-Chain</h2>
              </div>
              <button
                onClick={() => setMerkleVerified(true)}
                className="px-4 py-2 rounded-xl bg-cyan-500 text-slate-950 font-mono text-xs font-bold cursor-pointer"
              >
                XÁC MINH ROOT HASH
              </button>
            </div>
            <div className="p-4 rounded-xl bg-[#010409] border border-white/10 font-mono text-xs text-cyan-200 break-all">
              STATE_ROOT: 0x8f4e2a91c0d7b63a55129f0e442c1a8b9031d7e2f4a6c8b0e1d3a5c7e9f1b2d4
            </div>
            {merkleVerified && (
              <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-400/40 font-mono text-xs text-emerald-300">
                ✓ Merkle Root khớp với Block #4,892,104 trên peaq Substrate L1 (8,492 Active Nodes).
              </div>
            )}
          </div>
        )}
      </main>

      {/* Floating AI Oracle */}
      <div className="fixed bottom-20 right-5 z-40">
        {oracleOpen ? (
          <div className="w-80 sm:w-96 rounded-2xl bg-[#060f1e] border border-cyan-400/40 shadow-2xl overflow-hidden">
            <div className="px-4 py-2.5 bg-cyan-500/15 border-b border-white/10 flex items-center justify-between">
              <span className="font-mono text-xs font-bold text-cyan-300 flex items-center gap-1.5">
                <Bot className="w-4 h-4" /> AI ORACLE [GEMINI_3_FLASH]
              </span>
              <button onClick={() => setOracleOpen(false)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="h-56 overflow-y-auto p-3 space-y-2 text-xs">
              {oracleMsgs.map((m, i) => (
                <div
                  key={i}
                  className={`p-2.5 rounded-xl ${
                    m.role === 'ai'
                      ? 'bg-white/5 text-slate-200 border border-white/10'
                      : 'bg-cyan-500/20 text-cyan-100 ml-8'
                  }`}
                >
                  {m.text}
                </div>
              ))}
            </div>
            <form onSubmit={sendOracle} className="p-2.5 border-t border-white/10 flex gap-2">
              <input
                value={oracleInput}
                onChange={(e) => setOracleInput(e.target.value)}
                placeholder="Hỏi về Telemetry, ZKP, SLAM..."
                className="flex-1 px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-xs text-white focus:outline-none focus:border-cyan-400"
              />
              <button type="submit" className="p-2 rounded-lg bg-cyan-500 text-slate-950 cursor-pointer">
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        ) : (
          <button
            onClick={() => setOracleOpen(true)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-full bg-cyan-500 text-slate-950 font-mono text-xs font-bold shadow-[0_0_20px_rgba(6,182,212,0.5)] hover:brightness-110 cursor-pointer"
          >
            <MessageSquare className="w-4 h-4" />
            <span>AI_ORACLE</span>
          </button>
        )}
      </div>
    </div>
  );
};
