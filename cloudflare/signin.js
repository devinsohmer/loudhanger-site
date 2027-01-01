// Sign-in for customers who lost or never used their review link.
//   /review                       pick Google, Microsoft, Yahoo or a code by email
//   /review/sign-in/<provider>    sends them to the provider; /review/sign-in/<provider>/back is the return
//   /review/sign-in/email, /code  the emailed code
// Signing in only proves an email address. If Devin put that address on a job at /desk,
// they go to that job's one-time review page. Nobody is signed in to anything afterwards.
//
// A provider's button shows once its two Cloudflare secrets exist, for example
// GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET. Same for MICROSOFT_ and YAHOO_.

import { esc, page, sameOrigin } from "./reviews.js";

const MINUTE = 60_000;
const CODE_LIFE = 10 * MINUTE;
const MAX_TRIES = 5;
const MAX_CODES_PER_HOUR = 5;
const CONTACT = "loudhanger@gmail.com";
const FROM = { email: "site@loudhanger.com", name: "Loud Hanger" };

const PROVIDERS = {
  google: {
    name: "Google",
    issuer: "https://accounts.google.com",
    authorize: "https://accounts.google.com/o/oauth2/v2/auth",
    token: "https://oauth2.googleapis.com/token",
    trusted: (claims) => isTrue(claims.email_verified),
  },
  microsoft: {
    name: "Microsoft",
    // "consumers" = Outlook, Hotmail and Live only. Work accounts are left out on purpose:
    // their admins can put any address in the email field, so it proves nothing.
    issuer: "https://login.microsoftonline.com/9188040d-6c67-4c5b-b112-36a304b66dad/v2.0",
    authorize: "https://login.microsoftonline.com/consumers/oauth2/v2.0/authorize",
    token: "https://login.microsoftonline.com/consumers/oauth2/v2.0/token",
    // Microsoft doesn't say whether an address was checked, so only its own mailboxes count.
    trusted: (claims) => /@(outlook|hotmail|live|msn)\.com$/i.test(claims.email),
  },
  yahoo: {
    name: "Yahoo",
    issuer: "https://api.login.yahoo.com",
    authorize: "https://api.login.yahoo.com/oauth2/request_auth",
    token: "https://api.login.yahoo.com/oauth2/get_token",
    userinfo: "https://api.login.yahoo.com/openid/v1/userinfo",
    trusted: (claims) => isTrue(claims.email_verified),
  },
};

// Own tables, so the reviews table stays as it is.
const TABLES = [
  `CREATE TABLE IF NOT EXISTS job_emails (
    review_id INTEGER PRIMARY KEY, email TEXT NOT NULL, match TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS signin_codes (
    id TEXT PRIMARY KEY, match TEXT NOT NULL, hash TEXT NOT NULL,
    tries INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL)`,
];

const isTrue = (value) => value === true || value === "true";

const base64url = (bytes) =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const random = () => base64url(crypto.getRandomValues(new Uint8Array(32)));
const sha256 = async (text) =>
  base64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))));

export function cleanEmail(raw) {
  const email = String(raw ?? "").trim();
  return email.length <= 200 && /^[^\s@<>"',;:]+@[^\s@<>"',;:]+\.[^\s@<>"',;:.]+$/.test(email) ? email : "";
}

// Two spellings of one mailbox must match: capitals, and Gmail's ignored dots and +tags.
export function matchKey(email) {
  let [name, domain] = email.toLowerCase().split("@");
  if (domain === "googlemail.com") domain = "gmail.com";
  if (domain === "gmail.com") name = name.replace(/\+.*/, "").replace(/\./g, "");
  return `${name}@${domain}`;
}

// ---------- used by /desk ----------

export async function makeTables(env) {
  await env.DB.batch(TABLES.map((sql) => env.DB.prepare(sql)));
}

export async function saveEmail(env, reviewId, raw) {
  const email = cleanEmail(raw);
  if (!email) return env.DB.prepare("DELETE FROM job_emails WHERE review_id = ?").bind(reviewId).run();
  return env.DB.prepare("INSERT OR REPLACE INTO job_emails (review_id, email, match) VALUES (?, ?, ?)")
    .bind(reviewId, email, matchKey(email)).run();
}

// ---------- finding the job ----------

// An unused review first, then the newest. Links Devin turned off before use don't count.
const findJob = (env, match) =>
  env.DB.prepare(
    `SELECT r.token, e.email FROM job_emails e JOIN reviews r ON r.id = e.review_id
     WHERE e.match = ? AND NOT (r.status = 'hidden' AND r.submitted_at IS NULL)
     ORDER BY r.status = 'open' DESC, r.id DESC LIMIT 1`
  ).bind(match).first();

const go = (location, status = 303) =>
  new Response(null, { status, headers: { Location: location, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });

async function finish(env, email) {
  const job = await findJob(env, matchKey(email));
  if (job) return go(`/review/${job.token}`);
  return page("No job found", `<h1>I can’t find your job</h1>
<p>You’re signed in as <strong>${esc(email)}</strong>, but that email isn’t on a job I’ve finished. You may have used a different one with me.</p>
<p><a href="/review">Try another email</a>, or write to <a href="mailto:${CONTACT}">${CONTACT}</a> and I’ll sort it out.</p>`, 404);
}

// ---------- cookies ----------

const cookie = (name, value, seconds) =>
  `__Host-${name}=${value}; Path=/; Max-Age=${seconds}; Secure; HttpOnly; SameSite=Lax`;
const readCookie = (request, name) =>
  (request.headers.get("Cookie") ?? "").split(/;\s*/).find((c) => c.startsWith(`__Host-${name}=`))?.slice(name.length + 8) ?? "";
function withCookie(response, ...cookies) {
  for (const c of cookies) response.headers.append("Set-Cookie", c);
  return response;
}

// ---------- the sign-in page ----------

const LOGOS = {
  google: `<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>`,
  microsoft: `<svg viewBox="0 0 21 21" aria-hidden="true"><path fill="#f25022" d="M0 0h10v10H0z"/><path fill="#7fba00" d="M11 0h10v10H11z"/><path fill="#00a4ef" d="M0 11h10v10H0z"/><path fill="#ffb900" d="M11 11h10v10H11z"/></svg>`,
  yahoo: "",
};

const STYLE = `<style>
.ways{display:grid;gap:12px;margin:0}
.way{display:flex;align-items:center;justify-content:center;gap:10px;min-height:52px;padding:10px 12px;border:1px solid #747775;border-radius:999px;background:#fff;color:#1f1f1f;font-weight:600;text-decoration:none}
.way svg{width:20px;height:20px;flex:none}.way:hover{background:#f6f3ee}
.way.yahoo{background:#5f01d1;border-color:#5f01d1;color:#fff}.way.yahoo:hover{background:#4d00ae}
.or{display:flex;align-items:center;gap:14px;margin:22px 0;color:#5c4560;font-weight:700}
.or::before,.or::after{content:"";flex:1;border-top:2px dashed #cbb9a2}
input[type=email]{width:100%;min-height:50px;padding:12px 14px;border:2px solid #3a0f3f;border-radius:12px;background:#fff;color:#230727;font:500 17px/1.45 Hanken,sans-serif}
#code{max-width:220px;font-size:26px;font-weight:700;letter-spacing:.2em}
</style>`;

const ready = (env, id) => Boolean(env[`${id.toUpperCase()}_CLIENT_ID`] && env[`${id.toUpperCase()}_CLIENT_SECRET`]);

function signInPage(env, error = "", status = error ? 400 : 200) {
  const ways = Object.keys(PROVIDERS).filter((id) => ready(env, id))
    .map((id) => `<a class="way ${id}" href="/review/sign-in/${id}">${LOGOS[id]}<span>Sign in with ${PROVIDERS[id].name}</span></a>`).join("");
  return page("Leave a review", `${STYLE}<h1>Worked with me?</h1>
<p>Reviews here come only from people I’ve done a job for. Sign in with the email you gave me and I’ll find your job. I only use it for that.</p>
${error ? `<p class="err" role="alert">${esc(error)}</p>` : ""}
<div class="sheet">${ways ? `<div class="ways">${ways}</div><div class="or">or</div>` : ""}
<form method="post" action="/review/sign-in/email"><div class="f"><label for="email">Get a code by email <span class="hint">Works with any email, including AOL and iCloud.</span></label><input type="email" id="email" name="email" required maxlength="200" autocomplete="email"></div>
<button class="btn">Email me a code</button></form></div>
<p style="margin-top:24px">Have a personal review link from me? Just open it, no sign-in needed.</p>`, status);
}

// ---------- a code by email ----------

function codePage({ email = "", note = "", error = "" } = {}) {
  return page("Enter your code", `${STYLE}<h1>Check your email</h1>
${note ? `<p>${esc(note)}</p>` : ""}
<p>If ${email ? `<strong>${esc(email)}</strong>` : "that email"} is on a job I’ve finished, a 6&#8209;digit code is on its way. It works for 10 minutes.</p>
${error ? `<p class="err" role="alert">${esc(error)}</p>` : ""}
<form class="sheet" method="post" action="/review/sign-in/code"><div class="f"><label for="code">Your code</label><input type="text" id="code" name="code" required inputmode="numeric" autocomplete="one-time-code" maxlength="12"></div>
<button class="btn">Continue</button></form>
<p style="margin-top:24px">Nothing after a few minutes? Check your spam folder, <a href="/review">try another email</a>, or write to <a href="mailto:${CONTACT}">${CONTACT}</a>.</p>`, error ? 400 : 200);
}

// Runs after the page is sent, so the answer looks and takes the same whether or not the email is a customer's.
async function sendCode(env, id, match) {
  try {
    const job = await findJob(env, match);
    if (!job) return;
    const now = Date.now();
    await env.DB.prepare("DELETE FROM signin_codes WHERE created < ?").bind(now - 60 * MINUTE).run();
    const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(6, "0");
    const { meta } = await env.DB.prepare(
      `INSERT INTO signin_codes (id, match, hash, created) SELECT ?, ?, ?, ?
       WHERE (SELECT COUNT(*) FROM signin_codes WHERE match = ?) < ?`
    ).bind(id, match, await sha256(`${id}:${code}`), now, match, MAX_CODES_PER_HOUR).run();
    if (!meta.changes) return;
    // To the address Devin saved, not the one that was typed.
    await env.EMAIL.send({
      to: job.email,
      from: FROM,
      replyTo: CONTACT,
      subject: `${code} is your Loud Hanger code`,
      text: `Your code is ${code}\n\nType it on the page where you asked for it to leave your review. It works for 10 minutes.\n\nDidn't ask for this? Ignore this email. Nobody can use the code without seeing it.\n\nDevin, Loud Hanger\nhttps://loudhanger.com`,
    });
  } catch (error) {
    // No table means no customer has an email saved yet.
    if (!/no such table/.test(error.message)) console.error("sign-in code:", error.code || "", error.message);
  }
}

function startCode(env, ctx, email, note) {
  const id = random();
  ctx.waitUntil(sendCode(env, id, matchKey(email)));
  return withCookie(codePage({ email, note }), cookie("lh_code", id, CODE_LIFE / 1000));
}

async function checkCode(request, env) {
  const wrong = () => codePage({ error: "That code didn’t work. Check it, or ask for a new one." });
  const id = readCookie(request, "lh_code");
  const code = String((await request.formData()).get("code") ?? "").replace(/\D/g, "");
  if (!id || code.length !== 6) return wrong();
  // Counting the try and reading the row in one step, so parallel guesses can't get extra tries.
  const row = await env.DB.prepare(
    "UPDATE signin_codes SET tries = tries + 1 WHERE id = ? AND tries < ? AND created > ? RETURNING match, hash"
  ).bind(id, MAX_TRIES, Date.now() - CODE_LIFE).first();
  if (!row || row.hash !== (await sha256(`${id}:${code}`))) return wrong();
  const { meta } = await env.DB.prepare("DELETE FROM signin_codes WHERE id = ?").bind(id).run();
  if (!meta.changes) return wrong();
  return withCookie(await finish(env, row.match), cookie("lh_code", "", 0));
}

// ---------- Google, Microsoft, Yahoo ----------

const backUrl = (request, id) => `${new URL(request.url).origin}/review/sign-in/${id}/back`;

async function leave(request, env, id) {
  const provider = PROVIDERS[id];
  const [state, nonce, verifier] = [random(), random(), random()];
  const url = new URL(provider.authorize);
  url.search = new URLSearchParams({
    client_id: env[`${id.toUpperCase()}_CLIENT_ID`],
    redirect_uri: backUrl(request, id),
    response_type: "code",
    scope: "openid email",
    state,
    nonce,
    code_challenge: await sha256(verifier),
    code_challenge_method: "S256",
    // Let people with several accounts pick the right one.
    ...(id !== "yahoo" && { prompt: "select_account" }),
  });
  return withCookie(go(url.href, 302), cookie("lh_signin", [id, state, nonce, verifier].join("."), CODE_LIFE / 1000));
}

function readToken(token) {
  const part = String(token).split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(part), (c) => c.charCodeAt(0))));
}

// The ID token comes straight from the provider over HTTPS, never through the browser,
// so its source is already certain (OpenID Connect Core 3.1.3.7). The contents still get checked.
async function askProvider(request, env, id, code, nonce, verifier) {
  const provider = PROVIDERS[id];
  const clientId = env[`${id.toUpperCase()}_CLIENT_ID`];
  const response = await fetch(provider.token, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: backUrl(request, id),
      client_id: clientId,
      client_secret: env[`${id.toUpperCase()}_CLIENT_SECRET`],
      code_verifier: verifier,
    }),
  });
  const answer = await response.json();
  if (!response.ok || !answer.id_token) throw new Error(`token: ${response.status} ${answer.error ?? ""}`);
  let claims = readToken(answer.id_token);
  if (claims.iss !== provider.issuer) throw new Error("wrong issuer");
  if (![claims.aud].flat().includes(clientId)) throw new Error("wrong audience");
  if (claims.nonce !== nonce) throw new Error("wrong nonce");
  if (!(claims.exp * 1000 > Date.now() - MINUTE)) throw new Error("expired");
  if (!claims.email && provider.userinfo) {
    const more = await fetch(provider.userinfo, { headers: { Authorization: `Bearer ${answer.access_token}` } });
    const info = more.ok ? await more.json() : {};
    if (info.sub === claims.sub) claims = { ...info, ...claims };
  }
  return claims;
}

async function comeBack(request, env, ctx, id) {
  const { name, trusted } = PROVIDERS[id];
  const query = new URL(request.url).searchParams;
  const [forId, state, nonce, verifier] = readCookie(request, "lh_signin").split(".");
  const done = (response) => withCookie(response, cookie("lh_signin", "", 0));
  if (forId !== id || !state || query.get("state") !== state) {
    return done(signInPage(env, "That sign-in took too long or was interrupted. Please try again."));
  }
  if (!query.get("code")) return done(signInPage(env, `${name} sign-in was cancelled. Try again, or get a code by email.`));
  let claims;
  try {
    claims = await askProvider(request, env, id, query.get("code"), nonce, verifier);
  } catch (error) {
    console.error(`${id} sign-in:`, error.message);
    return done(signInPage(env, `${name} sign-in didn’t work just now. Try again, or get a code by email.`, 502));
  }
  const email = cleanEmail(claims.email);
  if (!email) return done(signInPage(env, `${name} didn’t share an email address. You can get a code by email instead.`));
  if (!trusted({ ...claims, email })) {
    return done(startCode(env, ctx, email, `${name} can’t confirm that this address is yours, so there’s one more step.`));
  }
  return done(await finish(env, email));
}

// ---------- routing ----------

// Answers /review and /review/sign-in/...; returns null for everything else, including /review/<token>.
export async function signIn(request, env, ctx) {
  const path = new URL(request.url).pathname.replace(/(.)\/$/, "$1");
  const step = /^\/review(?:\/sign-in(?:\/(.+))?)?$/.exec(path);
  if (!step) return null;
  if (!env.DB) return page("Not ready", "<h1>Reviews aren’t open yet</h1>", 503);
  const post = request.method === "POST";
  if (!post && !["GET", "HEAD"].includes(request.method)) return new Response(null, { status: 405 });

  const [id, back, extra] = (step[1] ?? "").split("/");
  const isForm = id === "email" || id === "code";
  if (!id || (isForm && !post)) return signInPage(env);

  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  if (env.SIGNIN_LIMIT && !(await env.SIGNIN_LIMIT.limit({ key: ip })).success) {
    return signInPage(env, "That’s a lot of tries. Wait a minute, then try again.", 429);
  }
  try {
    if (isForm && !back) {
      if (!sameOrigin(request)) return signInPage(env, "That didn’t send. Please try again.", 403);
      if (id === "code") return await checkCode(request, env);
      const email = cleanEmail((await request.formData()).get("email"));
      return email ? startCode(env, ctx, email) : signInPage(env, "That email address doesn’t look right.");
    }
    if (Object.hasOwn(PROVIDERS, id) && ready(env, id) && !post && !extra) {
      if (!back) return await leave(request, env, id);
      if (back === "back") return await comeBack(request, env, ctx, id);
    }
    return signInPage(env, "That way of signing in isn’t available. Pick another.", 404);
  } catch (error) {
    if (/no such table/.test(error.message)) {
      return page("No job found", `<h1>I can’t find your job</h1><p>Write to <a href="mailto:${CONTACT}">${CONTACT}</a> and I’ll sort it out.</p>`, 404);
    }
    console.error("sign-in:", error.message);
    return signInPage(env, "Something broke on my end. Please try again in a minute.", 500);
  }
}
