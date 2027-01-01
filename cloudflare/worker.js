// Cloudflare's file hosting ignores Range requests, which Safari needs to play
// video. This answers them for /social/*.mp4 and gives missing pages the empty-hanger 404.
// /api/start takes the answers from the form at /start/ (see start.js).
// signin.js answers /review and /review/sign-in/. reviews.js answers /review/<token>, /desk and /api/reviews.

import { reviews } from "./reviews.js";
import { signIn } from "./signin.js";
import { takeForm } from "./start.js";

const NOT_FOUND = `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Page not found</title><style>
@font-face{font-family:Bagel;src:url(/assets/fonts/bagel.woff2) format("woff2");font-display:swap}
@font-face{font-family:Hanken;src:url(/assets/fonts/hanken.woff2) format("woff2");font-weight:100 900;font-display:swap}
*{box-sizing:border-box}body{margin:0;min-height:100vh;min-height:100svh;background:#43144a url(/assets/end/wall-plum.webp) 0 0/420px;color:#fff;font-family:Hanken,sans-serif;text-align:center;overflow-x:hidden}
.rod{height:clamp(300px,52vh,480px);background:url(/assets/end/bare.webp) center 0/auto 100% repeat-x}
h1{font:400 clamp(40px,9vw,76px)/1.05 Bagel,sans-serif;color:#ffc21a;margin:0 16px 26px}p{margin:0 16px 48px}
a{position:relative;display:inline-flex;align-items:center;min-height:56px;padding:12px 28px;border-radius:999px;background:#ffc21a;color:#230727;font-weight:800;font-size:18px;text-decoration:none}a::after{content:"";position:absolute;inset:4px;border:1.5px dashed;border-radius:inherit;opacity:.5}a:focus-visible{outline:3px solid #fff;outline-offset:4px}
</style><body><div class="rod" aria-hidden="true"></div><h1>Page not found</h1><p><a href="/">Go to the Loud Hanger home page</a></p></body></html>`;

// Returns [start, end], null to ignore the header, or false if out of bounds.
export function parseRange(header, size) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!m || (!m[1] && !m[2])) return null;
  if (!m[1]) {
    const length = Number(m[2]);
    return length > 0 && size > 0 ? [Math.max(0, size - length), size - 1] : false;
  }
  const start = Number(m[1]);
  const end = m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  if (m[2] && Number(m[2]) < start) return null;
  return start < size ? [start, end] : false;
}

export default {
  async fetch(request, env, ctx) {
    const answer = (await takeForm(request, env)) ?? (await signIn(request, env, ctx)) ?? (await reviews(request, env));
    if (answer) return answer;

    const range = request.method === "GET" && request.headers.get("Range");
    const assetHeaders = new Headers(request.headers);
    assetHeaders.delete("Range");
    const asset = await env.ASSETS.fetch(new Request(request, { headers: assetHeaders }));

    if (asset.status === 404) {
      return new Response(request.method === "HEAD" ? null : NOT_FOUND, {
        status: 404,
        headers: { "Content-Type": "text/html; charset=utf-8" },
      });
    }
    if (!new URL(request.url).pathname.endsWith(".mp4")) return asset;

    const headers = new Headers(asset.headers);
    headers.set("Accept-Ranges", "bytes");
    const ifRange = request.headers.get("If-Range");
    if (asset.status !== 200 || !range || (ifRange && ifRange !== asset.headers.get("ETag"))) {
      return new Response(asset.body, { status: asset.status, headers });
    }

    const file = await asset.arrayBuffer();
    const parsed = parseRange(range, file.byteLength);
    if (parsed === null) return new Response(file, { status: 200, headers });
    headers.delete("Content-Length");
    if (parsed === false) {
      headers.set("Content-Range", `bytes */${file.byteLength}`);
      return new Response(null, { status: 416, headers });
    }
    const [start, end] = parsed;
    headers.set("Content-Range", `bytes ${start}-${end}/${file.byteLength}`);
    return new Response(file.slice(start, end + 1), { status: 206, headers });
  },
};
