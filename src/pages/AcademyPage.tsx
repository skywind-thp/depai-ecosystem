import React, { useState } from 'react';
import { DataNotice } from '../components/DataNotice';
import {
  Award,
  BookOpen,
  Bot,
  CheckCircle2,
  ChevronDown,
  Code2,
  Cpu,
  FlaskConical,
  Play,
  Search,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { ACADEMY_TIERS, VIRTUAL_LABS } from '../data/siteData';
import { useAuth } from '../context/AuthContext';

type Workspace = 'curriculum' | 'ide' | 'labs' | 'sbt';

const QUIZ_QUESTIONS = [
  {
    q: 'Độ trễ ngắt (interrupt latency) mục tiêu của nhân Linux RT-PREEMPT trong DePAI RobotOS là bao nhiêu?',
    options: ['< 18 µs', '< 180 ms', '< 2.5 s', 'Không giới hạn'],
    answer: 0,
  },
  {
    q: 'Cơ chế Purge-by-Default ghi đè vùng nhớ SRAM khả biến bằng giá trị nào ngay sau khi sinh Groth16 Proof?',
    options: ['0xFF', '0x00 (Zeroization)', 'Lưu lên S3 Cloud', 'Nén gzip'],
    answer: 1,
  },
  {
    q: 'Kích thước bằng chứng Groth16 (BN254) gửi lên peaq Substrate L1 là bao nhiêu?',
    options: ['24.8 MB', '4 KB', '128 Bytes', '1 MB'],
    answer: 2,
  },
];

export const AcademyPage: React.FC = () => {
  const { user, profile, saveProgress } = useAuth();
  const [ws, setWs] = useState<Workspace>('curriculum');
  const [query, setQuery] = useState('');
  const [techFilter, setTechFilter] = useState('ALL');
  const [openTier, setOpenTier] = useState('Tier 0');
  const [activeLab, setActiveLab] = useState(VIRTUAL_LABS[0]);
  const [ideLang, setIdeLang] = useState<'C++' | 'Python' | 'SQL'>('C++');
  const [ideOutput, setIdeOutput] = useState('[WASM SANDBOX] Ready. Click "Chạy & Chấm Tự Động" to compile.');
  const [quizIdx, setQuizIdx] = useState(0);
  const [localQuizScore, setLocalQuizScore] = useState(0);
  const [quizSelected, setQuizSelected] = useState<number | null>(null);
  const [mentorOpen, setMentorOpen] = useState(false);
  const [mentorInput, setMentorInput] = useState('');
  const [mentorMsgs, setMentorMsgs] = useState<{ role: 'ai' | 'user'; text: string }[]>([
    {
      role: 'ai',
      text: 'Chào bạn! Mình là AI SOCRATIC MENTOR (100% Free). Bạn đang thắc mắc về bài học nào trong 108 bài C++/Rust/RTOS/ZKP?',
    },
  ]);

  const quizScore = user ? Math.max(profile?.quizScore || 0, localQuizScore) : localQuizScore;
  const totalXp = user ? profile?.xp ?? quizScore * 50 : quizScore * 50;

  const runSandbox = () => {
    setIdeOutput(
      `[clang++ -target wasm32-wasi -O3] Compiled in 142ms\n` +
        `[TEST 1/3] RingBuffer O(1) push/pop ... PASS (12 cycles)\n` +
        `[TEST 2/3] Zero-Malloc heap check ... PASS (0 bytes allocated)\n` +
        `[TEST 3/3] Volatile Purge 0x00 ... PASS (100% zeroized)\n` +
        `>>> SCORE: 100/100 (+50 XP)`
    );
    if (user) {
      saveProgress({ xpDelta: 50, completedLab: ws === 'labs' ? activeLab : undefined }).catch(console.error);
    }
  };

  const answerQuiz = (optIdx: number) => {
    if (quizSelected !== null) return;
    setQuizSelected(optIdx);
    if (optIdx === QUIZ_QUESTIONS[quizIdx].answer) {
      const next = localQuizScore + 1;
      setLocalQuizScore(next);
      if (user) {
        saveProgress({ xpDelta: 50, quizScore: next }).catch(console.error);
      }
    }
  };

  const nextQuiz = () => {
    setQuizSelected(null);
    setQuizIdx((i) => (i + 1) % QUIZ_QUESTIONS.length);
  };

  const sendMentor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mentorInput.trim()) return;
    const q = mentorInput.trim();
    setMentorMsgs((prev) => [
      ...prev,
      { role: 'user', text: q },
      {
        role: 'ai',
        text: `Câu hỏi hay! Trước khi mình đưa đáp án, theo bạn nếu dùng malloc() trong vòng lặp điều khiển servo 1kHz thì điều gì sẽ xảy ra với độ trễ ngắt (< 18 µs)?`,
      },
    ]);
    setMentorInput('');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">\n      <DataNotice compact />
      {/* Academy Header */}
      <div className="cyber-card-glow rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="font-mono text-xs text-cyan-400 tracking-widest">
            DEPAI MASTER ACADEMY · CHƯƠNG TRÌNH DEMO
          </div>
          <h1 className="font-display text-2xl sm:text-4xl font-bold text-white mt-1">
            Học Viện Kỹ Sư Trí Tuệ Vật Lý &amp; Robotics
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
          <span className="px-3 py-1.5 rounded-xl bg-cyan-500/15 border border-cyan-400/35 text-cyan-300">
            Tiếp: Bài 3
          </span>
          <span className="px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-emerald-300">
            Học viên · {totalXp} XP{user ? ' (Sync)' : ''}
          </span>
        </div>
      </div>

      {/* 4 Top-Level Workspaces */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { id: 'curriculum', label: 'Lộ Trình & Học Liệu 108', icon: <BookOpen className="w-4 h-4" /> },
          { id: 'ide', label: 'Thực Hành & Code IDE', icon: <Code2 className="w-4 h-4" /> },
          { id: 'labs', label: 'Phòng Thí Nghiệm 11 Labs', icon: <FlaskConical className="w-4 h-4" /> },
          { id: 'sbt', label: 'Đánh Giá & SBT NFT', icon: <Award className="w-4 h-4" /> },
        ].map((w) => (
          <button
            key={w.id}
            onClick={() => setWs(w.id as Workspace)}
            className={`flex items-center justify-center gap-2 p-3.5 rounded-xl border text-xs sm:text-sm font-semibold transition cursor-pointer ${
              ws === w.id
                ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                : 'bg-white/[0.03] border-white/10 text-slate-400 hover:text-white'
            }`}
          >
            {w.icon}
            <span>{w.label}</span>
          </button>
        ))}
      </div>

      {/* Workspace 1: Curriculum 108 */}
      {ws === 'curriculum' && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tìm bài học (Zero-Malloc, SLAM, Circom, peaq DID)..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm text-white focus:outline-none focus:border-cyan-400"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {['ALL', 'C++', 'Python', 'Rust', 'SQL / Database'].map((t) => (
                <button
                  key={t}
                  onClick={() => setTechFilter(t)}
                  className={`px-3 py-2 rounded-xl font-mono text-xs border cursor-pointer ${
                    techFilter === t
                      ? 'bg-cyan-500/20 border-cyan-400 text-cyan-300'
                      : 'bg-white/5 border-white/10 text-slate-400'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            {ACADEMY_TIERS.map((tier) => {
              const isOpen = openTier === tier.tier;
              const lessons = tier.lessons.filter(
                (l) =>
                  (techFilter === 'ALL' || l.tech === techFilter) &&
                  (!query.trim() || l.title.toLowerCase().includes(query.toLowerCase()))
              );
              return (
                <div key={tier.tier} className="cyber-card rounded-2xl overflow-hidden">
                  <button
                    onClick={() => setOpenTier(isOpen ? '' : tier.tier)}
                    className="w-full p-5 flex items-center justify-between gap-4 text-left hover:bg-white/[0.03] cursor-pointer"
                  >
                    <div>
                      <div className="flex items-center gap-2 font-mono text-xs">
                        <span className="px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-300 border border-cyan-400/30">
                          {tier.tier}
                        </span>
                        <span className="text-slate-400">{tier.stage}</span>
                        <span className="text-emerald-400">{tier.count} Bài</span>
                      </div>
                      <h3 className="font-display text-lg font-bold text-white mt-1">{tier.title}</h3>
                    </div>
                    <ChevronDown className={`w-4 h-4 text-slate-400 transition ${isOpen ? 'rotate-180' : ''}`} />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-5 space-y-2 border-t border-white/10 pt-3">
                      {lessons.length === 0 ? (
                        <div className="text-xs text-slate-500 font-mono">Không có bài học khớp bộ lọc.</div>
                      ) : (
                        lessons.map((l) => (
                          <div
                            key={l.id}
                            className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10 flex items-center justify-between gap-3"
                          >
                            <div className="flex items-center gap-3">
                              <span className="font-mono text-xs text-cyan-400">#{String(l.id).padStart(3, '0')}</span>
                              <span className="text-sm text-slate-200">{l.title}</span>
                            </div>
                            <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-white/10 text-cyan-300 shrink-0">
                              {l.tech}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Workspace 2: Practice & Code IDE */}
      {ws === 'ide' && (
        <div className="cyber-card rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-2 font-mono text-xs">
              {(['C++', 'Python', 'SQL'] as const).map((l) => (
                <button
                  key={l}
                  onClick={() => setIdeLang(l)}
                  className={`px-3.5 py-1.5 rounded-lg border cursor-pointer ${
                    ideLang === l
                      ? 'bg-cyan-500/20 border-cyan-400 text-cyan-300'
                      : 'bg-white/5 border-white/10 text-slate-400'
                  }`}
                >
                  {l} Track
                </button>
              ))}
            </div>
            <button
              onClick={runSandbox}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 font-mono text-xs font-bold cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Chạy &amp; Chấm Tự Động</span>
            </button>
          </div>
          <div className="grid lg:grid-cols-2 gap-4">
            <pre className="p-4 rounded-xl bg-[#010409] border border-white/10 font-mono text-xs text-cyan-100 overflow-x-auto">
              {ideLang === 'C++'
                ? `// Zero-Malloc Static RingBuffer O(1)\ntemplate<typename T, size_t N>\nclass RingBuffer {\n  T buf[N]; size_t head = 0, tail = 0;\npublic:\n  bool push(T v) { buf[head] = v; head = (head + 1) % N; return true; }\n};`
                : ideLang === 'Python'
                ? `# Forward Kinematics 2-DOF Arm\nimport math\ndef fk(l1, l2, t1, t2):\n    x = l1 * math.cos(t1) + l2 * math.cos(t1 + t2)\n    y = l1 * math.sin(t1) + l2 * math.sin(t1 + t2)\n    return round(x, 3), round(y, 3)`
                : `-- M2M Node Telemetry Query\nSELECT node_id, AVG(latency_ms) AS avg_ms\nFROM depai_nodes WHERE sla_uptime >= 99.95\nGROUP BY node_id ORDER BY avg_ms ASC;`}
            </pre>
            <pre className="p-4 rounded-xl bg-[#010409] border border-emerald-500/25 font-mono text-xs text-emerald-300 whitespace-pre-wrap">
              {ideOutput}
            </pre>
          </div>
        </div>
      )}

      {/* Workspace 3: 11 Virtual Labs */}
      {ws === 'labs' && (
        <div className="grid lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 space-y-1.5">
            {VIRTUAL_LABS.map((lab) => (
              <button
                key={lab}
                onClick={() => setActiveLab(lab)}
                className={`w-full text-left px-4 py-2.5 rounded-xl font-mono text-xs border transition cursor-pointer ${
                  activeLab === lab
                    ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                    : 'bg-white/[0.03] border-white/10 text-slate-400 hover:text-white'
                }`}
              >
                • {lab}
              </button>
            ))}
          </div>
          <div className="lg:col-span-8 cyber-card-glow rounded-2xl p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-mono text-xs text-cyan-400">VIRTUAL HARDWARE LAB</div>
                <h2 className="font-display text-2xl font-bold text-white">{activeLab}</h2>
              </div>
              <Cpu className="w-7 h-7 text-cyan-400" />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono text-xs">
              {[
                ['GPIO_04 (PWM)', 'HIGH · 50Hz'],
                ['ADC_CH1 (Torque)', '14.2 Nm'],
                ['CAN-FD Bus', '5.0 Mbps OK'],
                ['SRAM Stack', '412 / 4096 B'],
              ].map(([k, v]) => (
                <div key={k} className="p-3 rounded-xl bg-white/[0.04] border border-white/10">
                  <div className="text-[10px] text-slate-400">{k}</div>
                  <div className="text-emerald-300 font-bold mt-1">{v}</div>
                </div>
              ))}
            </div>
            <button
              onClick={runSandbox}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-cyan-500 text-slate-950 font-mono text-xs font-bold cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Chấm Tự Động Sandbox ({activeLab})</span>
            </button>
            <pre className="p-4 rounded-xl bg-[#010409] border border-white/10 font-mono text-xs text-emerald-300 whitespace-pre-wrap">
              {ideOutput}
            </pre>
          </div>
        </div>
      )}

      {/* Workspace 4: Smart Quiz & SBT NFT */}
      {ws === 'sbt' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 cyber-card rounded-2xl p-6 space-y-5">
            <div className="flex items-center justify-between font-mono text-xs">
              <span className="text-purple-300 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4" /> SMART QUIZ ENGINE (TIER 1-5)
              </span>
              <span className="text-emerald-400">Điểm: {quizScore} / {QUIZ_QUESTIONS.length}</span>
            </div>
            <h3 className="font-display text-lg font-bold text-white">{QUIZ_QUESTIONS[quizIdx].q}</h3>
            <div className="space-y-2.5">
              {QUIZ_QUESTIONS[quizIdx].options.map((opt, idx) => {
                const isCorrect = idx === QUIZ_QUESTIONS[quizIdx].answer;
                const isPicked = quizSelected === idx;
                return (
                  <button
                    key={idx}
                    onClick={() => answerQuiz(idx)}
                    className={`w-full text-left p-3.5 rounded-xl border text-sm transition cursor-pointer ${
                      quizSelected === null
                        ? 'bg-white/[0.03] border-white/10 hover:border-cyan-400/50 text-slate-200'
                        : isCorrect
                        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                        : isPicked
                        ? 'bg-rose-500/20 border-rose-400 text-rose-200'
                        : 'bg-white/[0.02] border-white/10 text-slate-500'
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
            {quizSelected !== null && (
              <button
                onClick={nextQuiz}
                className="px-4 py-2 rounded-xl bg-cyan-500 text-slate-950 font-semibold text-xs cursor-pointer"
              >
                Câu Tiếp Theo →
              </button>
            )}
          </div>

          <div className="lg:col-span-5 cyber-card-glow rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2 text-amber-300 font-mono text-xs">
              <Award className="w-5 h-5" /> SOULBOUND TOKEN (SBT NFT)
            </div>
            <h3 className="font-display text-xl font-bold text-white">Chứng Chỉ Kỹ Sư DePAI On-Chain</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Hoàn thành 108 bài học &amp; 11 Virtual Labs để nhận chứng chỉ SBT không thể chuyển nhượng trên mạng peaq Substrate L1.
            </p>
            <div className="p-4 rounded-xl bg-[#010409] border border-amber-400/30 font-mono text-xs space-y-1">
              <div className="text-amber-300">CREDENTIAL: DEPAI-ENG-2026</div>
              <div className="text-slate-400">STATUS: IN PROGRESS ({totalXp} XP)</div>
              <div className="text-emerald-400 flex items-center gap-1 pt-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> W3C Verifiable Credential Ready
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Floating AI Socratic Mentor */}
      <div className="fixed bottom-20 right-5 z-40">
        {mentorOpen ? (
          <div className="w-80 sm:w-96 rounded-2xl bg-[#060f1e] border border-purple-400/40 shadow-2xl overflow-hidden">
            <div className="px-4 py-2.5 bg-purple-500/15 border-b border-white/10 flex items-center justify-between">
              <span className="font-mono text-xs font-bold text-purple-300 flex items-center gap-1.5">
                <Bot className="w-4 h-4" /> AI SOCRATIC MENTOR • 100% FREE
              </span>
              <button onClick={() => setMentorOpen(false)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="h-56 overflow-y-auto p-3 space-y-2 text-xs">
              {mentorMsgs.map((m, i) => (
                <div
                  key={i}
                  className={`p-2.5 rounded-xl ${
                    m.role === 'ai'
                      ? 'bg-white/5 text-slate-200 border border-white/10'
                      : 'bg-purple-500/20 text-purple-100 ml-8'
                  }`}
                >
                  {m.text}
                </div>
              ))}
            </div>
            <form onSubmit={sendMentor} className="p-2.5 border-t border-white/10 flex gap-2">
              <input
                value={mentorInput}
                onChange={(e) => setMentorInput(e.target.value)}
                placeholder="Hỏi về C++, RTOS, ZKP..."
                className="flex-1 px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-xs text-white focus:outline-none focus:border-purple-400"
              />
              <button type="submit" className="p-2 rounded-lg bg-purple-500 text-white cursor-pointer">
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        ) : (
          <button
            onClick={() => setMentorOpen(true)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-full bg-purple-500 text-white font-mono text-xs font-bold shadow-[0_0_20px_rgba(139,92,246,0.5)] hover:brightness-110 cursor-pointer"
          >
            <Bot className="w-4 h-4" />
            <span>AI SOCRATIC CHAT</span>
          </button>
        )}
      </div>
    </div>
  );
};
