import { test, expect } from "@playwright/test";

test.describe("Practice page", () => {
  test("should display the 診察 header", async ({ page }) => {
    await page.goto("/practice");
    await expect(page.getByText("診察", { exact: true }).first()).toBeVisible();
  });

  test("should display the left sidebar menu", async ({ page }) => {
    await page.goto("/practice");
    await expect(page.getByText("会計")).toBeVisible();
    await expect(page.getByText("療養計画書")).toBeVisible();
    await expect(page.getByText("レセプト", { exact: true })).toBeVisible();
  });

  test("should display exam header buttons", async ({ page }) => {
    await page.goto("/practice");
    await expect(page.getByText("登録薬剤")).toBeVisible();
    await expect(page.getByText("全文検索")).toBeVisible();
  });
});
