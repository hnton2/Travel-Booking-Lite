import "server-only";
import { api } from "./client";
import { toApiError } from "./errors";
import type { Booking, Hotel, HotelList, HotelSearch } from "./types";

export async function searchHotels(query: HotelSearch): Promise<HotelList> {
  const { data, error, response } = await api.GET("/api/hotels", {
    params: { query },
  });
  if (!data) throw toApiError(response.status, error);
  return data;
}

/** null when the hotel does not exist. */
export async function getHotel(id: string): Promise<Hotel | null> {
  const { data, error, response } = await api.GET("/api/hotels/{id}", {
    params: { path: { id } },
  });
  if (response.status === 404) return null;
  if (!data) throw toApiError(response.status, error);
  return data;
}

/** null when the booking does not exist. */
export async function getBooking(id: string): Promise<Booking | null> {
  const { data, error, response } = await api.GET("/api/bookings/{id}", {
    params: { path: { id } },
  });
  if (response.status === 404) return null;
  if (!data) throw toApiError(response.status, error);
  return data;
}
