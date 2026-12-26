import type { components } from "./schema";

export type Hotel = components["schemas"]["HotelDto"];
export type HotelList = components["schemas"]["HotelListDto"];
export type Booking = components["schemas"]["BookingDto"];
export type BookingStatus = Booking["status"];
export type CreateBookingInput = components["schemas"]["CreateBookingDto"];
export type ApiErrorBody = components["schemas"]["ErrorResponseDto"];

export interface HotelSearch {
  city?: string;
  minPrice?: number;
  maxPrice?: number;
  limit?: number;
}
