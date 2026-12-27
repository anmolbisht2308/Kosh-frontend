import { expect, test } from "@playwright/test";
import { FIX, apiCall, asNewUser } from "./env";

/* Spend, SIPs and Insurance through the app: quick add, a bank statement import, budgets, a plan with a pause,
   and a policy whose premium, once marked paid, lands in Spend. Plus: none of it is visible to anyone else. */

test("spend: quick add, statement import that doesn't double up, and a budget", async ({ page }) => {
  const u = await asNewUser(page);
  await page.goto("/app/spend");
  await expect(page.getByRole("heading", { name: "Import your bank statement" })).toBeVisible();

  const quick = page.getByLabel("Quick add an entry");
  await quick.fill("1.2k petrol yesterday cash");
  await expect(page.getByText(/₹1,200 · .*Fuel · Yesterday · Cash/)).toBeVisible();
  await quick.press("Enter");
  await expect(page.getByText("₹1,200 · Fuel added")).toBeVisible();
  await expect(quick).toHaveValue("");

  await page.getByRole("button", { name: "Import statement" }).click();
  await page.getByLabel("Statement file").setInputFiles(FIX("bank-statement.csv"));
  await expect(page.getByText(/4 added/)).toBeVisible();
  await page.getByRole("button", { name: "See the month" }).click();
  await page.getByRole("button", { name: "Import statement" }).click();
  await page.getByLabel("Statement file").setInputFiles(FIX("bank-statement.csv"));
  await expect(page.getByText(/0 added, 4 were already in Kosh/)).toBeVisible();
  await page.getByRole("button", { name: "See the month" }).click();

  const where = page.getByRole("region", { name: "Where it went" });
  await expect(where.getByText("Food & dining")).toBeVisible();
  await expect(page.getByRole("region", { name: /Entries/ }).getByText("Swiggy").first()).toBeVisible();

  await page.getByRole("button", { name: "Set budgets" }).click();
  await page.getByLabel("For the whole month (₹)").fill("500");
  await page.getByRole("button", { name: "Save budgets" }).click();
  await expect(page.getByText("Over budget by")).toBeVisible();

  const m = await apiCall<{ summary: { invested: number }; budgets: Record<string, number> }>("/api/expenses?month=2026-12", { token: u.token });
  expect(m.data.summary.invested).toBe(10000); // the Zerodha debit is investing, not spending
  expect(m.data.budgets._total).toBe(500);
});

test("sips: add a recurring deposit, pause and resume it", async ({ page }) => {
  await asNewUser(page);
  await page.goto("/app/sips");
  await page.getByRole("button", { name: "+ Add a plan" }).click();
  const dlg = page.getByRole("dialog");
  await dlg.getByLabel("Kind of plan").selectOption("rd");
  await dlg.getByLabel("Bank and RD").fill("SBI RD");
  await dlg.getByLabel("Amount (₹)").fill("3000");
  await dlg.getByLabel("Started on").fill("2026-01-10");
  await dlg.getByRole("button", { name: "Add plan" }).click();
  await expect(dlg.getByRole("alert")).toHaveText("Enter the RD's interest rate");
  await dlg.getByLabel("Interest rate (% a year)").fill("6.8");
  await dlg.getByRole("button", { name: "Add plan" }).click();
  await expect(page.getByText("Recurring deposit added")).toBeVisible();
  await expect(page.getByRole("heading", { name: /₹3,000 goes in every month/ })).toBeVisible();
  await expect(page.getByText("SBI RD").first()).toBeVisible();

  await page.getByRole("button", { name: "Pause" }).click();
  await expect(page.getByText("Paused", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Resume" }).click();
  await expect(page.getByText("Running", { exact: true })).toBeVisible();
});

test("insurance: add a health policy, mark it renewed, and the premium shows in Spend", async ({ page }) => {
  const u = await asNewUser(page);
  const today = new Date(Date.now() + 5.5 * 3600_000);
  const start = new Date(today.getTime() - 355 * 86_400_000).toISOString().slice(0, 10); // renews in about ten days
  await page.goto("/app/insurance");
  await page.getByRole("button", { name: "+ Add a policy" }).first().click();
  const dlg = page.getByRole("dialog");
  await dlg.getByLabel("Type of policy").selectOption("family_floater");
  await expect(dlg.getByText(/One sum insured shared by everyone covered/)).toBeVisible();
  await dlg.getByLabel("Insurer").fill("Niva Bupa");
  await dlg.getByLabel("Sum insured (₹)").fill("10,00,000");
  await dlg.getByLabel("Premium each time (₹, with GST)").fill("28000");
  await dlg.getByLabel("Paid by").selectOption("credit_card");
  await dlg.getByLabel("Started on").fill(start);
  await dlg.getByRole("button", { name: "Spouse" }).click();
  await dlg.getByRole("button", { name: "Add policy" }).click();
  await expect(page.getByText("Family floater policy added")).toBeVisible();
  await expect(page.getByRole("heading", { name: /You pay ₹28,000 a year for cover/ })).toBeVisible();
  await expect(page.getByText("Due soon", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Mark renewed" }).click();
  await page.getByRole("dialog").getByLabel("Amount paid (₹)").fill("29500");
  await page.getByRole("dialog").getByRole("button", { name: "Mark renewed" }).click();
  await expect(page.getByText(/Next renewal:/)).toBeVisible();
  await expect(page.getByText("In force", { exact: true })).toBeVisible();

  const s = await apiCall<{ entries: { category: string; amount: number; source: string }[] }>("/api/expenses", { token: u.token });
  expect(s.data.entries.find((e) => e.source === "insurance")).toMatchObject({ category: "insurance", amount: 29500 });
  const v = await apiCall<{ tax: { d80_self: number } }>("/api/insurance", { token: u.token });
  expect(v.data.tax.d80_self).toBe(25000); // capped at the 80D limit
});

test("one person's spending, plans and policies never show for another", async ({ page }) => {
  const a = await asNewUser(page);
  await apiCall("/api/expenses", { token: a.token, body: { amount: 777, category: "food", date: "2026-12-01", note: "Alice lunch" } });
  await apiCall("/api/sips", { token: a.token, body: { type: "gold", name: "Alice gold", amount: 1000, start: "2026-01-01" } });
  await apiCall("/api/insurance", { token: a.token, body: { type: "term", insurer: "Alice Life", premium: 9000, start: "2026-01-01", end: "2056-01-01" } });
  await asNewUser(page); // a second person in the same browser
  for (const [path, text] of [["/app/spend", "Alice lunch"], ["/app/sips", "Alice gold"], ["/app/insurance", "Alice Life"]]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByText(text)).toHaveCount(0);
  }
});
