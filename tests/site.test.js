// The site's own bookkeeping, which no build step does for it: the files the service worker keeps
// for offline use, the chart library's version, and an explanation behind every "?". The README's
// "Notes for changes" lists these by hand; this file checks them.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { allPages } from "../scripts/pages.js";
import { PAGES } from "../scripts/strings.js";
import { RULE_KINDS } from "../site/js/engine.js";
import { GUIDE } from "../site/js/help.js";
import { LANGS } from "../site/js/i18n.js";
import HELP from "../site/js/locales/en/help.js";
import { PLANS_KEY, SESSION_KEY, SETTINGS_KEY } from "../site/js/store.js";

const ROOT = new URL("../site/", import.meta.url); // what is deployed
const REPO = new URL("../", import.meta.url);
const read = (path) => readFileSync(new URL(path, ROOT), "utf8");
const exists = (path) => existsSync(new URL(path, ROOT));
const html = read("index.html");
// Each language's folder: English at the root, the others in theirs (de/).
const FOLDERS = LANGS.map((l) => (l === "en" ? "" : `${l}/`));
// The page's code: js/app.js and the modules in js/ui/.
const app = [
  "js/app.js",
  ...readdirSync(new URL("js/ui/", ROOT))
    .filter((f) => f.endsWith(".js"))
    .map((f) => `js/ui/${f}`),
]
  .map(read)
  .join("\n");

/** The paths in one of sw.js's lists: SHELL, with its PAGES. */
const listIn = (name) => {
  const list = new RegExp(`const ${name} = \\[([\\s\\S]*?)\\];`).exec(read("sw.js"));
  assert.ok(list, `sw.js has a ${name} list`);
  return [...list[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
};
const SW_PAGES = listIn("PAGES");
const SHELL = [...SW_PAGES, ...listIn("SHELL")];

/** Every module a module loads, its own imports and its workers, followed to the end. */
function modulesFrom(entry) {
  const seen = new Set();
  const visit = (path) => {
    if (seen.has(path)) return;
    seen.add(path);
    const src = read(path);
    const specs = [
      ...[...src.matchAll(/\bfrom "(\.\.?\/[^"]+)"/g)].map((m) => m[1]),
      ...[...src.matchAll(/new URL\("(\.\.?\/[^"]+)", import\.meta\.url\)/g)].map((m) => m[1]),
    ];
    for (const spec of specs)
      visit(new URL(spec, new URL(path, ROOT)).pathname.slice(ROOT.pathname.length));
  };
  visit(entry);
  return [...seen];
}

/** What a page loads before its modules: scripts, styles, manifest, icon, preloads, from the root. */
function pageFiles(folder) {
  const src = read(`${folder}index.html`);
  const refs = [
    ...[...src.matchAll(/<script [^>]*src="([^"]+)"/g)].map((m) => m[1]),
    ...[
      ...src.matchAll(/<link rel="(?:stylesheet|manifest|icon|modulepreload)" href="([^"]+)"/g),
    ].map((m) => m[1]),
  ];
  return refs.map((r) => new URL(r, new URL(folder, ROOT)).pathname.slice(ROOT.pathname.length));
}

test("everything the pages need offline is in the service worker's list", () => {
  assert.deepEqual(
    SW_PAGES,
    FOLDERS.map((f) => f || "./"),
    "sw.js's PAGES: one per language",
  );
  const page = pageFiles("");
  assert.ok(
    page.includes("js/app.js") && page.includes("app.css"),
    "the page's own script and styles were found",
  );
  // The worker registers itself; each page takes its language's catalogs (js/i18n.js).
  const needed = new Set([
    ...FOLDERS.flatMap(pageFiles),
    ...modulesFrom("js/app.js").filter((f) => f !== "sw.js"),
    ...LANGS.flatMap((l) => [`js/locales/${l}/messages.js`, `js/locales/${l}/help.js`]),
  ]);
  assert.ok(
    needed.has("js/worker.js") &&
      needed.has("js/engine.js") &&
      needed.has("de/manifest.webmanifest"),
    "the worker and what it imports, and the German page's files, were found",
  );
  const missing = [...needed].filter((f) => !SHELL.includes(f));
  assert.deepEqual(missing, [], "add these to SHELL in sw.js, or the app won't work offline");
});

test("the workers load only the model: no page code, no catalog of texts", () => {
  // They show nothing, and the heavier ones restart whenever the plan changes while they run:
  // each module more is one more file to fetch, one after the other, before they can start.
  const loaded = modulesFrom("js/worker.js");
  assert.ok(loaded.includes("js/engine.js"), "the worker's modules were found");
  const extra = loaded.filter(
    (f) => f.startsWith("js/ui/") || f === "js/i18n.js" || f.startsWith("js/locales/"),
  );
  assert.deepEqual(extra, []);
});

test("the code uses no regular-expression syntax a supported browser lacks", () => {
  // A lookbehind, (?<=…) or (?<!…), is in Safari only from 16.4: before, the whole module, and
  // with it the page, fails to load. (CONTRIBUTING.md lists the browsers.)
  const files = [...modulesFrom("js/app.js"), "sw.js", "js/ui/theme.js", "js/ui/welcome.js"];
  const found = files.filter((f) => /\(\?<[=!]/.test(read(f)));
  assert.deepEqual(found, []);
});

test("every file in the service worker's list exists", () => {
  // One missing file fails the whole install: the app then doesn't work offline at all.
  const missing = SHELL.filter((f) => !exists(f.endsWith("/") ? `${f}index.html` : f));
  assert.deepEqual(missing, []);
});

test("each language's pages are made from the English ones, and are up to date", async () => {
  // scripts/pages.js writes them; this is its --check.
  const files = await allPages();
  assert.ok(Object.keys(files).length >= 3 * (LANGS.length - 1), "the pages were made");
  const stale = Object.entries(files)
    .filter(([path, text]) => !exists(path) || read(path) !== text)
    .map(([path]) => path);
  assert.deepEqual(stale, [], "run npm run pages");
});

test("every page names its version in every language, and the sitemap lists them all", () => {
  const sitemap = read("sitemap.xml");
  const base = /<link rel="canonical" href="([^"]+)"/.exec(html)[1];
  for (const file of PAGES) {
    const path = file === "index.html" ? "" : file.replace(/\.html$/, "");
    const url = (folder) => `${base}${folder}${path}`;
    const links = [
      ...LANGS.map((l, i) => `<link rel="alternate" hreflang="${l}" href="${url(FOLDERS[i])}" />`),
      `<link rel="alternate" hreflang="x-default" href="${url("")}" />`,
    ];
    for (const folder of FOLDERS) {
      const src = read(`${folder}${file}`);
      for (const link of links) assert.ok(src.includes(link), `${folder}${file}: ${link}`);
      assert.ok(
        src.includes(`<link rel="canonical" href="${url(folder)}" />`),
        `${folder}${file}: its canonical link`,
      );
      assert.ok(sitemap.includes(`<loc>${url(folder)}</loc>`), `sitemap.xml: ${url(folder)}`);
    }
    for (const link of links)
      assert.equal(
        sitemap.split(link.replace("<link", "<xhtml:link")).length - 1,
        LANGS.length,
        `sitemap.xml: ${link}, under each language's page`,
      );
  }
});

test("every page links to its version in every language, and the language followed is kept", () => {
  // Search engines follow links, not the switch at the top: without these, a language's pages are
  // only in the sitemap.
  for (const page of FOLDERS.flatMap((f) => PAGES.map((p) => `${f}${p}`))) {
    const src = read(page);
    const here = /<link rel="canonical" href="([^"]+)"/.exec(src)[1];
    const nav = /<nav class="foot-langs"[\s\S]*?<\/nav>/.exec(src);
    assert.ok(nav, `${page} has the links`);
    const links = [...nav[0].matchAll(/<a href="([^"]+)" hreflang="(\w+)"/g)];
    const versions = [...src.matchAll(/<link rel="alternate" hreflang="(\w\w)" href="([^"]+)"/g)];
    assert.equal(versions.length, LANGS.length);
    assert.deepEqual(
      links.map((m) => [m[2], new URL(m[1], here).href]),
      versions.map((m) => [m[1], m[2]]),
      `${page}: one link per language, to this same page`,
    );
  }
  // The privacy notice has no modules: js/ui/language-links.js can't import the key from store.js.
  const script = "js/ui/language-links.js";
  assert.ok(read(script).includes(`"${SETTINGS_KEY}"`), `${script} writes SETTINGS_KEY`);
  for (const folder of FOLDERS)
    assert.ok(
      read(`${folder}privacy.html`).includes(
        `<script src="${folder ? "../" : ""}${script}"></script>`,
      ),
      `${folder}privacy.html loads ${script}`,
    );
});

test("a language picked is followed before the page is drawn, in the languages the site has", () => {
  // js/ui/language.js runs before the page's modules, like theme.js: it can't import either.
  const src = read("js/ui/language.js");
  assert.ok(src.includes(`"${SETTINGS_KEY}"`), "language.js reads SETTINGS_KEY");
  const list = /const LANGS = (\[[^\]]*\]);/.exec(src);
  assert.ok(list, "language.js has a LANGS list");
  assert.deepEqual(JSON.parse(list[1]), LANGS, "language.js's LANGS are js/i18n.js's");
  for (const folder of FOLDERS) {
    const page = read(`${folder}index.html`);
    const script = page.indexOf(`<script src="${folder ? "../" : ""}js/ui/language.js"></script>`);
    assert.ok(script > 0, `${folder}index.html loads js/ui/language.js`);
    assert.ok(
      script < page.indexOf('<link rel="stylesheet"'),
      `${folder}index.html: before the styles`,
    );
    assert.match(page, new RegExp(`<html lang="${folder.slice(0, -1) || "en"}">`));
    const options = [...page.matchAll(/<option value="(\w+)" lang="\1" translate="no">/g)];
    assert.deepEqual(
      options.map((m) => m[1]),
      LANGS,
      `${folder}index.html: the switch has each language`,
    );
  }
});

test("the theme is on every page before it's drawn, read from where the settings are kept", () => {
  // js/ui/theme.js runs before the page's modules, so it can't import the key from store.js.
  assert.ok(read("js/ui/theme.js").includes(`"${SETTINGS_KEY}"`), "theme.js reads SETTINGS_KEY");
  for (const page of FOLDERS.flatMap((f) => PAGES.map((p) => `${f}${p}`))) {
    const src = read(page);
    const up = page.includes("/") ? "../" : "";
    const script = src.indexOf(`<script src="${up}js/ui/theme.js"></script>`);
    assert.ok(script > 0, `${page} loads js/ui/theme.js`);
    // In the head, after the colours of the browser's bar, which it sets, and before the styles.
    assert.ok(script > src.lastIndexOf('<meta name="theme-color"'), `${page}: after theme-color`);
    assert.ok(script < src.indexOf('<link rel="stylesheet"'), `${page}: before the styles`);
  }
});

test("the welcome box is decided before the page is drawn, from where the plans are kept", () => {
  // js/ui/welcome.js runs before the page's modules, like theme.js: it can't import the keys.
  const src = read("js/ui/welcome.js");
  for (const key of [PLANS_KEY, SESSION_KEY, SETTINGS_KEY])
    assert.ok(src.includes(`"${key}"`), `welcome.js reads ${key}`);
  for (const folder of FOLDERS) {
    const page = read(`${folder}index.html`);
    const script = page.indexOf(`<script src="${folder ? "../" : ""}js/ui/welcome.js"></script>`);
    assert.ok(script > 0, `${folder}index.html loads js/ui/welcome.js`);
    assert.ok(script < page.indexOf("</head>"), `${folder}index.html: in the head`);
    // The box starts hidden by nothing but the attribute welcome.js and plans.js set.
    assert.match(page, /<section class="welcome" id="welcome">/);
  }
});

test("dark mode has the same colours, whether the device or the theme switch picks it", () => {
  const css = read("app.css");
  const block = (selector) => {
    const from = css.indexOf(`${selector} {`);
    assert.ok(from >= 0, `app.css has ${selector}`);
    return css
      .slice(from + selector.length + 2, css.indexOf("}", from))
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
  };
  const device = block(':root:not([data-theme="light"])');
  assert.ok(device.length > 10, "the dark colours were found");
  assert.deepEqual(block(':root[data-theme="dark"]'), device);
});

test("the chart library is the same version everywhere", () => {
  const bundles = readdirSync(new URL("vendor/", ROOT)).filter((f) => /^plotly.*\.js$/.test(f));
  assert.equal(bundles.length, 1, `one Plotly bundle in vendor/, not ${bundles.join(", ")}`);
  const file = `vendor/${bundles[0]}`;
  // The version in the name is what lets _headers cache it for good.
  assert.match(file, /-\d+\.\d+\.\d+\.min\.js$/);
  // `async`: the page's code doesn't wait for it (js/ui/charts.js draws once it's there).
  assert.ok(html.includes(`<script src="${file}" async></script>`), `index.html loads ${file}`);
  assert.ok(SHELL.includes(file), `sw.js keeps ${file}`);
  assert.ok(
    readFileSync(new URL("README.md", REPO), "utf8").includes(file),
    `README.md names ${file}`,
  );
});

const entry = (key) => HELP[key];

/** The source of each call's argument, an object literal: `fn({ ... })`. */
function callArgs(src, fn) {
  const out = [];
  for (const m of src.matchAll(new RegExp(`\\b${fn}\\(\\{`, "g"))) {
    const from = m.index + m[0].length - 1;
    let depth = 0;
    let i = from;
    for (; i < src.length; i++) {
      if (src[i] === "{") depth++;
      else if (src[i] === "}" && --depth === 0) break;
    }
    out.push(src.slice(from, i + 1));
  }
  return out;
}

test("every ? has an explanation, and the guide shows all of them", () => {
  const keys = new Set([
    ...[...html.matchAll(/data-help="([^"]+)"/g)].map((m) => m[1]),
    ...[...app.matchAll(/\bhelpBtn\("([^"]+)"\)/g)].map((m) => m[1]),
    ...[...app.matchAll(/\bhelp: "([^"]+)"/g)].map((m) => m[1]),
    ...RULE_KINDS.map((k) => `rule.${k}`), // the rule's "?" follows the rule picked
  ]);
  // A number or select field without its own `help` is explained under its path; `help: false`
  // says on purpose that a "?" beside it already explains it.
  const problems = [];
  let fields = 0;
  for (const fn of ["numberField", "selectField"]) {
    for (const args of callArgs(app, fn)) {
      const path = /\bpath: (["`])(.*?)\1/.exec(args);
      if (!path) continue; // the function's own definition
      fields++;
      if (/\bhelp: (?:"|false\b)/.test(args)) continue;
      if (path[1] === "`")
        problems.push(`${fn} ${path[2]}: a path made per item needs its own \`help\``);
      else keys.add(path[2]);
    }
  }
  assert.ok(fields > 40, `the form's fields were found (${fields})`);
  for (const key of keys) if (!entry(key)) problems.push(`"${key}" has no entry in HELP`);

  const inGuide = GUIDE.flatMap(([, list]) => list);
  for (const key of inGuide)
    if (!entry(key)) problems.push(`the guide lists "${key}", which has no entry`);
  if (new Set(inGuide).size !== inGuide.length) problems.push("the guide lists an entry twice");
  for (const key of Object.keys(HELP))
    if (!inGuide.includes(key)) problems.push(`"${key}" isn't in the guide`);
  assert.deepEqual(problems, []);
});

test("the site serves the repository's license as it is", () => {
  // MIT asks for the notice in every copy, and the site is one: site/LICENSE is a copy of LICENSE.
  assert.equal(read("LICENSE"), readFileSync(new URL("LICENSE", REPO), "utf8"));
});
