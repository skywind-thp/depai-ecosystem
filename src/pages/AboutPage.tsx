import React, { useState } from 'react';
import { DataNotice } from '../components/DataNotice';
import { CheckCircle2, Mail, MapPin, Send, ShieldCheck, User } from 'lucide-react';
import { RoutePath } from '../data/siteData';
import { useAuth } from '../context/AuthContext';

interface AboutPageProps {
  navigate: (to: RoutePath) => void;
}

export const AboutPage: React.FC<AboutPageProps> = ({ navigate }) => {
  const { user } = useAuth();
  const [tab, setTab] = useState<'vision' | 'founders' | 'values' | 'history'>('vision');
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    topic: 'Triển khai Cụm Node DePIN',
    message: '',
  });
  const [submittedTicket, setSubmittedTicket] = useState<string | null>(null);
  const [submittedPersisted, setSubmittedPersisted] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name || !form.email || !form.message) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (user) {
        const token = await user.getIdToken();
        headers['Authorization'] = `Bearer ${token}`;
      }
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers,
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setSubmitError(data.error || 'Không thể gửi yêu cầu.');
        return;
      }
      setSubmittedTicket(data.ticketId || 'DEPAI-CONFIRMED');
      setSubmittedPersisted(Boolean(data.persisted));
      setForm({ name: '', email: '', phone: '', topic: 'Triển khai Cụm Node DePIN', message: '' });
    } catch {
      setSubmitError('Lỗi kết nối máy chủ. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-10">
      <DataNotice />
      {/* Hero */}
      <section className="grid lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-7 space-y-4">
          <div className="font-mono text-xs text-cyan-400 tracking-widest">ABOUT US · THIENPHONG TECH</div>
          <h1 className="font-display text-3xl sm:text-5xl font-bold text-white">
            Kiến Tạo Hạ Tầng Trí Tuệ Vật Lý Tự Chủ Cho Việt Nam &amp; Toàn Cầu
          </h1>
          <div className="grid grid-cols-3 gap-3 pt-2">
            {[
              { v: 'Đang phát triển', l: 'Mạng lưới Node' },
              { v: '< 18 µs', l: 'RT Interrupt' },
              { v: 'Purge 92%', l: 'Zero-Retention' },
            ].map((s, i) => (
              <div key={i} className="cyber-card rounded-xl p-4">
                <div className="font-display text-xl sm:text-2xl font-bold text-cyan-300">{s.v}</div>
                <div className="font-mono text-[11px] text-slate-400">{s.l}</div>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              onClick={() => navigate('/os')}
              className="px-5 py-2.5 rounded-xl bg-cyan-500 text-slate-950 font-semibold text-sm cursor-pointer"
            >
              Trải Nghiệm RobotOS 3D
            </button>
            <button
              onClick={() => navigate('/academy')}
              className="px-5 py-2.5 rounded-xl bg-white/5 border border-white/15 text-white text-sm cursor-pointer"
            >
              Học Viện 108 Bài
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 cyber-card-glow rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <span className="font-display font-bold text-white">2 Trung Tâm R&amp;D Trọng Điểm</span>
            <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-400/30">
              SLA: chưa công bố · chờ dữ liệu kiểm chứng
            </span>
          </div>
          <div className="space-y-3 text-sm">
            <div className="p-3.5 rounded-xl bg-white/[0.04] border border-white/10">
              <div className="font-semibold text-cyan-300 flex items-center gap-1.5">
                <MapPin className="w-4 h-4" /> Hòa Lạc R&amp;D Hub (Hà Nội)
              </div>
              <p className="text-xs text-slate-400 mt-1">Khu CNC Hòa Lạc · Node lab (mô phỏng) · L1 &amp; ZKP Core</p>
            </div>
            <div className="p-3.5 rounded-xl bg-white/[0.04] border border-white/10">
              <div className="font-semibold text-emerald-300 flex items-center gap-1.5">
                <MapPin className="w-4 h-4" /> Đà Nẵng Robotics &amp; Manufacturing
              </div>
              <p className="text-xs text-slate-400 mt-1">Khu CNC Đà Nẵng · 4,100 Edge Nodes · AMR &amp; 6-DOF Lab</p>
            </div>
          </div>
        </div>
      </section>

      {/* 4 Interactive Tabs */}
      <section className="space-y-6">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Thông tin về doanh nghiệp">
          {[
            { id: 'vision', label: '1. Tầm Nhìn & Sứ Mệnh' },
            { id: 'founders', label: '2. Ban Sáng Lập & Đội Ngũ Kỹ Sư' },
            { id: 'values', label: '3. Giá Trị Cốt Lõi (Core Values)' },
            { id: 'history', label: '4. Tiến Trình Phát Triển' },
          ].map((t) => (
            <button
              key={t.id}
              id={`about-tab-${t.id}`}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              aria-controls="about-tab-panel"
              tabIndex={tab === t.id ? 0 : -1}
              onKeyDown={(event) => {
                const tabIds = ['vision', 'founders', 'values', 'history'] as const;
                const currentIndex = tabIds.indexOf(t.id as typeof tab);
                const nextIndex = event.key === 'ArrowRight'
                  ? (currentIndex + 1) % tabIds.length
                  : event.key === 'ArrowLeft'
                    ? (currentIndex - 1 + tabIds.length) % tabIds.length
                    : event.key === 'Home'
                      ? 0
                      : event.key === 'End'
                        ? tabIds.length - 1
                        : -1;
                if (nextIndex >= 0) {
                  event.preventDefault();
                  const nextTab = tabIds[nextIndex];
                  setTab(nextTab);
                  document.getElementById(`about-tab-${nextTab}`)?.focus();
                }
              }}
              onClick={() => setTab(t.id as typeof tab)}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-medium transition cursor-pointer ${
                tab === t.id
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/40'
                  : 'bg-white/5 text-slate-400 border border-white/10 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div
          id="about-tab-panel"
          role="tabpanel"
          aria-labelledby={`about-tab-${tab}`}
          tabIndex={0}
          className="cyber-card rounded-2xl p-6 sm:p-8"
        >
          {tab === 'vision' && (
            <div className="grid md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <h3 className="font-display text-2xl font-bold text-white">Mục Tiêu 2030</h3>
                <p className="text-sm text-slate-300 leading-relaxed">
                  Vận hành mạng lưới <strong className="text-cyan-300">1,000,000 Edge Nodes</strong> tự trị trên nền tảng peaq L1 và đào tạo hơn <strong className="text-emerald-300">10,000+ Kỹ sư</strong> Physical AI &amp; Robotics thực chiến.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs font-mono">
                {['Physical AI Autonomy', 'Zero-Retention ZKP', 'Open Machine Economy', 'Engineering Excellence'].map((p) => (
                  <div key={p} className="p-3.5 rounded-xl bg-white/[0.04] border border-white/10 text-cyan-200">
                    <ShieldCheck className="w-4 h-4 text-cyan-400 mb-1.5" />
                    {p}
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'founders' && (
            <div className="flex flex-col md:flex-row gap-6 items-start">
              <div className="w-16 h-16 rounded-2xl bg-cyan-500/15 border border-cyan-400/40 flex items-center justify-center shrink-0">
                <User className="w-8 h-8 text-cyan-300" />
              </div>
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display text-2xl font-bold text-white">Phong HD</h3>
                  <span className="font-mono text-xs px-2.5 py-0.5 rounded bg-cyan-500/15 text-cyan-300">
                    Founder &amp; Principal AI Systems Architect
                  </span>
                </div>
                <p className="text-sm text-slate-300">
                  10+ năm kinh nghiệm kiến trúc hệ thống phân tán, Robotics thời gian thực và mật mã học ứng dụng. Email: <span className="font-mono text-cyan-300">phonghd90.thp@gmail.com</span>
                </p>
              </div>
            </div>
          )}

          {tab === 'values' && (
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { t: 'Zero AI Slop', d: 'Mọi dòng mã và kiến trúc đều kiểm chứng thực chiến trên phần cứng.' },
                { t: 'Purge-by-default', d: 'Quyền riêng tư được bảo đảm bằng toán học và phần cứng TEE.' },
                { t: 'Edge VLA INT4', d: 'Suy luận biên độ trễ thấp, không phụ thuộc hoàn toàn vào Cloud.' },
                { t: '108 Bài Thực Chiến', d: 'Đào tạo kỹ sư từ nền tảng C++/Rust/RTOS đến Substrate L1.' },
              ].map((v) => (
                <div key={v.t} className="p-4 rounded-xl bg-white/[0.04] border border-white/10 space-y-1.5">
                  <div className="font-display font-bold text-cyan-300">{v.t}</div>
                  <p className="text-xs text-slate-400">{v.d}</p>
                </div>
              ))}
            </div>
          )}

          {tab === 'history' && (
            <div className="grid sm:grid-cols-4 gap-4 font-mono text-xs">
              {[
                ['2024', 'Genesis L1 & RobotOS Core'],
                ['2025', '8.2K Nodes · Hòa Lạc & Đà Nẵng'],
                ['2026', 'RobotOS v5.0 & Master Academy 108'],
                ['2027+', 'Scale Vision 1,000,000 Nodes'],
              ].map(([y, desc]) => (
                <div key={y} className="p-4 rounded-xl bg-white/[0.04] border border-white/10">
                  <div className="text-lg font-bold text-cyan-400">{y}</div>
                  <div className="text-slate-300 mt-1">{desc}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Contact Form */}
      <section className="grid lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 cyber-card rounded-2xl p-6 sm:p-8 space-y-5">
          <h2 className="font-display text-2xl font-bold text-white">
            Liên Hệ &amp; Tư Vấn Kỹ Thuật Trực Tiếp
          </h2>
          {submittedTicket ? (
            <div role="status" aria-live="polite" aria-atomic="true" className="p-5 rounded-xl bg-emerald-500/15 border border-emerald-400/40 space-y-2">
              <div className="flex items-center gap-2 text-emerald-300 font-semibold">
                <CheckCircle2 className="w-5 h-5" />
                <span>Đã tiếp nhận yêu cầu thành công!</span>
              </div>
              <p className="text-xs font-mono text-slate-300">
                Mã hồ sơ: {submittedTicket}
                {submittedPersisted ? ' · Đã lưu Firestore (depai-ecosystem-db)' : ' · Đã tiếp nhận qua API'}
              </p>
              <button
                onClick={() => setSubmittedTicket(null)}
                className="text-xs text-cyan-300 underline cursor-pointer"
              >
                Gửi yêu cầu khác
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {submitError && (
                <div role="alert" className="p-3 rounded-xl bg-rose-500/15 border border-rose-400/40 text-xs text-rose-200">
                  {submitError}
                </div>
              )}
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="contact-name" className="block font-mono text-xs text-slate-400 mb-1.5">Họ Và Tên *</label>
                  <input
                    id="contact-name"
                    name="name"
                    autoComplete="name"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm text-white focus:outline-none focus:border-cyan-400"
                  />
                </div>
                <div>
                  <label htmlFor="contact-email" className="block font-mono text-xs text-slate-400 mb-1.5">Email Liên Hệ *</label>
                  <input
                    id="contact-email"
                    name="email"
                    autoComplete="email"
                    required
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm text-white focus:outline-none focus:border-cyan-400"
                  />
                </div>
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="contact-phone" className="block font-mono text-xs text-slate-400 mb-1.5">Số Điện Thoại / Telegram</label>
                  <input
                    id="contact-phone"
                    name="phone"
                    autoComplete="tel"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm text-white focus:outline-none focus:border-cyan-400"
                  />
                </div>
                <div>
                  <label htmlFor="contact-topic" className="block font-mono text-xs text-slate-400 mb-1.5">Nhu Cầu Hợp Tác *</label>
                  <select
                    id="contact-topic"
                    name="topic"
                    value={form.topic}
                    onChange={(e) => setForm({ ...form, topic: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#071122] border border-white/10 text-sm text-white focus:outline-none focus:border-cyan-400"
                  >
                    <option>Triển khai Cụm Node DePIN</option>
                    <option>Tích hợp DePAI RobotOS v5.0</option>
                    <option>Đào tạo Doanh nghiệp (Master Academy)</option>
                    <option>Kiểm toán ZKP &amp; Bảo mật phần cứng</option>
                    <option>Đầu tư &amp; Hợp tác chiến lược</option>
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="contact-message" className="block font-mono text-xs text-slate-400 mb-1.5">Nội Dung Chi Tiết *</label>
                <textarea
                  id="contact-message"
                  name="message"
                  required
                  rows={4}
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm text-white focus:outline-none focus:border-cyan-400"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-teal-400 text-slate-950 font-bold text-sm hover:brightness-110 transition cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>{submitting ? 'ĐANG GỬI...' : 'GỬI YÊU CẦU LIÊN HỆ'}</span>
              </button>
            </form>
          )}
        </div>

        <div className="lg:col-span-5 cyber-card rounded-2xl p-6 space-y-4">
          <h3 className="font-display text-lg font-bold text-white">Hỗ Trợ R&amp;D Trực Tiếp</h3>
          <p className="text-sm text-slate-400">
            Đội ngũ kỹ sư trực chiến 24/7 cho các cụm đối tác Node công nghiệp và học viên Master Academy.
          </p>
          <div className="p-4 rounded-xl bg-white/[0.04] border border-white/10 font-mono text-xs space-y-2">
            <div className="flex items-center gap-2 text-cyan-300">
              <Mail className="w-4 h-4" /> phonghd90.thp@gmail.com
            </div>
            <div className="text-slate-400">SLA phản hồi kỹ thuật: &lt; 2 giờ làm việc</div>
          </div>
        </div>
      </section>
    </div>
  );
};
