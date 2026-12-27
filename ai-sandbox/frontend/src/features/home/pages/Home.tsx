import { MapPin, Search, Wallet } from "lucide-react";
import { useSearchParams } from "react-router-dom";
export function Home() {
  const [params, set] = useSearchParams();
  return (
    <section className="hero">
      <div className="eyebrow">THE VIETNAM COLLECTION</div>
      <h1>Find your escape.</h1>
      <form
        key={params.toString()}
        onSubmit={(e) => {
          e.preventDefault();
          const next = new URLSearchParams();
          new FormData(e.currentTarget).forEach((v, k) => {
            if (v) next.set(k, String(v));
          });
          set(next);
        }}
      >
        <label>
          <MapPin />{" "}
          <span>
            Destination
            <select name="city" defaultValue={params.get("city") ?? ""}>
              <option value="">Anywhere in Vietnam</option>
              {["Da Nang", "Hanoi", "Hoi An", "Da Lat"].map((city) => (
                <option key={city}>{city}</option>
              ))}
            </select>
          </span>
        </label>
        <label>
          <Wallet />{" "}
          <span>
            Nightly budget
            <select name="maxPrice" defaultValue={params.get("maxPrice") ?? ""}>
              <option value="">Any price</option>
              <option value="1000000">Up to ₫1,000,000</option>
              <option value="1500000">Up to ₫1,500,000</option>
              <option value="2000000">Up to ₫2,000,000</option>
            </select>
          </span>
        </label>
        <button className="primary">
          <Search size={19} />
          Search
        </button>
      </form>
    </section>
  );
}
