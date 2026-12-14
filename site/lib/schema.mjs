// A small JSON Schema validator for the subset the page schemas use:
// type, properties, required, additionalProperties, items, enum, pattern,
// minimum, minLength, minItems, minProperties, maxProperties, $ref and $defs.
// Strings marked "x-marks": true take writing marks; the validator lists them
// so the marks lint can read them.
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

export async function loadSchemas(dir) {
  const schemas = new Map();
  for (const name of await readdir(dir)) {
    if (name.endsWith(".schema.json")) {
      schemas.set(name, JSON.parse(await readFile(path.join(dir, name), "utf8")));
    }
  }
  return schemas;
}

const KIND = {
  string: "text",
  number: "a number",
  integer: "a whole number",
  boolean: "true or false",
  array: "a list",
  object: "a group of fields",
  null: "empty",
};

function typeOf(v) {
  if (v === null || v === undefined) return "null";
  if (Array.isArray(v)) return "array";
  if (typeof v === "number") return Number.isInteger(v) ? "integer" : "number";
  return typeof v;
}

function matchesType(v, type) {
  const t = typeOf(v);
  if (type === "number") return t === "number" || t === "integer";
  return t === type;
}

function describe(value) {
  const t = typeOf(value);
  if (t === "null") return "it is empty";
  if (t === "string") return "it is text";
  return `it is ${KIND[t]}`;
}

export function fieldName(p) {
  for (let i = p.length - 1; i >= 0; i--) if (typeof p[i] === "string") return p[i];
  return "this";
}

export function formatPath(p) {
  let out = "";
  for (const part of p) out += typeof part === "number" ? `[${part + 1}]` : out ? `.${part}` : part;
  return out || "the file";
}

/**
 * Validates `value` against `schema`.
 * @returns {{ errors: {path: (string|number)[], key?: string, message: string}[], marks: {path: (string|number)[], text: string}[] }}
 */
export function validate(schemas, schemaName, value) {
  const errors = [];
  const marks = [];
  const root = schemas.get(schemaName);
  if (!root) throw new Error(`No schema named ${schemaName}`);
  walk(root, schemaName, value, [], errors, marks, schemas);
  return { errors, marks };
}

function resolveRef(ref, baseName, schemas) {
  const [file, pointer = ""] = ref.split("#");
  const name = file || baseName;
  let node = schemas.get(name);
  if (!node) throw new Error(`Schema ${name} not found (from ${ref})`);
  for (const part of pointer.split("/").filter(Boolean)) node = node?.[part];
  if (!node) throw new Error(`Schema reference ${ref} not found`);
  return { node, name };
}

function walk(schema, base, value, at, errors, marks, schemas) {
  if (schema.$ref) {
    const { node, name } = resolveRef(schema.$ref, base, schemas);
    return walk(node, name, value, at, errors, marks, schemas);
  }
  const before = errors.length;
  const label = `"${formatPath(at)}"`;

  if (schema.type) {
    const types = Array.isArray(schema.type) ? schema.type : [schema.type];
    if (!types.some((t) => matchesType(value, t))) {
      const want = types.map((t) => KIND[t]).join(" or ");
      errors.push({ path: at, message: `${label} should be ${want}, but ${describe(value)}.` });
      return;
    }
  }

  if (schema.enum && !schema.enum.includes(value)) {
    errors.push({ path: at, message: `${label} should be one of ${schema.enum.join(", ")}.` });
  }

  if (typeof value === "string") {
    if (schema.minLength && value.trim().length < schema.minLength) {
      errors.push({ path: at, message: `${label} is empty.` });
    }
    if (schema.pattern && !new RegExp(schema.pattern).test(value)) {
      errors.push({ path: at, message: schema["x-pattern-message"] ? `${label} ${schema["x-pattern-message"]}` : `${label} has the wrong format.` });
    }
    if (schema["x-marks"] && errors.length === before) marks.push({ path: at, text: value });
  }

  if (typeof value === "number") {
    if (schema.minimum !== undefined && value < schema.minimum) {
      errors.push({ path: at, message: `${label} should be at least ${schema.minimum}.` });
    }
  }

  if (Array.isArray(value)) {
    if (schema.minItems && value.length < schema.minItems) {
      errors.push({ path: at, message: `${label} needs at least ${schema.minItems} ${schema.minItems === 1 ? "entry" : "entries"}.` });
    }
    if (schema.items) value.forEach((v, i) => walk(schema.items, base, v, [...at, i], errors, marks, schemas));
  }

  if (value && typeof value === "object" && !Array.isArray(value)) {
    const props = schema.properties ?? {};
    const keys = Object.keys(value);
    if (schema.minProperties !== undefined || schema.maxProperties !== undefined) {
      const tooFew = schema.minProperties !== undefined && keys.length < schema.minProperties;
      const tooMany = schema.maxProperties !== undefined && keys.length > schema.maxProperties;
      if (tooFew || tooMany) {
        errors.push({ path: at, message: schema["x-count-message"] ? `${label} ${schema["x-count-message"]}` : `${label} has the wrong number of fields.` });
      }
    }
    for (const req of schema.required ?? []) {
      if (!(req in value) || value[req] === null || value[req] === undefined) {
        errors.push({ path: at, missing: req, message: at.length ? `${label} needs "${req}".` : `"${req}" is missing.` });
      }
    }
    for (const key of keys) {
      if (key in props) {
        if (value[key] === null && !(schema.required ?? []).includes(key)) {
          errors.push({ path: [...at, key], message: `"${formatPath([...at, key])}" is empty. Fill it in or remove the line.` });
          continue;
        }
        walk(props[key], base, value[key], [...at, key], errors, marks, schemas);
      } else if (schema.additionalProperties === false) {
        const known = Object.keys(props);
        const close = closest(key, known);
        const hint = close ? ` Did you mean "${close}"?` : ` The fields here are ${known.join(", ")}.`;
        const where = at.length ? ` in ${formatPath(at)}` : "";
        errors.push({ path: at, key, message: `"${key}"${where} is not a field.${hint}` });
      } else if (schema.additionalProperties && typeof schema.additionalProperties === "object") {
        walk(schema.additionalProperties, base, value[key], [...at, key], errors, marks, schemas);
      }
    }
  }
}

/** The known name closest to a misspelled one, if it is close enough. */
function closest(word, options) {
  let best = null;
  let bestScore = Infinity;
  for (const option of options) {
    const d = distance(word.toLowerCase(), option.toLowerCase());
    if (d < bestScore) {
      best = option;
      bestScore = d;
    }
  }
  return bestScore <= Math.max(2, Math.floor(word.length / 3)) ? best : null;
}

function distance(a, b) {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const temp = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = temp;
    }
  }
  return row[b.length];
}
