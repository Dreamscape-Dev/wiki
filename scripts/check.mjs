// npm run check: checks every page file of every game.
//
// Each file is checked against its schema in schemas/ (unknown fields are
// errors), its writing is checked for marks that don't work, and every
// [[link]] and id has to exist. Ids and links into the game data are only
// checked when the data is there: games/<game>/data/ or .local-data/<game>/,
// or the folder WIKI_DATA names (docs/DATA.md says where it comes from).
//
// Prints one line per problem as file:line: error|warning: message and exits
// with 1 when there is any error. On GitHub Actions the lines also show up on
// the pull request's files.
import path from "node:path";
import { fileURLToPath } from "node:url";
import { lintGame } from "../site/lib/lint.mjs";
import { listGames, loadGame } from "../site/lib/model.mjs";
import { loadSchemas } from "../site/lib/schema.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const onActions = process.env.GITHUB_ACTIONS === "true";

function annotate(p) {
  if (!onActions) return;
  const clean = (s) => String(s).replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A");
  console.log(`::${p.level === "error" ? "error" : "warning"} file=${clean(p.file)},line=${p.line ?? 1}::${clean(p.message)}`);
}

const schemas = await loadSchemas(path.join(root, "schemas"));
const games = await listGames(root);
if (!games.length) {
  console.error("error: no games found. Each game needs games/<game>/game.yml.");
  process.exit(1);
}

let errors = 0;
let warnings = 0;
let files = 0;
for (const game of games) {
  // The hand-made fixture only holds a few items, so ids are checked against real data or none.
  const m = await loadGame(root, game, { fixture: false });
  files += m.files.length + 1;
  const source = m.data.source
    ? `game data from ${m.data.source}`
    : "no game data here, so ids and links into the data are not checked";
  console.log(`${game}: ${m.files.length} page file${m.files.length === 1 ? "" : "s"}, ${source}`);
  for (const w of m.data.warnings) console.log(`  note: ${w}`);

  const problems = lintGame(m, schemas).sort((a, b) => a.file.localeCompare(b.file) || (a.line ?? 0) - (b.line ?? 0));
  for (const p of problems) {
    console.log(`${p.file}:${p.line ?? 1}: ${p.level}: ${p.message}`);
    annotate(p);
    if (p.level === "error") errors++;
    else warnings++;
  }
}

const summary = `${files} file${files === 1 ? "" : "s"} checked: ${errors} error${errors === 1 ? "" : "s"}, ${warnings} warning${warnings === 1 ? "" : "s"}.`;
if (errors) {
  console.log(`\n${summary} Fix the errors above, then run npm run check again.`);
  process.exit(1);
}
console.log(`\n${summary}`);
