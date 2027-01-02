// node --test cloudflare/start.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { takeForm } from "./start.js";

const ORIGIN = "https://loudhanger.com";

function setup(extra = {}) {
  const db = new DatabaseSync(":memory:");
  const mail = [];
  const env = {
    ONE_TIME_CODES: JSON.stringify([{ code: "FAKE-AUTH-2027", label: "Author site" }]),
    EMAIL: { send: async (msg) => { mail.push(msg); } },
    DB: {
      prepare: (sql) => {
        let args = [];
        const s = {
          bind: (...a) => ((args = a), s),
          run: async () => {
            const info = db.prepare(sql).run(...args);
            return { meta: { changes: Number(info.changes), last_row_id: Number(info.lastInsertRowid) } };
          },
          first: async () => db.prepare(sql).get(...args) ?? null,
        };
        return s;
      },
    },
    ...extra,
  };
  const post = (body) =>
    takeForm(
      new Request(`${ORIGIN}/api/start`, {
        method: "POST",
        headers: { Origin: ORIGIN, "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }),
      env
    );
  return { db, mail, env, post };
}

const sampleAnswers = (extra = {}) => ({
  kind: "An author or a book",
  about: "Cozy mysteries set in a small coastal town.",
  books: "Harbor Lights — coming soon",
  do: ["Learn about me or my work"],
  rights: "Yes",
  name: "Pat Writer",
  email: "pat@example.com",
  ...extra,
});

test("invalid code returns 422 before saving or emailing", async () => {
  const s = setup();
  const res = await s.post({ choice: "website", sendId: "send-id-00000001", answers: sampleAnswers({ code: "NOPE-0000-0000" }) });
  assert.equal(res.status, 422);
  const body = await res.json();
  assert.match(body.errors.code, /didn’t work/);
  assert.equal(s.mail.length, 0);
  const tables = s.db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='intakes'").all();
  assert.equal(tables.length, 0);
});

test("valid code works once, burns code, and second submit gets 422", async () => {
  const s = setup();
  const res1 = await s.post({ choice: "website", sendId: "send-id-00000002", answers: sampleAnswers({ code: "fake-auth-2027" }) });
  assert.equal(res1.status, 200);
  const b1 = await res1.json();
  assert.equal(b1.ok, true);
  assert.equal(b1.notified, true);
  assert.equal(b1.code.ok, true);
  assert.equal(b1.code.total, "$0.00");
  assert.equal(s.mail.length, 1);
  assert.match(s.mail[0].text, /Code worked: Author site, total \$0\.00/);
  assert.doesNotMatch(s.mail[0].text, /fake-auth-2027/i);

  const count = s.db.prepare("SELECT COUNT(*) n FROM intakes").get().n;
  assert.equal(count, 1);

  const res2 = await s.post({ choice: "website", sendId: "send-id-00000003", answers: sampleAnswers({ code: "FAKE-AUTH-2027" }) });
  assert.equal(res2.status, 422);
  const b2 = await res2.json();
  assert.match(b2.errors.code, /already been used/);
  assert.equal(s.db.prepare("SELECT COUNT(*) n FROM intakes").get().n, 1);
  assert.equal(s.mail.length, 1);
});

test("broken ONE_TIME_CODES JSON degrades gracefully and still saves/emails", async () => {
  const s = setup({ ONE_TIME_CODES: "{broken" });
  const res = await s.post({ choice: "website", sendId: "send-id-00000004", answers: sampleAnswers({ code: "FAKE-AUTH-2027" }) });
  assert.equal(res.status, 200);
  const b = await res.json();
  assert.equal(b.ok, true);
  assert.equal(b.notified, true);
  assert.equal(b.code.ok, false);
  assert.match(b.code.message, /sort out the code/);
  assert.equal(s.db.prepare("SELECT COUNT(*) n FROM intakes").get().n, 1);
  assert.equal(s.mail.length, 1);
});

test("retry after interrupted save finishes code check and email without duplicate row", async () => {
  const s = setup();
  s.db.exec(`CREATE TABLE intakes (
    id INTEGER PRIMARY KEY, created TEXT NOT NULL, choice TEXT NOT NULL,
    name TEXT NOT NULL, email TEXT NOT NULL, answers TEXT NOT NULL,
    send_id TEXT UNIQUE, code TEXT, notified INTEGER NOT NULL DEFAULT 0)`);
  s.db.prepare("INSERT INTO intakes (created, choice, name, email, answers, send_id) VALUES (?, ?, ?, ?, ?, ?)")
    .run(new Date().toISOString(), "website", "Pat Writer", "pat@example.com", "{}", "send-id-interrupted");

  const res = await s.post({ choice: "website", sendId: "send-id-interrupted", answers: sampleAnswers({ code: "FAKE-AUTH-2027" }) });
  assert.equal(res.status, 200);
  const b = await res.json();
  assert.equal(b.ok, true);
  assert.equal(b.notified, true);
  assert.equal(b.code.ok, true);
  assert.equal(s.mail.length, 1);
  assert.equal(s.db.prepare("SELECT COUNT(*) n FROM intakes").get().n, 1);
  const row = s.db.prepare("SELECT notified, code FROM intakes WHERE send_id = 'send-id-interrupted'").get();
  assert.equal(row.notified, 1);
  assert.ok(JSON.parse(row.code).ok);

  // Sending again once complete returns saved status without re-emailing
  const resAgain = await s.post({ choice: "website", sendId: "send-id-interrupted", answers: sampleAnswers() });
  assert.equal(resAgain.status, 200);
  assert.equal(s.mail.length, 1);
});
