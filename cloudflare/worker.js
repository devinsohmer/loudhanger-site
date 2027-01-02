// Cloudflare's file hosting ignores Range requests, which Safari needs to play
// video. This answers them for /social/*.mp4 and gives missing pages the empty-hanger 404.
// /api/start takes the answers from the form at /start/ (see start.js).
// reviews.js answers /review/, /desk and /api/reviews.

import { reviews } from "./reviews.js";
import { takeForm } from "./start.js";

const NOT_FOUND = `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Page not found</title><link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='14' fill='%23ffc21a'/%3E%3Cpath d='M26 18a6 6 0 1 1 8 6c-2 1-2 2-2 5L10 44c-3 2-2 5 1 5h42c3 0 4-3 1-5L32 29' fill='none' stroke='%233a0f3f' stroke-width='6' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E"><style>
@font-face{font-family:Bagel;src:url(/assets/fonts/bagel.woff2) format("woff2");font-display:swap}
@font-face{font-family:Hanken;src:url(/assets/fonts/hanken.woff2) format("woff2");font-weight:100 900;font-display:swap}
*{box-sizing:border-box}body{margin:0;min-height:100vh;min-height:100svh;background:#43144a url(/assets/end/wall-plum.webp) 0 0/420px;color:#fff;font-family:Hanken,sans-serif;text-align:center;overflow-x:hidden}
.rod{height:clamp(300px,52vh,480px);background:url(/assets/end/bare.webp) center 0/auto 100% no-repeat,url(data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAKkCAYAAADBW1X9AAABQklEQVR42u2UPU7DQBCF37zBiRKCqKmIRIeUK8AFuByH4AjUiFtQoyAaMBGQ4N9ZGsAy8n8iTOHmae2Z/fx2xzO4OBmBAPLCgnfbiO2YN8gg/0YcDbi7vpzz8GB8w3jzNOcICaiMQeci0ERBKsCxZ6AIQBH5Agi/V6CAcARXrxvwxV+Dvh+CSSJg4hJw/RaAy3sffFj6oP8cgHEIMPgIwCiOQMusCUATgkIPjJMQ9JTgbAbw7PwUXCyOwen+BHTmQPWmoNkYjOLJlXqrx1s92nuPCDHQ/UwGadjTYi57TH9Hreg6pZLnuhZKd1fzVij29N2tpaNxK0NZTx3KykvU/IplgQylBWSt31adV2qS9cab/hvVVUjL2jQt2Jbmy51WUqwy2grfilyaXDyMmqX0Kum28+AvTqTdHGh9tK8TDTJIJp9J6nXyPxfKSgAAAABJRU5ErkJggg==) 0 0/1px 100% repeat-x}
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
  async fetch(request, env) {
    const answer = (await takeForm(request, env)) ?? (await reviews(request, env));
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
