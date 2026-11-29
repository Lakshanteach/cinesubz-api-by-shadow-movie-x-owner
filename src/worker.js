const DEFAULT_BASE = "https://cinesubz.lk";
const CREATOR = "👨‍💻 SHADOW MOVIE X MAIN OWNER 👨‍💻";

const UA_LIST = [
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Linux; Android 13; SM-G998B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0.0.0 Mobile Safari/537.36"
];

function pickUA(seed = 0) {
  return UA_LIST[Math.abs(Number(seed) || 0) % UA_LIST.length];
}

function jsonResp(data, status = 200) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Cache-Control": "no-store"
    }
  });
}

function decodeHtml(str = "") {
  return String(str || "")
    .replace(/&#(\d+);/g, (_, n) => {
      const num = Number(n);
      return Number.isFinite(num) ? String.fromCharCode(num) : _;
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => {
      const num = parseInt(h, 16);
      return Number.isFinite(num) ? String.fromCharCode(num) : _;
    })
    .replace(/&quot;/gi, '"')
    .replace(/&#039;|&apos;/gi, "'")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&nbsp;/gi, " ")
    .replace(/&bull;/gi, "•")
    .replace(/&starf;/gi, "★")
    .trim();
}

function stripTags(html = "") {
  return decodeHtml(String(html || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ")).trim();
}

function cleanTitle(str = "") {
  return decodeHtml(str)
    .replace(/\s*\|\s*CineSubz.*$/i, "")
    .replace(/\s*Sinhala Subtitles.*$/i, "")
    .replace(/\s*සිංහල උපසිරැසි.*$/i, "")
    .trim();
}

function stripHash(u = "") {
  return String(u || "").replace(/#.*$/, "");
}

function absUrl(href = "", base = DEFAULT_BASE) {
  if (!href) return null;
  const s = String(href).trim();
  if (!s || s.startsWith("#") || s.startsWith("javascript:") || s.startsWith("mailto:")) return null;
  try {
    return new URL(s, base).toString();
  } catch (_) {
    return null;
  }
}

function isStaticAsset(u = "") {
  return /\.(?:css|js|png|jpg|jpeg|webp|gif|svg|ico|woff2?|ttf|map)(?:[?#]|$)/i.test(u);
}

function isJunkUrl(u = "", title = "") {
  const lowUrl = String(u || "").toLowerCase();
  const lowTitle = String(title || "").trim().toLowerCase();

  if (
    /\/(?:account|account-2|wp-login\.php|wp-admin|wp-content|wp-json|category|tag|page|genre|year|release|keywords|cast|requests|search|login|register|feed)\b/i.test(lowUrl) ||
    /\/(?:movies|tvshows)\/?$/i.test(lowUrl) ||
    /all\s+movies|all\s+tv|collection|logout|settings|links/i.test(lowTitle)
  ) {
    return true;
  }
  return false;
}

function isMp4OrStreamUrl(u = "") {
  if (!u || typeof u !== "string") return false;
  return (
    /\.(?:mp4|mkv|webm|m3u8)(?:[?#]|$)/i.test(u) ||
    /(?:googlevideo\.com|pixeldrain\.com\/api\/file|stream|video|mp4)/i.test(u)
  );
}

function isDownloadCandidateUrl(u = "") {
  if (!u || typeof u !== "string") return false;
  if (isStaticAsset(u)) return false;
  return (
    isMp4OrStreamUrl(u) ||
    /(?:download|dl|links|get|file|drive\.google\.com|mega\.nz|mediafire\.com|t\.me|telegram\.me|1fichier|gofile|zippy)/i.test(u)
  );
}

async function fetchHtml(url, referer = DEFAULT_BASE, retry = 1) {
  for (let attempt = 0; attempt <= retry; attempt++) {
    try {
      const res = await fetch(url, {
        method: "GET",
        redirect: "follow",
        headers: {
          "User-Agent": pickUA(attempt + url.length),
          "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          "Accept-Language": "en-US,en;q=0.9,si;q=0.8",
          "Referer": referer
        }
      });
      if (res.ok) {
        const text = await res.text();
        if (text && text.length > 50) {
          return {
            ok: true,
            html: text,
            finalUrl: res.url || url,
            origin: new URL(res.url || url).origin
          };
        }
      }
    } catch (_) {}
  }
  return { ok: false, html: "", finalUrl: url, origin: DEFAULT_BASE };
}

function findCardImageNear(html = "", index = 0, href = "", baseOrigin = DEFAULT_BASE) {
  const slug = href.split("/").filter(Boolean).pop() || "";
  const cleanSlug = slug.replace(/-sinhala-subtitles.*$/i, "").replace(/-\d{4}.*$/i, "");

  if (cleanSlug && cleanSlug.length >= 3) {
    const slugRe = new RegExp(`<img\\b[^>]*(?:data-src|data-lazy-src|data-original|src)=["']([^"']*${cleanSlug.replace(/[-/\\^$*+?.()|[\]{}]/g, "\\$&")}[^"']*)["'][^>]*>`, "i");
    const sm = html.match(slugRe);
    if (sm?.[1]) {
      const u = absUrl(sm[1], baseOrigin);
      if (u && !isStaticAsset(u)) return u;
    }
  }

  const start = Math.max(0, index - 700);
  const end = Math.min(html.length, index + 700);
  const windowHtml = html.slice(start, end);
  const im = windowHtml.match(/<img\b[^>]*(?:data-src|data-lazy-src|data-original|src)=["']([^"']+)["'][^>]*>/i);
  if (im?.[1]) {
    const u = absUrl(im[1], baseOrigin);
    if (u && !/avatar|logo|icon|emoji|gravatar|svg/i.test(u)) return u;
  }

  return null;
}

function parseSearchResults(html = "", baseOrigin = DEFAULT_BASE, mode = "movie") {
  const results = [];
  const seen = new Set();

  const anchorRegex = /<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  for (const m of html.matchAll(anchorRegex)) {
    const href = stripHash(absUrl(m[1], baseOrigin) || "");
    if (!href || seen.has(href) || isStaticAsset(href)) continue;

    const isTvPath = /\/(?:tvshows|tvseries|series|episodes|episode)\/[^/?#]+/i.test(href);
    const isMoviePath = /\/(?:movies|movie)\/[^/?#]+/i.test(href);

    if (mode === "tv" && !isTvPath) continue;
    if (mode === "movie" && (isTvPath || !isMoviePath)) continue;

    const innerHtml = m[2] || "";
    const titleAttrMatch = m[0].match(/\b(?:title|aria-label)=["']([^"']{2,180})["']/i);
    const title = cleanTitle(titleAttrMatch?.[1] || stripTags(innerHtml) || "");

    if (!title || title.length < 2 || isJunkUrl(href, title)) continue;

    seen.add(href);

    const img = findCardImageNear(html, m.index || 0, href, baseOrigin);
    const yearMatch = title.match(/\b(19\d{2}|20\d{2})\b/);
    const ratingMatch = m[0].match(/(\d\.\d)\s*(?:\/10|★)?/);

    results.push({
      title,
      year: yearMatch ? yearMatch[1] : null,
      rating: ratingMatch ? ratingMatch[1] : null,
      type: mode,
      url: href,
      image: img
    });

    if (results.length >= 20) break;
  }

  return results;
}

function parseMediaInfo(html = "", pageUrl = "", baseOrigin = DEFAULT_BASE) {
  const h1Match = html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
  const ogTitleMatch = html.match(/<meta\b[^>]*property=["']og:title["'][^>]*content=["']([^"']+)["']/i);
  const title = cleanTitle(h1Match?.[1] || ogTitleMatch?.[1] || "Media");

  const ogImgMatch = html.match(/<meta\b[^>]*property=["']og:image["'][^>]*content=["']([^"']+)["']/i);
  const image = ogImgMatch ? absUrl(ogImgMatch[1], baseOrigin) : null;

  const metaDescMatch = html.match(/<meta\b[^>]*name=["']description["'][^>]*content=["']([^"']+)["']/i);
  const description = metaDescMatch ? decodeHtml(metaDescMatch[1]) : null;

  const fullText = stripTags(html);
  const imdbMatch = fullText.match(/IMDb(?:\s*Rating)?[:\s]*(\d(?:\.\d)?)/i);
  const yearMatch = title.match(/\b(19\d{2}|20\d{2})\b/) || fullText.match(/\b(202\d|201\d)\b/);
  const runtimeMatch = fullText.match(/\b(\d{2,3})\s*min\b/i);

  const ssSet = new Set();
  for (const m of html.matchAll(/<img\b[^>]*(?:data-src|data-lazy-src|data-original|src)=["']([^"']+)["'][^>]*>/gi)) {
    const u = absUrl(m[1], baseOrigin);
    if (!u || u === image) continue;
    if (/150x150|avatar|logo|icon|emoji|gravatar|svg/i.test(u)) continue;
    if (/\.(?:jpg|jpeg|png|webp)(?:[?#]|$)/i.test(u)) {
      ssSet.add(u);
    }
    if (ssSet.size >= 8) break;
  }

  const episodes = [];
  const seenEp = new Set();
  for (const m of html.matchAll(/<a\b[^>]*href=["']([^"']*(?:episode|season|ep-\d+|s\d+e\d+)[^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    const epUrl = stripHash(absUrl(m[1], baseOrigin) || "");
    const epTitle = stripTags(m[2] || "");
    if (!epUrl || seenEp.has(epUrl) || !epTitle) continue;
    seenEp.add(epUrl);
    episodes.push({
      title: epTitle.slice(0, 120),
      url: epUrl
    });
  }

  return {
    title,
    year: yearMatch ? yearMatch[1] : null,
    imdb: imdbMatch ? imdbMatch[1] : null,
    runtime: runtimeMatch ? `${runtimeMatch[1]} min` : null,
    image,
    description,
    screenshots: [...ssSet],
    episodes
  };
}

function extractDownloadItems(html = "", pageUrl = "", baseOrigin = DEFAULT_BASE) {
  const items = [];
  const mp4Links = new Set();
  const allLinks = new Set();
  const seen = new Set();

  const text = String(html || "").replace(/\\\//g, "/").replace(/&amp;/gi, "&");

  for (const m of text.matchAll(/<(?:source|video)\b[^>]*src=["']([^"']+)["'][^>]*>/gi)) {
    const u = absUrl(m[1], baseOrigin);
    if (u && isMp4OrStreamUrl(u)) {
      mp4Links.add(u);
      allLinks.add(u);
    }
  }

  for (const m of text.matchAll(/https?:\/\/[^\s"'<>`\\)]+\.(?:mp4|mkv|webm|m3u8)(?:[^\s"'<>`\\)]*)?/gi)) {
    const clean = m[0].replace(/[,;]+$/, "");
    mp4Links.add(clean);
    allLinks.add(clean);
  }

  const anchorRegex = /<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  for (const m of text.matchAll(anchorRegex)) {
    const abs = stripHash(absUrl(m[1], baseOrigin) || "");
    if (!abs || seen.has(abs)) continue;
    if (!isDownloadCandidateUrl(abs) && !/download/i.test(m[0] + m[2])) continue;

    const label = stripTags(m[2] || "") || abs;
    if (/^(?:download|home|movies|tv shows|login|register|dmca|privacy|about|contact)$/i.test(label) && !isMp4OrStreamUrl(abs)) {
      continue;
    }

    seen.add(abs);
    allLinks.add(abs);
    if (isMp4OrStreamUrl(abs)) mp4Links.add(abs);

    const qualityMatch = `${label} ${abs}`.match(/\b(2160p|4K|1080p|FHD|720p|HD|480p|SD|WEBDL|WEB-DL|BluRay|HDRip)\b/i);
    const sizeMatch = `${label} ${abs}`.match(/(\d+(?:[.,]\d+)?)\s*(GB|MB)\b/i);

    items.push({
      name: label.slice(0, 110),
      quality: qualityMatch ? qualityMatch[1].toUpperCase() : null,
      size: sizeMatch ? `${sizeMatch[1].replace(",", ".")} ${sizeMatch[2].toUpperCase()}` : null,
      isMp4: isMp4OrStreamUrl(abs),
      url: abs
    });
  }

  items.sort((a, b) => (b.isMp4 ? 1 : 0) - (a.isMp4 ? 1 : 0));

  const mp4List = [...mp4Links];
  const allList = [...allLinks];
  const primaryMp4 = mp4List[0] || null;
  const primaryUrl = primaryMp4 || items[0]?.url || allList[0] || null;

  return {
    mp4Url: primaryMp4,
    directUrl: primaryUrl,
    dl: primaryUrl,
    downloadUrl: primaryUrl,
    mp4Links: mp4List,
    allLinks: allList,
    downloads: items,
    variants: items
  };
}

async function resolveMediaByQuery(q = "", explicitUrl = "", mode = "movie") {
  if (explicitUrl && /^https?:\/\//i.test(explicitUrl)) {
    return { url: stripHash(explicitUrl), title: q || "Media", type: mode };
  }

  const query = String(q || "").trim();
  if (!query) return null;

  const rootRes = await fetchHtml(DEFAULT_BASE, DEFAULT_BASE, 1);
  const baseOrigin = rootRes.ok ? rootRes.origin : DEFAULT_BASE;

  const searchUrl = `${baseOrigin}/?s=${encodeURIComponent(query)}`;
  const sRes = await fetchHtml(searchUrl, baseOrigin, 1);
  if (!sRes.ok) return null;

  const list = parseSearchResults(sRes.html, sRes.origin, mode);
  if (!list.length) return null;

  const qLower = query.toLowerCase();
  return (
    list.find(it => (it.title || "").toLowerCase().includes(qLower)) ||
    list[0]
  );
}

async function handleSearch(q = "", urlParam = "", mode = "movie") {
  const rootRes = await fetchHtml(DEFAULT_BASE, DEFAULT_BASE, 1);
  const baseOrigin = rootRes.ok ? rootRes.origin : DEFAULT_BASE;

  const target =
    urlParam && /^https?:\/\//i.test(urlParam)
      ? urlParam
      : q.toLowerCase() === "new"
      ? (mode === "tv" ? `${baseOrigin}/tvshows/` : `${baseOrigin}/movies/`)
      : `${baseOrigin}/?s=${encodeURIComponent(q)}`;

  const page = await fetchHtml(target, baseOrigin, 1);
  if (!page.ok) {
    return { ok: false, status: 502, data: { creator: CREATOR, ok: false, query: q, results: [] } };
  }

  const results = parseSearchResults(page.html, page.origin, mode);
  return {
    ok: true,
    status: 200,
    data: {
      creator: CREATOR,
      ok: true,
      source: page.origin,
      type: mode,
      query: q,
      results
    }
  };
}

async function handleInformation(q = "", urlParam = "", mode = "movie") {
  const matched = await resolveMediaByQuery(q, urlParam, mode);
  if (!matched?.url) {
    return { ok: false, status: 404, data: { creator: CREATOR, ok: false, type: mode, query: q, error: "Not found" } };
  }

  const page = await fetchHtml(matched.url, DEFAULT_BASE, 1);
  if (!page.ok) {
    return { ok: false, status: 502, data: { creator: CREATOR, ok: false, type: mode, query: q, url: matched.url } };
  }

  const info = parseMediaInfo(page.html, page.finalUrl || matched.url, page.origin);
  return {
    ok: true,
    status: 200,
    data: {
      creator: CREATOR,
      ok: true,
      source: page.origin,
      type: mode,
      query: q,
      url: stripHash(page.finalUrl || matched.url),
      ...info
    }
  };
}

async function handleDownload(q = "", urlParam = "", mode = "movie") {
  const matched = await resolveMediaByQuery(q, urlParam, mode);
  const mediaUrl = stripHash(matched?.url || urlParam || "");
  if (!mediaUrl) {
    return { ok: false, status: 404, data: { creator: CREATOR, ok: false, type: mode, query: q, error: "Not found" } };
  }

  const page = await fetchHtml(mediaUrl, DEFAULT_BASE, 1);
  if (!page.ok) {
    return { ok: false, status: 502, data: { creator: CREATOR, ok: false, type: mode, query: q, url: mediaUrl } };
  }

  const info = parseMediaInfo(page.html, page.finalUrl || mediaUrl, page.origin);
  const dlData = extractDownloadItems(page.html, page.finalUrl || mediaUrl, page.origin);

  if (!dlData.downloads.length) {
    const candidateSub =
      info.episodes?.[0]?.url ||
      [...page.html.matchAll(/href=["']([^"']*(?:download|links|watch)[^"']*)["']/gi)]
        .map(m => stripHash(absUrl(m[1], page.origin) || ""))
        .find(u => u && u !== mediaUrl && !isStaticAsset(u));

    if (candidateSub) {
      const subPage = await fetchHtml(candidateSub, page.finalUrl || mediaUrl, 1);
      if (subPage.ok) {
        const subDl = extractDownloadItems(subPage.html, subPage.finalUrl || candidateSub, subPage.origin);
        if (subDl.downloads.length || subDl.mp4Links.length) {
          Object.assign(dlData, subDl);
        }
      }
    }
  }

  return {
    ok: true,
    status: 200,
    data: {
      creator: CREATOR,
      ok: true,
      source: page.origin,
      type: mode,
      query: q,
      url: stripHash(page.finalUrl || mediaUrl),
      title: info.title || matched?.title || q,
      year: info.year,
      imdb: info.imdb,
      image: info.image,
      episodes: info.episodes,
      ...dlData
    }
  };
}

export default {
  async fetch(request) {
    if (request.method === "OPTIONS") {
      return jsonResp({ ok: true }, 204);
    }

    const reqUrl = new URL(request.url);
    const pathname = reqUrl.pathname.replace(/\/+$/, "") || "/";
    const q = (reqUrl.searchParams.get("q") || "").trim();
    const urlParam = (reqUrl.searchParams.get("url") || "").trim();

    try {
      if (pathname === "/" || pathname === "/health") {
        return jsonResp({
          creator: CREATOR,
          ok: true,
          source: DEFAULT_BASE,
          endpoints: [
            "/search?q=",
            "/information?q=",
            "/dl?q=",
            "/tvsearch?q=",
            "/tvinfo?q=",
            "/tvdl?q="
          ]
        });
      }

      if (!q && !urlParam) {
        return jsonResp({ creator: CREATOR, ok: false, error: "Missing ?q= parameter" }, 400);
      }

      let out = null;
      if (pathname === "/search") out = await handleSearch(q, urlParam, "movie");
      else if (pathname === "/information") out = await handleInformation(q, urlParam, "movie");
      else if (pathname === "/dl") out = await handleDownload(q, urlParam, "movie");
      else if (pathname === "/tvsearch") out = await handleSearch(q, urlParam, "tv");
      else if (pathname === "/tvinfo") out = await handleInformation(q, urlParam, "tv");
      else if (pathname === "/tvdl") out = await handleDownload(q, urlParam, "tv");

      if (!out) {
        return jsonResp({ creator: CREATOR, ok: false, error: "Not found" }, 404);
      }

      return jsonResp(out.data, out.status);
    } catch (err) {
      return jsonResp({ creator: CREATOR, ok: false, error: err.message || "Internal error" }, 500);
    }
  }
};
