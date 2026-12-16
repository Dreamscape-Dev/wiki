// The page shell: head tags, header and footer.
import { SITE } from "../lib/model.mjs";
import { esc } from "../lib/util.mjs";
import { ICON } from "./kit.mjs";

/** The wiki's own tab icon (site/assets/wiki-icon*), on pages outside any game. A game's pages show its logo. */
const WIKI_ICONS = `<link rel="icon" type="image/png" sizes="32x32" href="/assets/wiki-icon-32.png">
<link rel="icon" type="image/svg+xml" href="/assets/wiki-icon.svg">
<link rel="apple-touch-icon" href="/assets/wiki-icon-180.png">`;

const FONTS = "https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500..800&family=DM+Sans:ital,opsz,wght@0,9..40,400..700;1,9..40,400..700&family=JetBrains+Mono:wght@400;600&display=swap";

export function absolute(pathname) {
  return /^https?:\/\//.test(pathname) ? pathname : `${SITE.url}${pathname}`;
}

function head({ title, description, path, image, type, noindex, assets, favicon }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
${noindex ? '<meta name="robots" content="noindex">\n' : ""}<link rel="canonical" href="${esc(absolute(path))}">
<meta property="og:type" content="${esc(type)}">
<meta property="og:site_name" content="${esc(SITE.name)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(absolute(path))}">
<meta property="og:image" content="${esc(absolute(image))}">
<meta name="twitter:card" content="summary">
<meta name="theme-color" content="#07111f">
${favicon ? `<link rel="icon" type="image/png" href="${esc(favicon)}">` : WIKI_ICONS}
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${FONTS}">
<link rel="stylesheet" href="${esc(assets.css)}">
<script>document.documentElement.classList.add("js")</script>
<script src="${esc(assets.js)}" defer></script>
</head>`;
}

export function searchBox(m, { hero = false, id = "hq", placeholder } = {}) {
  const ph = placeholder ?? (hero ? "Search items, tags and guides" : "Search items, tags, guides");
  return `<form class="search ${hero ? "search-hero" : "hsearch"}" role="search" action="${esc(m.url.index("items"))}" data-search data-base="${esc(m.base)}" data-index="${esc(m.base)}search.json"${hero ? ' data-hero data-limit="6"' : ' data-limit="6"'}>
<label class="sr-only" for="${id}">Search the wiki</label>${hero ? ICON.glass : ICON.glassSmall}<input id="${id}" name="q" type="search" autocomplete="off" spellcheck="false" placeholder="${esc(ph)}" role="combobox" aria-expanded="false" aria-autocomplete="list" aria-controls="${id}-list"><div class="results" id="${id}-results" hidden></div>
</form>`;
}

function nav(r, current) {
  const m = r.m;
  const links = [
    ["items", "Items"],
    ["tags", "Item tags"],
    ["guides", "Guides"],
    ...(m.events.size ? [["events", "Events"]] : []),
    ["updates", "Updates"],
  ];
  return `<nav class="nav" aria-label="Main">${links.map(([k, label]) => `<a href="${esc(m.url.index(k))}"${current === k ? ' aria-current="page"' : ""}>${label}</a>`).join("")}</nav>`;
}

function gameHeader(r, { home, current }) {
  const m = r.m;
  const brand = `<a class="brand" href="${esc(m.url.home)}"><img src="${esc(r.logo)}" alt="" width="36" height="36"><span>${esc(m.name)} Wiki</span></a>`;
  if (home) {
    const repoPages = `${SITE.repo}/tree/${SITE.branch}/games/${m.game}/pages`;
    return `<header class="hdr hdr-home"><div class="wrap">${brand}${nav(r, current)}<a class="pill hdr-edit" href="${esc(repoPages)}" aria-label="Edit on GitHub">${ICON.pencil}<span>Edit on GitHub</span></a></div></header>`;
  }
  return `<header class="hdr"><div class="wrap">${brand}${nav(r, current)}${searchBox(m)}</div></header>`;
}

function gameFooter(r) {
  const m = r.m;
  const s = m.settings;
  const links = [
    s.placeId ? [`https://www.roblox.com/games/${s.placeId}`, `Play ${m.name}`] : null,
    [SITE.repo, "GitHub repository"],
    [m.url.contribute, "How editing works"],
    s.community ? [s.community, "Community server"] : null,
    [`${SITE.portfolio}/#games`, "More Dreamscape games"],
  ].filter(Boolean);
  return footer(links);
}

export function footer(links) {
  return `<footer class="ftr"><div class="wrap"><div class="ftr-brand"><a href="${esc(SITE.portfolio)}" tabindex="-1" aria-hidden="true"><img src="/assets/dreamscape.png" alt="" width="36" height="36"></a><p>Made by <a class="ftr-org" href="${esc(SITE.portfolio)}">Dreamscape</a>. Written by players.</p></div><nav aria-label="Footer">${links.map(([href, text]) => `<a class="nl" href="${esc(href)}">${esc(text)}</a>`).join("")}</nav></div></footer>`;
}

/** A full page for a game. */
export function gamePage(r, { title, description, path, image, body, home = false, current = "", type = "website", noindex = false }) {
  const m = r.m;
  const fullTitle = home ? `${m.name} Wiki` : `${title} · ${m.name} Wiki`;
  return `${head({ title: fullTitle, description, path, image: image ?? r.logo, type, noindex, assets: r.assets, favicon: r.logo })}
<body>
<a class="skip" href="#main">Skip to content</a>
${gameHeader(r, { home, current })}
<main id="main">
${body}
</main>
${gameFooter(r)}
</body>
</html>
`;
}

/** A page outside any game: the hub and the root 404. */
export function sitePage({ title, description, path, body, assets, noindex = false, links }) {
  return `${head({ title, description, path, image: "/assets/dreamscape.png", type: "website", noindex, assets })}
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="hdr"><div class="wrap"><a class="brand" href="/"><img src="/assets/dreamscape.png" alt="" width="36" height="36"><span>${esc(SITE.name)}</span></a></div></header>
<main id="main">
${body}
</main>
${footer(links)}
</body>
</html>
`;
}

/** A page that sends the reader on, for items/<id>/ links. */
export function redirectPage(to, title) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${esc(title)}</title>
<meta name="robots" content="noindex">
<link rel="canonical" href="${esc(absolute(to))}">
<meta http-equiv="refresh" content="0; url=${esc(to)}">
<script>location.replace(${JSON.stringify(to).replace(/</g, "\\u003c")} + location.hash)</script>
</head>
<body>
<p><a href="${esc(to)}">${esc(title)}</a></p>
</body>
</html>
`;
}
