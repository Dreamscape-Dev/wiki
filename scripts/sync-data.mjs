// Copies the newest published game data into games/<game>/data/.
//
//   node scripts/sync-data.mjs              every game folder
//   node scripts/sync-data.mjs reincarnated one game
//
// The feed is private: Dreamscape keeps the newest copy of what each live game
// published (see docs/DATA.md), and only this repository's scheduled sync can
// read it. Its address and key come from the WIKI_FEED_URL and
// WIKI_FEED_SECRET repository secrets.
// Nothing is written unless the feed holds a newer game version than the repo,
// so running it often is harmless.
import { appendFile, mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const FEED_URL = (process.env.WIKI_FEED_URL ?? "").replace(/\/+$/, "");
const FEED_SECRET = (process.env.WIKI_FEED_SECRET ?? "").trim();
const LISTS = ["tiers", "items", "tags", "boxes", "events", "updates"];
const SLUG = /^[a-z0-9-]+$/;

async function listGames() {
  const entries = await readdir("games", { withFileTypes: true }).catch(() => []);
  return entries.filter((e) => e.isDirectory() && SLUG.test(e.name)).map((e) => e.name);
}

async function versionInRepo(game) {
  try {
    const meta = JSON.parse(await readFile(path.join("games", game, "data", "meta.json"), "utf8"));
    return Number.isInteger(meta.placeVersion) ? meta.placeVersion : 0;
  } catch {
    return 0;
  }
}

function validate(game, doc) {
  if (!doc || typeof doc !== "object") throw new Error("the feed did not return an object");
  const meta = doc.meta;
  if (!meta || meta.schema !== 1) throw new Error(`unknown schema ${meta?.schema}`);
  if (meta.game !== game) throw new Error(`the feed is for "${meta.game}", not "${game}"`);
  if (!Number.isInteger(meta.placeVersion) || meta.placeVersion <= 0) throw new Error("meta.placeVersion is not a positive integer");
  for (const key of LISTS) if (!Array.isArray(doc[key])) throw new Error(`"${key}" is missing or not a list`);
  if (doc.items.length === 0) throw new Error("the feed has no items");
}

async function sync(game) {
  const res = await fetch(`${FEED_URL}/${game}`, {
    headers: { accept: "application/json", authorization: `Bearer ${FEED_SECRET}` },
  });
  if (res.status === 404) return { game, status: "none", note: "nothing published yet" };
  if (res.status === 401) throw new Error(`the feed refused the key (401). WIKI_FEED_SECRET must match the server's.`);
  if (!res.ok) throw new Error(`the feed answered ${res.status}`);
  const doc = await res.json();
  validate(game, doc);

  const have = await versionInRepo(game);
  const version = doc.meta.placeVersion;
  if (version <= have) return { game, status: "current", note: `already at version ${have}` };

  const dir = path.join("games", game, "data");
  await mkdir(dir, { recursive: true });
  for (const key of ["meta", ...LISTS]) {
    await writeFile(path.join(dir, `${key}.json`), JSON.stringify(doc[key], null, 2) + "\n");
  }
  return { game, status: "updated", version, note: `version ${have || "none"} to ${version}` };
}

if (!FEED_URL || !FEED_SECRET) {
  const missing = FEED_URL ? "WIKI_FEED_SECRET" : "WIKI_FEED_URL";
  console.error(`${missing} is not set. Only the scheduled sync can fetch game data; docs/DATA.md says how to build without it.`);
  process.exit(1);
}

const asked = process.argv.slice(2);
for (const game of asked) if (!SLUG.test(game)) throw new Error(`"${game}" is not a game folder name`);
const games = asked.length ? asked : await listGames();

const updated = [];
let failed = false;
for (const game of games) {
  try {
    const result = await sync(game);
    console.log(`${game}: ${result.note}`);
    if (result.status === "updated") updated.push(`${game} ${result.version}`);
  } catch (error) {
    failed = true;
    console.error(`${game}: ${error.message}`);
  }
}

if (process.env.GITHUB_OUTPUT) {
  await appendFile(process.env.GITHUB_OUTPUT, `changed=${updated.length > 0}\nsummary=${updated.join(", ")}\n`);
}
if (failed) process.exitCode = 1;
