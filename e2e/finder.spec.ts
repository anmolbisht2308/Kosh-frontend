import { expect, test } from "@playwright/test";
import { PASSWORD, apiCall, freshEmail, signup } from "./env";

/* Find: answer the card quiz end to end, go back and change an answer, then try the fund quiz. */

test("find a credit card and a mutual fund", async ({ page }) => {
  const u = await signup(freshEmail("finder"), "Finder");
  await page.goto("/login");
  await page.getByLabel("Email").fill(u.email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL(/\/app$/);

  await page.getByRole("navigation", { name: "Portfolio sections" }).getByRole("link", { name: "Find" }).click();
  await expect(page.getByRole("heading", { name: "Find the right card or fund" })).toBeVisible();
  const choose = (name: string | RegExp) => page.getByRole("radio", { name }).click();

  await choose(/^Shopping & food/);
  await choose("No fee, ever");
  await expect(page.getByRole("heading", { name: "Where does most of your shopping go?" })).toBeVisible();
  await page.getByRole("button", { name: "← Back" }).click();
  await expect(page.getByRole("heading", { name: "How much annual fee is okay?" })).toBeVisible();
  await expect(page.getByRole("radio", { name: "No fee, ever" })).toHaveAttribute("aria-checked", "true");
  await choose("No fee, ever");
  await choose(/^Amazon$/);
  await choose(/^Doesn't matter/);
  await choose("₹15,000 to ₹50,000");
  await expect(page.getByRole("heading", { name: "Amazon Pay ICICI Bank" })).toBeVisible();
  await expect(page.getByRole("article").first().getByText("No joining or annual fee")).toBeVisible();
  await expect(page.getByRole("link", { name: /bank's site/ })).toHaveAttribute("rel", /noopener/);

  await page.getByRole("button", { name: "Change my last answer" }).click();
  await choose("Over ₹50,000");
  await expect(page.getByRole("heading", { name: "Amazon Pay ICICI Bank" })).toBeVisible();
  await page.getByRole("button", { name: "Start again" }).click();
  await expect(page.getByRole("heading", { name: "What do you want your card to be best at?" })).toBeVisible();

  await page.getByRole("tab", { name: "Mutual fund" }).click();
  await expect(page).toHaveURL(/type=funds/);
  await choose("Parking money I may need soon");
  await choose("Within 6 months");
  await choose("The lowest fees");
  // fund data refreshes in the background; on a fresh test database there may be none yet
  await expect(page.getByText(/Two funds that fit|A fund that fits|Fund data is still loading/)).toBeVisible();

  const q = await apiCall<{ paths: number }>("/api/finder/cards/questions", { token: u.token });
  expect(q.data.paths).toBe(870);
});

test("the finder needs a login", async () => {
  expect((await apiCall("/api/finder/cards/questions")).status).toBe(401);
  expect((await apiCall("/api/finder/funds", { method: "POST", body: { answers: {} } })).status).toBe(401);
});
