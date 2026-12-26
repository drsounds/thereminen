// Production entry point for self-hosting (`bun run build:prod && bun run start`):
// serves the built client assets directly and falls back to the Nitro/TanStack
// Start fetch handler for everything else (page renders and server routes/functions).
// Requires a build with NITRO_PRESET=standard, whose server entry exports `{ fetch }`.
import { join, normalize, sep } from "node:path";
import handler from "./.output/server/index.mjs";

const clientDir = join(import.meta.dir, ".output/public");
// The Android app's live-update bundle (`bun run build:native-update`): the web app built the
// way the APK's bundle is (static index.html). Served under /native, where new APKs look (plugins.LiveUpdate.url
// in capacitor.config.ts). See CAPACITOR_APP.md's "Live updates".
const nativeDir = join(import.meta.dir, "native-bundle");
const port = Number(process.env.PORT ?? 3000);
const hostname = process.env.HOST ?? "0.0.0.0";

// Stealth mode: tell every crawler not to index anything (this covers non-HTML
// responses too, which the <meta name="robots"> tag in __root.tsx can't), and
// flat-out refuse known AI/scraper bots, since not all of them honour
// robots.txt. robots.txt itself stays reachable so well-behaved bots can read it.
const X_ROBOTS_TAG = "noindex, nofollow, noarchive, nosnippet, noimageindex, noai, noimageai";
const BLOCKED_BOTS =
  /GPTBot|ChatGPT-User|OAI-SearchBot|ClaudeBot|Claude-Web|Claude-SearchBot|Claude-User|anthropic-ai|Google-Extended|GoogleOther|Applebot-Extended|PerplexityBot|Perplexity-User|CCBot|Bytespider|Amazonbot|meta-externalagent|FacebookBot|cohere-ai|Diffbot|YouBot|DuckAssistBot|MistralAI-User|AI2Bot|Omgilibot|ImagesiftBot|Timpibot|PetalBot|Scrapy/i;

function withRobotsHeader(response) {
  const headers = new Headers(response.headers);
  headers.set("X-Robots-Tag", X_ROBOTS_TAG);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

// Built client assets have short names, so a path with a segment longer than this can't be
// one of them, and looking one up throws ENAMETOOLONG past 255 bytes per segment.
const MAX_STATIC_SEGMENT = 255;
const MAX_STATIC_PATH = 1024;

// Returns the built file for this URL path, or null when there is none or the lookup fails,
// so a bad path (bots, scanners, malformed escapes) falls through instead of throwing.
async function staticFile(pathname, rootDir = clientDir) {
  if (pathname === "/" || pathname.endsWith("/")) return null;
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  if (decoded.length > MAX_STATIC_PATH || decoded.includes("\0")) return null;
  if (decoded.split("/").some((segment) => Buffer.byteLength(segment) > MAX_STATIC_SEGMENT))
    return null;
  const filePath = join(rootDir, normalize(decoded));
  if (!filePath.startsWith(rootDir + sep)) return null;
  try {
    const file = Bun.file(filePath);
    return (await file.exists()) ? file : null;
  } catch {
    return null;
  }
}

// The live-update bundle's file for this path ("/" = its index.html), or null.
async function nativeFile(pathname) {
  return staticFile(pathname === "/" ? "/index.html" : pathname, nativeDir);
}

function nativeResponse(file, pathname) {
  const headers = pathname.startsWith("/assets/")
    ? { "Cache-Control": "public, max-age=31536000, immutable" }
    : { "Cache-Control": "no-cache" };
  return new Response(file, { headers });
}

const server = Bun.serve({
  port,
  hostname,
  async fetch(request) {
    const url = new URL(request.url);
    if (
      url.pathname !== "/robots.txt" &&
      BLOCKED_BOTS.test(request.headers.get("user-agent") ?? "")
    ) {
      return withRobotsHeader(new Response("Forbidden", { status: 403 }));
    }
    if (url.pathname === "/native" || url.pathname.startsWith("/native/")) {
      const rest = url.pathname.slice("/native".length) || "/";
      const file = await nativeFile(rest);
      return withRobotsHeader(
        file ? nativeResponse(file, rest) : new Response("Not found", { status: 404 }),
      );
    }
    const file = await staticFile(url.pathname);
    if (file) {
      const headers = url.pathname.startsWith("/assets/")
        ? { "Cache-Control": "public, max-age=31536000, immutable" }
        : {};
      return withRobotsHeader(new Response(file, { headers }));
    }
    return withRobotsHeader(await handler.fetch(request));
  },
});

console.log(`Listening on http://${server.hostname}:${server.port}`);
