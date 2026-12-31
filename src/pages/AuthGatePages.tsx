import React, { useEffect, useState } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { ExternalLink, Lock, LogIn, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { useAdminAccess } from '../shared/hooks/useAdminAccess';

interface PartnerRequestDoc {
  id: string;
  nodeId: string;
  organization: string;
  status: string;
  createdAt: string;
}

export const PartnerGatePage: React.FC = () => {
  const { user, signInWithGoogle, authError, needsExternalBrowser, standaloneUrl } = useAuth();
  const [nodeId, setNodeId] = useState('');
  const [organization, setOrganization] = useState('');
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [requests, setRequests] = useState<PartnerRequestDoc[]>([]);

  useEffect(() => {
    if (!user) {
      setRequests([]);
      return;
    }
    const q = query(collection(db, 'partner_requests'), where('ownerId', '==', user.uid));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const rows = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<PartnerRequestDoc, 'id'>) }))
          .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
        setRequests(rows);
      },
      (err) => {
        console.error('Partner requests listener error:', err);
      }
    );
    return () => unsub();
  }, [user]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatus(null);

    const cleanNodeId = nodeId.trim();
    if (!/^[a-zA-Z0-9._-]+$/.test(cleanNodeId)) {
      setError('Mã Node ID chỉ gồm chữ cái, số, dấu chấm (.), gạch dưới (_) hoặc gạch ngang (-).');
      return;
    }

    setSubmitting(true);
    try {
      let activeUser = user;
      if (!activeUser) {
        activeUser = await signInWithGoogle();
        if (!activeUser) {
          setSubmitting(false);
          return;
        }
      }

      const idToken = await activeUser.getIdToken();
      const response = await fetch('/api/partner-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
        body: JSON.stringify({ nodeId: cleanNodeId, organization: organization.trim().slice(0, 150) }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Không thể gửi yêu cầu xác thực Node.');
      setStatus(`Đã gửi yêu cầu xác thực Node "${cleanNodeId}".`);
      setNodeId('');
      setOrganization('');
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.CREATE, 'partner_requests');
      } catch (wrapped) {
        setError(wrapped instanceof Error ? wrapped.message : 'Không thể lưu yêu cầu.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[72vh] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-lg cyber-card-glow rounded-3xl p-8 space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-cyan-500/15 border border-cyan-400/40 flex items-center justify-center">
            <ShieldCheck className="w-6 h-6 text-cyan-300" />
          </div>
          <div className="font-mono text-xs text-cyan-400 tracking-widest">60 CỤM ĐỐI TÁC CÔNG NGHIỆP</div>
          <h1 className="font-display text-2xl font-bold text-white">CỔNG ĐỐI TÁC NODE</h1>
          <p className="text-xs text-slate-400">
            Xác thực qua Firebase Auth (Google Sign-In) &amp; lưu yêu cầu trực tiếp lên Cloud Firestore.
          </p>
        </div>

        {!user && (
          <div className="p-4 rounded-2xl bg-white/[0.03] border border-cyan-500/25 space-y-3 text-center">
            <button
              type="button"
              onClick={signInWithGoogle}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-white text-slate-950 font-semibold text-sm hover:bg-cyan-50 transition cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>Đăng nhập Google để xác thực Node</span>
            </button>
            {needsExternalBrowser && (
              <a
                href={standaloneUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs text-cyan-300 hover:underline"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open in Browser to Sign In</span>
              </a>
            )}
          </div>
        )}

        {(authError || error) && (
          <div role="alert" className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-400/40 text-xs text-rose-200 break-words">
            {error || authError}
          </div>
        )}

        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label className="block font-mono text-xs text-slate-400 mb-1.5">MÃ ĐỐI TÁC / NODE ID *</label>
            <input
              required
              maxLength={80}
              value={nodeId}
              onChange={(e) => setNodeId(e.target.value)}
              placeholder="VD: HL-CLUSTER-08"
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm text-white font-mono focus:outline-none focus:border-cyan-400"
            />
          </div>
          <div>
            <label className="block font-mono text-xs text-slate-400 mb-1.5">TỔ CHỨC / ĐƠN VỊ</label>
            <input
              maxLength={150}
              value={organization}
              onChange={(e) => setOrganization(e.target.value)}
              placeholder="VD: ThienPhong R&D Lab"
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm text-white focus:outline-none focus:border-cyan-400"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-teal-400 text-slate-950 font-bold text-sm hover:brightness-110 transition cursor-pointer disabled:opacity-60"
          >
            {submitting ? 'ĐANG GỬI...' : user ? 'GỬI YÊU CẦU XÁC THỰC NODE' : 'ĐĂNG NHẬP & GỬI YÊU CẦU'}
          </button>
        </form>

        {status && (
          <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-xs text-emerald-200 leading-relaxed">
            {status}
          </div>
        )}

        {user && requests.length > 0 && (
          <div className="pt-2 border-t border-white/10 space-y-2">
            <div className="font-mono text-[11px] text-slate-400 uppercase">Yêu cầu đã gửi của bạn ({requests.length})</div>
            <div className="space-y-2 max-h-44 overflow-y-auto">
              {requests.map((r) => (
                <div key={r.id} className="p-3 rounded-xl bg-white/[0.04] border border-white/10 flex items-center justify-between gap-2 text-xs font-mono">
                  <div>
                    <div className="text-cyan-300 font-semibold">{r.nodeId}</div>
                    {r.organization && <div className="text-[11px] text-slate-400">{r.organization}</div>}
                  </div>
                  <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-400/30">
                    {r.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export const AdminGatePage: React.FC = () => {
  const { user, signInWithGoogle, logout, authError, needsExternalBrowser, standaloneUrl } = useAuth();
  const adminStatus = useAdminAccess(user);


  return (
    <div className="min-h-[72vh] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-3xl bg-[#0a1220]/90 border border-amber-500/35 shadow-[0_0_35px_rgba(245,158,11,0.15)] p-8 space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-center">
            <Lock className="w-6 h-6 text-amber-400" />
          </div>
          <div className="font-mono text-xs text-amber-400 tracking-widest">INTERNAL SYSTEM CONTROL</div>
          <h1 className="font-display text-2xl font-bold text-white">CMS QUẢN TRỊ VIÊN</h1>
          <p className="text-xs text-slate-400">
            Sử dụng xác thực tập trung Firebase Auth (Google Sign-In). Không lưu mật khẩu nội bộ trên trình duyệt.
          </p>
        </div>

        {authError && (
          <div role="alert" className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-400/40 text-xs text-rose-200">
            {authError}
          </div>
        )}

        {user ? (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-400/30 text-xs space-y-1 font-mono">
              <div className="text-emerald-300 font-semibold">Đã xác thực phiên Google</div>
              <div className="text-slate-300">{user.email}</div>
              <div className="text-slate-500 truncate">UID: {user.uid}</div>
            </div>
            {adminStatus === 'checking' && <p role="status" className="text-xs text-slate-400">Đang kiểm tra quyền quản trị...</p>}
            {adminStatus === 'denied' && <div role="alert" className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-400/25 text-xs text-rose-200">Tài khoản chưa được cấp quyền quản trị (Firebase custom claim admin=true).</div>}
            {adminStatus === 'error' && <div role="alert" className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-400/25 text-xs text-amber-200">Không thể xác minh quyền quản trị. Vui lòng thử lại.</div>}
            {adminStatus === 'allowed' && (
              <section aria-labelledby="admin-workspace-title" className="space-y-4">
                <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/10 p-3.5 text-xs text-emerald-200" role="status">Đã xác minh quyền quản trị phía máy chủ.</div>
                <div>
                  <p className="font-mono text-[10px] tracking-[.14em] text-amber-300">ADMIN WORKSPACE</p>
                  <h2 id="admin-workspace-title" className="mt-1 text-lg font-semibold text-white">Khu vực quản trị</h2>
                  <p className="mt-1 text-xs leading-5 text-slate-400">Truy cập công cụ quản lý nội dung. Quyền truy cập dữ liệu và thao tác vẫn được kiểm tra tại API.</p>
                </div>
                <a href="#/builder" className="button-primary w-full">Mở Visual Page Builder <span aria-hidden="true">→</span></a>
                <div className="grid gap-2 sm:grid-cols-2">
                  <div className="rounded-xl border border-white/10 bg-white/[.03] p-3">
                    <p className="text-xs font-semibold text-slate-200">Puck</p>
                    <p className="mt-1 text-[11px] leading-5 text-slate-400">Thiết kế trang React theo component và design system.</p>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-white/[.03] p-3">
                    <p className="text-xs font-semibold text-slate-200">GrapesJS</p>
                    <p className="mt-1 text-[11px] leading-5 text-slate-400">Thiết kế landing page và campaign HTML/CSS độc lập.</p>
                  </div>
                </div>
              </section>
            )}
            <button
              type="button"
              onClick={logout}
              className="w-full py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-sm font-medium transition cursor-pointer"
            >
              Đăng xuất
            </button>
          </div>
        ) : (
          <div className="space-y-3 text-center">
            <button
              type="button"
              onClick={signInWithGoogle}
              className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-bold text-sm hover:brightness-110 transition cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>XÁC THỰC GOOGLE SIGN-IN</span>
            </button>
            {needsExternalBrowser && (
              <a
                href={standaloneUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs text-amber-300 hover:underline"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open in Browser to Sign In</span>
              </a>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
