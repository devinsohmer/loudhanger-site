// Cloudflare's file hosting ignores Range requests, which Safari needs to play
// video. This answers them for /social/*.mp4 and gives missing pages a plain 404.

const NOT_FOUND = `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Page not found</title><body style="font-family:sans-serif;text-align:center;padding:20vh 1rem"><h1>Page not found</h1><p><a href="/">Go to the Loud Hanger home page</a></p></body></html>`;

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
