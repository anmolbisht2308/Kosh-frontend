import { expect, test } from "@playwright/test";
import { API, statePath, tokenOf } from "./env";

/* The assistant page. With AI_PROVIDER=mock on the API it also asks a question end to end. */
test.use({ storageState: statePath("demo") });

test("ask page: suggestions, a streamed answer, history kept in the browser", async ({ page }) => {
  const status = await (await fetch(`${API}/api/ask/status`, { headers: { authorization: `Bearer ${tokenOf("demo")}` } })).json();
  await page.goto("/app/ask");
  await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("kosh.ask.")).forEach((k) => localStorage.removeItem(k)));
  await page.reload();
  await expect(page.getByRole("heading", { name: "Ask about your portfolio" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Ask" })).toHaveAttribute("aria-current", "page");
  if (!status.enabled) {
    await expect(page.getByText("The assistant isn't switched on yet")).toBeVisible();
    return;
  }
  const first = page.getByRole("button", { name: /How is my money split/ });
  await first.click();
  const answer = page.locator('ol[aria-label="Conversation"] > li').nth(1);
  await expect(answer).toContainText(/holdings/i, { timeout: 20_000 });
  await expect(answer).not.toHaveAttribute("aria-busy", "true", { timeout: 20_000 });
  await page.getByLabel("Your question").fill("Which are losing?");
  await page.keyboard.press("Enter");
  await expect(page.locator('ol[aria-label="Conversation"] > li')).toHaveCount(4);
  await page.reload();
  await expect(page.locator('ol[aria-label="Conversation"] > li')).toHaveCount(4);
  await page.getByRole("button", { name: "New chat" }).click();
  await expect(page.locator('ol[aria-label="Conversation"]')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test("ask API refuses without a session and validates input", async () => {
  expect((await fetch(`${API}/api/ask`, { method: "POST", headers: { "content-type": "application/json" }, body: '{"question":"hi"}' })).status).toBe(401);
  const r = await fetch(`${API}/api/ask`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${tokenOf("demo")}` }, body: '{"question":""}' });
  expect(r.status).toBe(400);
});
