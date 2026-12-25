const vnd = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
  maximumFractionDigits: 0,
});

// en-CA formats as YYYY-MM-DD. The hotels, and the backend's date rule, use Vietnam time.
const vietnamDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Ho_Chi_Minh",
});

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

export function formatVnd(amount: number): string {
  return vnd.format(amount);
}

/** "2027-01-05" -> "05/01/2027", without going through a time zone. */
export function formatDate(date: string): string {
  const match = DATE_ONLY.exec(date);
  if (!match) return date;
  const [, year, month, day] = match;
  return `${day}/${month}/${year}`;
}

export function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat("vi-VN", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(new Date(iso));
}

export function todayInVietnam(now: Date = new Date()): string {
  return vietnamDate.format(now);
}

/** Nights between two YYYY-MM-DD dates; 0 if either is missing or out of order. */
export function nightsBetween(checkIn: string, checkOut: string): number {
  const start = parseDateOnly(checkIn);
  const end = parseDateOnly(checkOut);
  if (start === null || end === null) return 0;
  return Math.max(0, Math.round((end - start) / 86_400_000));
}

function parseDateOnly(date: string): number | null {
  const match = DATE_ONLY.exec(date);
  if (!match) return null;
  const [, year, month, day] = match;
  return Date.UTC(Number(year), Number(month) - 1, Number(day));
}

const AMENITY_LABELS: Record<string, string> = {
  wifi: "Wi-Fi",
  pool: "Hồ bơi",
  breakfast: "Bữa sáng",
  gym: "Phòng gym",
  parking: "Bãi đỗ xe",
  spa: "Spa",
  bicycle: "Xe đạp",
};

export function amenityLabel(amenity: string): string {
  return AMENITY_LABELS[amenity] ?? amenity;
}
