import Link from "next/link";

export function Header() {
  return (
    <header className="border-b border-slate-200 bg-white">
      <nav className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
        <Link href="/" className="text-lg font-bold text-sky-800" data-testid="nav-home">
          TravelMate
        </Link>
        <div className="flex gap-4 text-sm">
          <Link href="/hotels" className="text-slate-700 hover:text-sky-700" data-testid="nav-hotels">
            Khách sạn
          </Link>
          <Link href="/bookings" className="text-slate-700 hover:text-sky-700" data-testid="nav-find-booking">
            Tra cứu booking
          </Link>
        </div>
      </nav>
    </header>
  );
}
