import { randomUUID } from 'node:crypto';

export interface BookingInput {
  hotelId: string;
  checkIn: string;
  checkOut: string;
  guestName: string;
  guestEmail: string;
}

/** Rows from backend/supabase/seed.sql. Read them; never change them in a test. */
export const HOTELS = {
  seaView: { id: 'HT-001', name: 'Sea View', city: 'Đà Nẵng', pricePerNight: 950_000 },
  hanRiver: { id: 'HT-002', name: 'Han River', city: 'Đà Nẵng', pricePerNight: 780_000 },
} as const;

const vietnamDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });

/** YYYY-MM-DD, counted from today in Vietnam: the day the API goes by. */
export function daysFromToday(days: number): string {
  const date = new Date(`${vietnamDate.format(new Date())}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Unique per call, so parallel tests never see each other's bookings. */
export const uniqueEmail = () => `e2e-${randomUUID()}@example.com`;

export function bookingInput(change: Partial<BookingInput> = {}): BookingInput {
  return {
    hotelId: HOTELS.seaView.id,
    checkIn: daysFromToday(30),
    checkOut: daysFromToday(32),
    guestName: 'Khách Test',
    guestEmail: uniqueEmail(),
    ...change,
  };
}
