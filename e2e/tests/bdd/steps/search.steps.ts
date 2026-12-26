import { expect, Given, Then, When } from './fixtures.ts';

Given('the guest is on the home page', async ({ page }) => {
  await page.goto('/');
});

When('the guest searches for {string} with a maximum price of {int}', async ({ page }, city: string, maxPrice: number) => {
  await page.getByTestId('search-city').fill(city);
  await page.getByTestId('search-max-price').fill(String(maxPrice));
  await page.getByTestId('search-submit').click();
});

Then('the hotels listed are {string} in that order', async ({ page }, names: string) => {
  await expect(page.getByTestId('hotel-list').getByTestId('hotel-name')).toHaveText(names.split(', '));
});

Then('{int} hotels are listed', async ({ page }, count: number) => {
  await expect(page.getByTestId('hotel-list').getByTestId('hotel-name')).toHaveCount(count);
});

Then('the guest sees the message {string}', async ({ page }, title: string) => {
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
});

Given("the server will not answer the guest's next search", async ({ guest, network }) => {
  // A price no other test uses, so only this scenario's call breaks.
  const minPrice = 1 + Math.floor(Math.random() * 300_000);
  guest.searchPath = `/hotels?minPrice=${minPrice}`;
  await network.breakNext('GET', `minPrice=${minPrice}`, 'refuse');
});

When('the guest opens that search', async ({ page, guest }) => {
  await page.goto(guest.searchPath!);
});

When('the guest retries', async ({ page }) => {
  await page.getByTestId('error-retry').click();
});
