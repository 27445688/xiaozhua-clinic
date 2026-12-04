const UPSTREAM_ORIGIN = "https://27445688.github.io";
const UPSTREAM_BASE = "/xiaozhua-clinic";

export default {
  async fetch(request) {
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method Not Allowed", {
        status: 405,
        headers: { Allow: "GET, HEAD" },
      });
    }

    const url = new URL(request.url);
    const pathname = url.pathname === "/" ? "/" : url.pathname;
    const upstreamUrl = new URL(`${UPSTREAM_BASE}${pathname}${url.search}`, UPSTREAM_ORIGIN);

    const headers = new Headers();
    for (const key of ["accept", "accept-language", "if-none-match", "if-modified-since"]) {
      const value = request.headers.get(key);
      if (value) headers.set(key, value);
    }

    const upstreamResp = await fetch(upstreamUrl.toString(), {
      method: request.method,
      headers,
      redirect: "manual",
      cf: {
        cacheEverything: true,
        cacheTtlByStatus: {
          "200-299": 60,
          "404": 15,
          "500-599": 0,
        },
      },
    });

    const respHeaders = new Headers(upstreamResp.headers);

    const location = respHeaders.get("location");
    if (location) {
      try {
        const resolved = new URL(location, upstreamUrl);
        if (resolved.origin === UPSTREAM_ORIGIN) {
          let rewrittenPath = resolved.pathname;
          if (rewrittenPath === UPSTREAM_BASE) {
            rewrittenPath = "/";
          } else if (rewrittenPath.startsWith(`${UPSTREAM_BASE}/`)) {
            rewrittenPath = rewrittenPath.slice(UPSTREAM_BASE.length);
          }
          respHeaders.set("location", `${url.origin}${rewrittenPath}${resolved.search}${resolved.hash}`);
        }
      } catch {
        // Keep original location header if unparseable
      }
    }

    if ((respHeaders.get("content-type") || "").includes("text/html")) {
      respHeaders.set("cache-control", "public, max-age=60");
      respHeaders.delete("expires");
    }

    const noBody =
      request.method === "HEAD" ||
      upstreamResp.status === 204 ||
      upstreamResp.status === 304;

    return new Response(noBody ? null : upstreamResp.body, {
      status: upstreamResp.status,
      statusText: upstreamResp.statusText,
      headers: respHeaders,
    });
  },
};
