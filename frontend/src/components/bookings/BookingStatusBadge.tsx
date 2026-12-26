import type { BookingStatus } from "@/lib/api/types";

const STYLES: Record<BookingStatus, { label: string; className: string }> = {
  CONFIRMED: { label: "Đã xác nhận", className: "bg-emerald-50 text-emerald-800" },
  CANCELLED: { label: "Đã hủy", className: "bg-slate-200 text-slate-700" },
};

export function BookingStatusBadge({ status }: { status: BookingStatus }) {
  const { label, className } = STYLES[status];
  return (
    <span className={`rounded px-2 py-0.5 text-xs font-semibold ${className}`} data-testid="booking-status" data-status={status}>
      {label}
    </span>
  );
}
