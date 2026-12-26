// Every rule the tests must protect, and one way to break it. `from` must occur
// exactly once in the file. The first entry of each list breaks nothing.

// Paths in backend/dist; `from` and `to` are any code.
const BOOKINGS = 'bookings/bookings.service.js';
const HOTELS = 'hotels/hotels.service.js';
export const API_MUTANTS = [
  { name: 'control', rule: 'nothing broken: the suite must pass' },
  { name: 'past-dates', rule: 'check-in may not be in the past', file: BOOKINGS, from: 'checkIn < today', to: 'false' },
  { name: 'same-day', rule: 'check-out is after check-in', file: BOOKINGS, from: 'checkOut <= checkIn', to: 'checkOut < checkIn' },
  { name: 'key-mismatch', rule: 'a key is not reused for another guest', file: BOOKINGS, from: 'booking.guestEmail === input.guestEmail', to: 'true' },
  { name: 'race', rule: 'simultaneous retries get the winner', file: BOOKINGS, from: 'error.code === UNIQUE_VIOLATION', to: 'false' },
  { name: 'cancel-twice', rule: 'only a confirmed booking is cancelled', file: BOOKINGS, from: ".eq('status', 'CONFIRMED')", to: '' },
  { name: 'max-price', rule: 'maxPrice is inclusive', file: HOTELS, from: "request.lte('price_per_night', query.maxPrice)", to: "request.lte('price_per_night', query.maxPrice - 1)" },
  { name: 'order', rule: 'cheapest hotel first', file: HOTELS, from: ".order('price_per_night')", to: '' },
  { name: 'leak', rule: 'internal fields stay out of replies', file: BOOKINGS, from: "'id, status,", to: "'id, idempotency_key, status," },
  { name: 'whitelist', rule: 'unknown fields are rejected', file: 'common/validation.pipe.js', from: 'forbidNonWhitelisted: true', to: 'forbidNonWhitelisted: false' },
];

// Paths in frontend; `tag` is the scenario that must catch it.
const FLOW = 'src/components/booking/BookingFlow.tsx';
const VALIDATION = 'src/lib/booking-validation.ts';
const ACTIONS = 'src/lib/actions/bookings.ts';
const PARAMS = 'src/lib/search-params.ts';
// `from` and `to` are expressions: each becomes (mutant on ? to : from).
export const WEB_MUTANTS = [
  { name: 'control', rule: 'nothing broken: the scenarios below must pass' },
  { name: 'key-per-attempt', rule: 'a retry reuses its Idempotency-Key', tag: '@BOOK-05', file: FLOW, from: 'attempt.key', to: 'crypto.randomUUID()' },
  { name: 'review-total', rule: 'the review shows price x nights', tag: '@BOOK-01', file: FLOW, from: 'hotel.pricePerNight * nights', to: 'hotel.pricePerNight' },
  { name: 'stale-review', rule: 'editing the stay updates the review', tag: '@BOOK-03', file: FLOW, from: '!attempt || !sameStay(attempt.stay, stay)', to: '!attempt' },
  { name: 'past-check-in', rule: 'check-in may not be in the past', tag: '@BOOK-04', file: VALIDATION, from: 'input.checkIn < today', to: 'false' },
  { name: 'same-day', rule: 'check-out is after check-in', tag: '@BOOK-04', file: VALIDATION, from: 'input.checkOut <= input.checkIn', to: 'input.checkOut < input.checkIn' },
  { name: 'email', rule: 'the email must look valid', tag: '@BOOK-04', file: VALIDATION, from: '!EMAIL.test(input.guestEmail.trim())', to: 'false' },
  { name: 'cancelled-already', rule: 'a booking cancelled elsewhere is not an error', tag: '@CANCEL-03', file: ACTIONS, from: 'error.code === "BOOKING_ALREADY_CANCELLED"', to: 'false' },
  { name: 'no-refresh', rule: 'the page updates after cancelling', tag: '@CANCEL-01', file: ACTIONS, from: 'refresh()', to: 'undefined' },
  { name: 'cancel-hidden', rule: 'a cancelled booking has no cancel button', tag: '@CANCEL-01', file: 'src/app/bookings/[id]/page.tsx', from: 'booking.status === "CONFIRMED" && <CancelBookingButton bookingId={booking.id} />', to: '<CancelBookingButton bookingId={booking.id} />' },
  { name: 'lookup-case', rule: 'a booking id works in lower case', tag: '@CANCEL-01', file: PARAMS, from: 'value.trim().toUpperCase()', to: 'value.trim()' },
  { name: 'max-price', rule: 'the maximum price reaches the API', tag: '@SEARCH-02', file: PARAMS, from: 'maxPrice !== undefined && { maxPrice }', to: 'false' },
  { name: 'send-early', rule: 'nothing is sent before the guest confirms', tag: '@BOOK-02', file: FLOW, from: 'setStep("review")', to: '(() => { const early = new FormData(event.currentTarget); early.set("idempotencyKey", crypto.randomUUID()); setStep("review"); formAction(early); })()' },
  { name: 'dismiss', rule: 'the guest can back out of cancelling', tag: '@CANCEL-02', file: 'src/components/bookings/CancelBookingButton.tsx', from: 'setConfirming(false)', to: 'undefined' },
  { name: 'city', rule: 'the city reaches the API', tag: '@SEARCH-01', file: PARAMS, from: 'city && { city }', to: 'false' },
  { name: 'empty-state', rule: 'an empty result says so', tag: '@SEARCH-03', file: 'src/app/hotels/page.tsx', from: 'items.length === 0', to: 'false' },
  { name: 'retry', rule: 'the retry button loads again', tag: '@SEARCH-04', file: 'src/app/error.tsx', from: 'retry()', to: 'undefined' },
  { name: 'lookup-error', rule: 'a malformed id is explained', tag: '@LOOKUP-01', file: 'src/app/bookings/page.tsx', from: 'id !== ""', to: 'false' },
  { name: 'lookup-redirect', rule: 'a well-formed id opens the booking page', tag: '@LOOKUP-02', file: 'src/app/bookings/page.tsx', from: 'BOOKING_ID.test(id)', to: 'false' },
];
