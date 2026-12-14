import fs from "node:fs";
import { expect, test } from "@playwright/test";
import { API, FIX, PASSWORD, apiCall, freshEmail, signup, tokenOf } from "./env";

/** Server rules. API-only, so they run once. */
test.beforeEach(({}, info) => test.skip(info.project.name !== "desktop", "API checks run once"));

test("everything private needs a valid login", async () => {
  for (const p of ["/api/portfolio", "/api/auth/me", "/api/portfolio/export.csv"]) expect((await apiCall(p)).status).toBe(401);
  expect((await apiCall("/api/portfolio", { token: "garbage" })).status).toBe(401);
});

test("emails are case-insensitive and validated", async () => {
  const email = freshEmail("Case");
  await signup(email);
  expect((await apiCall("/api/auth/login", { body: { email: email.toUpperCase(), password: PASSWORD } })).status).toBe(200);
  expect((await apiCall("/api/auth/signup", { body: { email: "not-an-email", password: PASSWORD } })).status).toBe(400);
});

test("login is rate limited after repeated wrong passwords", async () => {
  const { email } = await signup();
  const codes = [];
  for (let i = 0; i < 12; i++) codes.push((await apiCall("/api/auth/login", { body: { email, password: "wrong wrong" } })).status);
  expect(codes.slice(0, 10).every((c) => c === 401)).toBe(true);
  expect(codes.at(-1)).toBe(429);
});

test("users only ever see their own portfolio", async () => {
  const a = await signup();
  const b = await signup();
  await apiCall("/api/demo", { method: "POST", token: a.token });
  const pb = await apiCall<{ empty: boolean }>("/api/portfolio", { token: b.token });
  expect(pb.data.empty).toBe(true);
  const fund = await apiCall("/api/portfolio/funds/mf:INF879O01027:DEMO1", { token: b.token });
  expect(fund.status).toBe(404);
});

test("uploads: type and password errors are friendly, and the file is never echoed back", async () => {
  const { token } = await signup();
  const send = async (file: string, password: string, data?: string) => {
    const form = new FormData();
    form.append("file", new Blob([data ?? fs.readFileSync(FIX(file))]), file);
    form.append("password", password);
    const res = await fetch(`${API}/api/statements`, { method: "POST", body: form, headers: { authorization: `Bearer ${token}` } });
    return { status: res.status, body: await res.json() };
  };
  expect((await send("not-a-pdf.pdf", "")).status).toBe(422);
  const wrong = await send("locked.pdf", "nope");
  expect(wrong.status).toBe(422);
  expect(wrong.body.error).toContain("locked");
  const plain = await send("plain.pdf", "");
  expect(plain.status).toBe(422);
  expect(JSON.stringify(plain.body)).not.toContain("Just a test PDF");
});

test("uploads: each holdings statement is an account, and the same account uploaded again replaces it", async () => {
  const { token } = await signup();
  const send = async (name: string, csv: string) => {
    const form = new FormData();
    form.append("file", new Blob([csv], { type: "text/csv" }), name);
    const res = await fetch(`${API}/api/statements`, { method: "POST", body: form, headers: { authorization: `Bearer ${token}` } });
    return { status: res.status, body: await res.json() };
  };
  const a = await send("zerodha-holdings.csv", "Client ID,AB1234\nInstrument,ISIN,Qty.,Avg. cost,LTP,Cur. val\nTCS,INE467B01029,4,3000,2856.55,11426.2\n");
  expect(a.status).toBe(201);
  expect(a.body.account.label).toBe("Zerodha ••1234");
  const us = await send("us-holdings.csv", "Account Number,ZX990011\nSymbol,Name,Quantity,($) Market Price,($) Market Value\nAAPL,Apple,2,270,540\n");
  expect(us.status).toBe(201);
  expect(us.body.account.kind).toBe("us");
  const again = await send("zerodha-holdings.csv", "Client ID,AB1234\nInstrument,ISIN,Qty.,Avg. cost,LTP,Cur. val\nTCS,INE467B01029,5,3000,2856.55,14282.75\n");
  expect(again.body.replaced).toBe(true);
  const p = await apiCall<{ uploads: { id: string }[]; holdings: { stocks: { qty: number }[]; us: { symbol: string }[] } }>("/api/portfolio", { token });
  expect(p.data.uploads).toHaveLength(2);
  expect(p.data.holdings.stocks[0].qty).toBe(5);
  expect(p.data.holdings.us[0].symbol).toBe("AAPL");
  const del = await apiCall(`/api/statements/${p.data.uploads[0].id}`, { method: "DELETE", token });
  expect(del.status).toBe(200);
});

test("wallets: bad addresses and recovery phrases are refused without touching the blockchain", async () => {
  const { token } = await signup();
  const add = (address: string) => apiCall<{ error: string }>("/api/wallets", { body: { address }, token });
  const phrase = await add(Array(12).fill("abandon").join(" "));
  expect(phrase.status).toBe(422);
  expect(phrase.data.error).toContain("recovery phrase");
  expect((await add("vitalik.eth")).data.error).toContain("0x");
  expect((await add("0x1234")).status).toBe(422);
});

test("portfolio maths: values add up and allocation shares sum to 100%", async () => {
  const p = await apiCall<{ total: number; mf: { value: number }; stocks: { value: number }; us: { value: number }; allocation: { share: number; value: number }[]; xirr: number }>("/api/portfolio", { token: tokenOf("demo") });
  const d = p.data;
  expect(Math.abs(d.mf.value + d.stocks.value + d.us.value - d.total)).toBeLessThan(1);
  expect(Math.abs(d.allocation.reduce((s, a) => s + a.share, 0) - 1)).toBeLessThan(0.001);
  // the overview chart's classes cover everything, and each class is the sum of its subcategories
  const mix = (p.data as unknown as { breakdown: { value: number; share: number; subs: { value: number }[] }[] }).breakdown;
  expect(Math.abs(mix.reduce((s, c) => s + c.share, 0) - 1)).toBeLessThan(0.001);
  expect(Math.abs(mix.reduce((s, c) => s + c.value, 0) - d.total)).toBeLessThan(1);
  for (const c of mix) expect(Math.abs(c.subs.reduce((s, x) => s + x.value, 0) - c.value)).toBeLessThan(1);
  expect(d.xirr).toBeGreaterThan(-0.5);
  expect(d.xirr).toBeLessThan(1);
});

test("price refresh endpoint is locked without the scheduler secret", async () => {
  const r = await fetch(`${API}/internal/refresh-prices`, { method: "POST" });
  expect(r.status).toBe(403);
});
