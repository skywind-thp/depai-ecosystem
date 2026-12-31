import React, { useState } from 'react';
import { DataNotice } from '../components/DataNotice';
import {
  ArrowRight,
  Box,
  ChevronDown,
  Cpu,
  MapPin,
  Radar,
  Search,
  ShieldCheck,
  Sparkles,
  Wallet,
  Zap,
} from 'lucide-react';
import { CORPORATE_FAQS, Lang, RoutePath } from '../data/siteData';

export type CorporateSection = 'hero' | 'kpi' | 'pillars' | 'robotos' | 'rd-centers' | 'faq';

interface CorporatePageProps {
  navigate: (to: RoutePath) => void;
  lang: Lang;
  section?: CorporateSection;
}

export const CorporatePage: React.FC<CorporatePageProps> = ({ navigate, lang, section }) => {
  const visible = (name: CorporateSection) => !section || section === name;
  const [faqQuery, setFaqQuery] = useState('');
  const [faqCategory, setFaqCategory] = useState('Tất Cả');
  const [openIds, setOpenIds] = useState<string[]>(['01']);

  const categories = ['Tất Cả', 'DePIN & Nodes', 'RobotOS & AI', 'Blockchain & ZKP', 'Hợp Tác'];

  const filteredFaqs = CORPORATE_FAQS.filter((f) => {
    const matchCat = faqCategory === 'Tất Cả' || f.category === faqCategory;
    const q = faqQuery.trim().toLowerCase();
    const matchQ = !q || f.q.toLowerCase().includes(q) || f.a.toLowerCase().includes(q);
    return matchCat && matchQ;
  });

  const toggleFaq = (id: string) => {
    setOpenIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <div className="relative">
      {/* Ambient background glow */}
      {visible('hero') && <>
        <div className="pointer-events-none fixed inset-0 cyber-grid opacity-55" />
        <div className="pointer-events-none fixed top-0 left-1/2 -translate-x-1/2 w-[900px] h-[420px] bg-cyan-500/10 blur-[120px] rounded-full" />
      </>}

      <div className={section ? 'relative max-w-7xl mx-auto px-4 sm:px-6 py-4' : 'relative max-w-7xl mx-auto px-4 sm:px-6 pt-8 pb-20 space-y-10'}>
        {visible('hero') && <DataNotice />}
        {visible('hero') && (
        
        <section className="grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-cyan-500/10 border border-cyan-400/30 font-mono text-[11px] tracking-wider text-cyan-300">
              <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
              <span>HẠ TẦNG TRÍ TUỆ VẬT LÝ &amp; BLOCKCHAIN SUBSTRATE L1</span>
            </div>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-white leading-[1.1]">
              ThienPhong Tech
              <span className="block mt-2 bg-gradient-to-r from-cyan-300 via-teal-200 to-emerald-300 bg-clip-text text-transparent">
                {lang === 'VI'
                  ? 'Hạ Tầng Trí Tuệ Vật Lý & DePAI RobotOS'
                  : 'Physical AI Infrastructure & DePAI RobotOS'}
              </span>
            </h1>

            <p className="text-base sm:text-lg text-slate-300 max-w-2xl leading-relaxed">
              {lang === 'VI'
                ? 'Định hình tương lai công nghệ, ThienPhong Tech tiên phong kiến tạo nền tảng hạ tầng cho Trí Tuệ Vật Lý (Physical AI) và mạng lưới DePIN.'
                : 'Shaping the future of technology, ThienPhong Tech pioneers decentralized infrastructure for Physical AI and industrial DePIN networks.'}
            </p>

            <div className="flex flex-wrap gap-3 pt-2">
              <button
                onClick={() => navigate('/os')}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-teal-400 text-slate-950 font-semibold text-sm shadow-[0_0_25px_rgba(6,182,212,0.45)] hover:brightness-110 transition cursor-pointer"
              >
                <span>MỞ KHÔNG GIAN ROBOTOS 3D</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                onClick={() => navigate('/tech')}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white/5 border border-white/15 text-slate-100 font-medium text-sm hover:border-cyan-400/50 hover:bg-cyan-500/10 transition cursor-pointer"
              >
                <span>Whitepaper Công Nghệ L1</span>
              </button>
            </div>
          </div>

          {/* Right Radar Visual */}
          <div className="lg:col-span-5">
            <div className="relative aspect-square max-w-[420px] mx-auto rounded-3xl cyber-card-glow p-6 flex items-center justify-center overflow-hidden">
              <div className="absolute inset-0 cyber-grid opacity-80" />
              {/* Concentric rings */}
              <div className="w-64 h-64 rounded-full border border-cyan-400/20 flex items-center justify-center relative">
                <div className="w-44 h-44 rounded-full border border-cyan-400/30 flex items-center justify-center">
                  <div className="w-24 h-24 rounded-full border border-cyan-400/50 bg-cyan-500/10 flex flex-col items-center justify-center text-center shadow-[0_0_30px_rgba(6,182,212,0.35)]">
                    <Cpu className="w-6 h-6 text-cyan-300 mb-1" />
                    <span className="font-mono text-[10px] font-bold text-cyan-200 tracking-widest">
                      ROBOT_OS
                    </span>
                  </div>
                </div>
                {/* Radar sweep */}
                <div
                  className="absolute inset-0 rounded-full animate-radar"
                  style={{
                    background:
                      'conic-gradient(from 0deg, rgba(34,211,238,0.35) 0deg, transparent 70deg, transparent 360deg)',
                  }}
                />
                {/* Node pins */}
                <span className="absolute top-6 right-10 w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-[0_0_10px_#10b981]" />
                <span className="absolute bottom-10 left-8 w-2.5 h-2.5 rounded-full bg-cyan-400 shadow-[0_0_10px_#22d3ee]" />
                <span className="absolute top-20 left-4 w-2 h-2 rounded-full bg-amber-400 shadow-[0_0_10px_#f59e0b]" />
              </div>
              <div className="absolute top-4 left-4 font-mono text-[10px] text-cyan-300/80">
                DEMO DATA · NODE COUNT
              </div>
              <div className="absolute bottom-4 right-4 font-mono text-[10px] text-emerald-300">
                RT-PREEMPT &lt; 18µs
              </div>
            </div>
          </div>
        </section>

        )}

        {visible('kpi') && (
        
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { value: 'Demo', label: 'QUY MÔ MẠNG LƯỚI (MINH HỌA)', color: 'text-white' },
            { value: '$2.42M+', label: 'DOANH THU MẠNG LƯỚI', color: 'text-emerald-400' },
            { value: 'N/A', label: 'SLA CHƯA KẾT NỐI TELEMETRY', color: 'text-amber-400' },
            { value: '< 15ms', label: 'ĐỘ TRỄ ĐIỀU KHIỂN M2M', color: 'text-cyan-400' },
          ].map((kpi, i) => (
            <div key={i} className="cyber-card rounded-2xl p-5 hover:border-cyan-400/35 transition">
              <div className={`font-display text-2xl sm:text-3xl font-bold ${kpi.color}`}>{kpi.value}</div>
              <div className="font-mono text-[11px] tracking-wider text-slate-400 mt-1.5">{kpi.label}</div>
            </div>
          ))}
        </section>

        )}

        {visible('pillars') && (
        
        <section className="space-y-8">
          <div className="text-center max-w-3xl mx-auto space-y-3">
            <div className="font-mono text-xs tracking-[0.2em] text-cyan-400 uppercase">
              TRỤ CỘT CÔNG NGHỆ ĐỘT PHÁ
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-white">
              Kiến Trúc Công Nghệ Lõi DePAI
            </h2>
            <p className="text-slate-400 text-sm sm:text-base">
              Hạ tầng điện toán biên phân tán kết hợp bảo mật mật mã học Zero-Knowledge Proofs và giao thức thanh toán máy móc tự trị M2M.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {[
              {
                tag: 'CÔNG NGHỆ 01',
                title: 'Bảo Mật ZKP Purge-by-Default',
                badge: 'Mục tiêu kiến trúc · cần đánh giá độc lập',
                desc: 'Xác minh hành động vật lý bằng Groth16 (128 Bytes) và ghi đè 0x00 vùng nhớ SRAM khả biến tức thì, đảm bảo 0.00 Bytes dữ liệu thô rò rỉ.',
                icon: <ShieldCheck className="w-6 h-6 text-purple-400" />,
              },
              {
                tag: 'CÔNG NGHỆ 02',
                title: 'DePAI Substrate L1 & Machine DID',
                badge: 'Mục tiêu hiệu năng · chưa benchmark',
                desc: 'Định danh máy móc chuẩn W3C Machine DID trên mạng peaq L1, hỗ trợ thanh toán vi mô M2M tự động qua LayerZero V2 và Base L2 Escrow.',
                icon: <Sparkles className="w-6 h-6 text-cyan-400" />,
              },
              {
                tag: 'CÔNG NGHỆ 03',
                title: 'Bus Công Nghiệp CAN-FD & RTOS',
                badge: 'Thiết kế mục tiêu · cần kiểm thử hệ thống',
                desc: 'Nhân Linux RT-PREEMPT xác định với Jitter dưới 5.2 µs, truyền thông CAN-FD 5Mbps và điều khiển servo độ chính xác cao.',
                icon: <Zap className="w-6 h-6 text-amber-400" />,
              },
            ].map((p, i) => (
              <div key={i} className="cyber-card rounded-2xl p-6 flex flex-col justify-between gap-4 hover:border-cyan-400/40 transition">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] text-cyan-400">{p.tag}</span>
                    <div className="p-2 rounded-xl bg-white/5 border border-white/10">{p.icon}</div>
                  </div>
                  <h3 className="font-display text-xl font-bold text-white">{p.title}</h3>
                  <p className="text-sm text-slate-400 leading-relaxed">{p.desc}</p>
                </div>
                <div className="pt-3 border-t border-white/10 font-mono text-xs text-cyan-300">{p.badge}</div>
              </div>
            ))}
          </div>

          <div className="text-center">
            <button
              onClick={() => navigate('/tech')}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white/5 border border-cyan-400/35 text-cyan-300 font-medium text-sm hover:bg-cyan-500/15 transition cursor-pointer"
            >
              <span>Đọc Toàn Văn Whitepaper Công Nghệ Lõi 2026</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>

        )}

        {visible('robotos') && (
        
        <section className="cyber-card-glow rounded-3xl p-8 sm:p-10 space-y-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <span className="inline-block px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 font-mono text-[11px] text-emerald-300">
                HỆ ĐIỀU HÀNH PHÂN TÁN CHO THIẾT BỊ THÔNG MINH
              </span>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-white">
                Giới Thiệu DePAI RobotOS (v5.0)
              </h2>
              <p className="text-slate-300 text-sm sm:text-base">
                Buồng lái điều khiển tập trung thời gian thực: WebGL 3D Digital Twin, Radar chiến thuật, Cầu nối đa chuỗi M2M và Chẩn đoán AI Oracle.
              </p>
            </div>
            <button
              onClick={() => navigate('/os')}
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 font-bold text-sm shadow-[0_0_25px_rgba(34,211,238,0.4)] hover:brightness-110 transition shrink-0 cursor-pointer"
            >
              <span>MỞ KHÔNG GIAN ĐIỀU KHIỂN ROBOTOS 3D</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { title: 'Micro-ROS Kernel', desc: 'Nhân thời gian thực RT-PREEMPT < 18 µs, XRCE-DDS & CAN-FD.', icon: <Cpu className="w-5 h-5 text-cyan-400" /> },
              { title: 'SLAM & Pure Pursuit', desc: 'Bản đồ LiDAR 2D/3D và bám quỹ đạo tự hành chính xác cao.', icon: <Radar className="w-5 h-5 text-emerald-400" /> },
              { title: '3D Digital Twin', desc: 'Mô phỏng động học 6-DOF & AMR 60 FPS trực tiếp trên trình duyệt.', icon: <Box className="w-5 h-5 text-purple-400" /> },
              { title: 'M2M Escrow Wallet', desc: 'Ví ký quỹ tự trị thanh toán USDC/PEAQ cho từng tác vụ vật lý.', icon: <Wallet className="w-5 h-5 text-amber-400" /> },
            ].map((feat, i) => (
              <div key={i} className="rounded-2xl bg-white/[0.04] border border-white/10 p-5 space-y-2.5">
                <div className="p-2 w-fit rounded-lg bg-white/5 border border-white/10">{feat.icon}</div>
                <h3 className="font-display font-bold text-white">{feat.title}</h3>
                <p className="text-xs text-slate-400 leading-relaxed">{feat.desc}</p>
              </div>
            ))}
          </div>
        </section>

        )}

        {visible('rd-centers') && (
        
        <section className="space-y-6">
          <h3 className="font-display text-2xl sm:text-3xl font-bold text-white text-center">
            Trụ Sở Vận Hành &amp; Trung Tâm R&amp;D Chiến Lược
          </h3>
          <div className="grid md:grid-cols-2 gap-6">
            {[
              {
                name: 'Trung Tâm R&D Miền Bắc (Hà Nội)',
                addr: 'Khu Công nghệ cao Hòa Lạc, Thạch Thất, Hà Nội',
                stat: 'Đang điều phối 4,100 Edge Nodes khu vực phía Bắc & Quốc tế',
              },
              {
                name: 'Trung Tâm Chế Tạo & Robotics Miền Trung (Đà Nẵng)',
                addr: 'Khu Công nghệ cao Đà Nẵng, Hòa Vang, TP. Đà Nẵng',
                stat: 'Đang điều phối 4,100 Edge Nodes khu vực Miền Trung & Phía Nam',
              },
            ].map((c, i) => (
              <div key={i} className="cyber-card rounded-2xl p-6 space-y-3 border-l-2 border-l-cyan-400">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <MapPin className="w-5 h-5 text-cyan-400 shrink-0" />
                    <h4 className="font-display font-bold text-lg text-white">{c.name}</h4>
                  </div>
                  <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-400/30 shrink-0">
                    ONLINE
                  </span>
                </div>
                <p className="text-sm text-slate-300">{c.addr}</p>
                <p className="font-mono text-xs text-cyan-300">{c.stat}</p>
              </div>
            ))}
          </div>
        </section>

        )}

        {visible('faq') && (
        
        <section className="space-y-6">
          <div className="text-center space-y-2">
            <div className="font-mono text-xs tracking-[0.2em] text-cyan-400">
              GIẢI ĐÁP TOÀN DIỆN VỀ HỆ SINH THÁI DEPAI
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-white">
              Câu Hỏi Thường Gặp (FAQ)
            </h2>
          </div>

          <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
            <div className="relative flex-1">
              <label htmlFor="corporate-faq-search" className="sr-only">Tìm kiếm câu hỏi thường gặp</label>
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                id="corporate-faq-search"
                type="search"
                value={faqQuery}
                onChange={(e) => setFaqQuery(e.target.value)}
                placeholder="Tìm kiếm câu hỏi (ZKP, RobotOS, 8,200 Nodes, Peaq, Doanh thu M2M)..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400/60"
              />
            </div>
            <div className="flex gap-2" role="group" aria-label="Điều khiển danh sách câu hỏi">
              <button
                type="button"
                onClick={() => setOpenIds(filteredFaqs.map((f) => f.id))}
                className="px-3.5 py-2 rounded-xl bg-white/5 border border-white/10 text-xs font-mono text-slate-300 hover:text-white cursor-pointer"
              >
                Mở Tất Cả
              </button>
              <button
                type="button"
                onClick={() => setOpenIds([])}
                className="px-3.5 py-2 rounded-xl bg-white/5 border border-white/10 text-xs font-mono text-slate-300 hover:text-white cursor-pointer"
              >
                Thu Gọn
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-2" role="group" aria-label="Lọc câu hỏi theo danh mục">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                aria-pressed={faqCategory === cat}
                onClick={() => setFaqCategory(cat)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition cursor-pointer ${
                  faqCategory === cat
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/40'
                    : 'bg-white/5 text-slate-400 border border-white/10 hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="space-y-3" aria-live="polite">
            {filteredFaqs.length === 0 && (
              <p role="status" className="cyber-card rounded-xl px-5 py-8 text-center text-sm text-slate-400">
                Không tìm thấy câu hỏi phù hợp với bộ lọc hiện tại.
              </p>
            )}
            {filteredFaqs.map((faq) => {
              const isOpen = openIds.includes(faq.id);
              return (
                <div key={faq.id} className="cyber-card rounded-2xl overflow-hidden">
                  <button
                    id={`corporate-faq-trigger-${faq.id}`}
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={`corporate-faq-panel-${faq.id}`}
                    onClick={() => toggleFaq(faq.id)}
                    className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left hover:bg-white/[0.03] transition cursor-pointer"
                  >
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-xs px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-300 border border-cyan-400/30">
                        {faq.id}
                      </span>
                      <span className="font-medium text-sm sm:text-base text-white">{faq.q}</span>
                    </div>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                        isOpen ? 'rotate-180 text-cyan-400' : ''
                      }`}
                    />
                  </button>
                  <div
                      hidden={!isOpen}
                      id={`corporate-faq-panel-${faq.id}`}
                      role="region"
                      aria-labelledby={`corporate-faq-trigger-${faq.id}`}
                      className="px-5 pb-5 pt-1 text-sm text-slate-300 space-y-3 border-t border-white/5"
                    >
                      <p className="leading-relaxed">{faq.a}</p>
                      <div className="flex flex-wrap gap-4 pt-1 text-xs font-mono">
                        <button
                          type="button"
                          onClick={() => navigate('/tech')}
                          className="inline-flex min-h-[24px] items-center text-cyan-400 hover:underline cursor-pointer"
                        >
                          Xem Tài Liệu Kỹ Thuật L1 →
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate('/about')}
                          className="inline-flex min-h-[24px] items-center text-emerald-400 hover:underline cursor-pointer"
                        >
                          Liên Hệ Tư Vấn Trực Tiếp →
                        </button>
                      </div>
                    </div>
                </div>
              );
            })}
          </div>

          {/* Bottom CTA Banner */}
          <div className="cyber-card-glow rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div>
              <h3 className="font-display text-lg sm:text-xl font-bold text-white">
                Bạn có thắc mắc kỹ thuật đặc thù chưa được giải đáp?
              </h3>
              <p className="text-sm text-slate-400 mt-1">
                Kết nối trực tiếp với đội ngũ kiến trúc sư hệ thống tại Hòa Lạc &amp; Đà Nẵng.
              </p>
            </div>
            <button
              onClick={() => navigate('/about')}
              className="px-5 py-2.5 rounded-xl bg-cyan-500 text-slate-950 font-semibold text-sm hover:brightness-110 transition shrink-0 cursor-pointer"
            >
              Gửi Câu Hỏi Tư Vấn
            </button>
          </div>
        </section>
        )}

      </div>
    </div>
  );
};
