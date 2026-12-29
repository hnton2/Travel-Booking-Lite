import { expect } from '@playwright/test';
import { createBdd } from 'playwright-bdd';

// Mỗi hàm dưới đây là code thực hiện một câu trong file .feature.
// {string} và {int} là chỗ nhận giá trị từ câu đó.
const { Given, When, Then } = createBdd();

Given('khách đang ở trang chủ', async ({ page }) => {
  await page.goto('/');
});

When('khách tìm khách sạn ở {string} với giá tối đa {int}', async ({ page }, city: string, maxPrice: number) => {
  await page.getByTestId('search-city').fill(city);
  await page.getByTestId('search-max-price').fill(String(maxPrice));
  await page.getByTestId('search-submit').click();
});

Then('khách thấy danh sách {string}', async ({ page }, names: string) => {
  await expect(page.getByTestId('hotel-list').getByTestId('hotel-name')).toHaveText(names.split(', '));
});

When('khách mở khách sạn {string}', async ({ page }, name: string) => {
  await page.getByTestId('hotel-list').getByRole('link', { name }).click();
});

Then('khách thấy trang chi tiết của {string}', async ({ page }, name: string) => {
  await expect(page.getByTestId('hotel-details').getByTestId('hotel-name')).toHaveText(name);
});

When('khách bấm Đặt phòng', async ({ page }) => {
  await page.getByTestId('book-now').click();
});

When(
  'khách nhập ngày ở từ {string} đến {string} và thông tin cá nhân',
  async ({ page }, checkIn: string, checkOut: string) => {
    await page.getByTestId('book-checkin').fill(checkIn);
    await page.getByTestId('book-checkout').fill(checkOut);
    await page.getByTestId('book-guest-name').fill('Khách Thử Nghiệm');
    await page.getByTestId('book-guest-email').fill('khach.thu@example.com');
    await page.getByTestId('booking-continue').click();
  },
);

Then('khách thấy tổng tiền {string} để kiểm tra lại', async ({ page }, total: string) => {
  await expect(page.getByTestId('review-total')).toHaveText(total);
});

When('khách xác nhận đặt phòng', async ({ page }) => {
  await page.getByTestId('booking-confirm').click();
});

Then('khách thấy thông báo đặt phòng thành công', async ({ page }) => {
  await expect(page.getByTestId('booking-confirmation')).toContainText('Đặt phòng thành công!');
  await expect(page.getByTestId('booking-id')).toHaveText(/^BK-\d{4,}$/);
});

Then(
  'booking ở {string} có trạng thái {string} và tổng tiền {string}',
  async ({ page }, hotel: string, status: string, total: string) => {
    await expect(page.getByTestId('booking-hotel')).toContainText(hotel);
    await expect(page.getByTestId('booking-status')).toHaveText(status);
    await expect(page.getByTestId('booking-total')).toHaveText(total);
  },
);
