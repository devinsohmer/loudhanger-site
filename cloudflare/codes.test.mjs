// node --test cloudflare/codes.test.mjs   (made-up codes, fake Stripe, no network)
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { checkCode } from "./codes.js";

function fakeDB() {
  const db = new DatabaseSync(":memory:");
  return { prepare: (sql) => {
    let args = [];
    const s = { bind: (...a) => ((args = a), s),
      run: async () => db.prepare(sql).run(...args),
      first: async () => db.prepare(sql).get(...args) ?? null };
    return s;
  } };
}
function fakeStripe() {
  const pages = new Map(), byKey = new Map();
  globalThis.fetch = async (url, { method, headers, body }) => {
    if (method === "GET") return Response.json(pages.get(url.split("/").pop()));
    const k = headers["Idempotency-Key"];
    if (!byKey.has(k)) {
      const id = `cs_${pages.size + 1}`;
      const page = { id, url: `https://pay.example/${id}`, status: "open", body: Object.fromEntries(body) };
      pages.set(id, page); byKey.set(k, page);
    }
    return Response.json(byKey.get(k));
  };
  return pages;
}
const env = (over = {}, more = {}) => ({
  DB: fakeDB(),
  ONE_TIME_CODES: JSON.stringify([{ code: "FAKE-TEST-0001", label: "Website", price_cents: 30000, tax_cents: 1980, live: false, ...over }]),
  ...more,
});
const noNetwork = () => { globalThis.fetch = async () => { throw new Error("network used"); }; };

test("empty, wrong and unset codes", async () => {
  noNetwork();
  assert.equal(await checkCode(env(), "  "), null);
  assert.equal((await checkCode(env(), "FAKE-TEST-0002")).ok, false);
  assert.equal((await checkCode({}, "FAKE-TEST-0001")).ok, false);
  assert.equal((await checkCode({ ONE_TIME_CODES: "not json" }, "x")).ok, false);
});
test("practice shows $300 plus tax, charges nothing, ignores case and dashes", async () => {
  noNetwork();
  const r = await checkCode(env(), " fake test0001 ");
  assert.deepEqual([r.ok, r.price, r.tax, r.total, r.practice, r.payUrl], [true, "$300.00", "$19.80", "$319.80", true, null]);
});
test("a practice code never uses a live key, and a live code never uses a test key", async () => {
  noNetwork();
  assert.equal((await checkCode(env({}, { STRIPE_SECRET_KEY: "sk_live_x" }), "FAKETEST0001")).payUrl, null);
  assert.equal((await checkCode(env({ live: true }, { STRIPE_SECRET_KEY: "sk_test_x" }), "FAKETEST0001")).payUrl, null);
});
test("live: one page, right amounts, used once paid", async () => {
  const pages = fakeStripe();
  const e = env({ live: true }, { STRIPE_SECRET_KEY: "sk_live_x" });
  const both = await Promise.all([checkCode(e, "FAKETEST0001"), checkCode(e, "FAKETEST0001")]);
  assert.equal(both[0].payUrl, both[1].payUrl);
  assert.equal((await checkCode(e, "FAKETEST0001")).payUrl, both[0].payUrl);
  assert.equal(pages.size, 1);
  const page = pages.get("cs_1");
  assert.equal(page.body["line_items[0][price_data][unit_amount]"], "30000");
  assert.equal(page.body["line_items[1][price_data][unit_amount]"], "1980");
  page.status = "complete";
  assert.match((await checkCode(e, "FAKETEST0001")).message, /already been used/);
  assert.equal(pages.size, 1);
});
test("an expired page is replaced, and a practice payment leaves the live code unused", async () => {
  const pages = fakeStripe();
  const e = env({}, { STRIPE_SECRET_KEY: "sk_test_x" });
  await checkCode(e, "FAKETEST0001");
  pages.get("cs_1").status = "expired";
  assert.match((await checkCode(e, "FAKETEST0001")).payUrl, /cs_2/);
  pages.get("cs_2").status = "complete";
  assert.equal((await checkCode(e, "FAKETEST0001")).ok, false);
  const live = { ...env({ live: true }, { STRIPE_SECRET_KEY: "sk_live_x" }), DB: e.DB };
  assert.match((await checkCode(live, "FAKETEST0001")).payUrl, /cs_3/);
});
