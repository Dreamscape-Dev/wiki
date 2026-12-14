// Every check `npm run check` runs on one game: each page file against its
// schema, the marks in its writing, and the ids and links it refers to.
import { lintMarks } from "./marks.mjs";
import { resolveLink, SCHEMA_FOR } from "./model.mjs";
import { validate } from "./schema.mjs";
import { slugify } from "./util.mjs";
import { keyLineOf, lineOf, textLineOf } from "./yamlfile.mjs";

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export function lintGame(m, schemas) {
  const out = [];
  const report = (level, src, line, message) => out.push({ level, file: src.file, line, message });
  const error = (src, line, message) => report("error", src, line, message);
  const warn = (src, line, message) => report("warning", src, line, message);

  // game.yml
  const config = m.config;
  if (config.errors.length) {
    for (const e of config.errors) error(config, e.line, e.message);
  } else if (!config.data || typeof config.data !== "object" || Array.isArray(config.data)) {
    error(config, 1, "game.yml should hold fields like name: and placeId:.");
  } else {
    schemaErrors(config, validate(schemas, "game.schema.json", config.data).errors, error);
    for (const [i, card] of (config.data.browse ?? []).entries()) {
      if (card && typeof card.to === "string" && !browseTarget(m, card.to)) {
        warn(config, lineOf(config, ["browse", i, "to"]), `"${card.to}" doesn't lead to a page yet, so the home page leaves this card out.`);
      }
      if (card && Number.isInteger(card.icon) && m.has.items && !m.items.has(card.icon)) {
        warn(config, lineOf(config, ["browse", i, "icon"]), `There is no item ${card.icon} in the game data, so the card has no picture.`);
      }
      if (card && typeof card.icon === "string" && card.icon.startsWith("box:") && m.has.boxes && !m.boxes.has(card.icon.slice(4))) {
        warn(config, lineOf(config, ["browse", i, "icon"]), `There is no box "${card.icon.slice(4)}" in the game data, so the card has no picture.`);
      }
    }
  }

  const seen = new Map();
  for (const f of m.files) {
    if (!f.kind) {
      error(f, 1, f.rel.endsWith(".yaml")
        ? "Page files end in .yml, not .yaml."
        : "This file is not in a place the wiki reads. See docs/PAGES.md for where each kind of page lives.");
      continue;
    }
    const src = f.src;
    if (src.errors.length) {
      for (const e of src.errors) error(src, e.line, e.message);
      continue;
    }
    if (!f.data || typeof f.data !== "object" || Array.isArray(f.data)) {
      error(src, 1, "A page file should hold fields like title: or item:, one per line.");
      continue;
    }
    if (!SLUG.test(f.slug)) error(src, 1, `The file name "${f.slug}.yml" should be lower-case words joined by hyphens, like reincarnating.yml.`);

    const { errors, marks } = validate(schemas, SCHEMA_FOR[f.kind], f.data);
    schemaErrors(src, errors, error);
    for (const { path, text } of marks) {
      for (const p of lintMarks(text, m)) error(src, textLineOf(src, path, p.needle), p.message);
    }
    if (errors.length) continue;
    checkPage(m, f, error, warn, seen);
  }
  return out;
}

function schemaErrors(src, errors, error) {
  for (const e of errors) error(src, e.key ? keyLineOf(src, e.path, e.key) : lineOf(src, e.path), e.message);
}

/** Where a game.yml browse card leads, or null. */
export function browseTarget(m, to) {
  const [head, query = ""] = to.split("?");
  if (["items", "tags", "tiers", "boxes", "guides", "events", "updates"].includes(head)) {
    return `${m.url.index(head)}${query ? `?${query}` : ""}`;
  }
  const r = resolveLink(m, to);
  return r.ok ? r.href : null;
}

function checkPage(m, f, error, warn, seen) {
  const src = f.src;
  const d = f.data;
  const at = (path) => lineOf(src, path);
  const once = (key, path, what) => {
    if (seen.has(key)) error(src, at(path), `${what} already has a page file: ${seen.get(key)}.`);
    else seen.set(key, src.file);
  };
  const itemExists = (id, path) => {
    if (m.has.items && !m.items.has(id)) error(src, at(path), `There is no item ${id} in the game data.`);
  };

  switch (f.kind) {
    case "home": {
      if (d.spotlight !== undefined) itemExists(d.spotlight, ["spotlight"]);
      for (const [i, slug] of (d.guides ?? []).entries()) {
        if (!m.guides.has(slug)) error(src, at(["guides", i]), `There is no guide "${slug}". Guides live in pages/guides/<slug>.yml.`);
      }
      break;
    }
    case "item": {
      once(`item:${d.item}`, ["item"], `Item ${d.item}`);
      if (f.slug !== String(d.item)) error(src, at(["item"]), `This file is for item ${d.item}, so it should be named ${d.item}.yml.`);
      itemExists(d.item, ["item"]);
      break;
    }
    case "tag": {
      once(`tag:${d.tag}`, ["tag"], `The tag ${d.tag}`);
      const expected = slugify(d.tag);
      if (f.slug !== expected) error(src, at(["tag"]), `This file is for the tag ${d.tag}, so it should be named ${expected}.yml.`);
      if (m.has.tags && !m.tags.has(d.tag)) {
        const lower = d.tag.toLowerCase();
        const close = [...m.tags.keys()].find((k) => k.toLowerCase() === lower);
        error(src, at(["tag"]), close ? `The tag is spelled "${close}" in the game data.` : `There is no item tag "${d.tag}" in the game data.`);
      }
      for (const [i, key] of (d.related ?? []).entries()) {
        if (m.has.tags && !m.tags.has(key) && !m.tagPages.has(key)) error(src, at(["related", i]), `There is no item tag "${key}" in the game data.`);
      }
      for (const [li, list] of (d.lists ?? []).entries()) {
        for (const [ii, entry] of list.items.entries()) itemExists(entry.item, ["lists", li, "items", ii, "item"]);
      }
      if (d.column && m.has.items && m.tags.has(d.tag)) {
        const has = [...m.items.values()].some((item) => item.effects.some((e) => e.tag === d.tag && e.params[d.column.param - 1] !== undefined));
        if (!has) warn(src, at(["column", "param"]), `No item's ${d.tag} effect has a value number ${d.column.param}, so the "${d.column.label}" column stays empty.`);
      }
      break;
    }
    case "tier": {
      once(`tier:${d.tier}`, ["tier"], `Tier ${d.tier}`);
      if (f.slug !== String(d.tier)) error(src, at(["tier"]), `This file is for tier ${d.tier}, so it should be named ${d.tier}.yml.`);
      if (m.has.tiers && !m.tiers.has(d.tier)) error(src, at(["tier"]), `There is no tier ${d.tier} in the game data.`);
      for (const [i, id] of (d.related ?? []).entries()) {
        if (m.has.tiers && !m.tiers.has(id)) error(src, at(["related", i]), `There is no tier ${id} in the game data.`);
      }
      break;
    }
    case "box": {
      const id = String(d.box);
      once(`box:${id}`, ["box"], `The box ${id}`);
      const box = m.boxes.get(id);
      if (m.has.boxes && !box) error(src, at(["box"]), `There is no box "${id}" in the game data.`);
      if (box && f.slug !== slugify(box.name)) error(src, at(["box"]), `This file is for the ${box.name}, so it should be named ${slugify(box.name)}.yml.`);
      break;
    }
    case "guide": {
      for (const [i, slug] of (d.related ?? []).entries()) {
        if (!m.guides.has(slug)) error(src, at(["related", i]), `There is no guide "${slug}".`);
        if (slug === f.slug) error(src, at(["related", i]), "A guide can't list itself as related.");
      }
      const sameTitle = [...m.guides.entries()].find(([slug, g]) => slug !== f.slug && g.data.category === d.category && String(g.data.title).toLowerCase() === String(d.title).toLowerCase());
      if (sameTitle) error(src, at(["title"]), `The guide ${sameTitle[1].file} has the same category and title, so [[${d.category}/${d.title}]] can't tell them apart.`);
      break;
    }
    case "event": {
      if (d.event !== undefined && m.has.events && !m.eventByDataId.has(d.event) && !(m.data.events ?? []).some((e) => e.id === d.event)) {
        error(src, at(["event"]), `There is no event "${d.event}" in the game data.`);
      }
      if (d.dates?.start && d.dates?.end && d.dates.end < d.dates.start) error(src, at(["dates", "end"]), "The event ends before it starts.");
      const ev = m.events.get(f.slug);
      const files = new Set((ev?.pages ?? []).map((p) => p.slug));
      for (const [i, slug] of (d.pages ?? []).entries()) {
        if (!files.has(slug)) error(src, at(["pages", i]), `There is no page "${slug}" for this event. In-depth pages live in pages/events/${f.slug}/${slug}.yml.`);
      }
      for (const slug of files) {
        if (!(d.pages ?? []).includes(slug)) warn(src, at(["title"]), `pages/events/${f.slug}/${slug}.yml is not in "pages:", so it is listed last.`);
      }
      break;
    }
    case "eventPage": {
      const parent = m.events.get(f.parent);
      if (!parent?.page) error(src, 1, `There is no event page pages/events/${f.parent}.yml for this page to sit under.`);
      for (const [i, slug] of (d.related ?? []).entries()) {
        if (!m.eventPages.has(`${f.parent}/${slug}`) && !m.guides.has(slug)) {
          error(src, at(["related", i]), `"${slug}" is neither another page of this event nor a guide.`);
        }
      }
      break;
    }
    case "update": {
      once(`update:${d.update}`, ["update"], `The update ${d.update}`);
      if (m.has.updates && !(m.data.updates ?? []).some((u) => u.slug === d.update)) {
        error(src, at(["update"]), `There is no update "${d.update}" in the game data.`);
      }
      break;
    }
  }

  for (const [si, section] of (d.sections ?? []).entries()) {
    const base = ["sections", si];
    if (section.table) {
      const width = section.table.columns.length;
      for (const [ri, row] of section.table.rows.entries()) {
        if (row.length !== width) error(src, at([...base, "table", "rows", ri]), `This row has ${row.length} cell${row.length === 1 ? "" : "s"}, but the table has ${width} columns.`);
      }
    }
    const show = section.show;
    if (show) {
      const where = [...base, "show", Object.keys(show)[0]];
      if (show.items) for (const [i, id] of show.items.entries()) itemExists(id, [...where, i]);
      if (show.tier !== undefined && m.has.tiers && !m.tiers.has(show.tier)) error(src, at(where), `There is no tier ${show.tier} in the game data.`);
      if (show.tag !== undefined && m.has.tags && !m.tags.has(show.tag)) error(src, at(where), `There is no item tag "${show.tag}" in the game data.`);
      if (show.box !== undefined && m.has.boxes && !m.boxes.has(String(show.box))) error(src, at(where), `There is no box "${show.box}" in the game data.`);
      if (show.event !== undefined && !m.findEvent(show.event)) error(src, at(where), `There is no event "${show.event}".`);
    }
  }
}
