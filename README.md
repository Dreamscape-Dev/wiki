# Dreamscape Wiki

The source of [wiki.dreamscape-dev.com](https://wiki.dreamscape-dev.com), the wikis for Dreamscape's Roblox games. The first is [Reincarnated](https://www.roblox.com/games/126642046443487).

## Editing a page

Every page's writing is a short YAML file under `games/<game>/pages/`. Press **Edit this page** on the wiki to open its file here, change the words, and send the change for review. [CONTRIBUTING.md](CONTRIBUTING.md) explains the marks you can use, and [docs/PAGES.md](docs/PAGES.md) lists every page type's fields.

Stats, icons, item tag text and lists come straight from the game, so a page file only holds what players write.

## How the game data gets here

1. When the live game updates, one server saves the game's data, described in [docs/DATA.md](docs/DATA.md).
2. The Dreamscape backend reads it and shares the newest copy.
3. Every 30 minutes, [a GitHub Action](.github/workflows/sync-data.yml) copies any newer version into `games/<game>/data/`.
4. Cloudflare rebuilds the wiki and the public API from each change to `main`.

## Public API

The same data as static JSON at `https://api.dreamscape-dev.com/v1/<game>/`. See [the API section of docs/DATA.md](docs/DATA.md#public-api).

## Building it yourself

You need Node 22.

```sh
npm install
npm run check   # checks every page file
npm run build   # writes the site to dist/wiki and the API to dist/api
npm run preview # serves dist/wiki at http://127.0.0.1:8788
```

## License

Page writing under `games/*/pages/` is CC BY-SA 4.0. Everything else is © Dreamscape. See [LICENSE.md](LICENSE.md).
