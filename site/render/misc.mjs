// The hub, the "How editing works" page and the 404 pages.
import { SITE } from "../lib/model.mjs";
import { esc } from "../lib/util.mjs";
import { highlightYaml } from "./home.mjs";
import { callout, crumbs, ICON } from "./kit.mjs";
import { gamePage, searchBox, sitePage } from "./layout.mjs";

const CHECK = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#3ee48c" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 13 4 4L19 7"></path></svg>';

// ---------------------------------------------------------------- hub

export function renderHub({ games, assets }) {
  const cards = games.map((g) => `<article class="panel game-card"><img src="${esc(g.logo)}" alt="" width="96" height="96"><div><h2 class="h2 mid"><a href="/${esc(g.slug)}/" style="color:#fff">${esc(g.name)}</a></h2>${g.description ? `<p style="margin:8px 0 0;color:rgba(255,255,255,.75)">${esc(g.description)}</p>` : ""}<div class="actions" style="margin-top:14px"><a class="btn" href="/${esc(g.slug)}/">Open the ${esc(g.name)} wiki</a>${g.placeId ? `<a class="pill" href="https://www.roblox.com/games/${esc(g.placeId)}">Play ${esc(g.name)}</a>` : ""}</div></div></article>`).join("");
  const body = `<section class="hub-hero"><div class="hero-bg" aria-hidden="true"></div><div class="hero-fade" aria-hidden="true"></div><div class="wrap"><p class="eyebrow">${esc(SITE.name)}</p><h1>Wikis for Dreamscape's games.</h1><p class="lede">Stats come straight from each game. Players write the rest.</p><p style="margin:14px 0 0"><a class="arrow" href="${esc(SITE.portfolio)}/#games">See every Dreamscape game${ICON.arrow}</a></p></div></section><div class="wrap" style="padding-bottom:96px"><div style="display:flex;flex-direction:column;gap:20px">${cards || '<p class="empty-note">No game has a wiki yet.</p>'}</div></div>`;
  const first = games[0];
  const links = [[SITE.repo, "GitHub repository"], ...(first ? [[`/${first.slug}/contribute/`, "How editing works"]] : []), [`${SITE.portfolio}/#games`, "More Dreamscape games"]];
  return sitePage({ title: SITE.name, description: "Wikis for Dreamscape's Roblox games. Stats come straight from each game, and players write the rest.", path: "/", body, assets, links });
}

export function renderRoot404({ games, assets }) {
  const list = games.map((g) => `<li><a class="row-link lift" href="/${esc(g.slug)}/" style="background:var(--panel);border-color:var(--line)"><img src="${esc(g.logo)}" alt="" width="48" height="48" style="border-radius:12px"><span><span class="name">${esc(g.name)} Wiki</span></span></a></li>`).join("");
  const body = `<div class="wrap page"><p class="eyebrow">404</p><h1 class="title">This page isn't here.</h1><p class="lede">It may have moved, or the address has a typo.</p>${list ? `<ul class="stack" style="max-width:520px;margin-top:28px">${list}</ul>` : ""}<p style="margin-top:24px"><a class="arrow" href="/">Go to the ${esc(SITE.name)}${ICON.arrow}</a></p></div>`;
  return sitePage({ title: `Page not found · ${SITE.name}`, description: "This page isn't here.", path: "/404.html", body, assets, noindex: true, links: [[SITE.repo, "GitHub repository"]] });
}

export function renderGame404(r) {
  const m = r.m;
  const body = `<div class="wrap page" style="padding-bottom:120px"><p class="eyebrow">404</p><h1 class="title">This page isn't here.</h1><p class="lede">It may have moved, or the address has a typo. Search for it, or start from one of these.</p>${searchBox(m, { hero: true, id: "q404" })}<div class="try"><a class="pill soft" href="${esc(m.url.home)}">Home</a><a class="pill soft" href="${esc(m.url.index("items"))}">Items</a><a class="pill soft" href="${esc(m.url.index("tags"))}">Item tags</a><a class="pill soft" href="${esc(m.url.index("guides"))}">Guides</a></div></div>`;
  return gamePage(r, { title: "Page not found", description: "This page isn't here.", path: `${m.base}404.html`, body, noindex: true });
}

// ---------------------------------------------------------------- contribute

function marksRow(r, written, rendered, note = "") {
  const codes = (Array.isArray(written) ? written : [written]).map((w) => `<code>${esc(w)}</code>`).join(" ");
  return `<tr><th scope="row" style="font-weight:400">${codes}</th><td>${rendered}${note ? `<span class="soft">${esc(note)}</span>` : ""}</td></tr>`;
}

/** A file path that may break after its slashes and hyphens on narrow screens. */
function breakablePath(p) {
  return esc(p).replace(/([/-])/g, "$1<wbr>");
}

export function renderContribute(r, { exampleFile }) {
  const m = r.m;
  const repo = SITE.repo;
  const example = exampleFile?.data ?? null;
  const exampleItem = example ? m.items.get(example.item) : null;
  const exampleName = exampleItem?.name ?? (example ? `Item ${example.item}` : "");

  const steps = [
    ["Find the page", "Press <b>Edit this page</b> on any page. It opens that page's file on GitHub."],
    ["Change the words", "Edit it in GitHub's editor, nothing to install. The file only holds text, so the layout can't break."],
    ["Send it for review", "GitHub turns your edit into a request. Checks run first and flag broken links and wrong item ids."],
    ["It goes live", "A moderator reviews it. Once it's accepted, the page updates and your edit shows in its history."],
  ].map(([t, d], i) => `<li class="card"><span class="num" aria-hidden="true">${i + 1}</span><h2>${t}</h2><p>${d}</p></li>`).join("");

  const split = `<section class="section" aria-labelledby="h-split" style="margin-top:64px"><h2 class="h2" id="h-split">Players write the words. The game fills in the numbers.</h2><p style="margin:12px 0 0;max-width:720px;color:rgba(255,255,255,.8)">Stats are never typed by hand. They are read from the game each time a new version comes out, so they can't go out of date.</p>
<div class="grid" style="margin-top:22px;gap:14px;grid-template-columns:repeat(auto-fit,minmax(min(360px,100%),1fr))">
<div class="card split-card" style="padding:24px"><p class="cat" style="margin:0;color:var(--cyan)">From the game</p><ul class="bl"><li>Stats: Upgrade, Use Limit, tier, type, size and more</li><li>Item tag text, worded the way the game shows it</li><li>Icons, shinies and shiny bonuses</li><li>Lists, like every item with Fire</li><li>Update notes, from the in-game changelog</li></ul></div>
<div class="card split-card" style="padding:24px"><p class="cat" style="margin:0;color:var(--salmon)">Written by players</p><ul class="bl"><li>Overviews: what an item is good for</li><li>Guides, from your first life onward</li><li>Which items work well together</li><li>Appearance and trivia</li><li>Notes under each update</li></ul></div>
</div><p style="margin:16px 0 0;font-size:15px;color:rgba(255,255,255,.7)">A number looks wrong? Tell us in our community server. If the wiki shows it, the game has it too.</p></section>`;

  let exampleHtml = "";
  if (exampleFile && example) {
    const preview = [];
    if (example.overview) preview.push(`<p class="pt">Overview</p><div class="prose">${r.block(example.overview)}</div>`);
    if (example.callout) preview.push(callout(r, example.callout));
    if (example.appearance) preview.push(`<p class="pt">Appearance</p><div class="prose">${r.block(example.appearance)}</div>`);
    const shown = exampleFile.text.split("\n").filter((l) => !l.startsWith("#")).join("\n").trim();
    exampleHtml = `<section class="section" aria-labelledby="h-example" style="margin-top:64px"><h2 class="h2" id="h-example">What a page's file looks like</h2><p style="margin:12px 0 0;max-width:720px;color:rgba(255,255,255,.8)">This is the file behind ${exampleItem ? `<a href="${esc(m.url.item(exampleItem.id))}">${esc(exampleName)}</a>` : esc(exampleName)}. Each label is a part of the page, and the text under it is yours to write.</p>
<div class="example"><figure><figcaption><span style="font-family:var(--mono)">${esc(exampleFile.rel)}</span><a href="${esc(`${repo}/blob/${SITE.branch}/${exampleFile.file}`)}">Open on GitHub</a></figcaption><pre>${highlightYaml(shown)}</pre></figure>
<figure><figcaption><span>${esc(exampleName)}</span><span>On the page</span></figcaption><div class="preview">${preview.join("")}<p style="display:flex;align-items:center;gap:8px;margin:18px 0 0;font-size:14px;color:rgba(255,255,255,.65)">${CHECK}The stats box, effects and icon are added from the game.</p></div></figure></div></section>`;
  }

  const sampleItem = exampleItem ?? [...m.items.values()][0];
  const shinyId = sampleItem?.shiny ?? sampleItem?.id;
  const firstTag = [...m.tagKeys][0];
  const firstTier = sampleItem?.tier ?? [...m.tierIds][0];
  const marks = [
    marksRow(r, "**destroyed**", "<b>destroyed</b>"),
    marksRow(r, "x5", "×5"),
    shinyId !== undefined ? marksRow(r, `[[item:${shinyId}]]`, r.inline(`[[item:${shinyId}]]`), ", with its icon") : "",
    shinyId !== undefined ? marksRow(r, `[[item:${shinyId}|its shiny]]`, r.inline(`[[item:${shinyId}|its shiny]]`), ", the same link in your words") : "",
    marksRow(r, [`[[tag:${firstTag ?? "Fire"}]]`, "[[tier:6]]", "[[box:<id>]]", "[[event:<slug>]]", "[[update:<slug>]]", "[[guide:<slug>]]"], firstTag ? r.inline(`[[tag:${firstTag}]]`) : "", `${firstTag ? ", a" : "A"} link to that page; add |your words to change the text`),
    marksRow(r, "[[event:winter-2026/ice-fishing]]", "", "A link to an in-depth event page"),
    marksRow(r, "[[Progression/Reincarnating]]", "", "A link to a guide by its category and title"),
    firstTier !== undefined ? marksRow(r, `<tier>${firstTier}</tier>`, r.tierChip(firstTier)) : "",
    marksRow(r, "- at the start of a line", "<ul style=\"margin:0;padding-left:20px\"><li>A bullet point</li></ul>"),
    marksRow(r, "a blank line", "", "A new paragraph"),
  ].join("");
  const marksHtml = `<section class="section" aria-labelledby="h-markup" style="margin-top:64px"><h2 class="h2" id="h-markup">Writing in a file</h2><p style="margin:12px 0 0;max-width:720px;color:rgba(255,255,255,.8)">The same few marks as Smart Fella's in-game guides. Anything else is plain text, and HTML isn't allowed.</p><div class="tbl"><table class="t w620" style="font-size:16px"><thead><tr><th scope="col" style="width:42%">You write</th><th scope="col">On the page</th></tr></thead><tbody>${marks}</tbody></table></div></section>`;

  const kinds = [
    ["Item", "pages/items/259.yml", "Overview, callouts, appearance and trivia."],
    ["Item tag", "pages/tags/fire.yml", "What it does, how to work with it, related tags."],
    ["Tier", "pages/tiers/6.yml", "An intro and how its items are found."],
    ["Box", "pages/boxes/solar-box.yml", "An intro and how to get it."],
    ["Guide", "pages/guides/reincarnating.yml", "A title, a short intro and its sections."],
    ["Event", "pages/events/winter-2026.yml", "Dates, currencies, sections and in-depth pages."],
    ["Update", "pages/updates/ice-fishing-update.yml", "Players' notes under the in-game changelog."],
  ].map(([k, f, d]) => `<div class="card"><p class="cat" style="margin:0;color:var(--cyan)">${esc(k)}</p><p style="margin:8px 0 0"><code>${breakablePath(f)}</code></p><p style="margin:8px 0 0;font-size:15px;color:rgba(255,255,255,.72)">${esc(d)}</p></div>`).join("");
  const kindsHtml = `<section class="section" aria-labelledby="h-kinds" style="margin-top:64px"><h2 class="h2" id="h-kinds">Seven kinds of page, one look</h2><p style="margin:12px 0 0;max-width:720px;color:rgba(255,255,255,.8)">Each kind has its own layout, built once by us. A file fills in the words; it can't change colors, fonts or where things go. <a href="${esc(`${repo}/blob/${SITE.branch}/docs/PAGES.md`)}">docs/PAGES.md</a> lists every field.</p><div class="grid" style="margin-top:22px;gap:14px;grid-template-columns:repeat(auto-fit,minmax(min(240px,100%),1fr))">${kinds}</div></section>`;

  const good = `<section class="section panel" aria-labelledby="h-good" style="margin-top:64px"><h2 class="h2" id="h-good">Good to know</h2><div class="prose" style="margin-top:14px"><ul><li>Suggesting a change needs a free GitHub account.</li><li>Write in American English, about the game as it is now. No leaks or guesses about future updates.</li><li>Say "Use Limit", as the game does. Only teleporters that upgrade, with a Sender or Receiver tag, say "Upgrade Limit".</li><li>Link only to the wiki, the game and our community server.</li><li>Every change is reviewed before it goes live.</li><li>Page writing is shared under <a href="${esc(`${repo}/blob/${SITE.branch}/LICENSE.md`)}">CC BY-SA 4.0</a>.</li></ul></div><div class="actions" style="margin-top:24px"><a class="btn" href="${esc(repo)}">Open the GitHub repository</a><a class="pill" href="${esc(`${repo}/pulls`)}">Browse open suggestions</a></div></section>`;

  const body = `<div class="wrap page">${crumbs([{ text: `${m.name} Wiki`, href: m.url.home }, { text: "How editing works" }])}<div style="margin-top:22px;max-width:820px"><p class="eyebrow">Contributing</p><h1 class="title" style="margin-top:10px">How editing works</h1><p class="lede" style="font-size:20px">Every page's words are a small text file on GitHub. Anyone can suggest a change, and a moderator checks it before it goes live. Reading the wiki needs no account.</p></div><ol class="steps">${steps}</ol>${split}${exampleHtml}${marksHtml}${kindsHtml}${good}</div>`;
  return gamePage(r, { title: "How editing works", description: "Every page's words are a small text file on GitHub. Anyone can suggest a change, and a moderator checks it before it goes live.", path: m.url.contribute, body });
}
