@AGENTS.md

# TravelMate Web

Next.js 16 (App Router, Cache Components) + TypeScript + Tailwind 4. UI copy is Vietnamese.
Read `node_modules/next/dist/docs/` before using a Next.js API you are unsure of: this version differs from older training data (e.g. `error.tsx` gets `retry`, runtime data needs a Suspense boundary or `loading.tsx`).

## Commands

- `npm run dev` – port 3001 (backend is on 3000)
- `npm run types` – run after every series of changes
- `npx jest <path> --watchAll=false` – prefer one file over the whole suite
- `npm run lint`
- `npm run api:types` – after the backend contract changes

## Architecture rules

- The browser never calls the API. Reads happen in Server Components through `src/lib/api/data.ts`; writes go through Server Actions in `src/lib/actions/`.
- `src/lib/api/client.ts` and `data.ts` are `server-only`. Client components import types from `src/lib/api/types.ts` only.
- API types come from `src/lib/api/schema.d.ts`, generated from the backend's OpenAPI. Never edit it by hand or duplicate DTOs.
- Backend errors are `{ statusCode, code, message, details? }`. Branch on `code`, never on `message`. Expected errors in actions are returned as state, not thrown.
- Booking: create only from the review step's confirm button; keep one Idempotency-Key per attempt (see `BookingFlow.tsx`).
- Every interactive element and key result gets a `data-testid` listed in README.md. Do not rename existing ones.
- Filters live in the URL; `parseHotelSearch` drops empty or malformed values.

## Safety

- Never run booking or cancel flows against the deployed API (`travelmate-api.notoh.workers.dev`): it is the shared database. Use the local backend.
- Never put secrets in `NEXT_PUBLIC_*` variables. `API_URL` is server-only.
