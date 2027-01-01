// node --test cloudflare/codes.test.mjs   (made-up codes, in-memory database)
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { checkCode } from "./codes.js";

function env() {
  const db = new DatabaseSync(":memory:");
  return {
    ONE_TIME_CODES: JSON.stringify([{ code: "FAKE-TEST-0001", label: "Website" }, { code: "FAKE-TEST-0002" }]),
    DB: { prepare: (sql) => {
      let args = [];
      const s = { bind: (...a) => ((args = a), s),
        run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...args).changes) } }) };
      return s;
    } },
  };
}

test("empty, wrong, unset and broken codes", async () => {
  assert.equal(await checkCode(env(), "  "), null);
  assert.match((await checkCode(env(), "FAKE-TEST-0009")).message, /didn't work/);
  assert.equal((await checkCode({}, "FAKE-TEST-0001")).ok, false);
  assert.equal((await checkCode({ ONE_TIME_CODES: "not json" }, "x")).ok, false);
  assert.equal((await checkCode({ ...env(), DB: undefined }, "FAKE-TEST-0001")).ok, false);
});
test("free once, whatever the case or dashes, then used", async () => {
  const e = env();
  const r = await checkCode(e, " fake test0001 ");
  assert.deepEqual([r.ok, r.total, r.payUrl], [true, "$0.00", null]);
  assert.match((await checkCode(e, "FAKE-TEST-0001")).message, /already been used/);
  assert.equal((await checkCode(e, "FAKE-TEST-0002")).ok, true);
});
test("two sends at once: only one is free", async () => {
  const e = env();
  const both = await Promise.all([checkCode(e, "FAKETEST0001"), checkCode(e, "FAKETEST0001")]);
  assert.equal(both.filter((r) => r.ok).length, 1);
});
