import { apiClient } from "@/shared/api/client";
import type { Guest } from "../schemas/booking";
export async function book(input: Guest & { hotelId: string }, key: string) {
  return (
    await apiClient.post<{ id: string; nights: number; totalPrice: number }>(
      "/bookings",
      input,
      { headers: { "Idempotency-Key": key } },
    )
  ).data;
}
