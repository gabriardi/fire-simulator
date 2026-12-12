# Contributing

Thanks for looking. Issues and pull requests are welcome: a bug, a number that looks wrong, a
pension system the simulator can't express, a sentence that could be clearer. For a bigger
change, open an issue first, so we can agree on it before you write it. No GitHub account, or
something you'd rather not post in public? Write to
[hello@whencanistop.fyi](mailto:hello@whencanistop.fyi). A security problem goes privately
instead: see [SECURITY.md](SECURITY.md).

## What the project is

- **No build step, no framework, no dependencies.** The site is plain HTML, CSS and ES modules in
  `site/`, served as they are. A change that needs a package or a bundler is unlikely to go in.
- **Nothing leaves the device.** No request to anyone else, no analytics, no cookies. The
  Content-Security-Policy (`site/_headers`) enforces it, and a change shouldn't loosen it.
- **Small on purpose.** One page that answers a few questions well. The model's limits are
  written down in [docs/methodology.md](docs/methodology.md); lifting one is a good change,
  adding a screen of options for a rare case usually isn't.
- **Plans already saved keep working.** Plans live in people's browsers, files and links, and
  this code can't reach them to fix them: see the notes on plans below.

## Working on it

```bash
git clone https://github.com/gabriardi/fire-simulator.git
cd fire-simulator
node scripts/serve.js            # http://127.0.0.1:8000, with the production headers
node --test "tests/*.test.js"    # Node 22 or newer; no packages to install
npm run format                   # Prettier; npx fetches the pinned version, nothing is installed
npm run lint                     # Oxlint, the same way
```

Opening `site/index.html` from disk won't work: browsers don't load ES modules or Web Workers
from `file://`. `node scripts/serve.js --lan` also serves it to a phone on the same network.

## The layout

Everything the site serves is in `site/`; the rest of the repository is for working on it. Only
`site/js/app.js` and `site/js/ui/` touch the page. The model, the plan format and the storage
formats need no page, so the tests run them under Node.

In `site/`:

| File                                                 | What it does                                                                                         |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `index.html`, `app.css`                              | The page and its styles, in light and dark mode, down to phone width                                 |
| `js/app.js`                                          | The page's entry point: wires buttons, menus and dialogs to `js/ui/`, then starts                    |
| `js/ui/state.js`                                     | What the page's modules share: settings, saved plans, the plan on screen, its results                |
| `js/ui/fields.js`, `js/ui/form.js`                   | The form's fields, and the form built from them, section by section                                  |
| `js/ui/reorder.js`                                   | Moving a list's cards: dragging them by the grip, or the ↑ ↓ buttons                                 |
| `js/ui/plans.js`                                     | Saving, switching, renaming, deleting, undo, and the plan bar                                        |
| `js/ui/setup.js`, `js/ui/share.js`, `js/ui/files.js` | Setting up a plan; share links; export and import files                                              |
| `js/ui/run.js`, `js/ui/charts.js`                    | Running the model in workers, and drawing what they return                                           |
| `js/ui/messages.js`, `js/ui/dom.js`                  | Help and the guide, toasts and errors; small page helpers                                            |
| `js/ui/theme.js`                                     | The theme picked in this browser, put on each page before it's drawn                                 |
| `js/ui/welcome.js`                                   | Whether the welcome box shows, decided before the page is drawn                                      |
| `js/ui/updates.js`                                   | Starting the service worker; loading a new version into a page left open                             |
| `js/engine.js`                                       | The model: random draws, accounts, income, spending rules, one future at a time                      |
| `js/views.js`                                        | Turns simulations into what each chart shows (percentiles, the grid, safe spending, the stress test) |
| `js/worker.js`                                       | Runs the views in Web Workers, so the page never freezes                                             |
| `js/band.js`                                         | The flexible rules' floor and ceiling around a spending, for the plan and the workers                |
| `js/plan.js`                                         | The plan format: defaults, the example, cleaning a plan that comes from storage, a file or a link    |
| `js/store.js`                                        | Local storage, export and import files, share links                                                  |
| `js/format.js`                                       | Currencies, number formats, and parsing typed numbers                                                |
| `js/i18n.js`                                         | The page's words: `t()` finds each text in the catalog of the page's language, by key                |
| `js/locales/en/`                                     | The English catalog: the code's messages, and every "?" text and guide card                          |
| `js/locales/de/`                                     | The German catalog: the same, and the texts of the pages (`pages.js`)                                |
| `de/`                                                | The German pages, made from the English ones by `scripts/pages.js`: not edited by hand               |
| `js/ui/language.js`                                  | Opens the simulator in the language picked, or else the browser's, before it's drawn                 |
| `js/ui/language-links.js`                            | Keeps the language of the link followed at the foot of the privacy notice                            |
| `js/help.js`                                         | The guide's sections, and the order of their cards                                                   |
| `sw.js`, `manifest.webmanifest`                      | Offline use, installing as an app, and telling a page left open about a new version                  |
| `vendor/`                                            | Plotly's cartesian bundle (charts)                                                                   |
| `privacy.html`                                       | The privacy notice of this project's copy                                                            |
| `robots.txt`, `sitemap.xml`, `images/social.png`     | For search engines and link previews                                                                 |
| `_headers`                                           | The response headers: the Content-Security-Policy, caching                                           |
| `LICENSE`                                            | A copy of the repository's license, served with the code                                             |

Around it:

| File                                  | What it does                                                                                                                  |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `scripts/serve.js`                    | The local server, with the production headers                                                                                 |
| `scripts/strings.js`                  | Every text the site shows, by key, from the code and the pages: `npm run strings`; each language's checked against it         |
| `scripts/pages.js`                    | Each language's pages, made from the English ones and its texts: `npm run pages`                                              |
| `wrangler.jsonc`                      | Hosting on Cloudflare: `site/` as static files, and the logs                                                                  |
| `tests/`                              | The tests, below                                                                                                              |
| `docs/`                               | How the simulation works, the site's terms and style, the README's screenshots, and the link-preview card                     |
| `.github/`                            | The tests on GitHub Actions, Dependabot for those actions, the issue forms and the pull request checklist, the sponsor button |
| `.editorconfig`                       | UTF-8, LF, two spaces; files from elsewhere left as they came                                                                 |
| `.prettierrc.json`, `.prettierignore` | How Prettier formats the code (lines up to 100 columns), and what it leaves alone                                             |
| `.oxlintrc.json`                      | What the linter checks, and which globals each part of the code may use                                                       |
| `.git-blame-ignore-revs`              | Commits that `git blame` skips: the one that formatted every file                                                             |
| `.claude/settings.json`               | For Claude Code: runs Prettier on each file it edits                                                                          |

## Tests

GitHub Actions runs them on every push to `main` and every pull request, on Node 22 and 24
(`.github/workflows/test.yml`). It also checks that the code is formatted and passes the linter,
and that the bundled Plotly is, byte for byte, the file published on npm for its version.

- `tests/engine.test.js` covers the model's mechanics:
  - accounts unlocking, income lines and events;
  - taxes and the spending rules' limits;
  - the statistics of the random draws;
  - results that can be worked out by hand: the most a portfolio can pay as an annuity, and the
    odds of a bad first year, from the normal distribution.
- `tests/parity.test.js` checks the engine against the Python/numpy model it was ported from. The
  numbers in `tests/fixtures/python-model.json` come from that model, run on fictional plans:
  - without volatility, both are deterministic and agree year by year to within 1e-9;
  - with volatility, the shares of futures that last agree within sampling noise.

  That model isn't published, so the fixture is frozen. Agreeing shows that the port is faithful,
  not that the model is right: the hand-worked results in `tests/engine.test.js` are for that. A
  deliberate change to the model that breaks a case says so in its commit, and retires the case
  or takes the engine's new numbers for it.

- `tests/views.test.js` covers what the charts show:
  - the percentiles (numpy's method), and the safe-spending search, which finds an annuity's
    payment;
  - every failing future counted, also those that fail before the FIRE start;
  - the grid and the stress test agreeing with direct runs on the same futures.
- `tests/plan.test.js` covers:
  - cleaning untrusted plans, saved plans and settings;
  - comparing plans, for the "unsaved changes" marks;
  - share links (with and without a password, with the run they were shared with) and export
    files round-tripping;
  - migrating plans from an older schema;
  - number and list parsing in several locales.
- `tests/i18n.test.js` checks that every text the site shows is in the catalog, by key (the
  notes below say where): none left in the code or unmarked on a page, none asked for and
  missing, none in the catalog and unused. And that every other language has all of it, with the
  same values to fill in and the same markup, translated from the English as it is now.
- `tests/site.test.js` checks what the notes below would otherwise leave to memory:
  - every file the page and its workers load is in the service worker's list, and every file
    in that list exists;
  - the Plotly file name is the same everywhere;
  - every "?" has an explanation, and the guide shows all of them;
  - the site serves the repository's license as it is.

## Before a pull request

1. `node --test "tests/*.test.js"` passes, `npm run lint` reports nothing, and the code is
   formatted: `npm run format`. Prettier decides the layout, so there's no style to learn; an
   editor's Prettier extension with format on save does the same as you type. Both tools'
   versions are pinned in `package.json`'s scripts, so everyone gets the same result.

   The linter finds a name used without being defined or imported (after moving code between
   modules, say), one defined and never used, and likely bugs. It also knows where each kind of
   code runs: only `js/app.js` and `js/ui/` may use the page's globals (`document`, `window`…),
   only `js/ui/charts.js` uses `Plotly`, and the other modules in `js/` use only what browsers and
   Node share, as the tests run them under Node (`js/worker.js` may also use a worker's own).

2. Try the change in the page (`node scripts/serve.js`), in a browser's private window so you start
   from the example. The tests don't drive the page, so it's worth a few minutes:
   - the result and all the charts appear, and update when you change the spending or a slider;
   - _Set up my plan_ creates a plan; save, _Save as a copy_, rename, delete and undo work;
   - a share link, with and without a password, opens in another private window;
   - export, then import the file;
   - light and dark mode, and a phone's width.
3. Commit messages say what changed for someone using or reading the project, in plain words,
   with the reason in the body: `Share links: an optional password`.

## Notes for changes

- **The model is described three times**, for three readers: in full in
  `docs/methodology.md`, briefly on the page (`site/index.html`, "How the simulation works"),
  and input by input in the guide (`site/js/locales/en/help.js`). A change to the model updates
  all three, and the README's short "How it works" if it's affected.
- **Text is in the catalog, never in the code**, so that it can be translated: the site is in
  English and German. [docs/terminology.md](docs/terminology.md) has the site's terms (one word
  for each idea), in both, and its style; a new text uses them.
  - A text the code shows is a message, `t("plans.saved", { name })`, with its English in
    `site/js/locales/en/messages.js`. A "?" explanation or a guide card is in
    `site/js/locales/en/help.js`.
  - The pages keep their English in place, each piece marked with its key: `data-i18n="key"` for
    an element's content, `data-i18n-title="key"` (`-aria-label`, `-content`…) for an attribute.
    The manifest and the structured data are listed by the field in `scripts/strings.js`.
  - A message is a whole sentence with `{values}` in it, never one glued from pieces: other
    languages put the words in another order. A count takes `{ one, other }` and `{n}`, as
    languages count differently; a list of things, `andList()`. Quotes around a name (“…”) are
    part of the message, as they differ too.
  - `npm run strings` lists the whole catalog, and `tests/i18n.test.js` fails on text left out of
    it, a key nothing uses, or the same key with two texts.
- **Every language has every text.** A new or changed English text needs its German too, in
  `site/js/locales/de/` (the same file names as the English; the pages' texts are in `pages.js`):
  1. `npm run strings -- --check` lists what's missing, and each text whose English changed since
     it was translated, with the English it was translated from.
  2. Once the German is right, `npm run strings -- --translated de` records the English it now
     matches (`tests/translated.json`).
  3. A change to a page (`site/index.html`, `site/privacy.html`) or to the manifest: `npm run pages`
     writes the German pages again (`site/de/`). The tests fail while they're out of date.

  A new language: add it to `LANGS` in `site/js/i18n.js` and `site/js/ui/language.js`, copy
  `site/js/locales/de/` to its own folder and translate it, run `npm run pages`, then add its
  pages to `sw.js`, the `hreflang` links of both pages and their footers' links, `sitemap.xml` and
  the switch in `site/index.html`. The tests say what's still missing.

- **The default currency** is `DEFAULT_CURRENCY` in `site/js/plan.js`.
- **Plans are versioned** (`schema` in `site/js/plan.js`). Anything loaded from storage, a file or
  a link goes through `normalize()`, which fills in missing fields, clamps values and repairs
  references. A new field needs a default there.
- **Renaming or reshaping a field** needs a step in `MIGRATIONS` (`site/js/plan.js`) and `SCHEMA`
  one higher. Otherwise `normalize()` drops the old field and uses the default, and plans in
  storage, files and links already sent silently lose that value. A plan from a newer schema than
  the page knows isn't opened or imported: the page asks for a reload, which fetches the new
  version.
- **Storage keys and the file format** (`fire-sim.*` in `site/js/store.js`, `FILE_FORMAT`) stay as
  they are, whatever the site is called: changing them loses every plan already saved.
- **The page doesn't move as it loads**: what the scripts change after it's first drawn takes the
  room it will need from the start. The welcome box is decided in the head (`js/ui/welcome.js`),
  and the results box holds stand-ins about the size of the usual results until they come
  (`.ghost` in `site/index.html` and `app.css`): a change to its tiles or rules may need them
  changed too. Plotly loads with `async`, and `draw()` in `js/ui/charts.js` waits for it.
- **New modules**: a module the page or a worker imports has to be added to `SHELL` in
  `site/sw.js`, or the app won't work offline. `tests/site.test.js` fails until it is.
- **The link-preview image** (`site/images/social.png`) is `docs/social-card.html` at
  1200 × 630: the command to make it again is at the top of that file. Make it again after a new
  screenshot.
- **Upgrading Plotly**: take `plotly-cartesian.min.js` and `LICENSE` from the npm package
  `plotly.js-cartesian-dist-min` at the new version
  (`npm pack plotly.js-cartesian-dist-min@<version>`), unchanged. The file name carries the
  version, so it can be cached forever: update `site/index.html`, `site/sw.js` and the README with
  it. The tests check the name; CI checks the file against the package.
- **Browser support**: any current browser. The page needs module workers and CSS subgrid
  (Chrome and Edge 117+, Safari 16+, Firefox 114+). It has been tested in Chrome, and with
  Playwright in WebKit (Safari's engine) and Firefox, at desktop and phone sizes, online and
  offline. Share links use `CompressionStream` where available, and fall back to uncompressed
  links elsewhere.
  Password-locked links need Web Crypto, which browsers offer only over https and on
  `localhost`: elsewhere the password field is hidden.
- **The share links' format** is in [SECURITY.md](SECURITY.md#share-links-the-format). A change
  of the locked format needs a new version byte, and the old one still has to open.
