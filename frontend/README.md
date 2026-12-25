# TravelMate Web

Next.js frontend for TravelMate AI Lite: search hotels, view details, book, view and cancel a booking.

## Run locally

The frontend talks to the TravelMate API from the Next.js server only, so the browser never needs CORS.

```bash
# 1. Start the backend (see ../backend/README.md): local Supabase + `npm run start:dev` on :3000
# 2. Start the frontend
cp .env.example .env.local     # API_URL=http://localhost:3000/api
npm install
npm run dev                    # http://localhost:3001
```

To browse the deployed API instead, set `API_URL=https://travelmate-api.notoh.workers.dev/api`.
Only do read-only checks there: booking and cancelling write to the shared database.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server on port 3001 (the backend uses 3000) |
| `npm run build` / `npm start` | Production build / serve on 3001 |
| `npm run types` | Generate route types and type-check |
| `npm run lint` | ESLint |
| `npm test` | Jest unit tests; one file: `npx jest <path> --watchAll=false` |
| `npm run api:types` | Regenerate `src/lib/api/schema.d.ts` from the backend's OpenAPI (`API_DOCS_URL`, default `http://localhost:3000/docs-json`) |

## Routes

| Route | Screen | API |
|---|---|---|
| `/` | Home + search form | – |
| `/hotels?city=&minPrice=&maxPrice=` | Results, cheapest first | `GET /api/hotels` |
| `/hotels/[id]` | Hotel details | `GET /api/hotels/:id` |
| `/hotels/[id]/book` | Form → review → confirm | `POST /api/bookings` |
| `/bookings/[id]` | Booking details, cancel | `GET /api/bookings/:id`, `POST /api/bookings/:id/cancel` |
| `/bookings?id=BK-1001` | Find a booking by id | redirects to `/bookings/[id]` |

## Booking rules the UI enforces

- A booking is created **only** by "Xác nhận đặt phòng" on the review step.
- One `Idempotency-Key` per attempt: retries reuse it; changing the stay details makes a new one.
- Cancelling asks for a second confirmation. If the booking was already cancelled elsewhere, the page just shows the cancelled state.

## Selectors for E2E tests

Every interactive element and key result has a `data-testid`. They are a contract with the BDD suite: renaming one is a breaking change.

| Area | Test ids |
|---|---|
| Navigation | `nav-home`, `nav-hotels`, `nav-find-booking` |
| Search | `search-form`, `search-city`, `search-min-price`, `search-max-price`, `search-submit`, `result-summary`, `hotel-list`, `hotel-card-<HOTEL_ID>`, `hotel-name`, `hotel-city`, `price`, `rating`, `amenities`, `empty-state` |
| Hotel details | `hotel-details`, `hotel-name`, `hotel-address`, `hotel-description`, `book-now`, `hotel-not-found` |
| Booking form | `booking-form`, `book-checkin`, `book-checkout`, `book-guest-name`, `book-guest-email`, `<field>-error` (e.g. `book-checkin-error`), `booking-continue` |
| Review | `booking-review`, `review-hotel`, `review-checkin`, `review-checkout`, `review-guest`, `review-nights`, `review-total`, `booking-back`, `booking-confirm`, `form-error` |
| Booking details | `booking-details`, `booking-confirmation`, `booking-id`, `booking-status` (with `data-status="CONFIRMED|CANCELLED"`), `booking-summary`, `booking-hotel`, `booking-checkin`, `booking-checkout`, `booking-nights`, `booking-total`, `booking-guest`, `booking-cancelled-at`, `booking-not-found` |
| Cancel | `cancel-booking`, `cancel-confirm-panel`, `cancel-dismiss`, `cancel-confirm` |
| Lookup | `booking-lookup-form`, `booking-lookup-id`, `booking-lookup-submit`, `booking-lookup-error` |
| States | `loading`, `error-state`, `error-retry`, `not-found` |

## Known gaps (backend has no endpoint yet)

- No destinations/cities list: city is free text (accents optional).
- No availability check before booking.
- No "my bookings" list: look up by booking id.
- Search returns at most 20 results and has no paging; the summary says when there are more.
