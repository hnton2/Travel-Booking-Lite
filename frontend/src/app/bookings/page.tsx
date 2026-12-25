import type { Metadata } from "next";
import Form from "next/form";
import { redirect } from "next/navigation";
import { BOOKING_ID, normalizeBookingId } from "@/lib/search-params";

export const metadata: Metadata = { title: "Tra cứu booking" };

export default async function FindBookingPage({ searchParams }: PageProps<"/bookings">) {
  const raw = (await searchParams).id;
  const id = normalizeBookingId(typeof raw === "string" ? raw : "");
  if (BOOKING_ID.test(id)) redirect(`/bookings/${id}`);
  const invalid = id !== "";

  return (
    <div className="mx-auto max-w-md space-y-4">
      <h1 className="text-2xl font-bold">Tra cứu booking</h1>
      <Form action="/bookings" className="space-y-3 rounded-lg border border-slate-200 bg-white p-4" data-testid="booking-lookup-form">
        <label htmlFor="booking-id" className="block text-sm font-medium text-slate-700">Mã booking</label>
        <input
          id="booking-id"
          name="id"
          defaultValue={id}
          placeholder="Ví dụ: BK-1001"
          aria-invalid={invalid}
          aria-describedby={invalid ? "booking-id-error" : undefined}
          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
          data-testid="booking-lookup-id"
        />
        {invalid && (
          <p id="booking-id-error" className="text-xs text-red-700" data-testid="booking-lookup-error">
            Mã booking có dạng BK- và số, ví dụ BK-1001.
          </p>
        )}
        <button type="submit" className="rounded-md bg-sky-700 px-4 py-2 text-sm font-semibold text-white" data-testid="booking-lookup-submit">
          Tra cứu
        </button>
      </Form>
    </div>
  );
}
