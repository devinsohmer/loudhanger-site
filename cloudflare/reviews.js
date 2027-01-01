// Reviews from confirmed customers.
//   /review/<token>  the form, reachable with a link Devin made for that customer, or by signing in (signin.js)
//   /desk            Devin's page: make links, approve or hide reviews (secret DESK_PASSWORD)
//   /api/reviews     approved reviews only, read by the home page

import { notify } from "./notify.js";
import { makeTables, saveEmail } from "./signin.js";

const MAX = { customer: 80, project: 80, body: 1200, name: 60, brand: 80, url: 200, note: 1200 };
const RELATIONS = {
  customer: "Confirmed customer",
  family: "Confirmed customer · Devin’s family",
  family_free: "Free build for Devin’s family",
  test: "Free test build",
};
const MIN_PASSWORD = 16;

// One row per customer link. Customer details live here, never in GitHub.
// relation and permission decide what the public sees; customer and note are for Devin only.
const TABLE = `CREATE TABLE IF NOT EXISTS reviews (
  id INTEGER PRIMARY KEY,
  token TEXT NOT NULL UNIQUE,
  customer TEXT NOT NULL,
  project TEXT NOT NULL DEFAULT '',
  relation TEXT NOT NULL DEFAULT 'customer' CHECK (relation IN ('customer','family','family_free','test')),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','pending','approved','hidden')),
  stars INTEGER,
  body TEXT,
  name TEXT,
  brand TEXT,
  url TEXT,
  permission TEXT CHECK (permission IN ('full','first','private')),
  note TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  submitted_at TEXT,
  approved_at TEXT
)`;

export const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const field = (form, key) =>
  String(form.get(key) ?? "").replace(/\r\n/g, "\n").trim().slice(0, MAX[key]);

// Empty string for no link, null for one that isn't a normal web address.
export function cleanUrl(raw) {
  if (!raw) return "";
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(raw) ? raw : `https://${raw}`);
    const ok = /^https?:$/.test(url.protocol) && url.hostname.includes(".") && !url.username;
    return ok ? url.href : null;
  } catch {
    return null;
  }
}

// What the public may see, cut down to what the customer agreed to.
export function publicReview(row) {
  const full = row.permission === "full";
  return {
    stars: row.stars,
    body: row.body,
    name: full ? row.name : row.name.split(/\s+/)[0],
    brand: full ? row.brand || "" : "",
    url: full ? row.url || "" : "",
    project: full ? row.project : "",
    label: RELATIONS[row.relation],
  };
}

const CSS = `
@font-face{font-family:Bagel;src:url(/assets/fonts/bagel.woff2) format("woff2");font-display:swap}
@font-face{font-family:Hanken;src:url(/assets/fonts/hanken.woff2) format("woff2");font-weight:100 900;font-display:swap}
*{box-sizing:border-box}
body{margin:0;min-height:100vh;font:17px/1.55 Hanken,system-ui,sans-serif;color:#230727;background:#8fd6ff url(/assets/end/wall-sky.webp) 0 0/420px;-webkit-font-smoothing:antialiased}
.bar{background:#ffc21a url(/assets/bill/canvas.webp) 0 0/84px;background-blend-mode:multiply;box-shadow:0 5px 9px rgba(70,20,0,.26)}
.bar a{display:inline-flex;align-items:center;min-height:60px;font:400 22px/1 Bagel,sans-serif;color:#3a0f3f;text-decoration:none}
.wrap{width:min(680px,100% - 32px);margin-inline:auto}
main{padding:36px 0 64px}
h1,h2{font-family:Bagel,sans-serif;font-weight:400;line-height:1.06;color:#3a0f3f;margin:0 0 12px;text-wrap:balance}
h1{font-size:clamp(36px,8vw,54px)}h2{font-size:28px}
p{margin:0 0 14px}
.sheet{background:url(/assets/rail/paper.webp) 0 0/320px,#fffaf0;padding:28px 24px;margin:24px 0 0;box-shadow:0 1px 1px rgba(20,40,80,.3),7px 11px 14px rgba(20,50,90,.34)}
label,legend{display:block;font-weight:800;margin:0 0 6px;padding:0}
.hint{display:block;font-weight:500;font-size:15.5px;color:#5c4560}
.f{margin:0 0 24px}fieldset{border:0;padding:0;min-width:0}
input[type=text],input[type=email],textarea,select{width:100%;min-height:50px;padding:12px 14px;border:2px solid #3a0f3f;border-radius:12px;background:#fff;color:#230727;font:500 17px/1.45 Hanken,sans-serif}
textarea{min-height:150px;resize:vertical}
.pick{display:flex;gap:12px;align-items:flex-start;min-height:44px;padding:9px 0;font-weight:600}
.pick input{width:22px;height:22px;margin:2px 0 0;flex:none;accent-color:#3a0f3f}
.stars{display:flex;flex-direction:row-reverse;justify-content:flex-end}
.stars input{position:absolute;opacity:0;width:1px;height:1px}
.stars label{margin:0;padding:0 5px 0 0;font-size:46px;line-height:1.1;color:#cbb9a2;cursor:pointer}
.stars input:checked~label,.stars label:hover,.stars label:hover~label{color:#d5281a}
.stars input:focus-visible+label{outline:3px solid #3a0f3f;border-radius:8px}
.btn{position:relative;min-height:52px;padding:12px 26px;border-radius:999px;border:2px solid #3a0f3f;background:#3a0f3f;color:#fff;font:800 17px/1.3 Hanken,sans-serif;cursor:pointer}
.btn::after{content:"";position:absolute;inset:3px;border:1.5px dashed;border-radius:inherit;opacity:.5;pointer-events:none}
.btn.line{background:transparent;color:#3a0f3f}
.acts{display:flex;flex-wrap:wrap;gap:10px;margin-top:18px}.acts form{margin:0}
.err{background:#3a0f3f;color:#fff;padding:14px 18px;font-weight:700;margin:20px 0 0}
.q{white-space:pre-line;overflow-wrap:anywhere;font-size:18px}.meta{font-size:15.5px;color:#5c4560;overflow-wrap:anywhere}
.tagline{font-weight:800;color:#b51c0c}
a{color:inherit}:focus-visible{outline:3px solid #d5281a;outline-offset:3px}`;

export function page(title, body, status = 200, extra = {}) {
  return new Response(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${esc(title)} · Loud Hanger</title><style>${CSS}</style></head><body><div class="bar"><div class="wrap"><a href="/">Loud Hanger</a></div></div><main class="wrap">${body}</main></body></html>`,
    {
      status,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        // The link in the address bar is the customer's key, so don't pass it on.
        "Referrer-Policy": "same-origin",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy":
          "default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'none'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
        ...extra,
      },
    }
  );
}

export const sameOrigin = (request) => request.headers.get("Origin") === new URL(request.url).origin;
const back = (path) => new Response(null, { status: 303, headers: { Location: path, "Cache-Control": "no-store" } });

// ---------- the customer's form ----------

function formPage(row, values = row, error = "") {
  const on = (key, value) => (String(values[key] ?? "") === String(value) ? " checked" : "");
  const star = (n) =>
    `<input type="radio" name="stars" id="s${n}" value="${n}" required${on("stars", n)}><label for="s${n}" aria-label="${n} star${n > 1 ? "s" : ""}">★</label>`;
  const permit = (value, text) =>
    `<label class="pick"><input type="radio" name="permission" value="${value}" required${on("permission", value)}><span>${text}</span></label>`;
  const disclosure = row.relation === "customer" ? "" :
    `<p>If it goes on the site, it will be labeled “${esc(RELATIONS[row.relation])}” so readers know.</p>`;
  return page("Leave a review", `<h1>How did it go?</h1>
<p>This link is just for you, about ${row.project ? `the job I did: <strong>${esc(row.project)}</strong>` : "the job I did for you"}. Be honest, good or bad. It takes about 2 minutes.</p>${disclosure}
${error ? `<p class="err" role="alert">${esc(error)}</p>` : ""}
<form class="sheet" method="post">
<fieldset class="f"><legend>Your rating</legend><div class="stars">${[5, 4, 3, 2, 1].map(star).join("")}</div></fieldset>
<div class="f"><label for="body">Your review <span class="hint">What did I build, and how was it to work together?</span></label><textarea id="body" name="body" required minlength="10" maxlength="${MAX.body}">${esc(values.body)}</textarea></div>
<div class="f"><label for="name">Your name <span class="hint">As you’d like it shown. A pen name is fine.</span></label><input type="text" id="name" name="name" required maxlength="${MAX.name}" autocomplete="name" value="${esc(values.name)}"></div>
<div class="f"><label for="brand">Your business or brand <span class="hint">Optional</span></label><input type="text" id="brand" name="brand" maxlength="${MAX.brand}" value="${esc(values.brand)}"></div>
<div class="f"><label for="url">Your website <span class="hint">Optional</span></label><input type="text" id="url" name="url" inputmode="url" autocapitalize="none" maxlength="${MAX.url}" value="${esc(values.url)}"></div>
<fieldset class="f"><legend>Can I show this on loudhanger.com?</legend>
${permit("full", "Yes, with my name, business and link")}
${permit("first", "Yes, but only my first name")}
${permit("private", "No, keep it between us")}</fieldset>
<div class="f"><label for="note">Anything I should do better? <span class="hint">Optional. Only Devin sees this.</span></label><textarea id="note" name="note" maxlength="${MAX.note}" style="min-height:96px">${esc(values.note)}</textarea></div>
<button class="btn">Send my review</button></form>`, error ? 400 : 200);
}

async function review(request, env, token) {
  const row = /^[a-f0-9]{32}$/.test(token) &&
    (await env.DB.prepare("SELECT * FROM reviews WHERE token = ?").bind(token).first());
  if (!row || (row.status === "hidden" && !row.submitted_at)) {
    return page("Link not working", `<h1>This link isn’t working</h1><p>Reviews here come from confirmed customers, and each one gets a personal link. If you’re a customer, <a href="/review">sign in with your email</a> instead, or write to <a href="mailto:loudhanger@gmail.com">loudhanger@gmail.com</a>.</p>`, 404);
  }
  const thanks = () => page("Thank you", `<h1>Thank you!</h1><p>Your review reached me. ${row.status === "open" ? "If you said it can be public, I’ll read it before it goes on the site." : ""}</p><p>Need to change something? Email <a href="mailto:loudhanger@gmail.com">loudhanger@gmail.com</a>.</p>`);
  if (row.status !== "open") return thanks();
  if (request.method !== "POST") return formPage(row);
  if (!sameOrigin(request)) return page("Not sent", "<h1>That didn’t send</h1><p>Please open your link again and retry.</p>", 403);

  const form = await request.formData();
  const v = Object.fromEntries(["body", "name", "brand", "url", "note"].map((k) => [k, field(form, k)]));
  v.stars = Number(form.get("stars"));
  v.permission = String(form.get("permission") ?? "");
  const url = cleanUrl(v.url);
  const error =
    ![1, 2, 3, 4, 5].includes(v.stars) ? "Please pick a star rating."
    : v.body.length < 10 ? "Please write a sentence or two for your review."
    : !v.name ? "Please add a name."
    : url === null ? "That website address doesn’t look right. Fix it or leave it blank."
    : !["full", "first", "private"].includes(v.permission) ? "Please choose whether I can show your review."
    : "";
  if (error) return formPage(row, v, error);

  // "status = 'open'" makes the link work once, even if the button is tapped twice.
  const { meta } = await env.DB.prepare(
    `UPDATE reviews SET stars=?, body=?, name=?, brand=?, url=?, permission=?, note=?, status='pending',
     submitted_at=datetime('now') WHERE id=? AND status='open'`
  ).bind(v.stars, v.body, v.name, v.brand, url, v.permission, v.note, row.id).run();
  if (meta.changes) {
    const desk = `${new URL(request.url).origin}/desk`;
    await notify(env, `New review: ${row.customer}`, `${row.customer} left ${v.stars} out of 5 stars.\n\nRead it and decide if it goes on the site:\n${desk}`);
  }
  return thanks();
}

// ---------- Devin's desk ----------

async function allowed(request, env) {
  const [scheme, encoded] = (request.headers.get("Authorization") ?? "").split(" ");
  if (scheme !== "Basic" || !encoded) return false;
  let given;
  try {
    given = new TextDecoder().decode(Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0)));
  } catch {
    return false;
  }
  const hash = (s) => crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  const [a, b] = await Promise.all([hash(given.slice(given.indexOf(":") + 1)), hash(env.DESK_PASSWORD)]);
  return crypto.subtle.timingSafeEqual(a, b);
}

function deskRow(row, origin) {
  const button = (action, text, line) =>
    `<form method="post"><input type="hidden" name="id" value="${row.id}"><button class="btn${line ? " line" : ""}" name="action" value="${action}">${text}</button></form>`;
  const head = `<h2>${esc(row.customer)}</h2><p class="meta">${esc([row.project, RELATIONS[row.relation]].filter(Boolean).join(" · "))}</p>`;
  if (!row.submitted_at || row.status === "open") {
    const link = `${origin}/review/${row.token}`;
    return row.status === "hidden"
      ? `<div class="sheet">${head}<p>Link turned off.</p><div class="acts">${button("reopen", "Turn link back on", true)}</div></div>`
      : `<div class="sheet">${head}<label for="l${row.id}">Their link <span class="hint">Send this only to them. It works once.</span></label><input type="text" id="l${row.id}" readonly value="${esc(link)}">
<form method="post" style="margin-top:18px"><input type="hidden" name="id" value="${row.id}"><label for="e${row.id}">Their email <span class="hint">Lets them sign in at ${esc(origin.replace(/^https?:\/\//, ""))}/review without the link.</span></label><input type="email" id="e${row.id}" name="email" maxlength="200" value="${esc(row.email)}"><div class="acts"><button class="btn line" name="action" value="email">Save email</button></div></form><div class="acts">${button("hide", "Turn link off", true)}</div></div>`;
  }
  const isPrivate = row.permission === "private";
  const shown = publicReview(row);
  return `<div class="sheet">${head}<p class="tagline">${"★".repeat(row.stars)}${"☆".repeat(5 - row.stars)}</p><p class="q">${esc(row.body)}</p>
<p class="meta">${isPrivate ? "They asked to keep this private, so it can’t go on the site." : `Will show as: ${esc([shown.name, shown.brand, shown.url].filter(Boolean).join(" · "))}`}</p>
${row.note ? `<p><strong>Just for you:</strong> <span class="q">${esc(row.note)}</span></p>` : ""}
<div class="acts">${isPrivate || row.status === "approved" ? "" : button("approve", "Show on the site")}${row.status === "hidden" ? "" : button("hide", row.status === "approved" ? "Take off the site" : "Keep off the site", true)}${button("reopen", "Let them edit it", true)}</div></div>`;
}

async function desk(request, env) {
  if ((env.DESK_PASSWORD ?? "").length < MIN_PASSWORD) {
    return page("Desk", `<h1>The desk isn’t set up yet</h1><p>It needs a password of at least ${MIN_PASSWORD} characters.</p>`, 503);
  }
  if (!(await allowed(request, env))) {
    return page("Desk", "<h1>Devin only</h1><p>Reload the page to enter the password.</p>", 401, {
      "WWW-Authenticate": 'Basic realm="Loud Hanger desk", charset="UTF-8"',
    });
  }

  // The automatic publish doesn't run database scripts, so the desk makes its own table.
  await env.DB.prepare(TABLE).run();
  await makeTables(env);

  if (request.method === "POST") {
    if (!sameOrigin(request)) return page("Desk", "<h1>That didn’t go through</h1><p>Open the desk again and retry.</p>", 403);
    const form = await request.formData();
    const action = form.get("action");
    const id = Number(form.get("id"));
    if (action === "new") {
      const relation = String(form.get("relation"));
      const customer = field(form, "customer");
      if (customer && RELATIONS[relation] && form.get("confirmed")) {
        const token = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("");
        const { meta } = await env.DB.prepare("INSERT INTO reviews (token, customer, project, relation) VALUES (?, ?, ?, ?)")
          .bind(token, customer, field(form, "project"), relation).run();
        await saveEmail(env, meta.last_row_id, form.get("email"));
      }
    } else if (action === "email") {
      await saveEmail(env, id, form.get("email"));
    } else if (action === "approve") {
      await env.DB.prepare("UPDATE reviews SET status='approved', approved_at=datetime('now') WHERE id=? AND status IN ('pending','hidden') AND permission IN ('full','first')").bind(id).run();
    } else if (action === "hide") {
      await env.DB.prepare("UPDATE reviews SET status='hidden' WHERE id=?").bind(id).run();
    } else if (action === "reopen") {
      await env.DB.prepare("UPDATE reviews SET status='open' WHERE id=?").bind(id).run();
    }
    return back("/desk");
  }

  const { results } = await env.DB.prepare("SELECT r.*, e.email FROM reviews r LEFT JOIN job_emails e ON e.review_id = r.id ORDER BY r.id DESC LIMIT 200").all();
  const origin = new URL(request.url).origin;
  const group = (title, status) => {
    const rows = results.filter((r) => r.status === status);
    return rows.length ? `<h2 style="margin-top:40px">${title}</h2>${rows.map((r) => deskRow(r, origin)).join("")}` : "";
  };
  return page("Desk", `<h1>Review desk</h1>
${group("Waiting for your yes", "pending")}
<form class="sheet" method="post"><h2>New customer link</h2>
<div class="f"><label for="customer">Customer <span class="hint">Only you see this.</span></label><input type="text" id="customer" name="customer" required maxlength="${MAX.customer}"></div>
<div class="f"><label for="email">Their email <span class="hint">Optional. Lets them sign in to leave the review, without the link.</span></label><input type="email" id="email" name="email" maxlength="200"></div>
<div class="f"><label for="project">What you built <span class="hint">Shown with the review, like “Author website”.</span></label><input type="text" id="project" name="project" maxlength="${MAX.project}"></div>
<div class="f"><label for="relation">Who are they?</label><select id="relation" name="relation"><option value="customer">Paying customer</option><option value="family">Paying customer, and family</option><option value="family_free">Family, and the job was free</option><option value="test">Free test build</option></select></div>
<label class="pick f"><input type="checkbox" name="confirmed" value="1" required><span>I really did this job for them. They are not a Fiverr buyer.</span></label>
<button class="btn" name="action" value="new">Make their link</button></form>
${group("Sent, no review yet", "open")}${group("On the site", "approved")}${group("Off the site", "hidden")}
<p style="margin-top:36px">Don’t keep an honest review off the site just because it’s negative. Showing only the good ones can count as misleading.</p>`);
}

// ---------- routing ----------

async function list(env) {
  const { results } = await env.DB.prepare(
    "SELECT * FROM reviews WHERE status='approved' AND permission IN ('full','first') ORDER BY approved_at DESC LIMIT 12"
  ).all();
  return Response.json(results.map(publicReview), { headers: { "Cache-Control": "public, max-age=60" } });
}

// Answers review pages; returns null for everything else.
export async function reviews(request, env) {
  const path = new URL(request.url).pathname.replace(/(.)\/$/, "$1");
  const token = /^\/review(?:\/([^/]*))?$/.exec(path);
  if (!token && path !== "/desk" && path !== "/api/reviews") return null;
  if (!["GET", "HEAD", "POST"].includes(request.method)) return new Response(null, { status: 405 });
  try {
    if (path === "/api/reviews") return env.DB ? await list(env) : Response.json([]);
    if (!env.DB) return page("Not ready", "<h1>Reviews aren’t open yet</h1>", 503);
    return path === "/desk" ? await desk(request, env) : await review(request, env, token[1] ?? "");
  } catch (error) {
    // No table means the desk was never opened, so there are no reviews yet.
    if (path === "/api/reviews" && /no such table/.test(error.message)) return Response.json([]);
    console.error("reviews:", error.message);
    if (path === "/api/reviews") return Response.json([], { status: 500 });
    return page("Something broke", "<h1>Something broke on my end</h1><p>Please go back and try again in a minute.</p>", 500);
  }
}
