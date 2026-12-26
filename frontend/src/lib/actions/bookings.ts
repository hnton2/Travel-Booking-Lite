"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { api } from "../api/client";
import {
  type FieldErrors,
  isApiErrorBody,
  NETWORK_ERROR_MESSAGE,
  splitDetails,
} from "../api/errors";
import { BOOKING_ID } from "../search-params";

export interface ActionState {
  status: "idle" | "error";
  code?: string;
  message?: string;
  fieldErrors?: FieldErrors;
  details?: string[];
}

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function failure(body: unknown, status: number): ActionState {
  if (!isApiErrorBody(body)) {
    return { status: "error", code: "HTTP_ERROR", message: `Lỗi máy chủ (HTTP ${status}).` };
  }
  const { fieldErrors, other } = splitDetails(body.details);
  return {
    status: "error",
    code: body.code,
    message: body.message,
    fieldErrors,
    details: other,
  };
}

/**
 * Sends the booking only from the review step. The client keeps one
 * Idempotency-Key per attempt, so a retry returns the same booking.
 */
export async function createBooking(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const idempotencyKey = text(formData, "idempotencyKey");
  if (!idempotencyKey) {
    return { status: "error", code: "IDEMPOTENCY_KEY_REQUIRED", message: "Thiếu mã chống đặt trùng. Tải lại trang và thử lại." };
  }

  let bookingId: string;
  try {
    const { data, error, response } = await api.POST("/api/bookings", {
      params: { header: { "Idempotency-Key": idempotencyKey } },
      body: {
        hotelId: text(formData, "hotelId"),
        checkIn: text(formData, "checkIn"),
        checkOut: text(formData, "checkOut"),
        guestName: text(formData, "guestName"),
        guestEmail: text(formData, "guestEmail"),
      },
    });
    if (!data) return failure(error, response.status);
    bookingId = data.id;
  } catch {
    return { status: "error", code: "NETWORK_ERROR", message: NETWORK_ERROR_MESSAGE };
  }

  redirect(`/bookings/${encodeURIComponent(bookingId)}?created=1`);
}

export async function cancelBooking(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const id = text(formData, "bookingId");
  if (!BOOKING_ID.test(id)) {
    return { status: "error", code: "VALIDATION_ERROR", message: "Mã booking không hợp lệ." };
  }

  try {
    const { data, error, response } = await api.POST("/api/bookings/{id}/cancel", {
      params: { path: { id } },
    });
    // Already cancelled elsewhere: show the current state rather than an error.
    if (!data && !(isApiErrorBody(error) && error.code === "BOOKING_ALREADY_CANCELLED")) {
      return failure(error, response.status);
    }
  } catch {
    return { status: "error", code: "NETWORK_ERROR", message: NETWORK_ERROR_MESSAGE };
  }

  refresh();
  return { status: "idle" };
}
