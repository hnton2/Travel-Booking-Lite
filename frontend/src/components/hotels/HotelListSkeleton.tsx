export function HotelListSkeleton() {
  return (
    <ul className="space-y-3" aria-busy="true" aria-label="Đang tải" data-testid="loading">
      {[0, 1, 2].map((i) => (
        <li key={i} className="h-24 animate-pulse rounded-lg border border-slate-200 bg-slate-100" />
      ))}
    </ul>
  );
}
