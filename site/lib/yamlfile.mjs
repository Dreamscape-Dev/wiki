// Reads a YAML page file and keeps enough of its parse tree to point an
// error at the right line.
import { readFile } from "node:fs/promises";
import { isMap, isPair, isScalar, LineCounter, parseDocument } from "yaml";

/**
 * @returns {{ file: string, text: string, data: any, doc: any, lc: LineCounter, errors: {line: number, message: string}[] }}
 */
export async function readYamlFile(absPath, file) {
  const text = await readFile(absPath, "utf8");
  return parseYaml(text, file);
}

export function parseYaml(text, file) {
  const lc = new LineCounter();
  const doc = parseDocument(text, { lineCounter: lc, prettyErrors: false, uniqueKeys: true });
  const errors = [];
  for (const err of doc.errors) {
    const line = err.linePos?.[0]?.line ?? (err.pos ? lc.linePos(err.pos[0]).line : 1);
    errors.push({ line, message: `This is not valid YAML: ${firstLine(err.message)}` });
  }
  let data = null;
  if (!errors.length) {
    try {
      data = doc.toJS({ maxAliasCount: 50 });
    } catch (err) {
      errors.push({ line: 1, message: `This is not valid YAML: ${firstLine(err.message)}` });
    }
  }
  return { file, text, data, doc, lc, errors };
}

function firstLine(message) {
  return String(message).split("\n")[0].replace(/ at line \d+, column \d+:?$/, "");
}

function lineAt(src, offset) {
  return src.lc.linePos(offset).line;
}

/** The node at a path like ["sections", 2, "text"], or the nearest ancestor that exists. */
function nodeAt(src, path) {
  let node = src.doc.contents;
  let found = node;
  for (const key of path) {
    if (!node || typeof node !== "object" || !("items" in node)) break;
    let next;
    if (isMap(node)) {
      const pair = node.items.find((p) => isPair(p) && keyOf(p) === String(key));
      next = pair?.value ?? pair?.key;
    } else {
      next = node.items[key];
    }
    if (!next) break;
    node = next;
    found = node;
  }
  return found;
}

function keyOf(pair) {
  return isScalar(pair.key) ? String(pair.key.value) : String(pair.key);
}

/** Line of the value at a path; falls back to the nearest ancestor. */
export function lineOf(src, path) {
  if (!src?.doc) return 1;
  const node = nodeAt(src, path);
  return node?.range ? lineAt(src, node.range[0]) : 1;
}

/** Line of a key inside the map at a path (for unknown or misspelled fields). */
export function keyLineOf(src, path, key) {
  if (!src?.doc) return 1;
  const node = nodeAt(src, path);
  if (isMap(node)) {
    const pair = node.items.find((p) => isPair(p) && keyOf(p) === String(key));
    if (pair?.key?.range) return lineAt(src, pair.key.range[0]);
  }
  return node?.range ? lineAt(src, node.range[0]) : 1;
}

/** Line where `needle` first appears inside the value at a path, for errors inside long text. */
export function textLineOf(src, path, needle) {
  if (!src?.doc) return 1;
  const node = nodeAt(src, path);
  if (node?.range && needle) {
    const start = node.range[0];
    const end = node.range[2] ?? node.range[1];
    const at = src.text.indexOf(needle, start);
    if (at >= 0 && at <= end) return lineAt(src, at);
  }
  return node?.range ? lineAt(src, node.range[0]) : 1;
}
