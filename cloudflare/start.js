// POST /api/start: takes the /start/ form, saves it, then emails Devin.

import { check, choiceOf, summary } from '../start/questions.js';
import { checkCode, peekCode } from './codes.js';
import { notify } from './notify.js';

const MAX_BYTES = 64 * 1024;
const TABLE = `CREATE TABLE IF NOT EXISTS intakes (
  id INTEGER PRIMARY KEY, created TEXT NOT NULL, choice TEXT NOT NULL,
  name TEXT NOT NULL, email TEXT NOT NULL, answers TEXT NOT NULL,
  send_id TEXT UNIQUE, code TEXT, notified INTEGER NOT NULL DEFAULT 0)`;

const reply = (status, body) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

async function save(env, choice, clean, sendId) {
  const insert = () => env.DB.prepare('INSERT INTO intakes (created, choice, name, email, answers, send_id) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(new Date().toISOString(), choice.id, clean.name, clean.email, JSON.stringify(clean), sendId).run();
  try {
    let r;
    try {
      r = await insert();
    } catch (e) {
      // First answer ever: the table isn't there yet.
      if (!/no such table/i.test(e.message)) throw e;
      await env.DB.prepare(TABLE).run();
      r = await insert();
    }
    return { id: r.meta.last_row_id };
  } catch (e) {
    // The same form sent twice, for example after a dropped connection. Answer as before,
    // or finish redeeming/notifying if the first attempt stopped right after inserting.
    if (/UNIQUE/i.test(e.message)) {
      const before = await env.DB.prepare('SELECT id, notified, code FROM intakes WHERE send_id = ?').bind(sendId).first().catch(() => null);
      if (before && (before.notified || before.code)) {
        return { before: { ok: true, notified: !!before.notified, code: before.code ? JSON.parse(before.code) : null } };
      }
      if (before) return { id: before.id };
    }
    console.error('Saving a form answer failed:', e.message);
    return {};
  }
}

export async function takeForm(request, env) {
  const url = new URL(request.url);
  if (url.pathname !== '/api/start') return null;
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405, headers: { Allow: 'POST' } });
  if (request.headers.get('Origin') !== url.origin) return reply(403, { ok: false });

  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  if (env.START_LIMIT && !(await env.START_LIMIT.limit({ key: ip })).success) return reply(429, { ok: false });

  if (Number(request.headers.get('Content-Length')) > MAX_BYTES) return reply(413, { ok: false });
  const raw = await request.text();
  if (raw.length > MAX_BYTES) return reply(413, { ok: false });
  let data;
  try { data = JSON.parse(raw); } catch { return reply(400, { ok: false }); }

  const choice = choiceOf(data?.choice);
  if (!choice || !data.answers || typeof data.answers !== 'object') return reply(400, { ok: false });
  // A hidden box people never see. Only bots fill it in, so pretend it worked.
  if (data.website_url) return reply(200, { ok: true, notified: true });

  const { clean, errors } = check(choice, data.answers);
  if (Object.keys(errors).length) return reply(422, { ok: false, errors });

  // The typed code itself is never saved or emailed, only how it turned out.
  const typed = clean.code;
  delete clean.code;
  if (typed) {
    const peek = await peekCode(env, typed);
    if (peek && (peek.invalid || peek.used)) return reply(422, { ok: false, errors: { code: peek.message } });
  }
  const sendId = /^[\w-]{16,64}$/.test(data.sendId) ? data.sendId : null;
  const { id, before } = await save(env, choice, clean, sendId);
  if (before) return reply(200, before);
  // Only after the answers are safe, and once per form: a good code is used up by this call.
  const code = typed ? await checkCode(env, typed) : null;
  const codeLine = code && (code.ok ? `Code worked: ${code.label}, total ${code.total}` : `Code: ${code.message}`);

  const text = [
    summary(choice, clean), codeLine, '---',
    `From the form at ${url.origin}/start/. ${id ? `Saved as answer #${id}.` : 'This one was NOT saved, so keep this email.'} Reply to this email to answer them.`,
  ].filter(Boolean).join('\n\n');
  const notified = await notify(env, `New form: ${choice.label} (${clean.name})`, text, clean.email);
  if (!id && !notified) return reply(502, { ok: false });
  if (id) {
    await env.DB.prepare('UPDATE intakes SET notified = ?, code = ? WHERE id = ?')
      .bind(notified ? 1 : 0, code && JSON.stringify(code), id).run().catch((e) => console.error('Updating a form answer failed:', e.message));
  }
  return reply(200, { ok: true, notified, code });
}
