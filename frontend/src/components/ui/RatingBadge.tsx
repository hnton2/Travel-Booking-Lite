export function RatingBadge({ rating }: { rating: number | null }) {
  if (rating === null) return null;
  return (
    <span
      className="inline-flex items-center rounded bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-800"
      data-testid="rating"
      aria-label={`Đánh giá ${rating} trên 5`}
    >
      ★ {rating.toFixed(1)}
    </span>
  );
}
