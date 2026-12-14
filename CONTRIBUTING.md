# How editing works

Every page's words are a small text file in this repository. Anyone can suggest a change, and a moderator checks it before it goes live. Reading the wiki needs no account.

## Four steps

1. **Find the page.** Press **Edit this page** on any page of the wiki. It opens that page's file here on GitHub.
2. **Change the words.** Edit it in GitHub's editor, nothing to install. The file only holds text, so the layout can't break.
3. **Send it for review.** GitHub turns your edit into a pull request. Checks run first and flag broken links and wrong item ids.
4. **It goes live.** A moderator reviews it. Once it's accepted, the page updates and your edit shows in its history.

A page with no file yet has a **Write this page** button instead. It opens a new file with the fields already filled in.

## Players write the words. The game fills in the numbers.

Stats are never typed by hand. They are read from the game each time a new version comes out, so they can't go out of date.

| From the game | Written by players |
|---|---|
| Stats: Upgrade, Use Limit, tier, type, size and more | Overviews: what an item is good for |
| Item tag text, worded the way the game shows it | Guides, from your first life onward |
| Icons, shinies and shiny bonuses | Which items work well together |
| Lists, like every item with Fire | Appearance and trivia |
| Update notes, from the in-game changelog | Notes under each update |

A number looks wrong? Tell us in our [community server](https://discord.gg/reincarnate). If the wiki shows it, the game has it too.

## What a page's file looks like

This is `games/reincarnated/pages/items/259.yml`, the file behind Monoblast. Each label is a part of the page, and the text under it is yours to write.

```yaml
item: 259
overview: |
  Monoblast is a <tier>6</tier> upgrader that starts rolling at life 250. It multiplies ore by **x5** once, then Overloads it.

  Overloaded ore gains up to x5 more over 10 seconds and is **destroyed** when the time is up, so it has to reach a processor first.
callout:
  title: Shared Use Limit
  text: Monoblast and its shiny [[item:260]] share the Tag Name Monoblast, so ore upgraded by one passes through the other untouched.
appearance: |
  A white starburst frozen mid-blast beneath a gray mushroom cloud, with rubble hanging in the air.
```

The stats box, effects and icon are added from the game.

## Writing in a file

The same few marks as Smart Fella's in-game guides. Anything else is plain text, and HTML isn't allowed.

| You write | On the page |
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

Text that runs over several lines starts with `|` after its label, like `overview: |` above, and every line under it is indented by two spaces.

## Seven kinds of page, one look

Each kind has its own layout, built once by us. A file fills in the words; it can't change colors, fonts or where things go. [docs/PAGES.md](docs/PAGES.md) lists every field.

| Page | File | What you write |
|---|---|---|
| Item | `pages/items/<id>.yml` | Overview, callouts, appearance and trivia |
| Item tag | `pages/tags/<slug>.yml` | What it does, how to work with it, related tags |
| Tier | `pages/tiers/<id>.yml` | An intro and how its items are found |
| Box | `pages/boxes/<slug>.yml` | An intro and how to get it |
| Guide | `pages/guides/<slug>.yml` | A title, a short intro and its sections |
| Event | `pages/events/<slug>.yml`, with in-depth pages in `pages/events/<slug>/` | Dates, currencies, sections and in-depth pages |
| Update | `pages/updates/<slug>.yml` | Players' notes under the in-game changelog |

Every file sits under `games/<game>/pages/`. The home page's spotlight and guides are in `pages/home.yml`.

## Checking your change

The checks run on every pull request. To run them on your own computer, install [Node.js](https://nodejs.org) 22 or newer, then:

```sh
npm ci
npm run check     # checks every page file; each problem shows its file and line
npm run build     # builds the wiki into dist/wiki/ and the public API into dist/api/
npm run preview   # serves dist/wiki/ at http://127.0.0.1:8788/
```

Without the game's data the build still works: pages show their writing, and the checks skip ids and links into the data. `npm run build -- --no-icons` skips downloading item icons.

## Good to know

- Suggesting a change needs a free GitHub account.
- Write in American English, about the game as it is now. No leaks or guesses about future updates.
- Every fact has to be true in the live game. If you aren't sure, leave it out.
- Say "Use Limit", as the game does. Only teleporters that upgrade, with a Sender or Receiver tag, say "Upgrade Limit".
- Dates read like "Dec 11, 2026"; inside `dates:` they are `2026-12-11`.
- Link only to the wiki, the game and our community server.
- Every change is reviewed before it goes live.

## License

Page writing, the files under `games/*/pages/`, is shared under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). By suggesting a change to a page file, you agree to license your writing under it. Everything else in this repository is © Dreamscape. [LICENSE.md](LICENSE.md) has the details.
