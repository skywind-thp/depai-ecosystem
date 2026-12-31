import React from 'react';
import { Info } from 'lucide-react';

interface DataNoticeProps {
  compact?: boolean;
}

/**
 * Makes the boundary between interactive product demos and verified production
 * telemetry explicit. Remove only after each displayed claim has a traceable source.
 */
export const DataNotice: React.FC<DataNoticeProps> = ({ compact = false }) => (
  <aside
    role="note"
    aria-label="Trạng thái dữ liệu minh họa"
    className={`flex items-start gap-3 rounded-xl border border-amber-400/25 bg-amber-400/[0.06] text-amber-100 ${compact ? 'px-3 py-2.5' : 'px-4 py-3'}`}
  >
    <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
    <p className={compact ? 'text-[11px] leading-5 text-amber-100/85' : 'text-xs leading-5 text-amber-100/90'}>
      <strong className="font-semibold text-amber-200">Môi trường trình diễn:</strong>{' '}
      số liệu, trạng thái Node, giao dịch, telemetry và kết quả mô phỏng trên trang này là dữ liệu minh họa;
      không phải dữ liệu vận hành trực tiếp, kết quả kiểm định độc lập hay xác nhận giao dịch on-chain.
      Chỉ công bố các chỉ số thực tế khi đã kết nối nguồn dữ liệu và có bằng chứng xác minh.
    </p>
  </aside>
);
