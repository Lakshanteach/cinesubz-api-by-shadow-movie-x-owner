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
  return stripTags(str)
    .replace(/\b(?:li|a\s+href=[^\s]+|strong\s+class=[^\s]+|button-\d+|direct\s*&\s*telegram\s*download\s*links)\b/gi, " ")
    .replace(/\s*\|\s*CineSubz.*$/i, "")
    .replace(/\s*Sinhala Subtitles.*$/i, "")
    .replace(/\s*සිංහල උපසිරැසි.*$/i, "")
    .replace(/\s+/g, " ")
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
    const parsed = new URL(s, base);
    if (!/^https?:$/i.test(parsed.protocol)) return null;
    return parsed.toString();
  } catch (_) {
    return null;
  }
}

function isStaticAsset(u = "") {
  return /\.(?:css|js|png|jpg|jpeg|webp|gif|svg|ico|woff2?|ttf|map)(?:[?#]|$)/i.test(u);
}

function isTelegramLink(u = "", label = "") {
  const s = `${String(u || "")} ${String(label || "")}`.toLowerCase();
  return /(?:^|[\s/:.@])(?:t\.me|telegram\.me|telegram\.dog|telegram)(?:$|[\s/?#])/i.test(s);
}

function isSiteNoiseLink(u = "", label = "") {
  const lowUrl = String(u || "").toLowerCase();
  const lowLabel = String(label || "").trim().toLowerCase();
  if (
    isTelegramLink(u, label) ||
    /\/(?:account|account-2|wp-login\.php|wp-admin|wp-content|wp-json|category|tag|page|genre|year|release|keywords|cast|requests|search|login|register|feed)\b/i.test(lowUrl) ||
    /\/(?:movies|tvshows)\/?$/i.test(lowUrl) ||
    /^(?:links|settings|logout|telegram channel|all movies|all tv shows)$/i.test(lowLabel)
  ) {
    return true;
  }
  return false;
}

function isMp4OrStreamUrl(u = "") {
  if (!u || typeof u !== "string") return false;
  return /\.(?:mp4|mkv|webm)(?:[?#]|$)/i.test(u);
}

function isMirrorOrDownloadUrl(u = "", label = "") {
  if (!u || typeof u !== "string") return false;
  if (isStaticAsset(u) || isTelegramLink(u, label)) return false;
  return (
    isMp4OrStreamUrl(u) ||
    /\/zt-links\/[^/?#]+/i.test(u) ||
    /\b(?:2160p|4k|1080p|fhd|720p|hd|480p|sd)\b/i.test(`${u} ${label}`) ||
    /(?:download|dl|mirror|mirrored|drive\.google\.com|mega\.nz|mediafire\.com|pixeldrain\.com|gofile|1fichier|zippy|terabox|buzzheavier|streamtape|dood|voe|upstream|file|get)/i.test(`${u} ${label}`)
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

async function verifyWorkingUrl(url, referer = DEFAULT_BASE) {
  if (!url || !/^https?:\/\//i.test(url) || isTelegramLink(url) || isStaticAsset(url)) return false;
  try {
    let res = await fetch(url, {
      method: "HEAD",
      redirect: "follow",
      headers: {
        "User-Agent": pickUA(url.length),
        "Referer": referer
      }
    });
    if (res.status === 405 || res.status === 403 || res.status === 501) {
      res = await fetch(url, {
        method: "GET",
        redirect: "follow",
        headers: {
          "User-Agent": pickUA(url.length + 1),
          "Range": "bytes=0-1024",
          "Referer": referer
        }
      });
    }
    const finalLow = String(res.url || url).toLowerCase();
    if (isTelegramLink(finalLow)) return false;
    return res.status >= 200 && res.status < 400;
  } catch (_) {
    return false;
  }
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

    if (!title || title.length < 2 || isSiteNoiseLink(href, title)) continue;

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
  const rawTitle = ogTitleMatch?.[1] || h1Match?.[1] || "Media";
  const title = cleanTitle(rawTitle);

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

  const baseWords = title.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().split(/\s+/).filter(w => w.length >= 3);
  const episodes = [];
  const seenEp = new Set();

  for (const m of html.matchAll(/<a\b[^>]*href=["']([^"']*\/episodes\/[^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    const epUrl = stripHash(absUrl(m[1], baseOrigin) || "");
    const epTitle = cleanTitle(stripTags(m[2] || "")) || epUrl.split("/").filter(Boolean).pop() || "Episode";
    if (!epUrl || seenEp.has(epUrl) || isSiteNoiseLink(epUrl, epTitle)) continue;

    const epLow = `${epUrl} ${epTitle}`.toLowerCase();
    const matchesShow = baseWords.length === 0 || baseWords.some(w => epLow.includes(w));
    if (!matchesShow && episodes.length > 0) continue;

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
    if (u && isMp4OrStreamUrl(u) && !isTelegramLink(u)) {
      mp4Links.add(u);
      allLinks.add(u);
    }
  }

  for (const m of text.matchAll(/https?:\/\/[^\s"'<>`\\)]+\.(?:mp4|mkv|webm)(?:[^\s"'<>`\\)]*)?/gi)) {
    const clean = m[0].replace(/[,;]+$/, "");
    if (!isStaticAsset(clean) && !isTelegramLink(clean)) {
      mp4Links.add(clean);
      allLinks.add(clean);
    }
  }

  const rowRegex = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
  for (const rm of text.matchAll(rowRegex)) {
    const rowHtml = rm[1] || "";
    const linkMatch = rowHtml.match(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/i);
    if (!linkMatch) continue;
    const abs = stripHash(absUrl(linkMatch[1], baseOrigin) || "");
    if (!abs || seen.has(abs) || isStaticAsset(abs)) continue;

    const rowText = stripTags(rowHtml);
    const linkText = stripTags(linkMatch[2] || "");
    const combinedLabel = `${rowText} ${linkText}`.trim();

    if (isSiteNoiseLink(abs, combinedLabel)) continue;
    if (!isMirrorOrDownloadUrl(abs, combinedLabel)) continue;

    seen.add(abs);
    allLinks.add(abs);
    if (isMp4OrStreamUrl(abs)) mp4Links.add(abs);

    const qMatch = combinedLabel.match(/\b(2160p|4K|1080p|FHD|720p|HD|480p|SD)\b/i) || abs.match(/\b(2160p|4K|1080p|FHD|720p|HD|480p|SD)\b/i);
    const sMatch = combinedLabel.match(/(\d+(?:[.,]\d+)?)\s*(GB|MB)\b/i);

    items.push({
      name: (rowText.replace(/\s+/g, " ").trim() || linkText || "Download").slice(0, 120),
      quality: qMatch ? qMatch[1].toUpperCase() : null,
      size: sMatch ? `${sMatch[1].replace(",", ".")} ${sMatch[2].toUpperCase()}` : null,
      isMp4: isMp4OrStreamUrl(abs),
      url: abs
    });
  }

  const anchorRegex = /<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  for (const m of text.matchAll(anchorRegex)) {
    const abs = stripHash(absUrl(m[1], baseOrigin) || "");
    if (!abs || seen.has(abs) || isStaticAsset(abs)) continue;

    const label = stripTags(m[2] || "") || abs;
    if (isSiteNoiseLink(abs, label) || !isMirrorOrDownloadUrl(abs, label)) continue;

    seen.add(abs);
    allLinks.add(abs);
    if (isMp4OrStreamUrl(abs)) mp4Links.add(abs);

    const qMatch = label.match(/\b(2160p|4K|1080p|FHD|720p|HD|480p|SD)\b/i) || abs.match(/\b(2160p|4K|1080p|FHD|720p|HD|480p|SD)\b/i);
    const sMatch = label.match(/(\d+(?:[.,]\d+)?)\s*(GB|MB)\b/i);

    items.push({
      name: label.slice(0, 120),
      quality: qMatch ? qMatch[1].toUpperCase() : null,
      size: sMatch ? `${sMatch[1].replace(",", ".")} ${sMatch[2].toUpperCase()}` : null,
      isMp4: isMp4OrStreamUrl(abs),
      url: abs
    });
  }

  items.sort((a, b) => (b.isMp4 ? 1 : 0) - (a.isMp4 ? 1 : 0));

  const mp4List = [...mp4Links].filter(u => !isTelegramLink(u));
  const allList = [...allLinks].filter(u => !isTelegramLink(u));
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

  if (!dlData.downloads.length && info.episodes?.length && !/\/episodes\//i.test(mediaUrl)) {
    const epPage = await fetchHtml(info.episodes[0].url, page.finalUrl || mediaUrl, 1);
    if (epPage.ok) {
      const epDl = extractDownloadItems(epPage.html, epPage.finalUrl || info.episodes[0].url, epPage.origin);
      if (epDl.downloads.length || epDl.mp4Links.length) {
        Object.assign(dlData, epDl);
      }
    }
  }

  const ztCandidates = dlData.downloads.filter(d => /\/zt-links\//i.test(d.url)).slice(0, 4);
  const ztResolvedLinks = [];

  for (const ztItem of ztCandidates) {
    const ztPage = await fetchHtml(ztItem.url, page.finalUrl || mediaUrl, 1);
    if (!ztPage.ok) continue;

    const ztExtracted = extractDownloadItems(ztPage.html, ztPage.finalUrl || ztItem.url, ztPage.origin);
    const qKey = (ztItem.quality || "").toLowerCase();
    const matchedMp4 =
      (qKey && ztExtracted.mp4Links.find(u => u.toLowerCase().includes(qKey))) ||
      ztExtracted.mp4Url ||
      null;

    if (matchedMp4) {
      ztItem.mp4Url = matchedMp4;
      ztItem.isMp4 = true;
    }

    for (const u of ztExtracted.allLinks || []) {
      if (!u.includes("/zt-links/") && !isTelegramLink(u) && !ztResolvedLinks.includes(u)) {
        ztResolvedLinks.push(u);
      }
    }
    if (ztExtracted.mp4Url && !dlData.mp4Url && !isTelegramLink(ztExtracted.mp4Url)) {
      dlData.mp4Url = ztExtracted.mp4Url;
    }
    if (ztExtracted.mp4Links?.length) {
      dlData.mp4Links = [...new Set([...dlData.mp4Links, ...ztExtracted.mp4Links])].filter(u => !isTelegramLink(u));
    }
  }

  // Keep only 100% reachable/working links
  const workingMp4Links = [];
  for (const u of dlData.mp4Links.slice(0, 6)) {
    if (await verifyWorkingUrl(u, page.finalUrl || mediaUrl)) {
      workingMp4Links.push(u);
    }
  }

  const verifiedDownloads = [];
  for (const d of dlData.downloads.slice(0, 8)) {
    const checkUrl = d.mp4Url || d.url;
    const okLink = await verifyWorkingUrl(checkUrl, page.finalUrl || mediaUrl);
    if (okLink || /\/zt-links\//i.test(d.url)) {
      if (d.mp4Url && !(await verifyWorkingUrl(d.mp4Url, page.finalUrl || mediaUrl))) {
        delete d.mp4Url;
        d.isMp4 = false;
      }
      verifiedDownloads.push(d);
    }
  }

  const workingResolved = [];
  for (const u of ztResolvedLinks.slice(0, 8)) {
    if (await verifyWorkingUrl(u, page.finalUrl || mediaUrl)) {
      workingResolved.push(u);
    }
  }

  const finalMp4Url = workingMp4Links[0] || verifiedDownloads.find(d => d.mp4Url)?.mp4Url || null;
  const finalPrimaryUrl = finalMp4Url || verifiedDownloads[0]?.url || workingResolved[0] || null;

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
      ztResolvedLinks: workingResolved,
      mp4Url: finalMp4Url,
      directUrl: finalPrimaryUrl,
      dl: finalPrimaryUrl,
      downloadUrl: finalPrimaryUrl,
      mp4Links: workingMp4Links,
      allLinks: [...new Set([...workingMp4Links, ...workingResolved, ...verifiedDownloads.map(x => x.url)])],
      downloads: verifiedDownloads,
      variants: verifiedDownloads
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
