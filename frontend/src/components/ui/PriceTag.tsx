import { formatVnd } from "@/lib/format";

export function PriceTag({ amount, suffix = "/ đêm" }: { amount: number; suffix?: string }) {
  return (
    <p className="text-right">
      <span className="text-lg font-semibold text-sky-800" data-testid="price">
        {formatVnd(amount)}
      </span>
      {suffix && <span className="ml-1 text-xs text-slate-500">{suffix}</span>}
    </p>
  );
}
