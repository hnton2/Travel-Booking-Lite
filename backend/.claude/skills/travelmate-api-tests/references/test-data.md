# Test data for TravelMate e2e tests

Facts from `supabase/seed.sql`, which `npm run db:reset` reloads. Check the file if a test disagrees with this page; the seed wins.

## Hotels (read-only in tests)

| id     | name                | city            | pricePerNight | rating | amenities                                |
| ------ | ------------------- | --------------- | ------------- | ------ | ---------------------------------------- |
| HT-001 | Sea View            | Đà Nẵng         | 950000        | 4.5    | wifi, pool, breakfast                    |
| HT-002 | Han River           | Đà Nẵng         | 780000        | 4.2    | wifi, breakfast                          |
| HT-003 | Dragon Bridge Hotel | Đà Nẵng         | 1650000       | 4.7    | wifi, pool, gym, breakfast, parking      |
| HT-004 | Old Quarter Inn     | Hà Nội          | 550000        | 4.0    | wifi                                     |
| HT-005 | West Lake Retreat   | Hà Nội          | 1800000       | 4.6    | wifi, pool, gym, breakfast               |
| HT-006 | Saigon Central      | TP. Hồ Chí Minh | 1250000       | 4.3    | wifi, gym, breakfast                     |
| HT-007 | Backpacker Bui Vien | TP. Hồ Chí Minh | 320000        | 3.7    | wifi                                     |
| HT-008 | Lantern House       | Hội An          | 890000        | 4.8    | wifi, breakfast, bicycle                 |
| HT-009 | Pine Hill           | Đà Lạt          | 720000        | 4.4    | wifi, parking, breakfast                 |
| HT-010 | Pearl Beach Resort  | Phú Quốc        | 2900000       | 4.9    | wifi, pool, gym, spa, breakfast, parking |

Useful facts: 10 hotels in total; Đà Nẵng has 3, and 2 under 1,000,000 (HT-002 then HT-001). "TP. Hồ Chí Minh" has punctuation, so `TP Hồ Chí Minh` is a good matching case. Amenities come back in the order above.

## Bookings

| id     | hotel  | guest            | status    |
| ------ | ------ | ---------------- | --------- |
| BK-101 | HT-001 | an@example.com   | CONFIRMED |
| BK-102 | HT-002 | an@example.com   | CONFIRMED |
| BK-103 | HT-004 | binh@example.com | CONFIRMED |
| BK-104 | HT-008 | chau@example.com | CONFIRMED |
| BK-105 | HT-009 | dung@example.com | CANCELLED |

- Seed stay dates are relative to the day the seed ran (`current_date + 14` and so on), so never assert them.
- Never cancel or change these rows. Cancelling BK-101 passes once and then fails on every later run, and breaks the local app for whoever uses it. BK-105 is already cancelled, so it can serve a read-only check of the cancelled shape.
- New bookings get ids from `BK-1002` upwards; match `/^BK-\d{4,}$/` and never assert a specific number.
- `BK-999` does not exist, which makes it a safe unknown id.

## Bookings a test creates

```ts
const GUEST_EMAIL = `e2e-${randomUUID()}@example.com`;

afterAll(async () => {
  await deleteTestBookings(app, GUEST_EMAIL);
  await app.close();
});
```

`deleteTestBookings` is in `test/delete-test-bookings.ts`. It removes exactly what the file created, even when a test failed halfway, and refuses any email that is not `e2e-<uuid>@example.com`. Call it instead of writing a delete query: a wrong filter in a hand-written one can remove seed data.

Idempotency keys are unique across the whole table, so a fixed key that gets accepted once answers 422 later if any booking still holds it. Build every accepted key from `randomUUID()`, including at the length limit: `randomUUID().padEnd(255, 'k')` is accepted, `'k'.repeat(256)` is a safe fixed value because it is always rejected.

Stay dates: use 2099 (for example `2099-02-27` to `2099-03-02`, 3 nights). For "check-in in the past" use `2020-01-01`. For "check-out on the check-in day" reuse the check-in date. `2099-02-30` is a date that does not exist.
