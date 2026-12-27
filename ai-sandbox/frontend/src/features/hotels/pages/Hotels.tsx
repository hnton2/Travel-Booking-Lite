import { useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import { getHotels } from "../api/hotels";
import { HotelCard } from "../components/HotelCard";
import { useSaved } from "../hooks/useSaved";
export function Hotels({ savedOnly = false }: { savedOnly?: boolean }) {
  const [params] = useSearchParams();
  const { saved, toggle } = useSaved();
  const query = useQuery({
    queryKey: ["hotels", params.toString()],
    queryFn: () => getHotels(params),
  });
  const items = query.data?.filter((h) => !savedOnly || saved.includes(h.id));
  return (
    <section className="my-10">
      <div className="mb-6 flex items-center justify-between gap-3">
        <h2>
          {savedOnly
            ? "Saved stays"
            : params.size
              ? "Search results"
              : "Featured stays"}
        </h2>
        {params.size ? (
          <Link className="underline" to="/">
            Clear filters
          </Link>
        ) : (
          <span className="text-sm text-stone-500">
            {items &&
              items.length +
                " " +
                (items.length === 1 ? "property" : "properties")}
          </span>
        )}
      </div>
      {query.isPending ? (
        "Finding stays…"
      ) : query.isError ? (
        <button onClick={() => query.refetch()}>
          Unable to load hotels. Try again
        </button>
      ) : items?.length ? (
        <div className="grid gap-x-6 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((h) => (
            <HotelCard
              key={h.id}
              hotel={h}
              saved={saved.includes(h.id)}
              toggle={() => toggle(h.id)}
            />
          ))}
        </div>
      ) : savedOnly ? (
        <Link to="/">No saved stays yet. Explore hotels →</Link>
      ) : (
        "No stays match these filters."
      )}
    </section>
  );
}
