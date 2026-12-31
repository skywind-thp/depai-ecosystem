import React, { useState } from 'react';
import { KeyRound, Lock, ShieldCheck } from 'lucide-react';

export const PartnerGatePage: React.FC = () => {
  const [nodeId, setNodeId] = useState('');
  const [pass, setPass] = useState('');
  const [status, setStatus] = useState<string | null>(null);

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setStatus(
      `Đã nhận yêu cầu xác thực Node "${nodeId || 'CLUSTER-01'}". Trong chế độ demo cục bộ, vui lòng liên hệ Hòa Lạc NOC để cấp khóa chứng chỉ cụm đối tác.`
    );
  };

  return (
    <div className="min-h-[72vh] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md cyber-card-glow rounded-3xl p-8 space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-cyan-500/15 border border-cyan-400/40 flex items-center justify-center">
            <ShieldCheck className="w-6 h-6 text-cyan-300" />
          </div>
          <div className="font-mono text-xs text-cyan-400 tracking-widest">60 CỤM ĐỐI TÁC CÔNG NGHIỆP</div>
          <h1 className="font-display text-2xl font-bold text-white">CỔNG ĐỐI TÁC NODE</h1>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label className="block font-mono text-xs text-slate-400 mb-1.5">MÃ ĐỐI TÁC / NODE ID</label>
            <input
              required
              value={nodeId}
              onChange={(e) => setNodeId(e.target.value)}
              placeholder="VD: HL-CLUSTER-08"
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm text-white font-mono focus:outline-none focus:border-cyan-400"
            />
          </div>
          <div>
            <label className="block font-mono text-xs text-slate-400 mb-1.5">MẬT KHẨU ĐỐI TÁC (NODE AUTH)</label>
            <input
              required
              type="password"
              value={pass}
              onChange={(e) => setPass(e.target.value)}
              placeholder="VD: enter@2026_1"
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm text-white font-mono focus:outline-none focus:border-cyan-400"
            />
          </div>
          <button
            type="submit"
            className="w-full py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-teal-400 text-slate-950 font-bold text-sm hover:brightness-110 transition cursor-pointer"
          >
            XÁC THỰC CỔNG ĐỐI TÁC
          </button>
        </form>

        {status && (
          <div className="p-3.5 rounded-xl bg-cyan-500/10 border border-cyan-400/30 text-xs text-cyan-200 leading-relaxed">
            {status}
          </div>
        )}
      </div>
    </div>
  );
};

export const AdminGatePage: React.FC = () => {
  const [pass, setPass] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('Quyền truy cập CMS Quản Trị Viên yêu cầu Hardware Security Key (EAL6+) nội bộ.');
  };

  return (
    <div className="min-h-[72vh] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-3xl bg-[#0a1220]/90 border border-amber-500/35 shadow-[0_0_35px_rgba(245,158,11,0.15)] p-8 space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-center">
            <Lock className="w-6 h-6 text-amber-400" />
          </div>
          <div className="font-mono text-xs text-amber-400 tracking-widest">INTERNAL SYSTEM CONTROL</div>
          <h1 className="font-display text-2xl font-bold text-white">CMS QUẢN TRỊ VIÊN</h1>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label className="block font-mono text-xs text-slate-400 mb-1.5">MẬT KHẨU QUẢN TRỊ</label>
            <input
              required
              type="password"
              value={pass}
              onChange={(e) => setPass(e.target.value)}
              placeholder="••••••••••••"
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm text-white font-mono focus:outline-none focus:border-amber-400"
            />
          </div>
          <button
            type="submit"
            className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-bold text-sm hover:brightness-110 transition cursor-pointer"
          >
            XÁC THỰC TRUY CẬP
          </button>
        </form>

        <div className="flex justify-center">
          <button
            onClick={() => setMsg('Vui lòng liên hệ Principal Architect (phonghd90.thp@gmail.com) để khôi phục khóa.')}
            className="inline-flex items-center gap-1.5 text-xs text-amber-300/80 hover:text-amber-300 cursor-pointer"
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>Quên mật khẩu?</span>
          </button>
        </div>

        {msg && (
          <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-400/30 text-xs text-amber-200">
            {msg}
          </div>
        )}
      </div>
    </div>
  );
};
