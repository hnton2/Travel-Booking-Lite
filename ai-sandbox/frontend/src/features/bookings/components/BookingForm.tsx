import { useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { book } from "../api/book";
import { type Guest, schema, today } from "../schemas/booking";
import { money } from "@/shared/lib/money";
export function BookingForm({
  hotelId,
  rate,
}: {
  hotelId: string;
  rate: number;
}) {
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<Guest>({ resolver: zodResolver(schema) });
  const previous = useRef({ body: "", key: "" });
  const reservation = useMutation({
    mutationFn: (guest: Guest) => {
      const input = { hotelId, ...guest };
      const body = JSON.stringify(input);
      if (previous.current.body !== body)
        previous.current = { body, key: crypto.randomUUID() };
      return book(input, previous.current.key);
    },
  });
  const nights =
    (Date.parse(watch("checkOut")) - Date.parse(watch("checkIn"))) / 86400000;
  if (reservation.data)
    return (
      <section className="panel" role="status">
        <h2>Stay confirmed</h2>
        <p>Reference {reservation.data.id}</p>
        <strong>
          {money(reservation.data.totalPrice)} for {reservation.data.nights}{" "}
          night(s)
        </strong>
      </section>
    );
  return (
    <form
      className="panel"
      onSubmit={handleSubmit((v) => reservation.mutate(v))}
      noValidate
    >
      <h3>{money(rate)} / night</h3>
      {(
        [
          ["checkIn", "Check-in", "date"],
          ["checkOut", "Check-out", "date"],
          ["guestName", "Full name", "text"],
          ["guestEmail", "Email", "email"],
        ] as const
      ).map(([name, label, type]) => (
        <label key={name}>
          {label}
          <input
            type={type}
            min={type === "date" ? today() : undefined}
            {...register(name)}
          />
          {errors[name] && <span role="alert">{errors[name].message}</span>}
        </label>
      ))}
      {nights > 0 && <strong>Total {money(nights * rate)}</strong>}
      {reservation.isError && (
        <p role="alert">
          Could not confirm your stay. Check the details and retry.
        </p>
      )}
      <button className="primary" disabled={reservation.isPending}>
        {reservation.isPending ? "Booking…" : "Reserve stay"}
      </button>
    </form>
  );
}
