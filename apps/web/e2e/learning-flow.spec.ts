import { expect, test } from '@playwright/test';

test('student discovers course, enrolls, completes lessons, passes quiz, and gets certificate', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Recommended for You')).toBeVisible();

  await page.goto('/catalog');
  await expect(page.getByText('Course Catalog')).toBeVisible();
  await page.getByPlaceholder(/Search Python/i).fill('Pythn');
  await expect(page.getByText(/Applied Machine Learning/i)).toBeVisible();

  await page.getByText(/Applied Machine Learning/i).first().click();
  await page.getByRole('button', { name: /Enroll Now/i }).click();

  await expect(page).toHaveURL(/\/learn\/c-python-ml/);
  await page.getByRole('button', { name: /Mark Complete/i }).click();
  await page.getByRole('button', { name: /Mark Complete/i }).click();

  await expect(page.getByText('Applied ML Fundamentals Quiz')).toBeVisible();
  await page.locator('input[type="radio"]').nth(0).check();
  await page.locator('input[type="radio"]').nth(5).check();
  await page.getByRole('button', { name: /Submit Quiz Answers/i }).click();

  await expect(page.getByText(/Course Completed! Certificate Issued/i)).toBeVisible();
});
