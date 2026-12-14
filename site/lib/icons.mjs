// Turns Roblox image asset ids into PNG files through the public thumbnails
// API. Downloads are cached in .cache/icons/; anything that fails is left out
// and the page draws a tier-colored placeholder instead. Never fails a build.
import { copyFile, mkdir, readdir, writeFile } from "node:fs/promises";
import path from "node:path";

const API = "https://thumbnails.roblox.com/v1/assets";
const BATCH = 100;
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47]);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJson(url) {
  const res = await fetch(url, { headers: { accept: "application/json", "user-agent": "dreamscape-wiki-build" }, signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`thumbnails API answered ${res.status}`);
  return res.json();
}

async function getPng(url) {
  const res = await fetch(url, { headers: { "user-agent": "dreamscape-wiki-build" }, signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`image answered ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (!buf.subarray(0, 4).equals(PNG)) throw new Error("not a PNG");
  return buf;
}

async function withRetry(fn, tries = 3) {
  let delay = 1000;
  for (let i = 1; ; i++) {
    try {
      return await fn();
    } catch (err) {
      if (i >= tries) throw err;
      await sleep(delay);
      delay *= 2;
    }
  }
}

/** Asks the API for image URLs, retrying ids that are still being rendered. */
async function imageUrls(ids, log) {
  const urls = new Map();
  for (let start = 0; start < ids.length; start += BATCH) {
    let pending = ids.slice(start, start + BATCH);
    for (let round = 0; round < 4 && pending.length; round++) {
      if (round) await sleep(2000);
      const query = `${API}?assetIds=${pending.join(",")}&returnPolicy=PlaceHolder&size=150x150&format=Png&isCircular=false`;
      let rows;
      try {
        rows = (await withRetry(() => getJson(query))).data ?? [];
      } catch (err) {
        log(`icons: a batch of ${pending.length} failed (${err.message})`);
        break;
      }
      for (const row of rows) {
        if (row?.state === "Completed" && typeof row.imageUrl === "string" && row.imageUrl.startsWith("https://")) {
          urls.set(String(row.targetId), row.imageUrl);
        }
      }
      pending = pending.filter((id) => !urls.has(id) && rows.some((r) => String(r?.targetId) === id && r.state === "Pending"));
    }
  }
  return urls;
}

/**
 * Makes sure outDir/<id>.png exists for as many ids as possible.
 * @returns {Promise<Set<string>>} the ids that have a picture
 */
export async function resolveIcons(ids, { outDir, cacheDir, offline = false, log = console.log }) {
  const wanted = [...new Set(ids.map(String).filter((id) => /^\d+$/.test(id)))];
  await mkdir(outDir, { recursive: true });
  await mkdir(cacheDir, { recursive: true });
  const cached = new Set((await readdir(cacheDir)).filter((n) => n.endsWith(".png")).map((n) => n.slice(0, -4)));
  const have = new Set(wanted.filter((id) => cached.has(id)));
  const missing = wanted.filter((id) => !have.has(id));

  if (missing.length && !offline) {
    const urls = await imageUrls(missing, log);
    const queue = missing.filter((id) => urls.has(id));
    const worker = async () => {
      while (queue.length) {
        const id = queue.shift();
        try {
          const png = await withRetry(() => getPng(urls.get(id)));
          await writeFile(path.join(cacheDir, `${id}.png`), png);
          have.add(id);
        } catch (err) {
          log(`icons: ${id} failed (${err.message})`);
        }
      }
    };
    await Promise.all(Array.from({ length: 8 }, worker));
  }

  for (const id of have) await copyFile(path.join(cacheDir, `${id}.png`), path.join(outDir, `${id}.png`));
  const left = wanted.length - have.size;
  log(`icons: ${have.size} of ${wanted.length}${offline ? " from the cache (downloads off)" : ""}${left ? `, ${left} drawn as placeholders` : ""}`);
  return have;
}
