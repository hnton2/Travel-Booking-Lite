import { bookingInput } from '../../support/data.ts';
import { hydrated } from '../../support/hydration.ts';
import { expect, Given, Then, When } from './fixtures.ts';

Given('the guest has a booking', async ({ api, guest }) => {
  const { status, body } = await api.createBooking(bookingInput({ guestName: guest.name, guestEmail: guest.email }));
  expect(status).toBe(201);
  guest.bookingId = body.id;
});

Given('the guest has opened that booking', async ({ page, guest }) => {
  await page.goto(`/bookings/${guest.bookingId}`);
  await expect(page.getByTestId('booking-id')).toHaveText(guest.bookingId!);
});

When('the guest looks up that booking with its id in lower case', async ({ page, guest }) => {
  await page.goto('/bookings');
  await page.getByTestId('booking-lookup-id').fill(guest.bookingId!.toLowerCase());
  await page.getByTestId('booking-lookup-submit').click();
  await expect(page.getByTestId('booking-id')).toHaveText(guest.bookingId!);
});

When('the guest looks up the id {string}', async ({ page }, id: string) => {
  await page.goto('/bookings');
  await page.getByTestId('booking-lookup-id').fill(id);
  await page.getByTestId('booking-lookup-submit').click();
});

When('that booking is cancelled elsewhere', async ({ api, guest }) => {
  expect((await api.cancelBooking(guest.bookingId!)).status).toBe(200);
});

When('the guest cancels the booking and confirms', async ({ page }) => {
  await (await hydrated(page.getByTestId('cancel-booking'))).click();
  await page.getByTestId('cancel-confirm').click();
});

When('the guest starts to cancel but changes their mind', async ({ page }) => {
  await (await hydrated(page.getByTestId('cancel-booking'))).click();
  await page.getByTestId('cancel-dismiss').click();
  await expect(page.getByTestId('cancel-confirm-panel')).toBeHidden();
});

Then('the booking is shown as cancelled', async ({ page, api, guest }) => {
  await expect(page.getByTestId('booking-status')).toHaveAttribute('data-status', 'CANCELLED');
  await expect(page.getByTestId('booking-cancelled-at')).toBeVisible();
  expect((await api.getBooking(guest.bookingId!)).body.status).toBe('CANCELLED');
});

Then('the booking is still confirmed', async ({ page, api, guest }) => {
  await expect(page.getByTestId('booking-status')).toHaveAttribute('data-status', 'CONFIRMED');
  expect((await api.getBooking(guest.bookingId!)).body.status).toBe('CONFIRMED');
});

Then('the guest can no longer cancel it', async ({ page }) => {
  await expect(page.getByTestId('cancel-booking')).toBeHidden();
  // After cancelling here, the panel is what would be left over, not the button.
  await expect(page.getByTestId('cancel-confirm-panel')).toBeHidden();
});

Then('the guest sees the lookup error {string}', async ({ page }, message: string) => {
  await expect(page.getByTestId('booking-lookup-error')).toHaveText(message);
});
