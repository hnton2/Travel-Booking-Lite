import type { Page } from '@playwright/test';
import { daysFromToday } from '../../support/data.ts';
import { hydrated } from '../../support/hydration.ts';
import { expect, Given, type Guest, Then, When } from './fixtures.ts';

const FIELDS: Record<string, string> = {
  'check-in date': 'book-checkin',
  'check-out date': 'book-checkout',
  'guest name': 'book-guest-name',
  'guest email': 'book-guest-email',
};

const CHECK_IN = 30;

async function fillForm(page: Page, guest: Guest, checkIn: string, checkOut: string) {
  await page.getByTestId('book-checkin').fill(checkIn);
  await page.getByTestId('book-checkout').fill(checkOut);
  await page.getByTestId('book-guest-name').fill(guest.name);
  await page.getByTestId('book-guest-email').fill(guest.email);
}

Given('the guest is on the booking page of hotel {string}', async ({ page }, hotelId: string) => {
  await page.goto(`/hotels/${hotelId}/book`);
  await hydrated(page.getByTestId('book-checkin'));
});

Given("the server will process the guest's next booking but the response will be lost", async ({ guest, network }) => {
  await network.breakNext('POST', guest.email, 'lose-response');
});

When('the guest enters a stay of {int} night(s) starting in {int} days', async ({ page, guest }, nights: number, days: number) => {
  await fillForm(page, guest, daysFromToday(days), daysFromToday(days + nights));
  await page.getByTestId('booking-continue').click();
});

When('the guest goes back and changes the stay to {int} night(s)', async ({ page }, nights: number) => {
  await page.getByTestId('booking-back').click();
  await page.getByTestId('book-checkout').fill(daysFromToday(CHECK_IN + nights));
  await page.getByTestId('booking-continue').click();
});

When(/^the guest enters "(.*)" as the (.+) and valid details elsewhere$/, async ({ page, guest }, value: string, field: string) => {
  const dates: Record<string, string> = { yesterday: daysFromToday(-1), 'the check-in date': daysFromToday(CHECK_IN) };
  await fillForm(page, guest, daysFromToday(CHECK_IN), daysFromToday(CHECK_IN + 2));
  await page.getByTestId(FIELDS[field]!).fill(dates[value] ?? value);
  await page.getByTestId('booking-continue').click();
});

When('the guest confirms the booking', async ({ page }) => {
  await page.getByTestId('booking-confirm').click();
});

Then('the review shows a total of {string}', async ({ page }, total: string) => {
  await expect(page.getByTestId('review-total')).toHaveText(total);
});

Then('the guest sees a confirmed booking with a total of {string}', async ({ page, guest }, total: string) => {
  await expect(page.getByTestId('booking-confirmation')).toBeVisible();
  await expect(page.getByTestId('booking-status')).toHaveAttribute('data-status', 'CONFIRMED');
  await expect(page.getByTestId('booking-total')).toHaveText(total);
  await expect(page.getByTestId('booking-guest')).toHaveText(`${guest.name} (${guest.email})`);
});

Then(/^the guest sees the error "(.*)" on the (.+)$/, async ({ page }, message: string, field: string) => {
  await expect(page.getByTestId(`${FIELDS[field]}-error`)).toHaveText(message);
  await expect(page.getByTestId('booking-review')).toBeHidden();
});

Then('the guest sees the booking error {string}', async ({ page }, message: string) => {
  await expect(page.getByTestId('form-error')).toContainText(message);
});

Then('no booking request has been sent for the guest', async ({ guest, network }) => {
  expect(await network.calls('POST', guest.email)).toEqual([]);
});

Then('exactly {int} booking(s) is/are stored for the guest', async ({ page, guest, network, api }, count: number) => {
  // Every booking the API returned for this guest, lost responses included.
  const calls = await network.calls('POST', guest.email);
  const ids = new Set(calls.map((call) => JSON.parse(call.responseBody!).id));
  expect(ids.size).toBe(count);
  const [id] = ids;
  await expect(page.getByTestId('booking-id')).toHaveText(id);
  expect((await api.getBooking(id)).body).toMatchObject({ status: 'CONFIRMED', guestEmail: guest.email });
});
