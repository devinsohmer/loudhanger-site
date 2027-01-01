// One-time price codes typed into the request form.
//
// Nothing secret lives here. Codes come from the Worker secret ONE_TIME_CODES:
//   [{"code":"XXXX-XXXX-XXXX","label":"Website","price_cents":30000,"tax_cents":1980,"live":false}]
// Optional secret STRIPE_SECRET_KEY (Loud Hanger's own Stripe account only) adds a
// Pay button. A real charge needs both a live Stripe key and "live": true on the code.

const TABLE = `CREATE TABLE IF NOT EXISTS code_uses (
  code_hash TEXT PRIMARY KEY, attempt INTEGER NOT NULL, session_id TEXT, updated_at TEXT NOT NULL)`;
const WRONG = { ok: false, message: "That code didn't work. Your request still went through." };
const USED = { ok: false, message: "That code has already been used. Your request still went through." };

const clean = (s) => String(s ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const money = (cents) => `$${(cents / 100).toFixed(2)}`;
const isCents = (n) => Number.isSafeInteger(n) && n >= 0;

async function sha256(text) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Comparing hashes keeps response time from hinting at how much of a code was right.
async function findCode(env, typed) {
  const hash = await sha256(typed);
  let entries;
  try {
    entries = JSON.parse(env.ONE_TIME_CODES || "[]");
  } catch {
    // The parser's own message quotes the secret, so it must not reach the logs.
    throw new Error("ONE_TIME_CODES is not valid JSON");
  }
  for (const entry of entries) {
    const code = clean(entry.code);
    if (code.length >= 8 && (await sha256(code)) === hash) return { entry, hash };
  }
  return null;
}

async function stripe(key, path, body, idempotencyKey) {
  const headers = { Authorization: `Bearer ${key}` };
  if (idempotencyKey) headers["Idempotency-Key"] = idempotencyKey;
  const res = await fetch(`https://api.stripe.com/v1/${path}`, {
    method: body ? "POST" : "GET",
    headers,
    body: body && new URLSearchParams(body),
  });
  if (!res.ok) throw new Error(`Stripe answered ${res.status}`);
  return res.json();
}

// One code has one payment page at a time, and Stripe lets a page be paid once.
// A new page is made only after the last one expired unpaid.
async function paymentPage(env, hash, entry) {
  const key = env.STRIPE_SECRET_KEY;
  await env.DB.prepare(TABLE).run();
  // Practice and live runs are counted apart, so a practice run can't use up the real code.
  const id = `${entry.live ? "live" : "practice"}:${hash}`;
  const now = () => new Date().toISOString();
  await env.DB.prepare("INSERT OR IGNORE INTO code_uses VALUES (?, 1, NULL, ?)").bind(id, now()).run();
  let row = await env.DB.prepare("SELECT attempt, session_id FROM code_uses WHERE code_hash = ?").bind(id).first();

  if (row.session_id) {
    const old = await stripe(key, `checkout/sessions/${row.session_id}`);
    if (old.status === "open") return { url: old.url };
    if (old.status !== "expired") return { used: true };
    await env.DB.prepare("UPDATE code_uses SET attempt = attempt + 1, session_id = NULL, updated_at = ? WHERE code_hash = ? AND attempt = ?")
      .bind(now(), id, row.attempt).run();
    row = await env.DB.prepare("SELECT attempt FROM code_uses WHERE code_hash = ?").bind(id).first();
  }

  const body = {
    mode: "payment",
    success_url: "https://loudhanger.com/?paid=1",
    cancel_url: "https://loudhanger.com/",
    "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": "usd",
    "line_items[0][price_data][unit_amount]": String(entry.price_cents),
    "line_items[0][price_data][product_data][name]": entry.label,
  };
  if (entry.tax_cents) {
    body["line_items[1][quantity]"] = "1";
    body["line_items[1][price_data][currency]"] = "usd";
    body["line_items[1][price_data][unit_amount]"] = String(entry.tax_cents);
    body["line_items[1][price_data][product_data][name]"] = "Texas sales tax";
  }
  // Two sends at the same moment share this key, so Stripe returns one page for both.
  const page = await stripe(key, "checkout/sessions", body, `lh-${id}-${row.attempt}`);
  await env.DB.prepare("UPDATE code_uses SET session_id = ?, updated_at = ? WHERE code_hash = ? AND attempt = ?")
    .bind(page.id, now(), id, row.attempt).run();
  return { url: page.url };
}

// Returns null for an empty box, {ok: false, message}, or
// {ok: true, label, price, tax, total, practice, payUrl, message}. Never throws.
export async function checkCode(env, code) {
  try {
    const typed = clean(code);
    if (!typed) return null;
    if (typed.length > 64) return WRONG;
    const found = await findCode(env, typed);
    if (!found) return WRONG;
    const { entry, hash } = found;
    if (!isCents(entry.price_cents) || !entry.price_cents || !isCents(entry.tax_cents) || !entry.label) {
      throw new Error("code entry is incomplete");
    }

    const live = entry.live === true;
    const key = env.STRIPE_SECRET_KEY || "";
    const keyIsLive = /^(sk|rk)_live_/.test(key);
    const keyIsTest = /^(sk|rk)_test_/.test(key);
    const result = {
      ok: true,
      label: entry.label,
      price: money(entry.price_cents),
      tax: money(entry.tax_cents),
      total: money(entry.price_cents + entry.tax_cents),
      practice: !live,
      payUrl: null,
      message: live
        ? "Your code worked. Devin will send you the payment link."
        : "Your code worked. This is a practice order, so nothing is charged.",
    };
    // The key must match the code's mode, so practice can never reach a real card.
    if (env.DB && (live ? keyIsLive : keyIsTest)) {
      const page = await paymentPage(env, hash, { ...entry, live });
      if (page.used) return USED;
      result.payUrl = page.url;
      if (live) result.message = "Your code worked. You can pay now.";
    }
    return result;
  } catch (e) {
    console.error("code check failed:", e.message);
    return { ok: false, message: "We couldn't check your code just now. Your request still went through, and Devin will sort out the code with you." };
  }
}
