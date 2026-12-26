import type { HotelSearch } from "./api/types";

type RawParams = Record<string, string | string[] | undefined>;

const MAX_PRICE = 1_000_000_000;
export const SEARCH_LIMIT = 20;

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
}

function price(value: string): number | undefined {
  if (!/^\d+$/.test(value)) return undefined;
  const parsed = Number(value);
  return parsed <= MAX_PRICE ? parsed : undefined;
}

/** Drops empty or malformed filters, so a half-filled form never becomes a 400. */
export function parseHotelSearch(params: RawParams): HotelSearch {
  const city = first(params.city);
  const minPrice = price(first(params.minPrice));
  const maxPrice = price(first(params.maxPrice));
  return {
    ...(city && { city }),
    ...(minPrice !== undefined && { minPrice }),
    ...(maxPrice !== undefined && { maxPrice }),
    limit: SEARCH_LIMIT,
  };
}

export const BOOKING_ID = /^BK-\d+$/;

export function normalizeBookingId(value: string): string {
  return value.trim().toUpperCase();
}
