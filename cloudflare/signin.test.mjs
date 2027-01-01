// node --test cloudflare/signin.test.mjs   (made-up people, in-memory database, pretend providers)
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { reviews } from "./reviews.js";
import { makeTables, matchKey, saveEmail, signIn } from "./signin.js";

const SITE = "https://loudhanger.com";
const PASSWORD = "a-made-up-password";
crypto.subtle.timingSafeEqual ??= (a, b) => Buffer.from(a).equals(Buffer.from(b));

function setup(extra = {}) {
  const db = new DatabaseSync(":memory:");
  const mail = [];
  const waiting = [];
  const env = {
    DESK_PASSWORD: PASSWORD,
    GOOGLE_CLIENT_ID: "g-id", GOOGLE_CLIENT_SECRET: "g-secret",
    MICROSOFT_CLIENT_ID: "m-id", MICROSOFT_CLIENT_SECRET: "m-secret",
    YAHOO_CLIENT_ID: "y-id", YAHOO_CLIENT_SECRET: "y-secret",
    EMAIL: { send: async (m) => void mail.push(m) },
    DB: {
      prepare(sql) {
        let args = [];
        const s = {
          bind: (...a) => ((args = a), s),
          run: async () => { const r = db.prepare(sql).run(...args); return { meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } }; },
          first: async () => db.prepare(sql).get(...args) ?? null,
          all: async () => ({ results: db.prepare(sql).all(...args) }),
        };
        return s;
      },
      batch: (list) => Promise.all(list.map((s) => s.run())),
    },
    ...extra,
  };
  const ctx = { waitUntil: (p) => waiting.push(p) };
  const jar = {};
  async function visit(path, form, headers = {}) {
    const request = new Request(SITE + path, {
      method: form ? "POST" : "GET",
      headers: { Cookie: Object.entries(jar).map(([k, v]) => `${k}=${v}`).join("; "), ...(form && { Origin: SITE }), ...headers },
      body: form && new URLSearchParams(form),
    });
    const r = (await signIn(request, env, ctx)) ?? (await reviews(request, env));
    await Promise.all(waiting.splice(0));
    for (const c of r?.headers.getSetCookie() ?? []) { const [, k, v] = /^([^=]+)=([^;]*)/.exec(c); jar[k] = v; }
    return r;
  }
  const desk = (form) => visit("/desk", form, { Authorization: `Basic ${btoa(`devin:${PASSWORD}`)}` });
  const addJob = async (email, customer = "Pat Example") => {
    await desk({ action: "new", customer, project: "Practice site", relation: "test", confirmed: "1", email });
    return db.prepare("SELECT id, token FROM reviews ORDER BY id DESC LIMIT 1").get();
  };
  return { db, env, mail, jar, visit, desk, addJob };
}

// Goes to the provider and back, with the provider's answer faked. Returns the final response.
async function provider(t, s, id, claims, { change = {}, state, userinfo } = {}) {
  const out = await s.visit(`/review/sign-in/${id}`);
  assert.equal(out.status, 302);
  const sent = new URL(out.headers.get("Location")).searchParams;
  const issuer = { google: "https://accounts.google.com", yahoo: "https://api.login.yahoo.com",
    microsoft: "https://login.microsoftonline.com/9188040d-6c67-4c5b-b112-36a304b66dad/v2.0" }[id];
  const body = { iss: issuer, aud: sent.get("client_id"), nonce: sent.get("nonce"), sub: "1", exp: Date.now() / 1000 + 600, ...claims, ...change };
  const posts = [];
  t.mock.method(globalThis, "fetch", async (url, init) => {
    posts.push([String(url), init]);
    if (String(url).includes("userinfo")) return Response.json(userinfo);
    return Response.json({ access_token: "a", id_token: `x.${Buffer.from(JSON.stringify(body)).toString("base64url")}.x` });
  });
  const r = await s.visit(`/review/sign-in/${id}/back?code=abc&state=${state ?? sent.get("state")}`);
  return Object.assign(r, { posts, sent });
}
const codeIn = (mail) => /\d{6}/.exec(mail.at(-1).text)[0];

test("same mailbox, different spelling", () => {
  assert.equal(matchKey("Pat.Ex.ample+lh@GoogleMail.com"), "patexample@gmail.com");
  assert.notEqual(matchKey("p.at@aol.com"), matchKey("pat@aol.com"));
});

test("Google sign-in finds the job and opens its one-time page", async (t) => {
  const s = setup();
  const job = await s.addJob("Pat.Example@gmail.com");
  const r = await provider(t, s, "google", { email: "patexample@gmail.com", email_verified: true });
  assert.equal(r.headers.get("Location"), `/review/${job.token}`);
  assert.match(await (await s.visit(`/review/${job.token}`)).text(), /How did it go\?/);
  const post = r.posts[0][1].body;
  assert.equal(post.get("redirect_uri"), `${SITE}/review/sign-in/google/back`);
  assert.equal(Buffer.from(await crypto.subtle.digest("SHA-256", Buffer.from(post.get("code_verifier")))).toString("base64url"), r.sent.get("code_challenge"));
});

test("a stranger, or someone who only filled in the form, finds nothing", async (t) => {
  const s = setup();
  await s.addJob("pat@gmail.com");
  s.db.exec("CREATE TABLE intakes (email TEXT); INSERT INTO intakes VALUES ('new@gmail.com')");
  const r = await provider(t, s, "google", { email: "new@gmail.com", email_verified: true });
  assert.equal(r.status, 404);
  assert.match(await r.text(), /can’t find your job/);
});

test("forged or stale provider answers are refused", async (t) => {
  const s = setup();
  await s.addJob("pat@gmail.com");
  const good = { email: "pat@gmail.com", email_verified: true };
  for (const change of [{ iss: "https://evil.example" }, { aud: "other" }, { nonce: "other" }, { exp: 1 }]) {
    t.mock.restoreAll();
    t.mock.method(console, "error", () => {});
    assert.equal((await provider(t, s, "google", good, { change })).status, 502, JSON.stringify(change));
  }
  const r = await provider(t, s, "google", good, { state: "other" });
  assert.equal(r.status, 400);
  assert.equal(r.posts.length, 0);
  // Coming back twice: the cookie is gone.
  assert.equal((await s.visit("/review/sign-in/google/back?code=abc&state=")).status, 400);
});

test("an address the provider didn't confirm needs an emailed code too", async (t) => {
  for (const [id, claims] of [
    ["google", { email: "pat@shop.example", email_verified: false }],
    ["microsoft", { email: "pat@shop.example" }],
    ["microsoft", { email: "pat@outlook.com.evil.example" }],
    ["yahoo", { email: "pat@shop.example" }],
  ]) {
    t.mock.restoreAll();
    const s = setup();
    const job = await s.addJob(claims.email);
    const r = await provider(t, s, id, claims);
    assert.equal(r.status, 200);
    assert.equal(r.headers.get("Location"), null);
    assert.match(await r.text(), /can’t confirm/);
    assert.equal((await s.visit("/review/sign-in/code", { code: codeIn(s.mail) })).headers.get("Location"), `/review/${job.token}`);
  }
});

test("Outlook and Yahoo mailboxes work, with Yahoo's email from its profile page", async (t) => {
  const s = setup();
  const a = await s.addJob("pat@outlook.com");
  assert.equal((await provider(t, s, "microsoft", { email: "Pat@Outlook.com" })).headers.get("Location"), `/review/${a.token}`);
  t.mock.restoreAll();
  const b = await s.addJob("pat@yahoo.com");
  const r = await provider(t, s, "yahoo", {}, { userinfo: { sub: "1", email: "pat@yahoo.com", email_verified: true } });
  assert.equal(r.headers.get("Location"), `/review/${b.token}`);
  t.mock.restoreAll();
  const other = await provider(t, s, "yahoo", {}, { userinfo: { sub: "2", email: "pat@yahoo.com", email_verified: true } });
  assert.match(await other.text(), /didn’t share an email/);
});

test("emailed code: works once, five tries, ten minutes, five an hour", async () => {
  const s = setup();
  const job = await s.addJob("pat@aol.com");
  const ask = () => s.visit("/review/sign-in/email", { email: "PAT@aol.com" });
  const enter = (code) => s.visit("/review/sign-in/code", { code });
  const wrongOf = (code) => String((Number(code) + 1) % 1e6).padStart(6, "0");

  await ask();
  assert.equal(s.mail[0].to, "pat@aol.com");
  const first = codeIn(s.mail);
  assert.equal((await enter(wrongOf(first))).status, 400);
  assert.equal((await enter(`${first.slice(0, 3)} ${first.slice(3)}`)).headers.get("Location"), `/review/${job.token}`);
  assert.equal((await enter(first)).status, 400);

  await ask();
  for (let i = 0; i < 5; i++) await enter(wrongOf(codeIn(s.mail)));
  assert.equal((await enter(codeIn(s.mail))).status, 400);

  await ask();
  s.db.exec("UPDATE signin_codes SET created = created - 601000");
  assert.equal((await enter(codeIn(s.mail))).status, 400);

  for (let i = 0; i < 9; i++) await ask();
  const recent = s.db.prepare("SELECT COUNT(*) n FROM signin_codes").get().n;
  assert.equal(recent, 5);
});

test("the code page looks the same for a stranger, and nothing is sent", async () => {
  const s = setup();
  await s.addJob("pat@aol.com");
  const body = async (email) => (await (await s.visit("/review/sign-in/email", { email })).text()).replace(email, "");
  assert.equal(await body("pat@aol.com"), await body("who@aol.com"));
  assert.equal(s.mail.length, 1);
});

test("links turned off, changed emails and used reviews", async () => {
  const s = setup();
  const job = await s.addJob("pat@aol.com");
  const arrive = async (email) => {
    const before = s.mail.length;
    await s.visit("/review/sign-in/email", { email });
    return s.mail.length > before;
  };
  await s.desk({ action: "email", id: job.id, email: "new@aol.com" });
  assert.equal(await arrive("pat@aol.com"), false);
  assert.equal(await arrive("new@aol.com"), true);
  await s.desk({ action: "hide", id: job.id });
  assert.equal(await arrive("new@aol.com"), false);
  await s.desk({ action: "reopen", id: job.id });
  await s.desk({ action: "email", id: job.id, email: "" });
  assert.equal(await arrive("new@aol.com"), false);
});

test("before setup: no buttons without secrets, no crash without tables, other sites can't post", async () => {
  const s = setup({ GOOGLE_CLIENT_SECRET: "", MICROSOFT_CLIENT_ID: "", YAHOO_CLIENT_ID: "" });
  const html = await (await s.visit("/review")).text();
  assert.doesNotMatch(html, /Sign in with (Google|Microsoft|Yahoo)/);
  assert.match(html, /Email me a code/);
  assert.equal((await s.visit("/review/sign-in/google")).status, 404);
  assert.equal((await s.visit("/review/sign-in/constructor")).status, 404);
  assert.equal((await s.visit("/review/sign-in/email", { email: "a@b.co" })).status, 200);
  assert.equal((await s.visit("/review/sign-in/email", { email: "a@b.co" }, { Origin: "https://evil.example" })).status, 403);
  assert.equal(await signIn(new Request(`${SITE}/review/${"a".repeat(32)}`), s.env, {}), null);
  await makeTables(s.env);
  await saveEmail(s.env, 1, "not an email");
  assert.equal(s.db.prepare("SELECT COUNT(*) n FROM job_emails").get().n, 0);
});
