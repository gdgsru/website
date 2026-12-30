import { createClient } from "npm:@supabase/supabase-js@2.49.1";

const DEFAULT_ORIGINS = ["https://gdgsru.pages.dev"];
const configuredOrigins = (Deno.env.get("ALLOWED_ORIGIN") || "")
  .split(",").map((s) => s.trim()).filter(Boolean);
const allowedOrigins = new Set([...DEFAULT_ORIGINS, ...configuredOrigins]);
const isAllowedOrigin = (req: Request) => {
  const reqOrigin = req.headers.get("origin") || "";
  if (!reqOrigin) return true;
  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(reqOrigin) && Deno.env.get("ALLOW_LOCALHOST") === "true") {
    return true;
  }
  return allowedOrigins.has(reqOrigin);
};
const corsHeaders = (req: Request): Record<string, string> => {
  const reqOrigin = req.headers.get("origin") || "";
  const headers: Record<string, string> = {
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
  if (reqOrigin && isAllowedOrigin(req)) headers["Access-Control-Allow-Origin"] = reqOrigin;
  return headers;
};
const json = (req: Request, body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(req), "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

async function readHtmlLimited(response: Response, maxBytes: number): Promise<string> {
  const reader = response.body?.getReader();
  if (!reader) throw new Error("Article response has no readable body.");
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const part = await reader.read();
    if (part.done) break;
    total += part.value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => undefined);
      throw new Error("Article page is too large to inspect.");
    }
    chunks.push(part.value);
  }
  const joined = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    joined.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(joined);
}

// Replace & last to prevent double-decoding entities (Issue 28)
const safeCodePoint = (cp: number, fallback: string) =>
  Number.isInteger(cp) && cp >= 0 && cp <= 0x10ffff && !(cp >= 0xd800 && cp <= 0xdfff)
    ? String.fromCodePoint(cp)
    : fallback;
const decode = (s: string) =>
  s
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (m, n) => safeCodePoint(Number(n), m))
    .replace(/&#x([\da-f]+);/gi, (m, n) => safeCodePoint(parseInt(n, 16), m))
    .replace(/&amp;/g, "&");

const permittedHost = (host: string) =>
  host === "blogger.com" ||
  host.endsWith(".blogger.com") ||
  host === "blogspot.com" ||
  host.endsWith(".blogspot.com");

const validateHttpsUrl = (raw: string): string => {
  if (!raw) return "";
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" ? parsed.href : "";
  } catch {
    return "";
  }
};

const getMeta = (html: string, names: string[]) => {
  for (const name of names) {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regexes = [
      new RegExp(`<meta[^>]+(?:property|name|itemprop)=["']${escaped}["'][^>]+content=["']([^"']*)["'][^>]*>`, "i"),
      new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]+(?:property|name|itemprop)=["']${escaped}["'][^>]*>`, "i"),
    ];
    for (const regex of regexes) {
      const hit = html.match(regex);
      if (hit?.[1]) return decode(hit[1].trim());
    }
  }
  return "";
};

Deno.serve(async (req) => {
  if (!isAllowedOrigin(req)) return json(req, { error: "Origin not allowed." }, 403);
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (req.method !== "POST") return json(req, { error: "Method not allowed" }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
  const authorization = req.headers.get("authorization") || "";

  if (!supabaseUrl || !anonKey || !/^Bearer\s+\S+/i.test(authorization)) {
    return json(req, { error: "Administrator authentication required." }, 401);
  }

  // Verify caller (works for both Auth0 Third-Party Auth JWTs and Supabase Auth JWTs)
  const callerClient = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: authorization } },
  });
  const { data: allowed, error: permError } = await callerClient.rpc("has_perm", { p_perm: "blog" });
  if (permError) {
    return json(req, { error: "Administrator authentication required." }, 401);
  }
  if (allowed !== true) {
    return json(req, { error: "This account is not authorised to fetch article metadata." }, 403);
  }

  let body: { url?: string };
  try {
    body = await req.json();
  } catch {
    return json(req, { error: "Invalid request." }, 400);
  }

  let currentUrl: URL;
  try {
    currentUrl = new URL(String(body.url || ""));
  } catch {
    return json(req, { error: "Enter a valid Blogger article URL." }, 400);
  }

  if (
    currentUrl.protocol !== "https:" ||
    currentUrl.username ||
    currentUrl.password ||
    !permittedHost(currentUrl.hostname.toLowerCase()) ||
    (currentUrl.port && currentUrl.port !== "443")
  ) {
    return json(
      req,
      { error: "Automatic metadata lookup supports HTTPS Blogger / Blogspot URLs only. You can still enter the metadata manually." },
      400
    );
  }

  try {
    let response: Response | null = null;
    let redirectsCount = 0;
    const maxRedirects = 3;

    while (redirectsCount < maxRedirects) {
      response = await fetch(currentUrl.href, {
        headers: { "User-Agent": "GDG-SRU-MetadataFetcher/1.0 (+https://gdg.community.dev/)" },
        redirect: "manual",
        signal: AbortSignal.timeout(7000),
      });

      if (response.status >= 300 && response.status < 400) {
        redirectsCount++;
        if (redirectsCount >= maxRedirects) {
          return json(req, { error: "The article redirected too many times. Enter details manually." }, 422);
        }
        const location = response.headers.get("location");
        if (!location) {
          return json(req, { error: "The article redirected without a valid target location." }, 422);
        }
        const redirected = new URL(location, currentUrl);
        if (
          redirected.protocol !== "https:" ||
          redirected.username ||
          redirected.password ||
          !permittedHost(redirected.hostname.toLowerCase()) ||
          (redirected.port && redirected.port !== "443")
        ) {
          return json(req, { error: "The article redirected outside Blogger / Blogspot. Enter details manually." }, 422);
        }
        currentUrl = redirected;
        continue;
      }
      break;
    }

    if (!response || !response.ok) {
      return json(req, { error: "The article could not be fetched. Enter details manually." }, 422);
    }

    const contentType = response.headers.get("content-type") || "";
    if (contentType && !/text\/(html|plain)/i.test(contentType)) {
      return json(req, { error: "The destination did not return an HTML article page. Enter details manually." }, 422);
    }

    let html: string;
    try {
      html = await readHtmlLimited(response, 2_000_000);
    } catch {
      return json(req, { error: "The article page is too large or unreadable. Enter details manually." }, 413);
    }

    const rawTitleTag = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || "").replace(/<[^>]+>/g, "").trim();
    const title = getMeta(html, ["og:title", "twitter:title"]) || decode(rawTitleTag);
    const author = getMeta(html, ["author", "article:author", "og:article:author"]);
    const description = getMeta(html, ["og:description", "description", "twitter:description"]);
    const rawImage = getMeta(html, ["og:image", "twitter:image"]);
    const image_url = validateHttpsUrl(rawImage);
    const category = getMeta(html, ["article:section"]) || "Community";

    return json(req, { title, author, description, image_url, category });
  } catch {
    return json(req, { error: "The article could not be fetched right now. Enter details manually." }, 502);
  }
});
