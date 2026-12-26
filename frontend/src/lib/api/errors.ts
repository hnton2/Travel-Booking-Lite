import type { ApiErrorBody } from "./types";

export type BookingField = "checkIn" | "checkOut" | "guestName" | "guestEmail";
export type FieldErrors = Partial<Record<BookingField, string>>;

const BOOKING_FIELDS: readonly BookingField[] = [
  "checkIn",
  "checkOut",
  "guestName",
  "guestEmail",
];

export const NETWORK_ERROR_MESSAGE =
  "Không kết nối được tới máy chủ TravelMate. Vui lòng thử lại sau.";

/** Thrown by data loaders for errors a page cannot handle itself. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export function isApiErrorBody(value: unknown): value is ApiErrorBody {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as ApiErrorBody).code === "string" &&
    typeof (value as ApiErrorBody).message === "string"
  );
}

/**
 * The backend's `details` are lines such as "guestEmail must be an email".
 * Lines that start with a booking field go next to that field; the rest stay general.
 */
export function splitDetails(details: readonly string[] = []): {
  fieldErrors: FieldErrors;
  other: string[];
} {
  const fieldErrors: FieldErrors = {};
  const other: string[] = [];
  for (const line of details) {
    const field = BOOKING_FIELDS.find((name) => line.startsWith(`${name} `));
    if (field && !fieldErrors[field]) fieldErrors[field] = line;
    else other.push(line);
  }
  return { fieldErrors, other };
}

export function toApiError(status: number, body: unknown): ApiError {
  if (isApiErrorBody(body)) return new ApiError(status, body.code, body.message);
  return new ApiError(status, "HTTP_ERROR", `HTTP ${status}`);
}
