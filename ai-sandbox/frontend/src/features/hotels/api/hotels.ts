import { apiClient } from "@/shared/api/client";
import type { Hotel } from "../types/hotel";
export const getHotels = async (params: URLSearchParams) =>
  (await apiClient.get<Hotel[]>("/hotels", { params })).data;
export const getHotel = async (id: string) =>
  (await apiClient.get<Hotel>("/hotels/" + encodeURIComponent(id))).data;
