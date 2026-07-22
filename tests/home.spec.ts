import { test, expect } from "@playwright/test";

test.describe("Home page", () => {
  test("should load and display the title", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText("MyClinic")).toBeVisible();
  });
});
