"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { type ActionState, cancelBooking } from "@/lib/actions/bookings";
import { ErrorBanner } from "../ui/ErrorBanner";

const INITIAL: ActionState = { status: "idle" };

/** Cancelling asks once more before calling the API. */
export function CancelBookingButton({ bookingId }: { bookingId: string }) {
  const [confirming, setConfirming] = useState(false);
  const [state, formAction] = useActionState(cancelBooking, INITIAL);

  if (!confirming) {
    return (
      <button type="button" onClick={() => setConfirming(true)} className="rounded-md border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50" data-testid="cancel-booking">
        Hủy booking
      </button>
    );
  }

  return (
    <form action={formAction} className="space-y-3 rounded-lg border border-red-200 bg-red-50 p-4" data-testid="cancel-confirm-panel">
      <p className="text-sm text-red-900">Bạn chắc chắn muốn hủy booking {bookingId}? Thao tác này không hoàn tác được.</p>
      <input type="hidden" name="bookingId" value={bookingId} />
      {state.status === "error" && <ErrorBanner message={state.message} details={state.details} />}
      <div className="flex gap-3">
        <button type="button" onClick={() => setConfirming(false)} className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm" data-testid="cancel-dismiss">
          Không hủy
        </button>
        <CancelSubmit />
      </div>
    </form>
  );
}

function CancelSubmit() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className="rounded-md bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-60" data-testid="cancel-confirm">
      {pending ? "Đang hủy…" : "Xác nhận hủy"}
    </button>
  );
}
