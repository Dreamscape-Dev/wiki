# Game data format (schema 1)

The game publishes its data once per new game version. It lands in `games/<game>/data/` as seven JSON files. Nobody edits these by hand; the site and the public API are built from them.

Text fields use the wiki markup from [CONTRIBUTING.md](../CONTRIBUTING.md): `**bold**`, `x5` for ×5, `[[item:id]]`, `[[tag:Key]]`, `<tier>n</tier>` and `- ` bullets. Never HTML or Roblox RichText. Numbers in text are already formatted the way the game shows them.

## meta.json

```json
{
  "schema": 1,
  "game": "reincarnated",
  "name": "Reincarnated",
  "placeId": 126642046443487,
  "universeId": 7959906233,
  "placeVersion": 1234,
  "publishedAt": "2026-12-14T20:00:00Z"
}
```

## tiers.json

An array in the game's own tier order.

| Field | Type | Notes |
|---|---|---|
| `id` | number | The game's tier id. |
| `name` | string | "Reincarnation" |
| `colors` | string[] | One hex color for a solid tier, two for a gradient: `["#ffb45d", "#ff8af0"]`. |
| `shinyBonus` | number \| null | What a shiny of this tier multiplies over its normal version, e.g. `1.1`. |

## items.json

Every item a regular player can get or that the game shows to everyone. An item is left out only when no regular player can get it and the game hides it from everyone. Shinies are items of their own, linked both ways.

| Field | Type | Notes |
|---|---|---|
| `id` | number | Item id. |
| `name` | string | |
| `tier` | number | Tier id. |
| `type` | string | As the game names it: "Dropper", "Upgrader", "Processor", "Conveyor"... |
| `icon` | number \| null | Roblox image asset id. The build turns it into a picture. |
| `description` | string \| null | The item's flavor quote. |
| `creators` | string[] | Shown as "Made by". |
| `value` | object \| null | `{ "kind": "multiplier", "amount": 5, "text": "×5" }`, or for droppers `{ "kind": "ore", "amount": 2500, "text": "$2,500" }`. |
| `limit` | number \| null | Use Limit: how many times one ore can take this item's upgrade. |
| `limitGroup` | string \| null | The Index card's Tag Name. Items with the same Tag Name share one count on the ore. |
| `limitLabel` | string \| null | "Use Limit", or "Upgrade Limit" on teleporters that upgrade (a Sender or Receiver tag). |
| `rolls` | object \| null | Reincarnation loot table: `{ "fromLife": 250, "weight": 1 }`. |
| `price` | object \| null | Shop price: `{ "currency": "Money", "amount": 1200000, "text": "$1.2M" }`. |
| `shiny` | number \| null | Id of this item's shiny. |
| `shinyOf` | number \| null | Id of the item this one is the shiny of. |
| `recipe` | object[] \| null | Ingredients: `[{ "item": 12, "amount": 3 }]`. |
| `sources` | string[] | "How to get", one markup line each: `"Shiny roll of [[item:259]]"`. |
| `stats` | object[] | Other stats in the order the game's Inspect card shows them: `[{ "label": "Conveyor speed", "value": "25" }]`. Size, Rein. Safe and Asc. Safe go here. |
| `effects` | object[] | One per special tag, below. |
| `event` | string \| null | Id in events.json of the event it came from, e.g. "winter-2026". |

Each entry of `effects`:

| Field | Type | Notes |
|---|---|---|
| `tag` | string | Key into tags.json, e.g. "Overload". |
| `title` | string \| null | The effect's name on this item, e.g. "Monochromo Overload!". |
| `text` | string | The effect text for this item, worded as the game's Inspect card words it. |
| `params` | (number \| string)[] | The raw values the tag was given on this item, e.g. a burn time. A tag page can show one as a column. |

## tags.json

Every special tag that a listed item has.

| Field | Type | Notes |
|---|---|---|
| `key` | string | "Fire" |
| `name` | string | Display name. |
| `label` | string \| null | What kind of tag the game calls it, e.g. "Overload tag". |
| `text` | string \| null | A general description, when the game has one that isn't tied to one item. |

## boxes.json

Every box a regular player can open, with its current contents. Box contents change with the seasons, so this is always the pool the live game uses right now.

| Field | Type | Notes |
|---|---|---|
| `id` | string | The game's box id. |
| `name` | string | "Solar Box" |
| `icon` | number \| null | Roblox image asset id. |
| `price` | object \| null | `{ "currency": "Robux", "amount": 99, "text": "99" }`, or whatever the box costs. |
| `sources` | string[] | How to get it, one markup line each. |
| `contents` | object[] | `[{ "item": 512, "chance": 0.05, "text": "5%" }]`. `chance` is a fraction of 1. |
| `event` | string \| null | Event id when the box belongs to one. |

## events.json

The game's seasonal events, newest first. The writing for each lives in `pages/events/`.

| Field | Type | Notes |
|---|---|---|
| `id` | string | "winter-2026" |
| `name` | string | "Winter Event" |
| `start` | string \| null | ISO date. |
| `end` | string \| null | ISO date. |
| `active` | boolean | Running when the data was published. |
| `currencies` | string[] | "Cheer", "Ice Chips"... |
| `items` | number[] | Items that came from the event. |

## updates.json

The in-game changelog, newest first.

| Field | Type | Notes |
|---|---|---|
| `slug` | string | "ice-fishing-update" |
| `title` | string | "Ice Fishing Update" |
| `date` | string \| null | ISO date: "2026-12-11". |
| `sections` | object[] | `[{ "title": "Ice Fishing", "lines": ["markup", "..."] }]` |
| `items` | number[] | Items the update added. |
| `summary` | string \| null | Optional one line about the update. |

## How it gets here

1. On a new game version, one live server builds this document and saves it to the game's DataStore (store `Dreamscape`, key `WikiData`), the same way the game saves its code reward format.
2. The Dreamscape backend reads it with the Open Cloud access it already uses for code reward formats, and serves the newest copy at `https://tools.dreamscape-dev.com/api/public/wiki/<game>`.
3. Every 30 minutes a GitHub Action checks that feed. When the game version is newer, it writes the files into `games/<game>/data/` and commits them as the Dreamscape account.
4. Cloudflare rebuilds the wiki and the public API from that commit.

## Public API

Static JSON at `https://api.dreamscape-dev.com`, rebuilt with the wiki. Anyone may read it; there is nothing to sign up for.

- `/v1/games.json`: the games with a wiki.
- `/v1/<game>/meta.json`, `tiers.json`, `items.json`, `tags.json`, `boxes.json`, `events.json`, `updates.json`: the files above.
- `/v1/<game>/items/<id>.json`: one item, with its tags' entries from tags.json alongside.
