// Loads a game's published data (docs/DATA.md). The first folder that has any
// of the files wins:
//   games/<game>/data/          what the sync commits
//   .local-data/<game>/         Testing data for local work, never committed
//   .local-data/<game>-fixture/ a small hand-made set
// WIKI_DATA=<folder> picks a folder outright. Missing files leave that part
// empty; the site then skips the blocks built from it.
import { access, readFile } from "node:fs/promises";
import path from "node:path";

export const DATA_FILES = ["meta", "tiers", "items", "tags", "boxes", "events", "updates"];

async function exists(p) {
  try {
    await access(p);
    return true;
  } catch {
    return false;
  }
}

/** Where to look, in order. `fixture: false` leaves out the hand-made sample. */
export function dataFolders(root, game, { fixture = true } = {}) {
  if (process.env.WIKI_DATA) return [path.resolve(root, process.env.WIKI_DATA)];
  return [
    path.join(root, "games", game, "data"),
    path.join(root, ".local-data", game),
    ...(fixture ? [path.join(root, ".local-data", `${game}-fixture`)] : []),
  ];
}

export async function loadData(root, game, { fixture = true } = {}) {
  const warnings = [];
  let dir = null;
  for (const candidate of dataFolders(root, game, { fixture })) {
    for (const name of DATA_FILES) {
      if (await exists(path.join(candidate, `${name}.json`))) {
        dir = candidate;
        break;
      }
    }
    if (dir) break;
  }

  const data = { source: dir ? path.relative(root, dir).replaceAll("\\", "/") : null, warnings };
  for (const name of DATA_FILES) data[name] = null;
  if (!dir) return data;

  for (const name of DATA_FILES) {
    const file = path.join(dir, `${name}.json`);
    if (!(await exists(file))) {
      warnings.push(`${data.source}/${name}.json is missing; pages skip what it would add.`);
      continue;
    }
    try {
      const value = JSON.parse(await readFile(file, "utf8"));
      const ok = name === "meta" ? value && typeof value === "object" && !Array.isArray(value) : Array.isArray(value);
      if (!ok) throw new Error(name === "meta" ? "it should be an object" : "it should be a list");
      data[name] = value;
    } catch (err) {
      warnings.push(`${data.source}/${name}.json can't be read (${err.message}); pages skip what it would add.`);
    }
  }
  clean(data, warnings);
  return data;
}

/** Drops entries without the fields the site relies on, so one bad entry never breaks a build. */
function clean(data, warnings) {
  const keep = (name, test) => {
    if (!data[name]) return;
    const before = data[name].length;
    data[name] = data[name].filter((entry) => entry && typeof entry === "object" && test(entry));
    const dropped = before - data[name].length;
    if (dropped) warnings.push(`${data.source}/${name}.json: skipped ${dropped} entr${dropped === 1 ? "y" : "ies"} without the required fields.`);
  };
  keep("tiers", (t) => Number.isInteger(t.id) && typeof t.name === "string");
  keep("items", (i) => Number.isInteger(i.id) && typeof i.name === "string");
  keep("tags", (t) => typeof t.key === "string");
  keep("boxes", (b) => (typeof b.id === "string" || Number.isInteger(b.id)) && typeof b.name === "string");
  keep("events", (e) => typeof e.id === "string" && typeof e.name === "string");
  keep("updates", (u) => typeof u.slug === "string" && typeof u.title === "string");
  for (const item of data.items ?? []) {
    for (const list of ["creators", "sources", "stats", "effects"]) if (!Array.isArray(item[list])) item[list] = [];
    item.effects = item.effects.filter((e) => e && typeof e.tag === "string");
    for (const e of item.effects) if (!Array.isArray(e.params)) e.params = [];
  }
  for (const box of data.boxes ?? []) {
    box.id = String(box.id);
    if (!Array.isArray(box.contents)) box.contents = [];
    if (!Array.isArray(box.sources)) box.sources = [];
  }
  for (const event of data.events ?? []) {
    if (!Array.isArray(event.items)) event.items = [];
    if (!Array.isArray(event.currencies)) event.currencies = [];
  }
  for (const update of data.updates ?? []) {
    if (!Array.isArray(update.sections)) update.sections = [];
    if (!Array.isArray(update.items)) update.items = [];
    for (const s of update.sections) if (!Array.isArray(s.lines)) s.lines = [];
  }
}
