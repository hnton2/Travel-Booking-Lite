import type { INestApplication } from '@nestjs/common';
import { SUPABASE, type Supabase } from '../src/supabase/supabase.module.js';

const TEST_EMAIL =
  /^e2e-[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}@example\.com$/;

/**
 * Deletes the bookings one spec file made, found by that file's own guest email
 * (`e2e-${randomUUID()}@example.com`). Any other email is refused, so a typo cannot
 * delete seed bookings or another file's data. `app` comes from createTestApp(),
 * which only talks to local Supabase.
 */
export async function deleteTestBookings(
  app: INestApplication,
  guestEmail: string,
): Promise<void> {
  if (!TEST_EMAIL.test(guestEmail)) {
    throw new Error(
      `Refusing to delete bookings of "${guestEmail}": use e2e-<uuid>@example.com`,
    );
  }
  await app
    .get<Supabase>(SUPABASE)
    .from('bookings')
    .delete()
    .eq('guest_email', guestEmail)
    .throwOnError();
}
