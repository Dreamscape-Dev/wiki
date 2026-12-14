// Puts one game together: its settings, its data and its page files, with the
// URL of every page and a resolver for [[links]].
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { parse as parseYamlText } from "yaml";
import { loadData } from "./data.mjs";
import { validate } from "./schema.mjs";
import { slugify, uniqueSlugs } from "./util.mjs";
import { readYamlFile } from "./yamlfile.mjs";

export const SITE = {
  url: (process.env.WIKI_SITE_URL || "https://wiki.dreamscape-dev.com").replace(/\/+$/, ""),
  api: (process.env.WIKI_API_URL || "https://api.dreamscape-dev.com").replace(/\/+$/, ""),
  repo: "https://github.com/Dreamscape-Dev/wiki",
  // Dreamscape's public portfolio, where every game's card links to its wiki.
  portfolio: (process.env.WIKI_PORTFOLIO_URL || "https://www.dreamscape-dev.com").replace(/\/+$/, ""),
  branch: "main",
  name: "Dreamscape Wiki",
};

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** Fallback colors for tiers whose data has none, from the approved designs. */
export const TIER_COLORS = {
  "Shop Dropper": ["#8eb0ff", "#c1d9ff"],
  "Shop Furnace": ["#a4dbff", "#c0b3ff"],
  "Shop Upgrader": ["#707aff", "#9cc7ff"],
  "Shop Machine": ["#a6caff", "#b3a0ff"],
  Cosmite: ["#cc74ff", "#906eff"],
  Reincarnation: ["#ffb45d", "#ff8af0"],
  "Shiny Reincarnation": ["#ad77ff", "#ff8af0"],
  "Event Reincarnation": ["#ffd166", "#c6ffcd"],
  "Event Shiny": ["#c8ff80", "#79e6ff"],
  Collectible: ["#83d4ff", "#6fa1ff"],
  Quest: ["#ffe682", "#ff9a57"],
  Gift: ["#ff5c7a", "#ffc85c"],
  Sacred: ["#ad87e7", "#9084e7"],
  Exalted: ["#00ffff"],
  Evolution: ["#ff5242", "#ff823a"],
  "Shiny Evolution": ["#ff77ed", "#38c6ff"],
  "Event Evolution": ["#ff7842", "#ffd166"],
  "Event Shiny Evolution": ["#79e6ff", "#ff77ed"],
  Fusion: ["#4c67ff", "#29ff89"],
  "Shiny Fusion": ["#38c6ff", "#fcff41"],
  Ascension: ["#fff0b3", "#ffa4a4"],
  "Shiny Ascension": ["#ffa070", "#af2eff"],
  Reignited: ["#6a0000", "#ff8800"],
  "Shiny Reignited": ["#2c006a", "#00d2ff"],
  Conglomeration: ["#ff00c1", "#5252ff"],
  Challenge: ["#ff1521", "#ff2e70"],
  Divine: ["#45df57", "#a9ff6f"],
  Exclusive: ["#b459ff", "#ff6cff"],
};

const HEX = /^#[0-9a-f]{6}$/i;

export async function listGames(root) {
  const dir = path.join(root, "games");
  const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
  const games = [];
  for (const e of entries) {
    if (!e.isDirectory() || !SLUG.test(e.name)) continue;
    const file = path.join(dir, e.name, "game.yml");
    try {
      await stat(file);
    } catch {
      continue;
    }
    let order = 0;
    try {
      order = Number(parseYamlText(await readFile(file, "utf8"))?.order) || 0;
    } catch {
      // the checks report a broken game.yml
    }
    games.push({ slug: e.name, order });
  }
  games.sort((a, b) => a.order - b.order || a.slug.localeCompare(b.slug));
  return games.map((g) => g.slug);
}

async function walkYaml(dir, base = dir, out = []) {
  const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
  entries.sort((a, b) => a.name.localeCompare(b.name));
  for (const e of entries) {
    const abs = path.join(dir, e.name);
    if (e.isDirectory()) await walkYaml(abs, base, out);
    else out.push(path.relative(base, abs).replaceAll("\\", "/"));
  }
  return out;
}

/** Works out a page file's kind from where it sits under pages/. */
function kindOf(rel) {
  const parts = rel.split("/");
  const name = parts.at(-1);
  if (!name.endsWith(".yml")) return { kind: null };
  const slug = name.slice(0, -4);
  if (parts.length === 1 && slug === "home") return { kind: "home", slug };
  const folders = { items: "item", tags: "tag", tiers: "tier", boxes: "box", guides: "guide", events: "event", updates: "update" };
  if (parts.length === 2 && folders[parts[0]]) return { kind: folders[parts[0]], slug };
  if (parts.length === 3 && parts[0] === "events") return { kind: "eventPage", slug, parent: parts[1] };
  return { kind: null, slug };
}

export const SCHEMA_FOR = {
  home: "home.schema.json",
  item: "item.schema.json",
  tag: "tag.schema.json",
  tier: "tier.schema.json",
  box: "box.schema.json",
  guide: "guide.schema.json",
  event: "event.schema.json",
  eventPage: "event-page.schema.json",
  update: "update.schema.json",
};

/**
 * Loads a game. With `schemas`, page files that break their schema are left
 * out (the build does this so a broken file never breaks a page); without,
 * every file that parses is kept (the checks report the problems).
 * `fixture: false` ignores the hand-made sample data, which is too small to
 * check ids against.
 */
export async function loadGame(root, game, { schemas = null, fixture = true } = {}) {
  const gameDir = path.join(root, "games", game);
  const config = await readYamlFile(path.join(gameDir, "game.yml"), `games/${game}/game.yml`);
  const settings = config.data && typeof config.data === "object" ? config.data : {};
  const data = await loadData(root, game, { fixture });

  // Page files.
  const pagesDir = path.join(gameDir, "pages");
  const files = [];
  for (const rel of await walkYaml(pagesDir)) {
    const info = kindOf(rel);
    const file = `games/${game}/pages/${rel}`;
    const src = info.kind ? await readYamlFile(path.join(pagesDir, rel), file) : null;
    files.push({ ...info, rel, file, src, data: src?.data ?? null });
  }

  const m = {
    game,
    root,
    base: `/${game}/`,
    name: typeof settings.name === "string" ? settings.name : game,
    settings,
    config,
    data,
    files,
    has: {
      items: !!data.items,
      tiers: !!data.tiers,
      tags: !!data.tags,
      boxes: !!data.boxes,
      events: !!data.events,
      updates: !!data.updates,
    },
  };

  // Data lookups.
  m.tiers = new Map((data.tiers ?? []).map((t, i) => [t.id, { ...t, order: i }]));
  m.items = new Map((data.items ?? []).map((i) => [i.id, i]));
  m.tags = new Map((data.tags ?? []).map((t) => [t.key, t]));
  m.boxes = new Map((data.boxes ?? []).map((b) => [String(b.id), b]));
  const dataEvents = new Map((data.events ?? []).map((e) => [e.id, e]));
  const dataUpdates = new Map((data.updates ?? []).map((u) => [u.slug, u]));

  const valid = (f) => {
    if (!f.src) return false;
    if (f.src.errors.length || !f.data || typeof f.data !== "object" || Array.isArray(f.data)) {
      if (schemas) data.warnings.push(`${f.file} can't be read, so the build leaves it out. Run npm run check to see why.`);
      return false;
    }
    if (schemas && validate(schemas, SCHEMA_FOR[f.kind], f.data).errors.length) {
      data.warnings.push(`${f.file} has errors, so the build leaves it out. Run npm run check to see them.`);
      return false;
    }
    return true;
  };
  const pageFiles = files.filter(valid);
  const first = (list, key) => {
    const map = new Map();
    for (const f of list) {
      const k = key(f);
      if (k !== undefined && k !== null && !map.has(k)) map.set(k, f);
    }
    return map;
  };
  const ofKind = (kind) => pageFiles.filter((f) => f.kind === kind);

  m.home = ofKind("home")[0] ?? null;
  m.itemPages = first(ofKind("item"), (f) => (Number.isInteger(f.data.item) ? f.data.item : null));
  m.tierPages = first(ofKind("tier"), (f) => (Number.isInteger(f.data.tier) ? f.data.tier : null));
  m.tagPages = first(ofKind("tag"), (f) => (typeof f.data.tag === "string" ? f.data.tag : null));
  m.boxPages = first(ofKind("box"), (f) => (f.data.box !== undefined && f.data.box !== null ? String(f.data.box) : null));
  m.guides = first(ofKind("guide").filter((f) => SLUG.test(f.slug) && typeof f.data.title === "string"), (f) => f.slug);
  const eventFiles = first(ofKind("event").filter((f) => SLUG.test(f.slug) && typeof f.data.title === "string"), (f) => f.slug);
  const eventPageFiles = first(ofKind("eventPage").filter((f) => SLUG.test(f.slug) && typeof f.data.title === "string"), (f) => `${f.parent}/${f.slug}`);
  const updateFiles = first(ofKind("update").filter((f) => typeof f.data.update === "string"), (f) => f.data.update);

  // Slugs from names, de-duplicated.
  m.itemSlug = uniqueSlugs([...m.items.values()].sort((a, b) => a.id - b.id), "item");
  for (const id of m.itemPages.keys()) if (!m.itemSlug.has(id)) m.itemSlug.set(id, String(id));
  m.tierSlug = uniqueSlugs([...m.tiers.values()], "tier");
  for (const id of m.tierPages.keys()) if (!m.tierSlug.has(id)) m.tierSlug.set(id, String(id));
  m.boxSlug = uniqueSlugs([...m.boxes.values()].map((b) => ({ id: String(b.id), name: b.name })), "box");
  for (const [id, f] of m.boxPages) if (!m.boxSlug.has(id)) m.boxSlug.set(id, f.slug);
  // Every tag, tier, box, event and update the wiki has a page for: from the data, from page files, or both.
  m.tagKeys = [...new Set([...m.tags.keys(), ...m.tagPages.keys()])];
  const tagSlugs = new Map();
  const usedTagSlugs = new Set();
  for (const key of m.tagKeys) {
    const base = slugify(key) || "tag";
    let slug = base;
    for (let n = 2; usedTagSlugs.has(slug); n++) slug = `${base}-${n}`;
    usedTagSlugs.add(slug);
    tagSlugs.set(key, slug);
  }
  m.tagSlug = (key) => tagSlugs.get(key) ?? (slugify(key) || "tag");
  m.tierIds = [...new Set([...m.tiers.keys(), ...m.tierPages.keys()])];
  m.boxIds = [...new Set([...m.boxes.keys(), ...m.boxPages.keys()])];

  m.events = new Map();
  const claimed = new Set();
  for (const [slug, f] of eventFiles) {
    const dataId = typeof f.data.event === "string" ? f.data.event : slug;
    const ev = dataEvents.get(dataId) ?? null;
    if (ev) claimed.add(ev.id);
    m.events.set(slug, { slug, page: f, data: ev, pages: [] });
  }
  for (const ev of data.events ?? []) {
    if (!claimed.has(ev.id) && !m.events.has(ev.id) && SLUG.test(ev.id)) m.events.set(ev.id, { slug: ev.id, page: null, data: ev, pages: [] });
  }
  m.eventPages = new Map();
  for (const [key, f] of eventPageFiles) {
    const parent = m.events.get(f.parent);
    if (!parent?.page) continue;
    const entry = { key, slug: f.slug, event: parent, page: f };
    m.eventPages.set(key, entry);
    parent.pages.push(entry);
  }
  for (const ev of m.events.values()) {
    const listed = Array.isArray(ev.page?.data.pages) ? ev.page.data.pages : [];
    ev.pages.sort((a, b) => {
      const ia = listed.indexOf(a.slug);
      const ib = listed.indexOf(b.slug);
      return (ia < 0 ? 1e6 : ia) - (ib < 0 ? 1e6 : ib) || (a.page.data.order ?? 0) - (b.page.data.order ?? 0) || a.slug.localeCompare(b.slug);
    });
  }
  m.eventByDataId = new Map();
  for (const ev of m.events.values()) if (ev.data) m.eventByDataId.set(ev.data.id, ev);

  m.updates = new Map();
  for (const u of data.updates ?? []) if (SLUG.test(u.slug)) m.updates.set(u.slug, { slug: u.slug, data: u, page: updateFiles.get(u.slug) ?? null });
  for (const [slug, f] of updateFiles) if (!m.updates.has(slug) && SLUG.test(slug)) m.updates.set(slug, { slug, data: null, page: f });

  // URLs. null means the wiki has no such page.
  const b = m.base;
  m.url = {
    home: b,
    contribute: `${b}contribute/`,
    index: (kind) => `${b}${kind}/`,
    item: (id) => (m.itemSlug.has(id) ? `${b}items/${m.itemSlug.get(id)}/` : null),
    tier: (id) => (m.tierSlug.has(id) ? `${b}tiers/${m.tierSlug.get(id)}/` : null),
    tag: (key) => (m.tags.has(key) || m.tagPages.has(key) ? `${b}tags/${m.tagSlug(key)}/` : null),
    box: (id) => (m.boxSlug.has(String(id)) ? `${b}boxes/${m.boxSlug.get(String(id))}/` : null),
    guide: (slug) => (m.guides.has(slug) ? `${b}guides/${slug}/` : null),
    event: (slug) => (m.events.has(slug) ? `${b}events/${slug}/` : null),
    eventPage: (slug, page) => (m.eventPages.has(`${slug}/${page}`) ? `${b}events/${slug}/${page}/` : null),
    update: (slug) => (m.updates.has(slug) ? `${b}updates/${slug}/` : null),
  };

  // Tag key lookups are case-insensitive as a convenience; the checks still ask for the exact key.
  m.findTagKey = (key) => {
    if (m.tags.has(key) || m.tagPages.has(key)) return key;
    const lower = String(key).toLowerCase();
    return m.tagKeys.find((k) => k.toLowerCase() === lower) ?? null;
  };
  m.findEvent = (slug) => m.events.get(slug) ?? m.eventByDataId.get(slug) ?? null;
  m.findGuideByTitle = (category, title) => {
    const c = category.trim().toLowerCase();
    const t = title.trim().toLowerCase();
    for (const [slug, f] of m.guides) {
      if (String(f.data.category).toLowerCase() === c && String(f.data.title).toLowerCase() === t) return slug;
    }
    return null;
  };

  m.tierColors = (id) => {
    const tier = m.tiers.get(id);
    const colors = Array.isArray(tier?.colors) ? tier.colors.filter((c) => HEX.test(c)) : [];
    if (colors.length) return colors.slice(0, 2);
    return TIER_COLORS[tier?.name] ?? ["#3a4d6b", "#24364f"];
  };
  m.tierGradient = (id) => {
    const c = m.tierColors(id);
    return c.length === 1 || c[0] === c[1] ? c[0] : `linear-gradient(135deg,${c[0]},${c[1]})`;
  };
  m.tierName = (id) => m.tiers.get(id)?.name ?? (id === undefined || id === null ? "" : `Tier ${id}`);

  return m;
}

/**
 * Resolves the target of a [[link]].
 * @returns {{ ok: true, href: string|null, text: string, item?: object } | { ok: false, error: string, text: string }}
 */
export function resolveLink(m, raw) {
  const [targetPart, ...rest] = raw.split("|");
  const custom = rest.length ? rest.join("|").trim() : null;
  const target = targetPart.trim();
  const colon = target.indexOf(":");
  const done = (href, text, extra = {}) => ({ ok: true, href, text: custom || text, ...extra });
  const fail = (error, text) => ({ ok: false, error, text: custom || text });

  if (colon < 0) {
    const slash = target.indexOf("/");
    if (slash < 0) return fail(`[[${target}]] is not a link. Write [[item:260]], [[tag:Fire]], [[guide:reincarnating]] or [[Category/Title]].`, target);
    const category = target.slice(0, slash);
    const title = target.slice(slash + 1);
    const slug = m.findGuideByTitle(category, title);
    if (!slug) return fail(`No guide in ${category} is called "${title}".`, title);
    return done(m.url.guide(slug), m.guides.get(slug).data.title);
  }

  const kind = target.slice(0, colon).trim();
  const value = target.slice(colon + 1).trim();
  if (!value) return fail(`[[${kind}:]] needs something after the colon, like [[item:260]] or [[tag:Fire]].`, kind);
  switch (kind) {
    case "item": {
      if (!/^\d+$/.test(value)) return fail(`"${value}" is not an item id. Item links use the number, like [[item:260]].`, value);
      const id = Number(value);
      const item = m.items.get(id);
      if (item) return done(m.url.item(id), item.name, { item });
      if (m.has.items) return fail(`There is no item ${id} in the game data.`, `Item ${id}`);
      return done(m.url.item(id), `Item ${id}`, { unchecked: true });
    }
    case "tag": {
      const key = m.findTagKey(value);
      if (key) return done(m.url.tag(key), m.tags.get(key)?.name || key);
      if (m.has.tags) return fail(`There is no item tag "${value}" in the game data.`, value);
      return done(null, value, { unchecked: true });
    }
    case "tier": {
      if (!/^\d+$/.test(value)) return fail(`"${value}" is not a tier id. Tier links use the number, like [[tier:6]].`, value);
      const id = Number(value);
      if (m.tiers.has(id) || m.tierPages.has(id)) return done(m.url.tier(id), m.tierName(id));
      if (m.has.tiers) return fail(`There is no tier ${id} in the game data.`, `Tier ${id}`);
      return done(null, `Tier ${id}`, { unchecked: true });
    }
    case "box": {
      const box = m.boxes.get(value);
      if (box || m.boxPages.has(value)) return done(m.url.box(value), box?.name ?? value);
      if (m.has.boxes) return fail(`There is no box "${value}" in the game data.`, value);
      return done(null, value, { unchecked: true });
    }
    case "event": {
      const [slug, page, extra] = value.split("/");
      if (extra !== undefined) return fail(`[[event:${value}]] has too many parts. Write [[event:winter-2026]] or [[event:winter-2026/ice-fishing]].`, value);
      const ev = m.findEvent(slug);
      if (!ev) return fail(`There is no event "${slug}".`, slug);
      if (page === undefined) return done(m.url.event(ev.slug), ev.page?.data.title ?? ev.data?.name ?? ev.slug);
      const sub = m.eventPages.get(`${ev.slug}/${page}`);
      if (!sub) return fail(`The event "${ev.slug}" has no page "${page}".`, page);
      return done(m.url.eventPage(ev.slug, page), sub.page.data.title);
    }
    case "update": {
      const u = m.updates.get(value);
      if (u) return done(m.url.update(value), u.data?.title ?? value);
      if (m.has.updates) return fail(`There is no update "${value}" in the game data.`, value);
      return done(null, value, { unchecked: true });
    }
    case "guide": {
      if (m.guides.has(value)) return done(m.url.guide(value), m.guides.get(value).data.title);
      return fail(`There is no guide "${value}". Guides live in pages/guides/<slug>.yml.`, value);
    }
    default:
      return fail(`"${kind}:" is not a link type. Use item, tag, tier, box, event, update or guide.`, value);
  }
}
