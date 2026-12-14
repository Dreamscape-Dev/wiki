// npm run build: writes the wiki to dist/wiki/ and the public API to dist/api/.
//
//   npm run build                  fetch item icons from Roblox (cached in .cache/icons/)
//   npm run build -- --no-icons    no downloads: cached icons only, placeholders for the rest
//                                  (WIKI_NO_ICONS=1 does the same)
//
// Game data comes from games/<game>/data/, else .local-data/<game>/, else
// .local-data/<game>-fixture/ (see site/lib/data.mjs). A page file with errors
// is left out of the build rather than breaking it; npm run check lists them.
import { copyFile, mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { resolveIcons } from "../site/lib/icons.mjs";
import { listGames, loadGame, SITE } from "../site/lib/model.mjs";
import { loadSchemas } from "../site/lib/schema.mjs";
import { fmtDate, shortHash } from "../site/lib/util.mjs";
import { eventStatus, eventTitle, renderEvent, renderEventPage, renderGuide, renderUpdate, updateTitle } from "../site/render/docs.mjs";
import { renderBox, renderTag, renderTier } from "../site/render/entities.mjs";
import { renderHome } from "../site/render/home.mjs";
import { renderItem } from "../site/render/item.mjs";
import { createContext } from "../site/render/kit.mjs";
import { redirectPage } from "../site/render/layout.mjs";
import {
  renderBoxesIndex, renderEventsIndex, renderGuidesIndex, renderItemsIndex, renderTagsIndex, renderTiersIndex, renderUpdatesIndex,
} from "../site/render/lists.mjs";
import { renderContribute, renderGame404, renderHub, renderRoot404 } from "../site/render/misc.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = new Set(process.argv.slice(2));
const offline = args.has("--no-icons") || ["1", "true", "yes"].includes(String(process.env.WIKI_NO_ICONS ?? "").toLowerCase());
const WIKI = path.join(root, "dist", "wiki");
const API = path.join(root, "dist", "api");
const started = Date.now();

async function exists(p) {
  try {
    await stat(p);
    return true;
  } catch {
    return false;
  }
}

async function write(file, content) {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, content);
}

const json = (value) => `${JSON.stringify(value)}\n`;

// ------------------------------------------------------------------ start clean
await rm(WIKI, { recursive: true, force: true });
await rm(API, { recursive: true, force: true });
await mkdir(WIKI, { recursive: true });
await mkdir(API, { recursive: true });

// ------------------------------------------------------------------ shared assets
const assetsDir = path.join(root, "site", "assets");
const css = await readFile(path.join(assetsDir, "site.css"), "utf8");
const js = await readFile(path.join(assetsDir, "site.js"), "utf8");
await write(path.join(WIKI, "assets", "site.css"), css);
await write(path.join(WIKI, "assets", "site.js"), js);
await copyFile(path.join(assetsDir, "dreamscape.png"), path.join(WIKI, "assets", "dreamscape.png"));
const assets = {
  css: `/assets/site.css?v=${await shortHash(css)}`,
  js: `/assets/site.js?v=${await shortHash(js)}`,
};

const schemas = await loadSchemas(path.join(root, "schemas"));
const sitemap = ["/"];
const hubGames = [];
const apiGames = [];
let failures = 0;
let pages = 0;

// ------------------------------------------------------------------ one game
async function buildGame(game) {
  const m = await loadGame(root, game, { schemas });
  const out = path.join(WIKI, game);
  console.log(`${game}: ${m.data.source ? `game data from ${m.data.source}` : "no game data, so pages show their writing only"}`);
  for (const w of m.data.warnings) console.log(`  note: ${w}`);

  // Icons: items and boxes.
  const iconIds = [...m.items.values(), ...m.boxes.values()].map((x) => x.icon).filter((id) => id !== null && id !== undefined);
  const icons = await resolveIcons(iconIds, {
    outDir: path.join(out, "icons"),
    cacheDir: path.join(root, ".cache", "icons"),
    offline,
    log: (line) => console.log(`  ${line}`),
  });

  const r = createContext(m, { icons, assets });
  const logoFile = path.join(assetsDir, "games", `${game}.png`);
  if (await exists(logoFile)) {
    const logo = await readFile(logoFile);
    await write(path.join(WIKI, "assets", "games", `${game}.png`), logo);
    r.logo = `/assets/games/${game}.png?v=${await shortHash(logo.toString("base64"))}`;
  } else {
    r.logo = "/assets/dreamscape.png";
  }

  const emit = async (urlPath, render, { index = true } = {}) => {
    let html;
    try {
      html = render();
    } catch (err) {
      failures++;
      console.error(`  error: ${urlPath} didn't build: ${err.stack ?? err.message}`);
      return;
    }
    const rel = urlPath.slice(m.base.length);
    const file = rel.endsWith(".html") ? path.join(out, rel) : path.join(out, rel, "index.html");
    await write(file, html);
    pages++;
    if (index) sitemap.push(urlPath);
  };
  const redirect = async (fromRel, to, title) => {
    await write(path.join(out, fromRel, "index.html"), redirectPage(to, title));
  };

  // The example file the home and contribute pages show.
  const exampleSrc = m.itemPages.get(259) ?? [...m.itemPages.values()][0] ?? null;
  const exampleFile = exampleSrc
    ? { rel: exampleSrc.file, file: exampleSrc.file, data: exampleSrc.data, text: await readFile(path.join(root, exampleSrc.file), "utf8") }
    : null;

  await emit(m.url.home, () => renderHome(r, { exampleFile }));
  await emit(m.url.contribute, () => renderContribute(r, { exampleFile }));
  await emit(`${m.base}404.html`, () => renderGame404(r), { index: false });

  // Indexes.
  await emit(m.url.index("items"), () => renderItemsIndex(r));
  await emit(m.url.index("tags"), () => renderTagsIndex(r));
  await emit(m.url.index("tiers"), () => renderTiersIndex(r));
  await emit(m.url.index("boxes"), () => renderBoxesIndex(r));
  await emit(m.url.index("guides"), () => renderGuidesIndex(r));
  await emit(m.url.index("events"), () => renderEventsIndex(r));
  await emit(m.url.index("updates"), () => renderUpdatesIndex(r));

  // Items, with items/<id>/ sending readers on to items/<slug>/.
  const itemIds = [...new Set([...m.items.keys(), ...m.itemPages.keys()])].sort((a, b) => a - b);
  for (const id of itemIds) {
    const to = m.url.item(id);
    await emit(to, () => renderItem(r, id));
    if (m.itemSlug.get(id) !== String(id)) await redirect(`items/${id}`, to, m.items.get(id)?.name ?? `Item ${id}`);
  }
  for (const key of m.tagKeys) await emit(m.url.tag(key), () => renderTag(r, key));
  for (const id of m.tierIds) {
    const to = m.url.tier(id);
    await emit(to, () => renderTier(r, id));
    if (m.tierSlug.get(id) !== String(id)) await redirect(`tiers/${id}`, to, m.tierName(id));
  }
  for (const id of m.boxIds) await emit(m.url.box(id), () => renderBox(r, id));
  for (const slug of m.guides.keys()) await emit(m.url.guide(slug), () => renderGuide(r, slug));
  for (const ev of m.events.values()) {
    await emit(m.url.event(ev.slug), () => renderEvent(r, ev.slug));
    for (const p of ev.pages) await emit(m.url.eventPage(ev.slug, p.slug), () => renderEventPage(r, p.key));
  }
  for (const slug of m.updates.keys()) await emit(m.url.update(slug), () => renderUpdate(r, slug));

  // Search index: [name, meta, path under the game, kind, tier id, icon id].
  const rel = (url) => url.slice(m.base.length);
  const entries = [];
  const tagCount = new Map();
  const tierCount = new Map();
  for (const it of m.items.values()) {
    tierCount.set(it.tier, (tierCount.get(it.tier) ?? 0) + 1);
    for (const k of new Set(it.effects.map((e) => e.tag))) tagCount.set(k, (tagCount.get(k) ?? 0) + 1);
  }
  const count = (n) => (n ? ` · ${n} item${n === 1 ? "" : "s"}` : "");
  for (const it of m.items.values()) {
    const icon = it.icon !== null && it.icon !== undefined && icons.has(String(it.icon)) ? String(it.icon) : 0;
    entries.push([it.name, [m.tierName(it.tier), it.type].filter(Boolean).join(" · "), rel(m.url.item(it.id)), "i", it.tier, icon]);
  }
  for (const key of m.tagKeys) entries.push([m.tags.get(key)?.name ?? key, `Item tag${count(tagCount.get(key))}`, rel(m.url.tag(key)), "t"]);
  for (const id of m.tierIds) entries.push([m.tierName(id), `Tier${count(tierCount.get(id))}`, rel(m.url.tier(id)), "r", id]);
  for (const id of m.boxIds) {
    const box = m.boxes.get(id);
    const icon = box?.icon !== null && box?.icon !== undefined && icons.has(String(box.icon)) ? String(box.icon) : 0;
    entries.push([box?.name ?? m.boxPages.get(id)?.slug ?? id, `Box${count(box?.contents.length)}`, rel(m.url.box(id)), "b", 0, icon]);
  }
  for (const [slug, g] of m.guides) entries.push([g.data.title, `Guide · ${g.data.category}`, rel(m.url.guide(slug)), "g"]);
  for (const ev of m.events.values()) {
    const st = eventStatus(ev);
    entries.push([eventTitle(ev), `Event${st.text ? ` · ${st.text}` : ""}`, rel(m.url.event(ev.slug)), "e"]);
    for (const p of ev.pages) entries.push([p.page.data.title, eventTitle(ev), rel(m.url.eventPage(ev.slug, p.slug)), "e"]);
  }
  for (const u of m.updates.values()) entries.push([updateTitle(u), `Update${u.data?.date ? ` · ${fmtDate(u.data.date)}` : ""}`, rel(m.url.update(u.slug)), "u"]);
  const tiers = {};
  for (const id of new Set([...m.tierIds, ...[...m.items.values()].map((i) => i.tier)])) tiers[id] = m.tierGradient(id);
  await write(path.join(out, "search.json"), json({ tiers, entries }));

  // Hub card.
  hubGames.push({
    slug: game,
    name: m.name,
    description: m.settings.lede ?? m.settings.description ?? "",
    placeId: m.settings.placeId ?? null,
    logo: r.logo,
  });

  // Public API.
  const apiDir = path.join(API, "v1", game);
  const published = [];
  for (const name of ["meta", "tiers", "items", "tags", "boxes", "events", "updates"]) {
    if (m.data[name] === null || m.data[name] === undefined) continue;
    await write(path.join(apiDir, `${name}.json`), json(m.data[name]));
    published.push(name);
  }
  for (const it of m.items.values()) {
    const tags = [...new Set(it.effects.map((e) => e.tag))].map((k) => m.tags.get(k)).filter(Boolean);
    await write(path.join(apiDir, "items", `${it.id}.json`), json({ item: it, tags }));
  }
  apiGames.push({
    slug: game,
    name: m.name,
    placeId: m.settings.placeId ?? null,
    wiki: `${SITE.url}${m.base}`,
    api: `${SITE.api}/v1/${game}/`,
    files: published,
    placeVersion: m.data.meta?.placeVersion ?? null,
    publishedAt: m.data.meta?.publishedAt ?? null,
  });
}

for (const game of await listGames(root)) await buildGame(game);

// ------------------------------------------------------------------ the site root
await write(path.join(WIKI, "index.html"), renderHub({ games: hubGames, assets }));
await write(path.join(WIKI, "404.html"), renderRoot404({ games: hubGames, assets }));
await write(path.join(WIKI, "robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${SITE.url}/sitemap.xml\n`);
const xmlEsc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
await write(
  path.join(WIKI, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemap.map((u) => `  <url><loc>${xmlEsc(encodeURI(`${SITE.url}${u}`))}</loc></url>`).join("\n")}\n</urlset>\n`,
);

// ------------------------------------------------------------------ the API root
await write(path.join(API, "v1", "games.json"), json({ schema: 1, games: apiGames }));
await write(
  path.join(API, "_headers"),
  "/v1/*\n  Access-Control-Allow-Origin: *\n  Cache-Control: public, max-age=300\n",
);

const secs = ((Date.now() - started) / 1000).toFixed(1);
if (failures) {
  console.error(`\n${failures} page${failures === 1 ? "" : "s"} failed to build. The rest are in dist/wiki/.`);
  process.exit(1);
}
console.log(`\nBuilt ${pages} pages for ${hubGames.length} game${hubGames.length === 1 ? "" : "s"} in ${secs}s: dist/wiki/ and dist/api/.`);
