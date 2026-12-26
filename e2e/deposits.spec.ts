import { expect, test } from "@playwright/test";
import { PASSWORD, apiCall, freshEmail, signup } from "./env";

/* Fixed deposits are added by hand. Add one, see it counted, edit it, remove it, all through the app. */

test("add, edit and remove a fixed deposit", async ({ page }) => {
  const u = await signup(freshEmail("saver"), "Saver");
  await page.goto("/login");
  await page.getByLabel("Email").fill(u.email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL(/\/app$/);

  await page.goto("/app/upload");
  await page.getByRole("button", { name: "Fixed deposits" }).click();
  await page.getByLabel("Bank").fill("State Bank of India");
  await page.getByLabel(/Name it/).fill("Tax saver");
  await page.getByLabel("Amount deposited (₹)").fill("1,00,000");
  await page.getByLabel("Interest rate (% a year)").fill("7");
  await page.getByLabel("Start date").fill("2025-01-01");
  await page.getByLabel("Maturity date").fill("2026-01-01");
  await expect(page.getByText("Grows to about ₹1,07,186")).toBeVisible(); // quarterly compounding, like the bank's calculator
  // a maturity before the start is caught before it is sent
  await page.getByLabel("Maturity date").fill("2024-06-01");
  await page.getByRole("button", { name: "Add deposit" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "maturity date" })).toHaveText("The maturity date must be after the start date");
  await page.getByRole("button", { name: "1 yr" }).click();
  await page.getByRole("button", { name: "Add deposit" }).click();
  await expect(page.getByText("State Bank of India deposit added")).toBeVisible();

  const p = await apiCall<{ total: number; holdings: { fd: { value: number }[] } }>("/api/portfolio", { token: u.token });
  expect(p.data.holdings.fd).toHaveLength(1);
  expect(p.data.total).toBeCloseTo(107186, -1); // matured: worth its maturity amount

  await page.goto("/app/holdings");
  // the headline counts the deposit, so it matches the overview's net worth
  await expect(page.getByLabel("₹1,07,186", { exact: true })).toBeVisible();
  const fd = page.getByRole("region", { name: "Fixed deposits" });
  await expect(fd.getByText("State Bank of India")).toBeVisible();
  await expect(fd.getByText("₹1,07,186").first()).toBeVisible();
  await fd.getByRole("button", { name: /^Edit / }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Amount deposited (₹)").fill("200000");
  await dialog.getByRole("button", { name: "Save changes" }).click();
  await expect(fd.getByText("₹2,14,372").first()).toBeVisible();

  await fd.getByRole("button", { name: /^Remove / }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Remove" }).click();
  await expect(page.getByText("Deposit removed")).toBeVisible();
  expect((await apiCall("/api/portfolio", { token: u.token })).data).toEqual({ empty: true });
});
