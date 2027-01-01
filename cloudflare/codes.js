// One-time free codes typed into the request form. Each one makes one order $0.
//
// Nothing secret lives here. Codes come from the Worker secret ONE_TIME_CODES:
//   [{"code":"XXXX-XXXX-XXXX","label":"Website"}]

const TABLE = "CREATE TABLE IF NOT EXISTS code_uses (code_hash TEXT PRIMARY KEY, used_at TEXT NOT NULL)";
const WRONG = { ok: false, message: "That code didn't work. Your request still went through." };
const USED = { ok: false, message: "That code has already been used. Your request still went through." };

const clean = (s) => String(s ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");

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

// Call once per sent form, after the answers are saved: a code that works is used up.
// Returns null for an empty box, {ok: false, message}, or
// {ok: true, label, price, tax, total, practice, payUrl, message}. Never throws.
export async function checkCode(env, code) {
  try {
    const typed = clean(code);
    if (!typed) return null;
    if (typed.length > 64) return WRONG;
    const found = await findCode(env, typed);
    if (!found) return WRONG;

    await env.DB.prepare(TABLE).run();
    // The primary key lets only one send win, even if two arrive at once.
    const use = await env.DB.prepare("INSERT OR IGNORE INTO code_uses VALUES (?, ?)")
      .bind(found.hash, new Date().toISOString()).run();
    if (use.meta.changes !== 1) return USED;

    return {
      ok: true,
      label: found.entry.label || "Website",
      price: "$0.00",
      tax: "$0.00",
      total: "$0.00",
      practice: false,
      payUrl: null,
      message: "Your code worked. This order is free, so there's nothing to pay.",
    };
  } catch (e) {
    console.error("code check failed:", e.message);
    return { ok: false, message: "We couldn't check your code just now. Your request still went through, and Devin will sort out the code with you." };
  }
}
