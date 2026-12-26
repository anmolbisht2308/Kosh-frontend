import { expect, test, type Page } from "@playwright/test";
import { API, PASSWORD, apiCall, freshEmail, signup } from "./env";

/* Family: link two accounts by email. One invites, the other accepts in Kosh, either can unlink.
   And, as everywhere in Kosh, one account must never see another's family after switching. */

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

async function uploadCsv(token: string, clientId: string, rows: string) {
  const form = new FormData();
  form.append("file", new Blob([`Client ID,${clientId}\nInstrument,ISIN,Qty.,Avg. cost,LTP,Cur. val\n${rows}\n`], { type: "text/csv" }), "holdings.csv");
  const res = await fetch(`${API}/api/statements`, { method: "POST", headers: { authorization: `Bearer ${token}` }, body: form });
  expect(res.status).toBe(201);
}

async function linkByApi(from: { token: string }, to: { email: string; token: string }, relation = "son") {
  const r = await apiCall<{ invite: { id: string } }>("/api/family/invites", { body: { email: to.email, relation }, token: from.token });
  expect(r.status).toBe(201);
  expect((await apiCall(`/api/family/invites/${r.data.invite.id}/accept`, { body: { relation: "mother" }, token: to.token })).status).toBe(200);
}

const familyTab = (page: Page) => page.getByRole("navigation", { name: "Portfolio sections" }).getByRole("link", { name: /^Family/ });

test("invite, accept and unlink through the app", async ({ page }) => {
  const a = await signup(freshEmail("asha"), "Asha");
  const b = await signup(freshEmail("bhanu"), "Bhanu");
  await uploadCsv(a.token, "FA1001", "TCS,INE467B01029,10,3000,2856.55,28565.5");
  await uploadCsv(b.token, "FB1001", "TCS,INE467B01029,4,3100,2856.55,11426.2");
  expect((await apiCall("/api/family/invites", { body: { email: b.email, relation: "son" }, token: a.token })).status).toBe(201);

  await logInUI(page, b.email, { load: true });
  await expect(page.getByText(/wants to link with you as family/)).toBeVisible();
  await page.getByRole("link", { name: "Review" }).click();
  await expect(page).toHaveURL(/\/app\/family$/);
  await expect(page.getByText("They added you as their son.")).toBeVisible();
  await page.getByLabel("Asha is your").selectOption("mother");
  await page.getByRole("button", { name: "Accept and link" }).click();
  await expect(page.getByText("You're now linked with Asha")).toBeVisible();
  await expect(page.getByText("1 linked")).toBeVisible();
  const tree = page.getByRole("list", { name: "Family tree, by generation" });
  await expect(tree.getByText("Asha")).toBeVisible();
  await expect(tree.getByText("Mother")).toBeVisible();

  await page.getByRole("link", { name: "Family dashboard" }).click();
  await expect(page.getByText("Family net worth")).toBeVisible();
  await expect(page.getByText(/Across 2 people/)).toBeVisible();
  await expect(page.getByText(/1 holding owned by more than one of you/)).toBeVisible();

  await page.getByRole("link", { name: "Family tree" }).click();
  await page.getByRole("button", { name: "Unlink Asha" }).click();
  await page.getByRole("dialog", { name: "Unlink Asha?" }).getByRole("button", { name: "Unlink", exact: true }).click();
  await expect(page.getByText("No one linked yet")).toBeVisible();
  // the other side lost access too
  const theirs = await apiCall<{ members: unknown[] }>("/api/family/dashboard", { token: a.token });
  expect(theirs.data.members).toHaveLength(1);
});

test("an invite you send shows as waiting in your tree until it is accepted", async ({ page }) => {
  const a = await signup(freshEmail("sender"), "Sender");
  await logInUI(page, a.email, { load: true });
  await familyTab(page).click();
  await expect(page).toHaveURL(/\/app\/family$/);
  await page.getByRole("button", { name: "+ Add family member" }).click();
  const dialog = page.getByRole("dialog", { name: "Add a family member" });
  const email = freshEmail("parent");
  await dialog.getByLabel("Their email").fill(email);
  await dialog.getByLabel("They are your").selectOption("father");
  await dialog.getByRole("button", { name: "Send invite" }).click();
  await expect(page.getByText(`Invite sent to ${email}`)).toBeVisible();
  await expect(page.getByRole("list", { name: "Family tree, by generation" }).getByText("Invited")).toBeVisible();
  await page.getByRole("button", { name: `Withdraw invite to ${email}` }).click();
  await expect(page.getByText("No one linked yet")).toBeVisible();
});

test("switching account without a page load never shows the previous account's family", async ({ page }) => {
  const a = await signup(freshEmail("fam-a"), "Asha");
  const b = await signup(freshEmail("fam-b"), "Bhanumati");
  const c = await signup(freshEmail("fam-c"), "Chitra");
  await uploadCsv(b.token, "FS2001", "INFY,INE009A01021,25,1400,1500,37500");
  await linkByApi(a, b);

  await logInUI(page, a.email, { load: true });
  await familyTab(page).click();
  await expect(page.getByRole("list", { name: "Family tree, by generation" }).getByText("Bhanumati")).toBeVisible();
  await page.getByRole("link", { name: "Family dashboard" }).click();
  await expect(page.getByText(/Across 1 person|Across 2 people/)).toBeVisible();
  await expect(page.getByText("Bhanumati").first()).toBeVisible();

  await logOutUI(page);
  await logInUI(page, c.email); // by clicking: the in-memory copies are what's being tested
  await familyTab(page).click();
  await expect(page.getByText("No one linked yet")).toBeVisible();
  await expect(page.getByText("Bhanumati")).toHaveCount(0);
  await page.getByRole("link", { name: "Family dashboard" }).click();
  await expect(page.getByRole("heading", { name: "No one linked yet" })).toBeVisible();
  await expect(page.getByText("Bhanumati")).toHaveCount(0);
  await expect(page.getByText(/Infosys/)).toHaveCount(0);
});
