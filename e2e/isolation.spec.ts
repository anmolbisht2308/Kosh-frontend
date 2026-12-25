import { expect, test, type Page } from "@playwright/test";
import { PASSWORD, apiCall, freshEmail, signup } from "./env";

/* One browser, several accounts. Whatever the app keeps in memory or storage for one account must
   never show up in another, however the switch happens. Regression for a new sign-up that showed
   the previous account's whole portfolio under the new account's name. */

const SAMPLE = "This is a sample portfolio.";
const EMPTY = /Let's see everything you own/;

/** Log in by clicking through from wherever the page is, with no page load, like a person would. */
async function logInUI(page: Page, email: string, { load = false } = {}) {
  if (load) await page.goto("/login");
  else await page.getByRole("banner").getByRole("link", { name: "Log in" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL(/\/app$/);
}

async function logOutUI(page: Page) {
  await page.getByRole("button", { name: "Account" }).click();
  await page.getByRole("menuitem", { name: "Log out" }).click();
  await expect(page).toHaveURL(/\/$/);
}

/** An account with the sample portfolio loaded, signed in through the real login form. */
async function withPortfolio(page: Page) {
  const a = await signup(freshEmail("owner"), "Owner Person");
  expect((await apiCall("/api/demo", { method: "POST", token: a.token })).status).toBe(200);
  await logInUI(page, a.email, { load: true });
  await expect(page.getByText(SAMPLE)).toBeVisible();
  await expect(page.getByText(/Owner's ledger/)).toBeVisible();
  return a;
}

test("log out, then sign up a new account in the same tab: the new account starts empty", async ({ page }) => {
  await withPortfolio(page);
  await logOutUI(page);

  // the way the bug was found: Log out lands on the home page, then "Start free", all without a page load
  await page.getByRole("banner").getByRole("link", { name: "Start free" }).click();
  await expect(page).toHaveURL(/\/signup$/);
  await page.getByLabel(/Your name/).fill("Newcomer");
  await page.getByLabel("Email").fill(freshEmail("new"));
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("checkbox", { name: /not investment advice/ }).check();
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByRole("checkbox", { name: /saved my recovery code/ }).check();
  await page.getByRole("button", { name: "Go to my portfolio" }).click();

  await expect(page).toHaveURL(/\/app$/);
  await expect(page.getByRole("heading", { name: EMPTY })).toBeVisible();
  await expect(page.getByText(SAMPLE)).toHaveCount(0);
  await expect(page.getByText(/Newcomer's ledger|Owner/)).toHaveCount(0);
  for (const section of ["Holdings", "Exposure", "Fees", "Insights"]) {
    await page.getByRole("link", { name: section, exact: true }).first().click();
    await expect(page.getByText(SAMPLE)).toHaveCount(0);
    await expect(page.getByText(/₹10,|Parag Parikh/)).toHaveCount(0);
  }
});

test("log out, then log in as someone else in the same tab: only their portfolio shows", async ({ page }) => {
  const b = await signup(freshEmail("other"), "Other Person");
  await withPortfolio(page);
  await logOutUI(page);
  await logInUI(page, b.email);
  await expect(page.getByRole("heading", { name: EMPTY })).toBeVisible();
  await expect(page.getByText(SAMPLE)).toHaveCount(0);
});

test("switching account inside the app without a page load never shows the old numbers", async ({ page }) => {
  await withPortfolio(page);
  // client-side navigation only: the in-memory copy is what's being tested
  await page.getByRole("link", { name: "Holdings" }).first().click();
  await expect(page).toHaveURL(/\/app\/holdings/);
  const sampleFund = page.getByText(/Parag Parikh Flexi Cap/).filter({ visible: true }).first();
  await expect(sampleFund).toBeVisible(); // the sample's holdings are on screen
  await logOutUI(page);
  const b = await signup(freshEmail("spa"), "Spa Person");
  await logInUI(page, b.email);
  await page.getByRole("link", { name: "Holdings" }).first().click();
  await expect(page).toHaveURL(/\/app\/holdings/);
  await expect(page.getByText(SAMPLE)).toHaveCount(0);
  await expect(page.getByText(/Parag Parikh Flexi Cap/)).toHaveCount(0);
  await expect(page.getByText(/Owner Person|Owner's ledger/)).toHaveCount(0);
});

test("another tab logs in as someone else: this tab follows and drops the old portfolio", async ({ page, context }) => {
  const b = await signup(freshEmail("tab"), "Tab Person");
  await withPortfolio(page);

  // A second tab of the same browser signs in as B. That writes B's token to shared storage, which is
  // exactly what this tab hears about.
  const other = await context.newPage();
  await other.goto("/404-warmup");
  await other.evaluate((t) => localStorage.setItem("kosh.token", t), b.token);
  await other.close();

  // the first tab reloads onto the new session by itself
  await expect(page.getByText(SAMPLE)).toHaveCount(0, { timeout: 15_000 });
  await expect(page.getByRole("heading", { name: EMPTY })).toBeVisible();
});


test("logging out leaves no account data behind in the browser", async ({ page }) => {
  await withPortfolio(page);
  await page.evaluate(() => localStorage.setItem("kosh.ask.someone", JSON.stringify([{ role: "user", text: "my holdings" }])));
  await logOutUI(page);
  const left = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("kosh.")));
  expect(left).toEqual([]);
});
