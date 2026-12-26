# Handoff: standby-dash

Status notes for the next person or AI working on this. The user-facing setup steps are in README.md.

## What it is
An iPad "StandBy"-style dashboard built as a **static PWA**: vanilla JS, no build step, hosted on GitHub Pages.
- Live: https://alexunderscorem.github.io/standby-dash/
- Repo: `AlexunderscoreM/standby-dash` (public). Push to `main` deploys; Pages takes about 1 minute, and the CDN caches for 10 minutes (`max-age=600`). Add `?v=N` to bust the cache.
- The user is on **Windows** (no Mac/Xcode), which is why this is a PWA. Their iPad/iPhone run an **older iOS/iPadOS** (`structuredClone` and `<dialog>.showModal` were missing). Avoid newer JS/CSS APIs, or feature-detect them.

## Files
| File | Purpose |
|---|---|
| `index.html` | Shell: `#bar` (edit toolbar), `#pages`, `#dots`, `#dock`, `#card` (dock button editor), `#tdlg` (theme), `#dlg` (config JSON). Inline `onerror` shows JS errors on screen in red. |
| `motion.js` | Animations. Loads after `app.js`, before `ambient.js`; wraps `swap`, `zoom`, `zoomTo`, `render`, `spMain`. Skips everything for reduced motion and ambient mode. |
| `detail.js` | Full-screen Claude (`cu`) and weather (`wd`) history. Loads after `app.js`. |
| `song.js` | Looks a song up (LRCLIB, Apple search and clip, Wikipedia; all without keys) and splits the clip into 4 parts (`Song.split`). Wikipedia answers 429 to shared cloud addresses. |
| `beat.js` | Equalizer in 4 parts. Source order: microphone (`Ear`), the song's clip looped on the beat, tempo only, calm wave. One delay per song. State in `localStorage.bt`. The microphone is untested on the real iPad. |
| `lyrics.js` | Lyrics and About panel in the full-screen Spotify view. |
| `mail.js` | Slide an email left: leaves the list, Gmail `messages.modify` marks it read (scope `gmail.modify`). IDs Gmail has not been told about wait in `localStorage.mg`. |
| `goals.js` | Goals: stored data (`localStorage.gl`, a copy from an earlier day in `glb`) and all the maths. Every change goes through its functions. `Goals.sync.out()/in(doc)` merge two devices field by field, the newer edit wins; the stamps live in `gl.t`. The Config backup carries it as `goals`. |
| `gpage.js`, `goals.css` | The Goals page: Today, Goals, Map, one goal, the form. `GPage.open(id)`, `GPage.home(view)`. |
| `gmap.js`, `gmap.css` | 3D mind map of finished goals (2D canvas with its own small camera; turns and fires signals at 30 frames a second while visible). `GoalMap.mount(el,{open})`, `unmount()`. Seen finishes in `localStorage.gms`. |
| `gshare.js`, `gshare.css`, `qr.js` | Goals on two devices: `goals.json` in the hidden app folder of the person's Google Drive (`drive.appdata`), merged by `Goals.sync`; quiet hourly renewal of the sign-in; pairing code. State in `localStorage.gdr`. |
| `solo.css` | Goals only, for a phone: `?goals` or a phone's first visit sets `C.set.solo` (`solo`, `body.solo`); the layout from before waits in `localStorage.full`, `unsolo()` goes back. Tabs sit at the bottom (left side when turned); goals open in place, never full screen; no standby, wake lock or edit mode. iOS 26 gives a Home Screen app a view one status bar shorter than the screen (WebKit 301108), so the height comes from `--vh`, measured by `fitScreen()` in app.js for the dashboard too, never from `100vh`. |
| `fit.js`, `fit.css` | iPad and computer (`body.fits`, shortest side 600+): nothing scrolls. Pages share the height between rows; lists and goals views get more columns, then a smaller size, then book-style pages (`.pgd`, `.pgr`). Phones scroll. |
| `cal/HHMM.ics` | Ready-made daily events, one per quarter hour: real `text/calendar` files for devices that refuse files made in the page (WebKit 197441). |
| `update.js` | Checks the live `?v=` on opening, on waking and every 10 minutes, and reloads at a quiet moment, so always raise `?v=` in index.html. In iOS Safari it also keeps the whole setup in the address (`?gid=&sid=#set=`), because a Home Screen app starts with empty storage; app.js reads it once, only in the Home Screen app. The manifest is left out on iOS for the same reason. |
| `plan.js` | Planner data and scheduler (`localStorage.pl`), no drawing. Shapes and rules in its header. Everything drawn comes from `Plan.items(day)`. Every change replans, keeps what still works and is one undo step (`Plan.group` for several calls). |
| `ptext.js`, `vendor/anthropic.js` | Plain words to tasks and events, on the device. Optional Claude through the official SDK bundle, loaded on first use, with the person's own key in `localStorage.pk` only (never in the backup, the address or sync). |
| `ppage.js`, `plan.css` | Planner screens: Day, Week, Month, Tasks. The iPad tile must fit without scrolling. `PPage.mount(el)` is the phone tab. |
| `pform.js`, `pform.css` | Planner sheets: add, edit, setup, settings, tasks, Claude, doesn't fit, replan preview. `body.pf-on` while open. |
| `psync.js` | `plan.json` next to `goals.json` (through gshare.js), Google events in (`localStorage.pcal`), planned blocks out, block reminders. |
| `gsync.js` | Goal reminders in Google Calendar, for those the person chose. Events follow their reminder; it touches only events it made (marked `extendedProperties.private.dash` and `.rem`). The choice is `rem.cal` in the goal and syncs, so two devices share one event; `localStorage.gcal` is this device's own record, `gask` a request waiting for Google's OK. Asks for `calendar.events` once used (`C.set.gcw`). |
| `gremind.js`, `gremind.css` | Goal reminders: banner while the dashboard is open, Google link and `.ics` for real phone alerts. Put-offs in `localStorage.gr`, chime switch in `C.set.gr`. `#ics=` in the address is one event handed from the Home Screen app to Safari. |
| `focus.js` | Focus timer. Real clock times, so it survives reloads and sleep; state and defaults in its header. |
| `sky.js` | The real sky in the dome (the sky view is what page 2 opens with; `localStorage.sky` = 0 means the dome was chosen): star, constellation and Milky Way data (licences at the top), Sun, Moon and planet positions, labels, taps, info panel, look-around view. Loads after `dome.js`. |
| `near.js` | Cursor proximity outlines (mouse/trackpad only). |
| `ambient.js` | Moving background, idle page rotation, burn-in drift. Loads after `app.js` and uses its globals. |
| `app.js` | All logic (dense style). Config is in `localStorage.c` (object `C`: `set`, `pages`, `dock`, `theme`). |
| `style.css` | Theme comes from CSS variables `--bg --tile --text --sub --accent`, plus derived `--line --ctl --on` (see Design system). |
| `font/` | Hanken Grotesk variable, Latin, 35 KB, self-hosted, with its OFL license. |
| `dash-usage.user.js` | **Userscripts** (free iOS Safari extension) script, currently **v11**, that reads Claude usage. |
| `go.html` | "Hop" page used before navigating to claude.ai, plus long-press help links. |
| `chrome-extension/` | Unpacked Manifest V3 extension for the user's normal Chrome on Windows. Reads Claude usage in the background and posts to ntfy. Replaced `pc-agent/` (automated Chrome), which Claude's bot check blocked. |

## Dashboard features (done)
- **Pages:** swipeable (scroll-snap), page dots, add/delete page (the last page is protected).
- **Edit mode:** long-press 600 ms. Tap a tile to **3D-flip** it to its settings. ✕ removes, the letter button cycles S/M/L/W, drag reorders within a page. The jiggle animation was removed at the user's request.
- **Tiles** (`L` object in app.js):
  - `clock`: uses the weather location's timezone `C.set.tz`; 24h toggle.
  - `weather`: Open-Meteo, °F, fixed city or "Use my location" (geolocation + BigDataCloud reverse geocode).
  - `cal`, `mail`: Google OAuth **implicit redirect flow** (not a GIS popup, which breaks in Home Screen apps). The token lasts about 1 h, after which the tile shows "Tap to sign in".
  - `feed`: last 24 h of messages from the ntfy topic `C.set.ntfy`.
  - `usage`: Claude dial.
  - `pace`: whether the 5-hour limit lasts until it refills. `usage()` stores every result in `localStorage.uh` (one day, `[time, % left]`); `pace()` takes the burn rate over the last 90 minutes since the last refill; `resetAt()` turns the scraped reset text into a time. Data older than an hour shows "Check again".
  - `today` ("Outside"): feels-like, rain or snow chance, next sunrise/sunset, US air quality (Open-Meteo, no key).
  - `stats` ("My stats"): numbers sent to the ntfy topic `<topic>-stats` as "name number unit", such as `iPhone battery 82%`. The last value of each name is kept in `localStorage.stats`, because ntfy forgets messages after about 12 hours.
  - (A `code` commits tile existed briefly and was removed at the user's request.)
  - `pace`, `today` and `stats` form the Stats page, added once to existing layouts (`C.set.v3`).
  - `dome` ("Weather dome", `dome.js`): a 3D model of the buildings around `C.set.geo` under a glass dome, in plain WebGL 1 with no library. The page was added once to existing layouts (`C.set.v4`), and tapping the weather tile opens it full screen.
    - **Map:** building outlines, heights, roads, parks and trees from OpenStreetMap through the Overpass API (no key), within `C.set.domeR` metres (default 300). Downloaded once per place and kept in `localStorage.dome` (about 80 to 220 KB). Buildings without a mapped height get a guess from their size. OpenStreetMap must stay credited on the tile.
    - **Light:** `Dome.sun()` computes the real sun position (checked against published New York sunrise and sunset). It drives sky colour, shadows, stars and lit windows.
    - **Weather:** cloud cover, rain, snow, fog, storms and wind come from `forecast()`, shared with the weather tile.
    - **One canvas**, moved by `domeMount()` between the page and the full-screen view. It draws 20 frames a second, only while visible and not in edit mode. Night mode tints it red in the shader.
    - Set `Dome.now = () => time` to test other times of day.
    - overpass-api.de resets connections from the cloud build environment, so the live download is **unverified**. Rendering was tested with real buildings from Overture Maps (S3) converted to the same shape. Frame rate on the real iPad is also unverified.
    - **Night sky** (`sky.js`): stars, constellations, Moon, planets, meteor showers and deep-sky sights are drawn in their true directions, fading with daylight and cloud. **Sky** switches to a view from the middle of the dome (`localStorage.sky`), on the page tile as well as full screen: drag to look around, pinch to zoom, slide the time through tonight, tap for details. By day it shows tonight, always with the time. On the tile only the picture catches drags (`.sk-g`); the header and text still swipe pages and open full screen.
    - Positions were checked against astronomy-engine for 2024 to 2035 at five latitudes: planets within 0.1°, Moon 0.06°, rise and set within a minute. No satellites: there is no data source.
- **Tap a tile** (outside edit mode) to see it full screen (`zoom()`, `#zoom`).
  - `music` ("Spotify"): what's playing on any of the user's devices, with previous / play / next. Opened by a dock button of kind `spotify` (the old Music button was converted once, `C.set.v5`), or added as a tile.
    - **Sign-in:** Authorization Code with PKCE, no secret. The client ID is `C.set.sid`. The token is in `localStorage.sp` and never in the config backup. The redirect address is the page's own URL and must match the Spotify app exactly.
    - Checked in December 2026: the player endpoints are in the Personal tier, CORS allows the GitHub Pages address, and refresh tokens last 6 months (`invalid_grant` shows Connect again). A real sign-in is **unverified**.
    - **Updates:** `spPoll()` reads `/v1/me/player` every 5 seconds while a Spotify view exists, otherwise every 15 (the dock shows the song title), and never while the app is hidden. It waits when Spotify answers 429. The progress bar moves locally in between.
    - **Main page:** `spMain()` adds a `.dyn` music tile at the top right of the first page while something plays (removed 5 minutes after pausing, while editing, or if that page already has a Spotify tile). It is never saved in `C.pages`. The bar is a range input; letting go calls `/seek`.
    - The full-screen view closes only outside `.ctl`, `.spset` and `.spo`.
- **Dock:** hot-key buttons (`url` / `shortcut` → `shortcuts://run-shortcut?name=` / `hook` → POST). Editing is a small sheet. Labels show without the emoji; the emoji only shows when a button has no label.
- **Theme dialog:** 6 presets (Swiss is the default) plus color pickers. **Config dialog:** raw JSON for backup/restore.
- **Claude checks are background only (user request):** the Chrome extension is the only automatic source. ↻ posts to `-run`; nothing navigates away unless the user turns on `uipad` and taps **Visible check**. Hidden checks from the iPad get 403 from Claude, so that path was removed from the dashboard. A result older than 45 minutes shows "PC not checking".
- **Mail** shows unread Primary-tab messages only (`in:inbox category:primary is:unread`). **Calendar** merges every calendar ticked in Google Calendar; S and M sizes show the next events, L and W show a scrolling 30-day agenda (up to 40). `C.set.v6` replaced feed tiles with a calendar, removed the Lights and Hook buttons and turned `uipad` off. The Feed tile can still be added.
- **Email reader**: rows in the L/W mail tile open `zoomTo('msg')`. `mailHtml()` rebuilds the message as escaped text with http(s)/mailto links only: no scripts, styles or remote images. Messages stay in memory only.
- **Claude percentages** are stored as % left and always shown through `cp()`/`cw()` in `app.js`; `C.set.um` switches to % used.
- **The dashboard never publishes to ntfy.** Tests from the cloud got 403 "blocked" for any message with a web `Origin`, so the refresh arrow only re-reads. The dashboard keeps an EventSource on `<topic>-usage`, reopened at most once a minute. The extension sends `Origin: chrome-extension://…`, which was also blocked from the cloud but works on the user's network. If the popup shows "ntfy refused the message (403)", a different relay is needed.
- **Usage history** (extension 1.2+): `bg.js` keeps `H` (% of a weekly limit used per day, hourly readings) and chat counts in `chrome.storage`, and adds a summary as `h` to the usage message (under 4 KB). The dashboard keeps the last one in `localStorage.ch`. The chat list endpoint is undocumented and unverified with a real account.
- **Weather history**: Open-Meteo archive, 10 years daily, summed once a day into `localStorage.wh`.
- **Spotify leaves the first page** 5 minutes after a pause, or 5 minutes after Spotify stops answering.
- **Ambient mode** (`ambient.js`, settings in `C.set.amb`, edited in the Theme dialog):
  - A canvas behind the pages draws contour lines driven by wind, with rain or snow. Full-screen scenes (`field`, `rings`, `day`) show the time in a new spot each visit, plus the most relevant line.
  - After 2 idle minutes `body.idle` hides the dock and page marks and rotates every 30 seconds. `matters()` weighs each tile (event within an hour, new mail or feed item, Claude at 25% or less, wet weather, low battery, music playing); `next()` picks the highest weight x time since last shown, so relevant pages return more often and none starves. Pages that aren't set up almost never show.
  - The first touch wakes it. If it lands on the ambient screen or the hidden dock, it does nothing else (`eat`). Editing, dialogs and typing block idling. `sessionStorage.lt` keeps the idle time across reloads.
- **Burn-in:** `drift()` glides everything along a slow path covering 70% of the margin. Measured over a simulated idle hour (screenshots every 30 seconds, average linear brightness per pixel), against the old version left on page 1: hottest pixel 100% to 15%, longest unbroken bright stretch 60 to 2 minutes. If cycling is off, only the drift protects the screen.
- **Night mode** (22:00–06:00 in the clock's time zone, red tokens).
- **Wake Lock** when supported.

## Design system: Swiss Grid (shipped 2026-12-22)
The user picked this over "Ambient" (StandBy clone) and "Telemetry" (mono instrument panel).
- **Hierarchy:** hero number, then text, then label (`.big`/`.clk`, body, `h3`). Everything scales from `--u: clamp(16px, 2.75vmin, 28px)`.
- **No boxes:** a 2px rule tops each tile and the clock has none. `--tile` is used only for tile backs, sheets and edit mode.
- **Colour:** black, white, one grey, one accent (yellow). `--bad` marks usage under 20%, always with the word "Low".
- **Night:** `body.night` swaps the tokens to solid reds on `#000`. Don't bring back the `filter`; it made the panels glow. The dock stays visible, dimmed, because buttons like Lights are useful at night.
- **Numbers:** tabular digits everywhere. `fit()` sizes the clock to its tile, so its width depends only on the digit count. `fit()` also hides list rows that would be cut in half.
- **Grid:** 4 columns (2 on upright phones). Rows spanned: S and M 2, W 3, L 4. Crowded pages scroll vertically instead of squashing.
- **Phone on its side:** the W clock takes the left half.
- **Status bar:** use `var(--st)` and `var(--sb)` for top and bottom room, never `env(safe-area-inset-*)` directly. In the Home Screen app (`html.home`) `--st` has a minimum, because iPadOS can report 0, and drift() never moves the page up into it.
- **Old iPadOS:** no `:has()`, container queries, `color-mix`, `inset` or `dvh`. `mix()` in app.js replaces `color-mix`.
- **Upgrade:** `C.set.v2` marks a one-time migration (clock L to W, untouched default page and colours to the new ones). Custom layouts and colours are kept.
- Bump `?v=` on `style.css` and `app.js` in index.html with every visual change.

**Next aesthetic milestone:** check on the real iPad (night brightness, clock weight from across the room, flip smoothness), then tune the red. Also check the dome's frame rate there. After that: restyle `go.html` to match.

## AI usage feature (current state)
**Claude only.** Gemini and ChatGPT were dropped at the user's request.

Data flow: the usage tile reads the newest of (a) `localStorage.usage` and (b) the last ntfy message on topic `<topic>-usage`. The data shape is `{t, sites:{claude:{h5:{left,reset}, week:{left,reset}} | {err}}}`.

Dial: the outer ring shows 5 h % left (the number is shown); the inner faded ring shows weekly % left. The tile shows both windows and their reset times at size M and up; size S shows only the dial. Auto-check every `C.set.urefresh` minutes (default 2, set on the tile's back).

Three ways to fetch it:
1. **Quiet iPad check** (the user's preference): the userscript on the dashboard calls `GM.xmlHttpRequest` → `claude.ai/api/organizations` → `/api/organizations/{uuid}/usage` (`five_hour` / `seven_day` `utilization`, `resets_at`). **Result on the user's iPad: HTTP 403.** Safari doesn't send the claude.ai login with extension requests, or Cloudflare blocks them. It does not work, and a bot check or login is the likely cause.
2. **Visible iPad check** (works up to Claude): the dashboard fires a `dashrun` event → the userscript navigates through `go.html` to `claude.ai/settings/usage`. It scrapes the page text with `parse()`, shows a small status pill, then returns to `DASH#usage=<json>` (a URL hash, so ntfy isn't needed). Problems hit and fixed along the way:
   - iOS opened the **Claude app** through universal links. Workaround: the user long-presses a link and picks "Open"; `go.html` shows these links.
   - Client-side redirects.
   - `<html>` was null at document-start.
   - The status bar covered the UI, so it's now a bottom pill with `pointer-events:none`.
   - **Whether the full visible run works end-to-end on the device is unconfirmed.** The last device test was before v10/v11.
3. **Chrome extension** (silent, needs the PC on): `bg.js` checks every 2 minutes by reading `claude.ai/api/organizations/<id>/usage` (undocumented, may change) with the user's normal login; if refused, it asks from an open Claude tab. It posts when a percentage changes (at most every 5 minutes), on Check now, or every 30 minutes; ntfy allows 250 messages a day per address. If Claude wants a login or bot check it stops and asks the user to do it. **Do not try to get around bot checks.** Tested against stand-in servers; not yet confirmed with the real Claude.

`parse(text)` in the userscript looks for the labels `5h|session` and `week`, then nearby `NN% used|left` and `Resets …`.

## Other user setup (outside the code)
- The ntfy topic is set on the Feed/usage tile back. It's case-sensitive; **don't commit it**, since the repo is public.
- iPhone Shortcut automation: "When I get an email" → Text `📧 Sender — Subject` → Get Contents of URL POST `https://ntfy.sh/<topic>`, body File = Text. Walked through with the user; they confirmed the action layout but not a working end-to-end send.
- Gmail/Calendar: the user was given Google Cloud steps (Web client, JS origin `https://alexunderscorem.github.io`, redirect URI `https://alexunderscorem.github.io/standby-dash/`, test user). **Not confirmed done.**
- Settings are separate per device, browser, Safari tab and Home Screen app (separate localStorage). Safari extensions (Userscripts) **don't run in Home Screen web apps**, so the usage checks need a Safari tab.

## Open items / next steps
1. Confirm a visible Claude check with v11 works on the device; if not, get the pill text or a screen recording.
2. Confirm the Chrome extension works with the user's real Claude account.
3. Confirm Gmail/Calendar OAuth on the device.
4. Possible: diagnose the quiet-check 403 (check for a `cf-mitigated` header vs. a login problem), though it's likely unfixable without an app.

## Testing approach used
There's no device access from the build environment. Tests used Playwright Chromium: serve the repo locally, mock external hosts with `page.route`, simulate Userscripts with an injected `GM` shim (`exposeFunction` for storage and xhr), and emulate the iPad with `devices['iPad Pro 11 landscape']`. Gotchas:
- ↻ runs the quiet check first since script v11, so tests of the visible loop must call `runUsage(true)`.
- Burn-in drift makes elements "unstable", so inject `#app{transition:none;transform:none}` in tests.
- Match URLs by host, because `go.html`'s hash contains "claude".

## Working style the user asked for
- Ponytail: the smallest complete change, terse replies.
- Grill-me before large features.
- Orchestration: Haiku for routine work, Opus only for escalations.
- Push straight to `main`, no PRs.
