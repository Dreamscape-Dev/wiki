// Item pages: the stats box and effects from the game, then the page file's writing.
import { esc, fmtNumber, joinWords } from "../lib/util.mjs";
import { gamePage } from "./layout.mjs";
import { aboutBox, callout, chip, crumbs, dotChip, editLinks, editPill, historyLink, miniCard, rowCard, valueText } from "./kit.mjs";

export function priceText(price) {
  if (!price?.text) return "";
  if (price.currency === "Robux") return `${price.text} Robux`;
  if (!price.currency || price.currency === "Money" || price.text.toLowerCase().includes(String(price.currency).toLowerCase())) return price.text;
  return `${price.text} ${price.currency}`;
}

/** The game says "Use Limit", except on teleporters that upgrade (a Sender or Receiver tag). */
export function limitLabel(item) {
  if (item.limitLabel) return item.limitLabel;
  return item.effects.some((e) => e.tag === "Sender" || e.tag === "Receiver") ? "Upgrade Limit" : "Use Limit";
}

function factRow(label, html) {
  return html ? `<div><dt>${esc(label)}</dt><dd>${html}</dd></div>` : "";
}

function itemLink(r, id) {
  const item = r.m.items.get(id);
  if (!item) return esc(`Item ${id}`);
  return `<a href="${esc(r.m.url.item(id))}">${esc(item.name)}</a>`;
}

function facts(r, item) {
  const m = r.m;
  const tier = m.tiers.get(item.tier);
  const rows = [factRow("Type", esc(item.type ?? ""))];
  if (item.value?.text) rows.push(factRow(item.value.kind === "ore" ? "Ore value" : "Upgrade", esc(item.value.text)));
  // The game's own Shiny Bonus stat wins: it includes type bonuses (a shiny dropper on a x1.1 tier is x2.2).
  const gameShinyBonus = item.stats.some((s) => s.label === "Shiny Bonus");
  if (item.shinyOf !== null && item.shinyOf !== undefined && tier?.shinyBonus && !gameShinyBonus) rows.push(factRow("Shiny Bonus", esc(`×${tier.shinyBonus}`)));
  if (item.limit !== null && item.limit !== undefined) rows.push(factRow(limitLabel(item), esc(typeof item.limit === "number" ? fmtNumber(item.limit) : String(item.limit))));
  // The Index card's second row: items with the same Tag Name share one count on the ore.
  if (item.limitGroup) rows.push(factRow("Tag Name", esc(item.limitGroup)));
  if (item.price) rows.push(factRow("Price", esc(priceText(item.price))));
  if (item.rolls) {
    rows.push(factRow("Rolls from", esc(`Life ${fmtNumber(item.rolls.fromLife)}`)));
    if (item.rolls.weight !== undefined && item.rolls.weight !== null) rows.push(factRow("Roll weight", esc(fmtNumber(item.rolls.weight))));
  }
  // Stat values carry the game's own marks (bold names, x2.2), so they go through the same marks as page text.
  for (const s of item.stats) rows.push(factRow(String(s.label ?? ""), r.inline(String(s.value ?? ""))));
  if (item.recipe?.length) {
    rows.push(factRow("Recipe", item.recipe.map((c) => `${esc(fmtNumber(c.amount))} × ${itemLink(r, c.item)}`).join("<br>")));
  }
  if (item.sources.length) rows.push(factRow("How to get", item.sources.map((s) => `<span class="plain">${r.inline(s)}</span>`).join("<br>")));
  if (item.event) {
    const ev = m.findEvent(item.event);
    rows.push(factRow("Event", ev ? `<a href="${esc(m.url.event(ev.slug))}">${esc(ev.page?.data.title ?? ev.data?.name ?? ev.slug)}</a>` : esc(item.event)));
  }
  if (item.shiny !== null && item.shiny !== undefined && m.items.has(item.shiny)) rows.push(factRow("Shiny", itemLink(r, item.shiny)));
  if (item.shinyOf !== null && item.shinyOf !== undefined && m.items.has(item.shinyOf)) rows.push(factRow("Shiny of", itemLink(r, item.shinyOf)));
  if (item.creators.length) rows.push(factRow("Made by", esc(joinWords(item.creators))));
  rows.push(factRow("Item ID", esc(String(item.id))));
  return `<dl class="facts">${rows.join("")}</dl>`;
}

function asidePanel(r, item, variant, hidden) {
  const m = r.m;
  return `<div data-variant="${variant}"${hidden ? " hidden" : ""}>${r.itemIcon(item, "r-aside", { lazy: false })}<p class="aside-name">${esc(item.name)}</p><p class="aside-tier"><span class="dot" style="--g:${esc(m.tierGradient(item.tier))}"></span>${esc(m.tierName(item.tier))} tier</p>${facts(r, item)}</div>`;
}

function effectCard(r, effect) {
  const m = r.m;
  const tag = m.tags.get(effect.tag);
  const lines = String(effect.text ?? "").split(/\n+/).map((l) => l.trim()).filter(Boolean);
  const title = effect.title || tag?.name || effect.tag;
  const href = m.url.tag(effect.tag);
  const label = tag?.label || `${tag?.name ?? effect.tag} tag`;
  const swatch = (line) => {
    const rgb = /RGB\((\d{1,3}),\s*(\d{1,3}),\s*(\d{1,3})\)/i.exec(line);
    return rgb ? `<span class="swatch" style="background:rgb(${+rgb[1]},${+rgb[2]},${+rgb[3]})" aria-hidden="true"></span>` : "";
  };
  const [first = "", ...rest] = lines;
  return `<article class="fx"><div class="fx-head"><h3>${r.inline(title)}</h3>${chip(label, href, "chip tag")}</div>${first ? `<p class="main-line">${swatch(first)}${r.inline(first)}</p>` : ""}${rest.map((l) => `<p class="sub-line">${swatch(l)}${r.inline(l)}</p>`).join("")}</article>`;
}

function effectsBlock(r, item, variant, hidden) {
  if (!item.effects.length) return `<div data-variant="${variant}"${hidden ? " hidden" : ""}><p class="empty-note" style="margin-top:18px">${esc(item.name)} has no special effects.</p></div>`;
  return `<div data-variant="${variant}"${hidden ? " hidden" : ""} style="margin-top:18px">${item.effects.map((e) => effectCard(r, e)).join("")}</div>`;
}

function quoteBlock(r, item, variant, hidden) {
  if (!item.description) return `<div data-variant="${variant}"${hidden ? " hidden" : ""}></div>`;
  return `<figure class="quote${variant === "shiny" ? " shiny" : ""}" data-variant="${variant}"${hidden ? " hidden" : ""}><span class="mark" aria-hidden="true">“</span><blockquote>${r.block(item.description)}</blockquote></figure>`;
}

export function itemStarter(m, item, id) {
  const name = item?.name ?? `item ${id}`;
  return `# The words for ${name}'s page. CONTRIBUTING.md lists the marks you can use.
item: ${id}
overview: |

appearance: |

`;
}

/** Renders the page for item `id`: from data, from a page file, or both. */
export function renderItem(r, id) {
  const m = r.m;
  const item = m.items.get(id) ?? null;
  const pageFile = m.itemPages.get(id) ?? null;
  const page = pageFile?.data ?? {};
  const name = item?.name ?? `Item ${id}`;
  const path = m.url.item(id);
  const links = editLinks(r, {
    file: pageFile?.file,
    starter: itemStarter(m, item, id),
    folder: `games/${m.game}/pages/items`,
    name: `${id}.yml`,
  });

  // Normal and shiny halves of the toggle.
  let normal = item;
  let shiny = null;
  let start = "normal";
  if (item && item.shiny !== null && item.shiny !== undefined && m.items.has(item.shiny)) shiny = m.items.get(item.shiny);
  else if (item && item.shinyOf !== null && item.shinyOf !== undefined && m.items.has(item.shinyOf)) {
    normal = m.items.get(item.shinyOf);
    shiny = item;
    start = "shiny";
  }
  const pair = !!(normal && shiny);

  const crumbList = [{ text: "Items", href: m.url.index("items") }];
  if (item) crumbList.push({ text: m.tierName(item.tier), href: m.url.tier(item.tier) });
  crumbList.push({ text: name });

  const tagKeys = item ? [...new Set(item.effects.map((e) => e.tag))] : [];
  const chips = item
    ? [dotChip(r, item.tier), chip(item.type ?? "", null), ...tagKeys.map((k) => chip(m.tags.get(k)?.name ?? k, m.url.tag(k), "chip tag"))].join("")
    : "";

  const head = `<div class="head"><div class="grow"><h1 class="title${name.length > 26 ? " long" : ""}">${esc(name)}</h1>${chips ? `<div class="chips" style="margin-top:16px">${chips}</div>` : ""}</div><div class="actions">${editPill(links)}${historyLink(links)}</div></div>`;

  let quote = "";
  let aside = "";
  let effects = "";
  if (item) {
    if (pair) {
      quote = quoteBlock(r, normal, "normal", start !== "normal") + quoteBlock(r, shiny, "shiny", start !== "shiny");
      const toggle = `<div class="toggle" role="group" aria-label="Version" data-toggle><button type="button" aria-pressed="${start === "normal"}" data-show="normal">Normal</button><button type="button" aria-pressed="${start === "shiny"}" data-show="shiny">Shiny</button></div>`;
      aside = `<aside class="item-aside" aria-label="Stats">${toggle}${asidePanel(r, normal, "normal", start !== "normal")}${asidePanel(r, shiny, "shiny", start !== "shiny")}</aside>`;
      const any = normal.effects.length || shiny.effects.length;
      effects = any ? `<section class="section" aria-labelledby="effects"><h2 class="h2" id="effects">Effects</h2>${effectsBlock(r, normal, "normal", start !== "normal")}${effectsBlock(r, shiny, "shiny", start !== "shiny")}<p class="note">Stats and effect text come straight from the game.</p></section>` : "";
    } else {
      quote = item.description ? quoteBlock(r, item, item.shinyOf ? "shiny" : "normal", false) : "";
      aside = `<aside class="item-aside" aria-label="Stats">${asidePanel(r, item, "normal", false)}</aside>`;
      effects = item.effects.length ? `<section class="section" aria-labelledby="effects"><h2 class="h2" id="effects">Effects</h2>${effectsBlock(r, item, "normal", false)}<p class="note">Stats and effect text come straight from the game.</p></section>` : "";
    }
  }

  // The page file's writing.
  const writing = [];
  if (page.overview || page.callout) {
    writing.push(`<section class="section" aria-labelledby="overview"><h2 class="h2" id="overview">Overview</h2>${page.overview ? `<div class="prose" style="margin-top:14px">${r.block(page.overview)}</div>` : ""}${callout(r, page.callout)}</section>`);
  }
  if (page.appearance) writing.push(`<section class="section" aria-labelledby="appearance"><h2 class="h2" id="appearance">Appearance</h2><div class="prose" style="margin-top:14px">${r.block(page.appearance)}</div></section>`);
  if (page.trivia?.length) writing.push(`<section class="section" aria-labelledby="trivia"><h2 class="h2" id="trivia">Trivia</h2><div class="prose" style="margin-top:14px"><ul>${page.trivia.map((t) => `<li>${r.flat(t)}</li>`).join("")}</ul></div></section>`);
  if (page.seeAlso?.length) writing.push(`<section class="section" aria-labelledby="see-also"><h2 class="h2" id="see-also">See also</h2><div class="prose" style="margin-top:14px"><ul>${page.seeAlso.map((t) => `<li>${r.flat(t)}</li>`).join("")}</ul></div></section>`);
  if (!pageFile) {
    writing.push(`<section class="section" aria-label="Writing"><p class="empty-note">No one has written about ${esc(name)} yet. Know what it's good for? <a href="${esc(links.edit)}" rel="nofollow">Write its page</a>.</p></section>`);
  }

  // More from the data.
  const more = [];
  if (item) {
    const recipeIds = (item.recipe ?? []).filter((c) => m.items.has(c.item));
    if (recipeIds.length) {
      more.push(`<section class="section" aria-labelledby="recipe"><h2 class="h2" id="recipe">Recipe</h2><ul class="grid fill" style="list-style:none;margin:18px 0 0;padding:0">${recipeIds.map((c) => rowCard(r, m.items.get(c.item), esc(`${fmtNumber(c.amount)} needed`), "r-52")).join("")}</ul></section>`);
    }
    const usedIn = [...m.items.values()].filter((other) => (other.recipe ?? []).some((c) => c.item === id));
    if (usedIn.length) {
      more.push(`<section class="section" aria-labelledby="used-in"><h2 class="h2" id="used-in">Used to make</h2><ul class="grid fill" style="list-style:none;margin:18px 0 0;padding:0">${usedIn.map((other) => {
        const need = other.recipe.find((c) => c.item === id);
        return rowCard(r, other, esc(`${m.tierName(other.tier)} · needs ${fmtNumber(need.amount)}`), "r-52");
      }).join("")}</ul></section>`);
    }
    const boxes = [...m.boxes.values()].filter((b) => b.contents.some((c) => c.item === id));
    if (boxes.length) {
      more.push(`<section class="section" aria-labelledby="found-in"><h2 class="h2" id="found-in">Found in</h2><ul class="stack">${boxes.map((b) => {
        const c = b.contents.find((x) => x.item === id);
        return `<li><a class="row-link lift" href="${esc(m.url.box(b.id))}"><span class="name">${esc(b.name)}</span><span class="meta">${esc(c.text ?? "")} chance</span></a></li>`;
      }).join("")}</ul></section>`);
    }
    if (item.rolls) {
      const life = item.rolls.fromLife;
      const same = [...m.items.values()].filter((o) => o.id !== id && o.rolls?.fromLife === life && o.shinyOf == null && o.id !== item.shinyOf).slice(0, 12);
      if (same.length) {
        more.push(`<section class="section" aria-labelledby="same-life"><h2 class="h2 small" id="same-life">Also from life ${esc(fmtNumber(life))}</h2><ul class="grid tiny" style="list-style:none;margin:18px 0 0;padding:0">${same.map((o) => miniCard(r, o)).join("")}</ul></section>`);
      }
    }
  }

  const body = `<div class="wrap page">${crumbs(crumbList)}${head}${quote}${item ? `<div class="item-cols">${aside}<article class="item-main">${effects}${writing.join("")}${more.join("")}${aboutBox(r, links)}</article></div>` : `<article class="item-main" style="margin-top:40px">${writing.join("")}${aboutBox(r, links)}</article>`}</div>`;

  const description = page.overview
    ? r.excerpt(page.overview, 160)
    : item
      ? r.excerpt(`${name} is ${/^[aeiou]/i.test(m.tierName(item.tier)) ? "an" : "a"} ${m.tierName(item.tier)} ${String(item.type ?? "item").toLowerCase()} in ${m.name}.${valueText(item) ? ` ${item.value.kind === "ore" ? "Ore value" : "Upgrade"} ${valueText(item)}.` : ""}`, 160)
      : `${name} in ${m.name}.`;
  const icon = item?.icon !== null && item?.icon !== undefined && r.icons.has(String(item.icon)) ? `${m.base}icons/${item.icon}.png` : undefined;
  return gamePage(r, { title: name, description, path, image: icon, body, current: "items", type: "article" });
}
