import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  BrowserRouter,
  Routes,
  Route,
  Link,
  Navigate,
  useParams,
  useLocation,
} from "react-router-dom";
import { Heart, Sunset } from "lucide-react";
import { Home } from "@/features/home";
import { Hotels, HotelDetail } from "@/features/hotels";
import { lazy, Suspense } from "react";
const BookingForm = lazy(async () => ({
  default: (await import("@/features/bookings")).BookingForm,
}));
const client = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 30000 } },
});
function Detail() {
  const { id } = useParams();
  return (
    <HotelDetail
      id={id!}
      reservation={(hotel) => (
        <Suspense fallback="Loading reservation form…">
          <BookingForm
            key={hotel.id}
            hotelId={hotel.id}
            rate={hotel.pricePerNight}
          />
        </Suspense>
      )}
    />
  );
}
function Frame() {
  const { pathname } = useLocation();
  return (
    <>
      <header className="wrap flex items-center justify-between">
        <Link className="brand flex items-center gap-2" to="/">
          <Sunset size={33} strokeWidth={2.2} />
          roam
        </Link>
        <nav className="flex gap-6 text-sm font-medium">
          <Link to="/" aria-current={pathname === "/" ? "page" : undefined}>
            Explore
          </Link>
          <Link
            className="flex items-center gap-2"
            to="/saved"
            aria-current={pathname === "/saved" ? "page" : undefined}
          >
            <Heart size={17} />
            Saved
          </Link>
        </nav>
      </header>
      <main className="wrap">
        <Routes>
          <Route
            path="/"
            element={
              <>
                <Home />
                <Hotels />
              </>
            }
          />
          <Route path="/saved" element={<Hotels savedOnly />} />
          <Route path="/hotels/:id" element={<Detail />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </>
  );
}
export function App() {
  return (
    <QueryClientProvider client={client}>
      <BrowserRouter>
        <Frame />
      </BrowserRouter>
    </QueryClientProvider>
  );
}
