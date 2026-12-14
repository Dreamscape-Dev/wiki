# Page files

Each page's writing lives in one YAML file under `games/<game>/pages/`. Every page type has a fixed layout, and a file only holds text, so an edit can't break how a page looks. Stats, icons, tag text and lists come from the game ([DATA.md](DATA.md)).

## Writing marks

The same few marks as Smart Fella's in-game guides. Anything else is plain text. No HTML.

| You write | You get |
|---|---|
| `**destroyed**` | **destroyed** |
| `x5` | ×5 (an `x` right before a number) |
| `[[item:260]]` | a link to item 260, with its icon |
| `[[item:260\|its shiny]]` | the same link in your words |
| `[[tag:Fire]]` `[[tier:6]]` `[[box:<id>]]` `[[event:winter-2026]]` `[[update:<slug>]]` `[[guide:<slug>]]` | a link to that page; add `\|your words` to change the text |
| `[[event:winter-2026/ice-fishing]]` | a link to an in-depth event page |
| `[[Progression/Reincarnating]]` | a link to a guide by its category and title |
| `<tier>6</tier>` | a tier chip |
| a line starting `- ` | a bullet point |
| a blank line | a new paragraph |

## Sections

Guides, events, tags, tiers and boxes hold a `sections` list. Each section has a `title` and `text` (marks allowed), and can add any of these:

- `table`: `{ columns: [...], rows: [[...], ...] }`. Cells take marks.
- `show`: a list built from the game data, so it never goes stale. One of `{ items: [ids] }`, `{ tier: <id> }`, `{ tag: <Key> }`, `{ box: <id> }` or `{ event: <slug> }`.
- `callout`: `{ title, text }`, a highlighted note.

## Page types

### Game settings: `games/<game>/game.yml`

The game's name, its Roblox place id, its community server link, the home page's hero text (`tagline`, `lede`, `searchExamples`) and its Browse cards. Each card has a `title`, a `text`, a `to` (a list such as `items?type=Dropper`, or a page such as `guide:reincarnating`) and an `icon` (an item id, or `box:<id>`).

### Home: `pages/home.yml`

```yaml
spotlight: 501            # item shown in the spotlight
guides: [placing-items, upgraders, reincarnating, shinies]
```

### Item: `pages/items/<id>.yml`

```yaml
item: 259
overview: |
  ...
callout:
  title: Shared Use Limit
  text: ...
appearance: ...
trivia:
  - ...
seeAlso:
  - ...
```

### Item tag: `pages/tags/<slug>.yml`

The slug is the tag key in lower case with spaces as hyphens.

```yaml
tag: Fire
summary: ...               # what it does, in a sentence or two
sections: [...]            # how it works, how to use it
column: { label: Burns, param: 1, suffix: s }   # optional: show "Burns 3s" (params[1]) under each item in the list
lists:                     # optional: items that work with or against this tag
  - title: Putting fires out
    text: ...
    items:
      - { item: 512, note: ... }
related: [Overload, Poison]
```

### Tier: `pages/tiers/<id>.yml`

```yaml
tier: 6
intro: ...
howToGet: ...
sections: [...]
related: [7, 8]
```

### Box: `pages/boxes/<slug>.yml`

The slug is the box name in lower case with spaces as hyphens.

```yaml
box: <id from boxes.json>
intro: ...
howToGet: ...
sections: [...]
```

### Guide: `pages/guides/<slug>.yml`

```yaml
title: Reincarnating
category: Progression      # Basics, Items, Progression, Systems or Events
order: 1                   # optional, within its category
intro: ...
sections: [...]
related: [shinies, ascension]
```

### Event: `pages/events/<slug>.yml`, with in-depth pages in `pages/events/<slug>/<page>.yml`

```yaml
title: Winter Event
event: winter-2026         # its id in events.json, when the game lists it
dates: { start: 2026-12-04, end: 2027-01-08 }
summary: ...
currencies:
  - { name: Cheer, text: ... }
sections: [...]
pages: [ice-fishing, gift-storm]   # in-depth pages, in this order
```

An in-depth page has the guide fields except `category`: `title`, `order`, `intro`, `sections` and `related`. Its `related` can name the event's other in-depth pages (`[gift-storm, cheer]`) or guides.

### Update: `pages/updates/<slug>.yml`

The in-game changelog fills the page. The file adds players' notes under it.

```yaml
update: ice-fishing-update
notes: ...
sections: [...]
```

## Rules for writing

- American English. Dates read like "Dec 11, 2026"; inside `dates:` they are `2026-12-11`.
- Write about the game as it is now. No leaks or guesses about future updates.
- Link only to the wiki, the game and the community server.
- Say "Use Limit", as the game does. Only teleporters that upgrade (items with a Sender or Receiver tag) say "Upgrade Limit".
- Every fact has to be true in the live game. If you aren't sure, leave it out.
