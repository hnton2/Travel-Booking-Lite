import type { FieldErrors } from "./api/errors";

export interface StayInput {
  checkIn: string;
  checkOut: string;
  guestName: string;
  guestEmail: string;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Mirrors the backend rules so most mistakes are caught before the review step. */
export function validateStay(input: StayInput, today: string): FieldErrors {
  const errors: FieldErrors = {};
  if (!input.checkIn) errors.checkIn = "Chọn ngày nhận phòng.";
  else if (input.checkIn < today)
    errors.checkIn = "Ngày nhận phòng không được trước hôm nay.";

  if (!input.checkOut) errors.checkOut = "Chọn ngày trả phòng.";
  else if (input.checkIn && input.checkOut <= input.checkIn)
    errors.checkOut = "Ngày trả phòng phải sau ngày nhận phòng.";

  const name = input.guestName.trim();
  if (!name) errors.guestName = "Nhập họ tên khách.";
  else if (name.length > 100) errors.guestName = "Họ tên tối đa 100 ký tự.";

  if (!EMAIL.test(input.guestEmail.trim()))
    errors.guestEmail = "Email không hợp lệ.";

  return errors;
}

export function sameStay(a: StayInput, b: StayInput): boolean {
  return (
    a.checkIn === b.checkIn &&
    a.checkOut === b.checkOut &&
    a.guestName.trim() === b.guestName.trim() &&
    a.guestEmail.trim() === b.guestEmail.trim()
  );
}
