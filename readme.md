![img.png](img.png)
> Curating the best engineering articles from industry-leading tech blogs.

**Elite Engineering** aggregates the official RSS/Atom feeds of 33 top tech companies (Meta, Apple, Google, Netflix, GitHub, Shopify, Datadog, Nubank…) into one fast, responsive page.

- [Quick start](#quick-start) · [Commands](#commands) · [How it works](#how-it-works) · [Project structure](#project-structure) · [Configuration](#configuration)
- [Common tasks](#common-tasks) · [Tests](#tests) · [Deployment](#deployment) · [Reference](#reference) ([light and dark theme](#light-and-dark-theme), [sponsored slots](#sponsored-slots)) · [Known issues](#known-issues)

## Quick start

Requires Node.js 22+. No Cloudflare account needed.

```bash
npm install
npm run dev        # creates .env from .env.example the first time
```

Open **http://localhost:8788**.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | API (http://localhost:8787) + front end (http://localhost:8788) |
| `npm run dev:api` | only the API, on Node; restarts on change |
| `npm run dev:web` | only the front end (static files) |
| `npm test` | all tests, no network |
| `npm --prefix api/platforms/cloudflare run dev` | the API on the real Worker runtime (needs `npm --prefix api/platforms/cloudflare install` once) |

## How it works

![generalArchitecture.svg](docs/diag/generalArchitecture.svg)

- **`web/`**: front end in plain HTML, CSS and ES modules, with no build step. It parses the feeds in the browser and caches the articles in `localStorage` until the next **noon or midnight** on the reader's clock (`web/src/core/refreshSchedule.js`): a visit at 11:00 with feeds from before midnight downloads them again, one with feeds from 08:00 uses them until noon. An open tab doesn't refresh on its own at those times; the next load does. It waits for the feeds for at most **3 s** and then shows what arrived: a slower feed is left out of that visit, keeps loading in the background, and shows up on the next one from the cache. The page never reorders itself after it shows. The grid is built 24 cards at a time, adding the next batch as you scroll near the end (`web/src/ui/renderInBatches.js`): building all ~600 at once froze phones for seconds on every load, filter and search. A shared Reels link (`?reel=`) waits for every feed instead, since the article may be in a slow one. It gives up on a feed the API doesn't answer within **10 s**.
- **`api/`**: fetches the feeds for the browser, because blogs block cross-origin requests. It only serves feeds listed in `web/data/companies.js`, caches them for **30 min**, accepts only the site's origins, and allows **120 requests/min per IP** (an uncached page load makes one per feed). A blog that doesn't answer within **8 s** gets a `502`, so it can't hold the request. It runs on Cloudflare Workers in production and on Node locally.
- **Reading inside the site:** posts from the 9 blogs that allow iframes (Cloudflare, Slack, Spotify, Shopify, IBM, Yelp, Canva, Grab, Zalando) open in a panel over the page, with an "Original" button; the rest open in a new tab ([details](#reading-inside-the-site)).
- **Home:** a news portal read like a social feed (`web/src/ui/UI.js`). It opens on **today's briefing**: one line with the greeting, the date (left out on phones, so the line fits) and how many posts arrived in the last 24 h, then the logos of the blogs that posted them (a tap shows that blog). Below it the feed is a **timeline**, one post per row with the blog's logo, its age ("3h"), topics, **Save** and **Share** (the Reels link). Tabs switch between **Latest**, **Following** (only the blogs you follow) and **Saved** (your reading list, kept even after a post leaves the feeds). **Topics** (AI, infrastructure, data, security, web, mobile, languages, careers) narrow any tab; they're found by keywords in each post (`web/src/core/topics.js`). The logos in the **filter tray** pick **several blogs at once** (each click adds or removes one, shown as chips above the feed, and the page glow blends the colors of up to four of them); **All blogs**, first in the list, goes back to every blog, and the nav's filter button shows how many are picked; tapping a blog's name in a post shows that blog alone, as a profile with **Follow**. Posts you open are marked read and counted in **Your week**. Saved, read and followed live in `localStorage` (`web/src/core/Library.js`), never on a server. Wide screens add a topics column on the left and "Your week" and the most active blogs on the right; phones get topic chips above the tabs.
- **Search page:** Search in the bottom nav opens a page of its own over the feed, under the top bar (`web/src/ui/SearchPage.js`): blank, in the page color, with the field focused. Results appear as you type (after a 150 ms pause), across every blog whatever the feed's tab, blogs or topic, as the same posts as the feed (save, share, open in the viewer). Cancel, Esc or the phone's back gesture close it (it adds a `#search` entry to the history), and it opens blank again next time.
- **Top bar:** sticky and minimal, like Instagram's: the *Elite Engineering* wordmark, small and centered, and the theme button on the right.
- **Filter tray:** the bottom nav's last button opens the blogs in a vertical list that rises above it, where the thumb already is (`web/src/ui/FilterTray.js`): logo, name and a ✓ on the picked ones, in rows tall enough for a finger, scrolled up and down. Tap rows to pick blogs ("All blogs" goes back to every one), then close it with Done, the button again, Esc or a tap outside. It works over Reels too: the tray opens on top of the reel, and each change restarts Reels on the newest post of the new selection. The button leaves the nav only over the article viewer and the search page (which searches every blog), and the advertise page doesn't have it.
- **Bottom nav:** a floating pill, icons only, on the home and advertise pages: Home (back to the top, clears filter, topic and tab), Reels, Search, Advertise and the filter tray. Like Instagram's, it stays on screen over Reels (with Reels marked) and the article viewer, which leave room for it at the bottom; Home and Search close them first. From the advertise page, Reels and Search link to `./#reels` and `./#search`, which open them on arrival (`web/src/ui/BottomNav.js`); on iPhone the search opens there without raising the keyboard, since Safari only does that on a tap.
- **Light and dark theme:** it follows the system until the reader picks one with the ☀️/🌙 button in the top bar; the choice is kept in `localStorage` ([details](#light-and-dark-theme)).
- **Installable app:** `web/manifest.webmanifest` lets Chrome (Android and desktop) install the site, opening it in its own window from the home screen or the dock, with Reels and Search as shortcuts on a long press of the icon (`./#reels`, `./#search`). On iPhone it's Safari's Share → Add to Home Screen, which reads the `apple-*` tags and `static/apple-touch-icon.png`. The icons (`static/icon-*.png`) are the favicon's E² in white on the dark background; regenerate them if the mark changes. There's no service worker: Chrome doesn't need one to install, and the page has no offline mode (the feeds are live anyway). `test/web/pwa.test.js` checks the manifest, the icon sizes and the tags on both pages.
- **Images** are not proxied: the browser downloads them straight from each blog ([details](#article-images)).

## Project structure

The code follows **hexagonal architecture**: each side has a **core** with the rules, **ports** (interfaces) that the core depends on, and **adapters** that implement them. See [Architecture](#architecture).

```
api/
  src/
    app.js            core: Origin, CORS, routes, rate limit, allowlist, proxy
    ports.js          interfaces: RateLimiter, FeedGateway, Logger, ClientIp
    adapters.js       fetch, in-memory cache and rate limiter
    config.js         reads and validates the environment variables
  platforms/
    node.js           Node server (npm run dev)
    cloudflare/       Worker + wrangler.jsonc; the only folder that uses wrangler
web/
  index.html, style.css, static/
  config.js           API URL per environment
  data/companies.js   companies and feeds (also the API's allowlist)
  data/sponsors.js    sponsors and the advertiser contact
  advertise.html      page for advertisers (/advertise)
  src/
    core/             Article, Company, Feed, filterArticles, topics, Library, pickFeatured, sponsorSlots, LoadArticles
    ports.js          interfaces: FeedGateway, KeyValueStore
    adapters/         API client, feed parser, localStorage cache
    ui/               home (briefing, timeline, tabs, topics, side columns), Featured section, sponsor cards, Reels, bottom nav, article viewer and its motion, share links, light/dark theme, screen state
    main.js           wires adapters into the core
test/                 api/, web/, architecture.test.js
docs/                 diagrams (docs/diag) and design notes (docs/superpowers/specs)
agents.md             rules for AI coding agents working on this repository
```

## Configuration

All settings are environment variables, validated by `api/src/config.js` at startup. A missing or invalid one stops the API with a message naming it.

| Key | Default | What it does |
|---|---|---|
| `PORT` | `8787` | Node server port (Node only) |
| `ALLOWED_ORIGINS` | required | Origins allowed to call the API, comma-separated. `https://*.site.dev` matches one subdomain; `http://localhost:*` matches any port |
| `FEED_CACHE_SECONDS` | required | How long a feed is reused, also sent as `Cache-Control` |
| `RATE_LIMIT_REQUESTS` | required | Requests per IP per period |
| `RATE_LIMIT_PERIOD_SECONDS` | required | Period length, also the `Retry-After` of a `429` |
| `LOG_LEVEL` | `info` | pino log level |

| Where | Settings come from |
|---|---|
| Node (local) | `.env`, git-ignored and created from `.env.example` by `npm run dev` |
| Cloudflare | `vars` in `api/platforms/cloudflare/wrangler.jsonc`. The rate limit numbers are repeated in `ratelimits` (the binding can't read vars), and a test checks that both match |
| Front end | `web/config.js` only (the front end is public, so it holds no secrets) |

Secrets (a database or login key, later on) never go in the repository: use `.env` locally and `npx wrangler secret put NAME` (or the dashboard) on Cloudflare.

## Common tasks

**Add a company or feed:** add it to `web/data/companies.js` and its logo to `web/static/`. The API allowlist reads the same file. Deploy both projects. For feeds that mix topics, filter by category and cap the number of items:

```js
new Feed({ url: 'https://openai.com/news/rss.xml', categories: ['Engineering', 'Research', 'Security'], limit: 30 })
```

If the blog lets its posts open in an iframe, add `embeddable: true` so they open inside the site ([how to check](#reading-inside-the-site)). If the blog blocks its images on other sites (the browser logs `ERR_BLOCKED_BY_RESPONSE`), add `images: false` so its cards use the logo instead (AMD's GPUOpen does this). Logos are 256×256 `.webp` with a transparent background; [Simple Icons](https://simpleicons.org) has most brands as SVG, in their brand color. Each page load without cache makes one API request per feed, so keep `RATE_LIMIT_REQUESTS` well above the number of feeds.

**Featured section:** above the timeline, the 3 newest articles with a cover image, at most one per company (`web/src/core/pickFeatured.js`). It shows only on the plain Latest tab (no company, topic or search), and those articles are left out of the timeline below; Reels still goes through every article. Change `count` there to show more or fewer.

**Add a sponsor:** add it to `sponsors` in `web/data/sponsors.js` (fields documented there and in `web/src/core/sponsorSlots.js`). Where slots go, how many and which sponsor fills each one: [Sponsored slots](#sponsored-slots). With no sponsors, an "Advertise here" card (→ `/advertise`) fills the same slots. Links get `rel="sponsored"` and UTM tags (`utm_source=elite-engineering`, `utm_content=grid|reels`). Before deploying, set `ADVERTISE_CONTACT` there and the matching `data-advertise-contact` links in `web/advertise.html` (a test checks they match).

**Keep SEO in sync:** the static parts crawlers read live in `web/` and point to `https://elite-engineering.pages.dev/`: the `<head>` of `index.html` (description, canonical, Open Graph, `WebSite` JSON-LD), the `#about` footer, `robots.txt`, `sitemap.xml` and `static/og-image.jpg` (1200×630). When you add a company, name it in `#about` too (`test/web/seo.test.js` fails otherwise). If the domain changes, update every one of those URLs. Search links (`/?q=<query>`) open the search page with the query typed; they are the JSON-LD `SearchAction` target.

**Call the API by hand:** it answers only the allowed origins (`403` otherwise), so send the header:

```bash
curl -H "Origin: http://localhost:8788" "http://localhost:8787/api/feed?url=https%3A%2F%2Fblog.cloudflare.com%2Frss%2F"
```

The Origin check stops other websites, but it is not authentication: a script can fake the header.

**Change the waiting times:** they are constants, not environment variables. How long the page waits before showing what arrived: `WAIT_MS` in `web/src/core/LoadArticles.js` (3 s; `Infinity` waits for every feed, used for `?reel=` links). How long the browser waits for the API: `FEED_TIMEOUT_MS` in `web/src/adapters/ApiFeedGateway.js` (10 s). How long the API waits for a blog: `FEED_TIMEOUT_MS` in `api/src/adapters.js` (8 s). Keep the browser's above the API's, so the API answers with a `502` first. When the browser downloads the feeds again: `REFRESH_HOURS` in `web/src/core/refreshSchedule.js` (`[0, 12]`, midnight and noon); add an hour to refresh more often.

**Reload the feeds instead of using the cache (until the next noon or midnight):** DevTools → Application → Clear site data.

**Swap an implementation** (e.g. a Redis rate limiter): write a class with the port's shape, run the port's contract suite (`test/api/contracts/`) against it, then change one line in `api/platforms/node.js` or `api/platforms/cloudflare/worker.js`.

**Run on another platform:** add `api/platforms/<name>` that builds the adapters and calls `createApi()` from `api/src/app.js`.

Opening `web/index.html` from disk doesn't work, because browsers block ES modules on `file://`. Use `npm run dev`.

## Tests

```bash
npm test
```

| Where | What |
|---|---|
| `test/api/app.test.js` | API behaviour: origins, CORS, allowlist, rate limit, errors |
| `test/api/config.test.js` | environment validation |
| `test/api/adapters.test.js`, `contracts/` | each adapter against its port's contract, and the timeout on a blog that never answers |
| `test/api/node.test.js` | Node server |
| `api/platforms/cloudflare/test/` | Worker wiring and `wrangler.jsonc` checks (removed along with the folder) |
| `test/web/` | feed parser (real RSS/Atom fixtures), search, topics, the reader's library (saved, read, followed), feed tabs, post ages, Featured picks, sponsor slots and the advertise page, the bottom nav (markup, active item, phone search mode, `#reels`/`#search` links), the filter tray (open, close, Esc, tap outside), the installable app (manifest, icons, iOS tags), Reels gestures (drag, wheel), share and search links, light/dark theme choice, article loading (the 3 s wait, waiting for every feed, embeddable posts) and cache, the viewer's grow-from-card geometry, the API client's timeout, SEO tags |
| `test/architecture.test.js` | the core doesn't import adapters, and Cloudflare code stays in its folder |

## Deployment

Two Cloudflare projects connected to this repository, each deployed on push:

| | Pages (front end) | Worker (API) |
|---|---|---|
| Project | `elite-engineering` | `elite-engineering-api` |
| Root directory | `web` | `api/platforms/cloudflare` |
| Build command | *(empty)* | *(empty)* |
| Deploy command | — | `npx wrangler deploy` |
| Output directory | `.` | — |

To change them: **Workers & Pages → project → Settings → Build**. The API's settings travel with the code in `wrangler.jsonc`, so a deploy needs no manual keys.

Manual Worker deploy: `npm --prefix api/platforms/cloudflare run deploy` (after `npx wrangler login`).

Logs: **Workers & Pages → elite-engineering-api → Logs**.

## Reference

### Architecture

![hexagonalArchitecture.svg](docs/diag/hexagonalArchitecture.svg)

- **One rule:** the core (`api/src/app.js`, `web/src/core/`) never imports adapters, UI or platforms. `test/architecture.test.js` enforces it.
- **Ports** are JSDoc `@typedef`s, so there is no build step. Each port with several implementations has a contract suite that every implementation must pass.
- **Composition roots** (`api/platforms/*`, `web/src/main.js`) are the only code that picks implementations.
- **Cloudflare is a plugin:** deleting `api/platforms/cloudflare/` leaves `npm install`, `npm run dev` and `npm test` working.

| | Node | Cloudflare |
|---|---|---|
| Rate limit | in memory | Workers Rate Limiting binding (`FEED_LIMITER`) |
| Feed cache | in memory | Cloudflare edge cache |
| Client IP | socket address | `CF-Connecting-IP` |

Design notes and decisions: [`docs/superpowers/specs/2026-10-25-hexagonal-architecture-design.md`](docs/superpowers/specs/2026-10-25-hexagonal-architecture-design.md). Diagram source: [`docs/diag/hexagonalArchitecture.excalidraw`](docs/diag/hexagonalArchitecture.excalidraw).

### Article images

![articleImagesArchitecture.svg](docs/diag/articleImagesArchitecture.svg)

1. **Finding the URL** happens inside the feed XML, while parsing, with no extra request. `image()` in `web/src/adapters/feedParser.js` tries, in order:
   1. `<media:content medium="image">` (Google Research, Dropbox)
   2. `<media:thumbnail>`
   3. `<enclosure type="image/…">` or Atom `<link rel="enclosure">` (Cloudflare)
   4. the first `<img>` in the post HTML (Meta, Netflix, AWS, NVIDIA, Slack…), skipping `data:` URLs and images smaller than 50px

   The URL is made absolute and upgraded to `https`. Some feeds have no images (OpenAI, Hugging Face, Spotify, Apple ML, Google Developers, Shopify, Yelp, Datadog), and AMD's are dropped on purpose (`images: false`, see [Common tasks](#common-tasks)).
2. **Downloading the file** is done by the browser, straight from the blog, without the API. In the grid it uses `loading="lazy"`; in Reels it loads right away and preloads the next card. Caching follows each blog's `Cache-Control`. Files are not stored in `localStorage`, whose ~5 MB limit a few images would exceed.
3. **Fallback:** while loading, or when there is no image or it fails (404, hotlink block, narrower than 120px), the card shows the company logo on its brand color.

### Sharing an article

![sharingArchitecture.svg](docs/diag/sharingArchitecture.svg)

Reels' **Share** and **Copy** buttons link to our site, not the blog, so the link opens in our Reels. Nothing is stored: the article URL travels in the link.

1. `buildReelUrl()` (`web/src/ui/ShareLink.js`) puts the article URL in `?reel=`.
2. On load, `openSharedReel()` (`web/src/main.js`) reads it back and looks for the article with that exact `link`.
   With `?reel=` the page skips the 3 s wait and loads every feed first (`web/src/main.js`), so an article from a slow blog is still found. A blog that hangs delays it up to the timeouts (8 s in the API, 10 s in the browser).
3. If it finds the article, Reels opens on it. If not (the post left the feed, the URL changed, or its blog didn't answer in time), the param is dropped and the home page stays.

While browsing Reels, the address bar shows the current article's link; closing Reels removes it.

### Reading inside the site

Clicking a card opens the post in `ArticleViewer` (`web/src/ui/ArticleViewer.js`): a full-screen panel over the page with the post in an `<iframe>`, the company and title on top, an **Original** button (new tab) and a close button (or Esc). Ctrl/Cmd/Shift-click still opens a new tab.

In Reels, **Read full article** on one of these posts (its icon is ⤢, the grid's "opens here" symbol, instead of ↗) opens the same viewer over the reel (`ArticleViewer.openOverReel`), so reading feels like the same screen: the reel stays while the post loads (its text lifts away, the top bar slides in with a thin progress bar), and the post fades in over it once it loads, or after 3 s at most. Closing brings back the same reel. The **Open** action, and Read on other posts, still open a new tab.

Motion shows where a post opens, so there's no legend to read (`web/src/ui/cardMotion.js`): the viewer grows out of the clicked card and shrinks back into it on close (a fade if the card is gone), and pressing the mouse on a post that opens on its blog sends an ↗ flying off its card (on press, not click: the new tab takes focus on click and would hide it; not on touch, where a press also starts a scroll). On desktop, hovering a card shows the same symbol in its corner: ⤢ for inside the site, ↗ for the blog. With reduced motion on, the viewer fades and nothing flies.

It only works for blogs that allow it, so it's opt-in per feed with `embeddable: true` in `web/data/companies.js`. Most blogs forbid it with `X-Frame-Options` or `Content-Security-Policy: frame-ancestors`, and then an iframe stays blank; their posts open in a new tab. Before marking a feed, check both:

1. **Headers** of a few posts: no `X-Frame-Options: DENY|SAMEORIGIN`, and no `frame-ancestors` that leaves our site out.
2. **A real browser:** open one in the viewer. Etsy and Nubank pass the header check but refuse to load (Etsy) or render blank (Nubank) in an iframe, so they aren't marked. Meta loads, but asks for cookie consent on every post: a cookie inside an iframe is third-party, so browsers don't keep the answer, and the site can't answer for the reader. OpenAI Alignment's posts now redirect to openai.com, which forbids iframes.

The spinner waits for the post's `load` event, or 3 s at most: some posts (Cloudflare's, with a tracker that hangs) show long before `load` fires, if it ever does.

The iframe is sandboxed without `allow-top-navigation`, so a post can't navigate our page away. Blogs may change their headers later; the **Original** button is always there as the way out.

### Light and dark theme

The theme is `data-theme="light"` or `"dark"` on `<html>`.

1. An inline script in the `<head>` of `index.html` and `advertise.html` picks it before the first paint, so the page never flashes the wrong one: the saved choice (`localStorage` key `theme`), otherwise the system's (`prefers-color-scheme`).
2. `web/src/ui/ColorScheme.js` runs the ☀️/🌙 button: it toggles the theme and saves the choice. Until the reader clicks it, the page follows the system as it changes.
3. The markup is written for the dark theme (Tailwind's `text-white`, `text-gray-400`, `border-white/10`…). The light theme is one block at the end of `web/style.css` that remaps those classes, so templates don't need a variant per theme. When you use a new Tailwind color class, add its light version there.
4. Image areas stay dark in both themes: card covers, the Featured cards and Reels, since their text sits on images.
5. White logos would vanish on white, so companies with `whiteLogo: true` in `web/data/companies.js` get `.logo-white`, inverted on the light theme. Set it when you add a company whose logo is white. In the filter tray the grayscale and the invert share the image's one `filter` (nothing around it has one): iOS Safari draws only part of an image whose filter is nested inside another one.

### Sponsored slots

**The rule: one ad after every 8 articles, in the grid and in Reels.** It's one function, `placeSponsors()` in `web/src/core/sponsorSlots.js`, and one number, `AD_EVERY = 8` in `web/src/ui/state.js`.

```
a1 … a8 [AD] a9 … a16 [AD] a17 … a24 [AD] …
```

**How many:** with `n` articles in the list,

```
ads = floor((n − 1) / 8)
```

The `− 1` keeps an ad from ending the list: there's always an article after it. A list of up to 8 articles has no ads.

| Articles in the list | Ads |
|---|---|
| 8 | 0 |
| 9 | 1 |
| 17 | 2 |
| 50 | 6 |
| 100 | 12 |
| 226 (a typical home view) | 28 |

**Which list:** the one the reader sees, after the company filter and the search. In the grid, that's without the 3 Featured articles (on the home view); in Reels, it's all of them, newest first. Ads never go in the Featured section.

**Which ad goes in each slot:**

- Sponsors whose `placements` include that list (`'grid'` or `'reels'`) take turns, in the order of `web/data/sponsors.js`. With 3 sponsors and 28 slots, each one shows 9 or 10 times.
- With no sponsors, the house ad ("Advertise here" → `/advertise`) fills the same slots.

**Label and link:** every ad shows a **Sponsored** badge. Sponsor links open in a new tab with `rel="sponsored noopener"` and UTM tags (`utm_source=elite-engineering`, `utm_medium=sponsored`, `utm_content=grid|reels`). In Reels, the counter shows "Sponsored" and the address bar drops `?reel=`, since ads can't be shared.

**To change it:** set `AD_EVERY` (a larger number means fewer ads). Limits per sponsor aren't implemented; they would go in `placeSponsors()`, with a test in `test/web/sponsorSlots.test.js`.

## Known issues

- **Try Again** on the error screen does nothing: its inline `onclick="initApp()"` can't reach a function inside the `src/main.js` module. Reload the page instead.
- Uber has no RSS of its own, so its feed comes from a public [RSSHub](https://docs.rsshub.app) instance (`hub.slarker.me`). Public instances come and go (`rsshub.app` started answering `403`), and this one sometimes hangs: the API gives up after 8 s and the page doesn't wait for it, so Uber is just missing on that visit. If Uber keeps showing no articles, swap the host in `web/data/companies.js` for another instance, e.g. `rsshub.ktachibana.party`, or self-host RSSHub.
