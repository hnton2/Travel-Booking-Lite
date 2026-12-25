"use client";

import { type FormEvent, useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { type ActionState, createBooking } from "@/lib/actions/bookings";
import type { FieldErrors } from "@/lib/api/errors";
import type { Hotel } from "@/lib/api/types";
import { sameStay, type StayInput, validateStay } from "@/lib/booking-validation";
import { formatDate, formatVnd, nightsBetween } from "@/lib/format";
import { ErrorBanner } from "../ui/ErrorBanner";

const EMPTY: StayInput = { checkIn: "", checkOut: "", guestName: "", guestEmail: "" };
const INITIAL: ActionState = { status: "idle" };

const inputClass =
  "w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-sky-600 focus:outline-none focus:ring-1 focus:ring-sky-600 aria-[invalid=true]:border-red-500";

interface Attempt {
  stay: StayInput;
  key: string;
}

/**
 * Step 1 collects the stay; step 2 shows the total and is the only place that
 * creates a booking. One Idempotency-Key per attempt: retries reuse it, and
 * changing the details starts a new attempt with a new key.
 */
export function BookingFlow({ hotel, today }: { hotel: Pick<Hotel, "id" | "name" | "pricePerNight">; today: string }) {
  const [step, setStep] = useState<"form" | "review">("form");
  const [stay, setStay] = useState<StayInput>(EMPTY);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [state, formAction] = useActionState(createBooking, INITIAL);

  function goToReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = validateStay(stay, today);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    if (!attempt || !sameStay(attempt.stay, stay)) {
      setAttempt({ stay, key: crypto.randomUUID() });
    }
    setStep("review");
  }

  if (step === "review" && attempt) {
    const nights = nightsBetween(attempt.stay.checkIn, attempt.stay.checkOut);
    return (
      <form action={formAction} className="space-y-4" data-testid="booking-review">
        <h2 className="text-lg font-semibold">Xác nhận đặt phòng</h2>
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 rounded-lg border border-slate-200 bg-white p-4 text-sm">
          <dt className="text-slate-500">Khách sạn</dt>
          <dd data-testid="review-hotel">{hotel.name}</dd>
          <dt className="text-slate-500">Nhận phòng</dt>
          <dd data-testid="review-checkin">{formatDate(attempt.stay.checkIn)}</dd>
          <dt className="text-slate-500">Trả phòng</dt>
          <dd data-testid="review-checkout">{formatDate(attempt.stay.checkOut)}</dd>
          <dt className="text-slate-500">Khách</dt>
          <dd data-testid="review-guest">
            {attempt.stay.guestName.trim()} ({attempt.stay.guestEmail.trim()})
          </dd>
          <dt className="text-slate-500">Giá</dt>
          <dd data-testid="review-nights">
            {formatVnd(hotel.pricePerNight)} × {nights} đêm
          </dd>
          <dt className="font-semibold">Tổng cộng</dt>
          <dd className="font-semibold text-sky-800" data-testid="review-total">
            {formatVnd(hotel.pricePerNight * nights)}
          </dd>
        </dl>
        <input type="hidden" name="hotelId" value={hotel.id} />
        <input type="hidden" name="checkIn" value={attempt.stay.checkIn} />
        <input type="hidden" name="checkOut" value={attempt.stay.checkOut} />
        <input type="hidden" name="guestName" value={attempt.stay.guestName} />
        <input type="hidden" name="guestEmail" value={attempt.stay.guestEmail} />
        <input type="hidden" name="idempotencyKey" value={attempt.key} />
        {state.status === "error" && (
          <ErrorBanner
            message={state.message}
            details={[...Object.values(state.fieldErrors ?? {}), ...(state.details ?? [])]}
          />
        )}
        <p className="text-xs text-slate-500">Booking chỉ được tạo khi bạn bấm “Xác nhận đặt phòng”.</p>
        <div className="flex gap-3">
          <button type="button" onClick={() => setStep("form")} className="rounded-md border border-slate-300 px-4 py-2 text-sm" data-testid="booking-back">
            Sửa thông tin
          </button>
          <ConfirmButton />
        </div>
      </form>
    );
  }

  return (
    <form onSubmit={goToReview} noValidate className="space-y-4" data-testid="booking-form">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Ngày nhận phòng" error={errors.checkIn} testId="book-checkin" type="date" name="checkIn" min={today} value={stay.checkIn} onChange={(e) => setStay({ ...stay, checkIn: e.target.value })} />
        <Field label="Ngày trả phòng" error={errors.checkOut} testId="book-checkout" type="date" name="checkOut" min={stay.checkIn || today} value={stay.checkOut} onChange={(e) => setStay({ ...stay, checkOut: e.target.value })} />
        <Field label="Họ tên" error={errors.guestName} testId="book-guest-name" name="guestName" maxLength={100} autoComplete="name" value={stay.guestName} onChange={(e) => setStay({ ...stay, guestName: e.target.value })} />
        <Field label="Email" error={errors.guestEmail} testId="book-guest-email" type="email" name="guestEmail" autoComplete="email" value={stay.guestEmail} onChange={(e) => setStay({ ...stay, guestEmail: e.target.value })} />
      </div>
      <button type="submit" className="rounded-md bg-sky-700 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-800" data-testid="booking-continue">
        Tiếp tục
      </button>
    </form>
  );
}

function Field({
  label,
  error,
  testId,
  ...inputProps
}: {
  label: string;
  error?: string;
  testId: string;
} & React.InputHTMLAttributes<HTMLInputElement>) {
  const errorId = `${testId}-error`;
  return (
    <div className="text-sm">
      <label htmlFor={testId} className="mb-1 block font-medium text-slate-700">
        {label}
      </label>
      <input
        {...inputProps}
        id={testId}
        className={inputClass}
        data-testid={testId}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
      />
      {error && (
        <p id={errorId} className="mt-1 text-xs text-red-700" data-testid={errorId}>
          {error}
        </p>
      )}
    </div>
  );
}

function ConfirmButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-md bg-sky-700 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-800 disabled:opacity-60"
      data-testid="booking-confirm"
    >
      {pending ? "Đang đặt phòng…" : "Xác nhận đặt phòng"}
    </button>
  );
}
