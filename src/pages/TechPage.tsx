import React, { useState } from 'react';
import { DataNotice } from '../components/DataNotice';
import { Check, Copy, Cpu, Play, RotateCcw, ShieldAlert } from 'lucide-react';
import { CODE_SNIPPETS, TECH_LAYERS } from '../data/siteData';

const PIPELINE_STAGES = [
  { id: '01', name: 'Cảm Biến Thô', detail: '24.8 MB LiDAR + RGB-D Frame' },
  { id: '02', name: 'Hardware TEE', detail: 'EAL6+ Enclave Isolation' },
  { id: '03', name: 'Edge NPU AI', detail: 'VLA INT4 · 4.21 ms' },
  { id: '04', name: 'ZKP Prover', detail: 'Groth16 Proof · 128 Bytes' },
  { id: '05', name: 'Purge RAM', detail: 'Volatile Zeroize 0x00' },
  { id: '06', name: 'Substrate L1', detail: 'peaq Finality · 14,280 gas' },
];

const INITIAL_HEX = Array.from({ length: 32 }, (_, i) =>
  ((i * 37 + 0xa3) & 0xff).toString(16).padStart(2, '0').toUpperCase()
);

export type TechSection = 'header' | 'architecture' | 'simulator' | 'math' | 'comparison' | 'code';

export const TechPage: React.FC<{ section?: TechSection }> = ({ section }) => {
  const visible = (name: TechSection) => !section || section === name;
  const [selectedLayer, setSelectedLayer] = useState(TECH_LAYERS[0].id);
  const [activeStage, setActiveStage] = useState<number>(-1);
  const [running, setRunning] = useState(false);
  const [sram, setSram] = useState<string[]>(INITIAL_HEX);
  const [logs, setLogs] = useState<string[]>([
    '[SYS] Ready. SRAM 0x2000_0000 loaded with 24.8 MB sensor buffer.',
  ]);
  const [codeTab, setCodeTab] = useState<'rust' | 'circom' | 'substrate'>('rust');
  const [copied, setCopied] = useState(false);

  const currentLayer = TECH_LAYERS.find((l) => l.id === selectedLayer) || TECH_LAYERS[0];

  const runSimulation = () => {
    if (running) return;
    setRunning(true);
    setSram(INITIAL_HEX);
    setLogs(['[01] Capturing 24.8 MB LiDAR/Camera frame into TEE SRAM 0x2000_0000...']);
    setActiveStage(0);

    const stepLogs = [
      '[02] Hardware TEE (ATECC608A / TrustZone) locked memory bus.',
      '[03] Edge NPU INT4 inference complete in 4.21 ms. Safe trajectory verified.',
      '[04] Circom 2.1 Groth16 Prover generated 128-Byte proof π (BN254).',
      '[05] FORCE PURGE: write_volatile(0x2000_0000..0x2000_0040, 0x00) -> 0.00 Bytes raw stored!',
      '[06] Submitted proof π to peaq Substrate L1 (14,280 peaq gas). Finalized in 6.0s.',
    ];

    stepLogs.forEach((msg, idx) => {
      setTimeout(() => {
        const stageIdx = idx + 1;
        setActiveStage(stageIdx);
        setLogs((prev) => [...prev, msg]);
        if (stageIdx === 4) {
          setSram(Array.from({ length: 32 }, () => '00'));
        }
        if (stageIdx === 5) {
          setRunning(false);
        }
      }, (idx + 1) * 650);
    });
  };

  const resetSimulation = () => {
    setRunning(false);
    setActiveStage(-1);
    setSram(INITIAL_HEX);
    setLogs(['[SYS] SRAM buffer reloaded. Ready to simulate Purge-by-Default.']);
  };

  const copyCode = () => {
    navigator.clipboard?.writeText(CODE_SNIPPETS[codeTab].code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className={section ? "max-w-7xl mx-auto px-4 sm:px-6 py-4" : "max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-10"}>
      {visible('header') && <DataNotice />}
      {visible('header') && (

      <section className="space-y-5">
        <div className="inline-block px-3.5 py-1.5 rounded-full bg-purple-500/15 border border-purple-400/35 font-mono text-[11px] text-purple-300">
          KIẾN TRÚC THAM CHIẾU · BẢN THẢO KỸ THUẬT · CHƯA KIỂM ĐỊNH
        </div>
        <h1 className="font-display text-3xl sm:text-5xl font-bold text-white">
          Kiến Trúc Hạ Tầng &amp; Mô Hình Toán Học DePAI
        </h1>
        <div className="flex flex-wrap gap-2.5">
          {[
            'Jitter < 5.2 μs',
            '0 Byte Purge-by-Default',
            'Proof π 128 Bytes (Groth16)',
            'Finality 6.0 giây',
            'W3C DID Specification',
          ].map((b) => (
            <span
              key={b}
              className="px-3 py-1 rounded-lg bg-white/5 border border-cyan-400/25 font-mono text-xs text-cyan-300"
            >
              {b}
            </span>
          ))}
        </div>
      </section>

      )}

      {visible('architecture') && (

      <section className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 space-y-2.5">
          {TECH_LAYERS.map((layer) => (
            <button
              key={layer.id}
              onClick={() => setSelectedLayer(layer.id)}
              className={`w-full text-left p-4 rounded-2xl border transition cursor-pointer ${
                selectedLayer === layer.id
                  ? 'bg-cyan-500/15 border-cyan-400/50 shadow-[0_0_20px_rgba(6,182,212,0.2)]'
                  : 'bg-white/[0.03] border-white/10 hover:bg-white/[0.06]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-display font-bold text-white text-sm sm:text-base">{layer.title}</span>
                <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-white/10 text-cyan-300 shrink-0">
                  {layer.badge}
                </span>
              </div>
            </button>
          ))}
        </div>

        <div className="lg:col-span-7 cyber-card-glow rounded-2xl p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-cyan-500/15 border border-cyan-400/30">
              <Cpu className="w-6 h-6 text-cyan-300" />
            </div>
            <div>
              <div className="font-mono text-xs text-cyan-400">{currentLayer.badge}</div>
              <h2 className="font-display text-2xl font-bold text-white">{currentLayer.title}</h2>
            </div>
          </div>
          <p className="text-slate-300 text-sm sm:text-base leading-relaxed">{currentLayer.desc}</p>
          <ul className="grid sm:grid-cols-2 gap-3 pt-2">
            {currentLayer.specs.map((s, idx) => (
              <li
                key={idx}
                className="p-3 rounded-xl bg-white/[0.04] border border-white/10 font-mono text-xs text-slate-200"
              >
                • {s}
              </li>
            ))}
          </ul>
        </div>
      </section>

      )}

      {visible('simulator') && (

      <section className="cyber-card rounded-3xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="font-mono text-xs text-emerald-400 uppercase tracking-widest">
              REAL-TIME SECURITY SIMULATOR
            </div>
            <h2 className="font-display text-2xl font-bold text-white mt-1">
              Mô Phỏng Chu Trình Purge-by-Default (Zero-Retention)
            </h2>
          </div>
          <div className="flex gap-2">
            <button
              onClick={runSimulation}
              disabled={running}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-cyan-500 text-slate-950 font-semibold text-sm hover:brightness-110 disabled:opacity-50 transition cursor-pointer"
            >
              <Play className="w-4 h-4" />
              <span>{running ? 'Đang Chạy...' : 'Khởi Động Mô Phỏng'}</span>
            </button>
            <button
              onClick={resetSimulation}
              className="p-2.5 rounded-xl bg-white/5 border border-white/10 text-slate-300 hover:text-white cursor-pointer"
              title="Reset"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 6 stages */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          {PIPELINE_STAGES.map((st, idx) => {
            const isActive = idx === activeStage;
            const isDone = idx < activeStage;
            return (
              <div
                key={st.id}
                className={`p-3.5 rounded-xl border transition ${
                  isActive
                    ? 'bg-cyan-500/20 border-cyan-400 shadow-[0_0_20px_rgba(34,211,238,0.3)]'
                    : isDone
                    ? 'bg-emerald-500/10 border-emerald-400/40'
                    : 'bg-white/[0.03] border-white/10'
                }`}
              >
                <div className="font-mono text-[10px] text-cyan-400">{st.id}</div>
                <div className="font-display font-bold text-sm text-white mt-0.5">{st.name}</div>
                <div className="font-mono text-[10px] text-slate-400 mt-1">{st.detail}</div>
              </div>
            );
          })}
        </div>

        {/* SRAM Hex Dump + Terminal Log */}
        <div className="grid lg:grid-cols-2 gap-4">
          <div className="rounded-2xl bg-[#02060d] border border-white/10 p-4 space-y-3">
            <div className="flex items-center justify-between font-mono text-xs">
              <span className="text-amber-300">SRAM HEX DUMP · 0x2000_0000</span>
              <span className={sram[0] === '00' ? 'text-emerald-400' : 'text-rose-400'}>
                {sram[0] === '00' ? 'PURGED (0.00 Bytes)' : 'VOLATILE SENSOR DATA'}
              </span>
            </div>
            <div className="grid grid-cols-8 gap-1.5 font-mono text-xs">
              {sram.map((byte, i) => (
                <div
                  key={i}
                  className={`text-center py-1 rounded ${
                    byte === '00'
                      ? 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/20'
                      : 'bg-rose-500/10 text-rose-300 border border-rose-500/20'
                  }`}
                >
                  {byte}
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl bg-[#02060d] border border-white/10 p-4 flex flex-col justify-between space-y-3">
            <div className="font-mono text-xs text-cyan-300">EXECUTION TELEMETRY LOG</div>
            <div className="space-y-1.5 font-mono text-xs text-slate-300 max-h-40 overflow-y-auto">
              {logs.map((l, i) => (
                <div key={i} className="leading-relaxed">
                  {l}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/10 font-mono text-[11px]">
              <div>
                <span className="text-slate-500 block">INPUT</span>
                <span className="text-white">24.8 MB</span>
              </div>
              <div>
                <span className="text-slate-500 block">PROOF π</span>
                <span className="text-cyan-300">128 Bytes</span>
              </div>
              <div>
                <span className="text-slate-500 block">RAW STORED</span>
                <span className="text-emerald-400">0.00 Bytes</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      )}

      {visible('math') && (

      <section className="grid md:grid-cols-2 gap-6">
        <div className="cyber-card rounded-2xl p-6 space-y-3">
          <div className="font-mono text-xs text-cyan-400">MÔ HÌNH TOÁN HỌC 01</div>
          <h3 className="font-display text-xl font-bold text-white">
            Lagrangian Global Latency Minimization
          </h3>
          <div className="p-4 rounded-xl bg-[#02060d] border border-white/10 font-mono text-xs sm:text-sm text-cyan-200 overflow-x-auto">
            L(x, λ) = Σ (T_edge(i) + T_zkp(i)) + λ · (Jitter_max − 18 µs) ≤ 15 ms
          </div>
          <p className="text-xs text-slate-400">
            Tối ưu hóa phân bổ tác vụ giữa NPU biên và Cụm Node gần nhất để giữ độ trễ điều khiển M2M dưới 15ms.
          </p>
        </div>

        <div className="cyber-card rounded-2xl p-6 space-y-3">
          <div className="font-mono text-xs text-purple-400">MÔ HÌNH TOÁN HỌC 02</div>
          <h3 className="font-display text-xl font-bold text-white">
            PoPW (Proof of Physical Work) Consensus Metric
          </h3>
          <div className="p-4 rounded-xl bg-[#02060d] border border-white/10 font-mono text-xs sm:text-sm text-purple-200 overflow-x-auto">
            Score(n) = α·Uptime(99.98%) + β·Verify(π_Groth16) + γ·Torque_Valid(n)
          </div>
          <p className="text-xs text-slate-400">
            Điểm đồng thuận quyết định tỷ lệ phân phối phần thưởng USDC/PEAQ cho 60 cụm đối tác công nghiệp.
          </p>
        </div>
      </section>

      )}

      {visible('comparison') && (

      <section className="cyber-card rounded-2xl overflow-hidden">
        <div className="p-5 border-b border-white/10 flex items-center gap-2">
          <ShieldAlert className="w-5 h-5 text-cyan-400" />
          <h3 className="font-display text-xl font-bold text-white">
            So Sánh Kiến Trúc: Cloud AI Tập Trung vs Hệ Sinh Thái DePAI
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-white/[0.03] font-mono text-xs text-slate-400">
              <tr>
                <th className="p-4">Tiêu Chí</th>
                <th className="p-4">Hạ Tầng Cloud AI Tập Trung</th>
                <th className="p-4 text-cyan-300">Hệ Sinh Thái DePAI (ThienPhong Tech)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {[
                ['Độ trễ điều khiển', '120 ms – 450 ms (phụ thuộc Internet)', '< 15 ms (Edge NPU + RT-PREEMPT < 18 µs)'],
                ['Quyền riêng tư dữ liệu', 'Lưu trữ video/cảm biến thô trên Cloud', '0.00 Bytes Raw Stored (Purge-by-Default)'],
                ['Xác minh & Thanh toán', 'Hóa đơn tập trung, dễ giả mạo log', 'Groth16 ZKP 128B + M2M Escrow peaq L1'],
                ['Khả năng chịu lỗi', 'Single Point of Failure', '8,200+ Edge Nodes · SLA 99.98% Active-Active'],
              ].map(([k, cloud, depai], i) => (
                <tr key={i} className="hover:bg-white/[0.02]">
                  <td className="p-4 font-medium text-white">{k}</td>
                  <td className="p-4 text-slate-400">{cloud}</td>
                  <td className="p-4 text-cyan-300 font-medium">{depai}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      )}

      {visible('code') && (

      <section className="cyber-card rounded-2xl overflow-hidden">
        <div className="p-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {(Object.keys(CODE_SNIPPETS) as Array<'rust' | 'circom' | 'substrate'>).map((key) => (
              <button
                key={key}
                onClick={() => setCodeTab(key)}
                className={`px-3.5 py-1.5 rounded-lg font-mono text-xs transition cursor-pointer ${
                  codeTab === key
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/40'
                    : 'bg-white/5 text-slate-400 hover:text-white'
                }`}
              >
                {CODE_SNIPPETS[key].label}
              </button>
            ))}
          </div>
          <button
            onClick={copyCode}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-xs font-mono text-slate-200 hover:border-cyan-400/40 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Đã Sao Chép' : 'Sao Chép Mã'}</span>
          </button>
        </div>
        <pre className="p-5 bg-[#02060d] text-xs sm:text-sm font-mono text-cyan-100 overflow-x-auto leading-relaxed">
          <code>{CODE_SNIPPETS[codeTab].code}</code>
        </pre>
      </section>
      )}

    </div>
  );
};
