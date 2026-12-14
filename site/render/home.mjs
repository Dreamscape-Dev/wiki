// The landing page: Home A, with Home B's item spotlight and latest-update blocks.
import { browseTarget } from "../lib/lint.mjs";
import { SITE } from "../lib/model.mjs";
import { esc, fmtNumber, fmtShortDate, fmtDate, joinWords } from "../lib/util.mjs";
import { guideCard, updateSummary, updateTitle } from "./docs.mjs";
import { gamePage, searchBox } from "./layout.mjs";
import { boxRing, chip, dotChip, ICON, valueText } from "./kit.mjs";

/** Colors a page file's YAML for display: keys, numbers and marks. */
export function highlightYaml(text) {
  return String(text)
    .split("\n")
    .map((line) => {
      const m = /^(\s*)([A-Za-z][\w]*)(:)(.*)$/.exec(line);
      const rest = m ? m[4] : line;
      const restHtml = esc(rest)
        .replace(/^(\s*)(\d+(?:\.\d+)?)(\s*)$/, '$1<span class="y-n">$2</span>$3')
        .replace(/(\*\*|\[\[[a-z]*:?|\]\]|&lt;\/?tier&gt;)/g, '<span class="y-m">$1</span>');
      return m ? `${m[1]}<span class="y-k">${esc(m[2])}</span>${m[3]}${restHtml}` : restHtml;
    })
    .join("\n");
}

function spotlight(r) {
  const m = r.m;
  const id = m.home?.data.spotlight;
  const item = id !== undefined ? m.items.get(id) : null;
  if (!item) return "";
  const shiny = item.shiny !== null && item.shiny !== undefined ? m.items.get(item.shiny) : null;
  const chips = [
    dotChip(r, item.tier),
    chip(item.type ?? "", null),
    valueText(item) ? chip(valueText(item), null) : "",
    item.rolls ? chip(`From life ${fmtNumber(item.rolls.fromLife)}`, null) : "",
  ].join("");
  const effects = item.effects.length
    ? `<div class="fx-grid">${item.effects.map((e) => {
        const title = e.title || m.tags.get(e.tag)?.name || e.tag;
        return `<div class="fx-mini"><b class="fx-t">${esc(title)}</b><div class="prose">${r.block(e.text ?? "")}</div></div>`;
      }).join("")}</div>`
    : "";
  const shinyLink = shiny
    ? `<a class="shiny-link" href="${esc(m.url.item(shiny.id))}">${r.itemIcon(shiny, "r-md")}<span><small>Shiny version</small><strong>${esc(shiny.name)}</strong></span></a>`
    : "";
  return `<section class="wrap home-sec" aria-labelledby="spotlight-title"><article class="panel spot">
<div class="spot-art"><a href="${esc(m.url.item(item.id))}" aria-hidden="true" tabindex="-1">${r.itemIcon(item, "r-hero", { lazy: false })}</a>${shinyLink}</div>
<div class="spot-body"><p class="eyebrow salmon">Item spotlight</p><h2 id="spotlight-title"><a href="${esc(m.url.item(item.id))}" style="color:#fff">${esc(item.name)}</a></h2><div class="chips" style="margin-top:16px">${chips}</div>${effects}${item.creators.length ? `<p style="margin:18px 0 0;font-size:15px;color:rgba(255,255,255,.65)">Made by ${esc(joinWords(item.creators))}</p>` : ""}<a class="arrow" href="${esc(m.url.item(item.id))}" style="margin-top:8px">Open ${esc(item.name)}${ICON.arrow}</a></div>
</article></section>`;
}

function latestUpdate(r) {
  const m = r.m;
  const newest = (m.data.updates ?? [])[0];
  if (!newest) return "";
  const u = m.updates.get(newest.slug);
  if (!u) return "";
  const title = updateTitle(u);
  const items = (newest.items ?? []).map((id) => m.items.get(id)).filter(Boolean).slice(0, 6);
  const summary = u.page?.data.notes ? r.excerpt(u.page.data.notes, 200) : updateSummary(u);
  return `<section class="wrap home-sec" aria-labelledby="latest-title"><div class="latest-head"><div><p class="eyebrow salmon">Latest update${newest.date ? ` · ${esc(fmtDate(newest.date))}` : ""}</p><h2 class="h2 big" id="latest-title" style="margin-top:12px">${esc(title)}</h2>${summary ? `<p class="lede" style="margin-top:14px;max-width:640px;font-size:18px;color:rgba(255,255,255,.7)">${esc(summary)}</p>` : ""}</div><a class="arrow" href="${esc(m.url.update(u.slug))}">Read the update notes${ICON.arrow}</a></div>${items.length ? `<ul class="grid small plain-list" style="margin-top:28px">${items.map((it) => `<li><a class="mini lift" href="${esc(m.url.item(it.id))}" style="padding:0;background:none;border:0">${r.itemIcon(it, "r-sq")}<span class="name" style="margin-top:4px">${esc(it.name)}</span><span class="meta">${esc(m.tierName(it.tier))}</span></a></li>`).join("")}</ul>` : ""}</section>`;
}

function browseCards(r) {
  const m = r.m;
  const cards = (m.settings.browse ?? []).map((card) => {
    const href = browseTarget(m, card.to);
    if (!href) return "";
    let art = "";
    if (Number.isInteger(card.icon) && m.items.has(card.icon)) art = r.itemIcon(m.items.get(card.icon), "r-lg");
    else if (typeof card.icon === "string" && card.icon.startsWith("box:") && m.boxes.has(card.icon.slice(4))) art = boxRing(r, m.boxes.get(card.icon.slice(4)), "r-lg");
    return `<a class="card lift" href="${esc(href)}">${art}<span class="card-title">${esc(card.title)}</span><span class="card-text">${esc(card.text)}</span></a>`;
  }).filter(Boolean);
  if (!cards.length) return "";
  return `<section class="wrap home-sec" aria-labelledby="browse-title"><p class="eyebrow">Browse</p><h2 class="h2 big" id="browse-title" style="margin-top:12px">Browse the game</h2>${m.settings.browseIntro ? `<p class="lede">${esc(m.settings.browseIntro)}</p>` : ""}<div class="grid browse">${cards.join("")}</div></section>`;
}

function numbersBand(r) {
  const m = r.m;
  const cells = [];
  if (m.has.items) cells.push([fmtNumber(m.items.size), "items, each with its own page"]);
  if (m.has.tiers && m.tiers.size) {
    const list = [...m.tiers.values()];
    const shop = /^shop/i.test(list[0].name) ? `, from the shop to ${list.at(-1).name}` : "";
    cells.push([fmtNumber(m.tiers.size), `tiers${shop}`]);
  }
  if (m.has.tags) cells.push([fmtNumber(m.tags.size), "item tags, each with its own page"]);
  const newest = (m.data.updates ?? [])[0];
  if (newest?.date) cells.push([fmtShortDate(newest.date), `last game update: ${newest.title.replace(/\s+update$/i, "")}`]);
  if (!cells.length) return "";
  return `<section class="band" aria-label="The wiki in numbers"><div class="wrap">${cells.map(([n, l]) => `<div><div class="n">${esc(n)}</div><div class="l">${esc(l)}</div></div>`).join("")}</div></section>`;
}

function guidesBlock(r) {
  const m = r.m;
  const slugs = (m.home?.data.guides ?? []).filter((s) => m.guides.has(s));
  if (!slugs.length) return "";
  return `<section class="wrap home-sec" aria-labelledby="guides-title"><p class="eyebrow">Guides</p><h2 class="h2 big" id="guides-title" style="margin-top:12px">New here? Read these first.</h2><div class="grid" style="margin-top:36px;grid-template-columns:repeat(auto-fit,minmax(min(250px,100%),1fr))">${slugs.map((s) => guideCard(r, s)).join("")}</div></section>`;
}

function contributeBlock(r, exampleFile) {
  const m = r.m;
  const figure = exampleFile
    ? `<figure class="code"><figcaption>${esc(exampleFile.rel)}</figcaption><pre>${highlightYaml(exampleFile.text.split("\n").filter((l) => !l.startsWith("#")).slice(0, 12).join("\n").trimEnd())}</pre></figure>`
    : "";
  return `<section class="wrap home-sec" style="padding-bottom:104px" aria-labelledby="fix-title"><div class="panel contrib"><div><p class="eyebrow">Written by players</p><h2 class="h2 big" id="fix-title" style="margin-top:12px;font-size:clamp(32px,3.6vw,44px)">See something wrong? Fix it.</h2><p style="margin:16px 0 0;color:rgba(255,255,255,.72)">Every page is a short text file in a public GitHub repository. Suggest a change, a moderator checks it, and the page updates. Stats come from the game, so you only ever write the words.</p><div style="display:flex;flex-wrap:wrap;gap:12px;margin-top:28px"><a class="btn lg" href="${esc(`${SITE.repo}/tree/${SITE.branch}/games/${m.game}/pages`)}">Suggest an edit</a><a class="pill lg" href="${esc(m.url.contribute)}">How editing works</a></div></div>${figure}</div></section>`;
}

export function renderHome(r, { exampleFile } = {}) {
  const m = r.m;
  const s = m.settings;
  const count = m.has.items ? `Search ${fmtNumber(m.items.size)} items, tags and guides` : "Search items, tags and guides";
  const tries = (s.searchExamples ?? []).map((q) => `<button type="button" class="pill soft" data-try="${esc(q)}">${esc(q)}</button>`).join("");
  const hero = `<section class="hero" aria-labelledby="hero-title"><div class="hero-bg" aria-hidden="true"></div><div class="hero-fade" aria-hidden="true"></div><svg class="hero-art" viewBox="0 0 100 100" aria-hidden="true"><defs><mask id="moonCut"><rect width="100" height="100" fill="#ffffff"></rect><circle cx="64" cy="40" r="34" fill="#000000"></circle></mask></defs><circle cx="46" cy="54" r="40" fill="#cfeaff" mask="url(#moonCut)"></circle></svg>
<div class="wrap"><p class="eyebrow">The ${esc(m.name)} Wiki</p><h1 id="hero-title">${esc(s.tagline ?? `${m.name} Wiki`)}</h1>${s.lede ? `<p class="lede">${esc(s.lede)}</p>` : ""}${searchBox(m, { hero: true, id: "q", placeholder: count })}${tries ? `<div class="try" data-try-group><span>Try</span>${tries}</div>` : ""}</div></section>`;
  const body = [hero, numbersBand(r), browseCards(r), spotlight(r), latestUpdate(r), guidesBlock(r), contributeBlock(r, exampleFile)].join("\n");
  const description = s.description ?? s.lede ?? `The ${m.name} wiki.`;
  return gamePage(r, { title: `${m.name} Wiki`, description, path: m.url.home, body, home: true });
}
