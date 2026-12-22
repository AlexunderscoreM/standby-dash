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
| `app.js` | All logic (~170 lines, dense style). Config is in `localStorage.c` (object `C`: `set`, `pages`, `dock`, `theme`). |
| `style.css` | Theme comes from CSS variables `--bg --tile --text --sub --accent`. |
| `dash-usage.user.js` | **Userscripts** (free iOS Safari extension) script, currently **v11**, that reads Claude usage. |
| `go.html` | "Hop" page used before navigating to claude.ai, plus long-press help links. |
| `pc-agent/` | Node + Playwright script for the user's Windows PC that reads Claude usage headlessly and posts to ntfy. `test.js` holds parser unit tests (`npm test`). `start-hidden.vbs` is a no-console launcher for Task Scheduler. `profile/` (login cookies) is git-ignored. |

## Dashboard features (done)
- **Pages:** swipeable (scroll-snap), page dots, add/delete page (🗑 Page; the last page is protected).
- **Edit mode:** long-press 600 ms. Tap a tile to **3D-flip** it to its settings. ✕ removes, ⤢ cycles s/m/l, drag reorders within a page. The jiggle animation was removed at the user's request.
- **Tiles** (`L` object in app.js):
  - `clock`: uses the weather location's timezone `C.set.tz`; 24h toggle.
  - `weather`: Open-Meteo, °F, fixed city or "Use my location" (geolocation + BigDataCloud reverse geocode).
  - `cal`, `mail`: Google OAuth **implicit redirect flow** (not a GIS popup, which breaks in Home Screen apps). The token lasts about 1 h, after which the tile shows "Tap to sign in".
  - `feed`: last 24 h of messages from the ntfy topic `C.set.ntfy`.
  - `usage`: Claude dial.
- **Dock:** hot-key buttons (`url` / `shortcut` → `shortcuts://run-shortcut?name=` / `hook` → POST). Editing is a flip-in card.
- **Theme dialog:** 5 presets plus color pickers. **Config dialog:** raw JSON for backup/restore.
- **Night mode** (22:00–06:00 dim) and **burn-in drift** (random ±8 px translate every 60 s).
- **Wake Lock** when supported.

## AI usage feature (current state)
**Claude only.** Gemini and ChatGPT were dropped at the user's request.

Data flow: the usage tile reads the newest of (a) `localStorage.usage` and (b) the last ntfy message on topic `<topic>-usage`. The data shape is `{t, sites:{claude:{h5:{left,reset}, week:{left,reset}} | {err}}}`.

Dial: the outer ring shows 5 h % left (the number is shown); the inner faded ring shows weekly % left. Tap the dial for details. Auto-check every `C.set.urefresh` minutes (default 2, set on the tile's back).

Three ways to fetch it:
1. **Quiet iPad check** (the user's preference): the userscript on the dashboard calls `GM.xmlHttpRequest` → `claude.ai/api/organizations` → `/api/organizations/{uuid}/usage` (`five_hour` / `seven_day` `utilization`, `resets_at`). **Result on the user's iPad: HTTP 403.** Safari doesn't send the claude.ai login with extension requests, or Cloudflare blocks them. It does not work, and a bot check or login is the likely cause.
2. **Visible iPad check** (works up to Claude): the dashboard fires a `dashrun` event → the userscript navigates through `go.html` to `claude.ai/settings/usage`. It scrapes the page text with `parse()`, shows a small status pill, then returns to `DASH#usage=<json>` (a URL hash, so ntfy isn't needed). Problems hit and fixed along the way:
   - iOS opened the **Claude app** through universal links. Workaround: the user long-presses a link and picks "Open"; `go.html` shows these links.
   - Client-side redirects.
   - `<html>` was null at document-start.
   - The status bar covered the UI, so it's now a bottom pill with `pointer-events:none`.
   - **Whether the full visible run works end-to-end on the device is unconfirmed.** The last device test was before v10/v11.
3. **PC agent** (silent, needs the PC on): `node usage.js login` once (a visible Chrome window), then `node usage.js <topic>` runs headless Chrome with a de-"Headless" user agent, every 15 min plus on demand. The tile's ↻ posts to `<topic>-run`. **Not yet run by the user.** Cloudflare may block headless Chrome; `--visible` is available as a fallback.

`parse(text)` exists in both `pc-agent/usage.js` and the userscript. Keep them in sync. It looks for the labels `5h|session` and `week`, then nearby `NN% used|left` and `Resets …`.

## Other user setup (outside the code)
- The ntfy topic is set on the Feed/usage tile back. It's case-sensitive; **don't commit it**, since the repo is public.
- iPhone Shortcut automation: "When I get an email" → Text `📧 Sender — Subject` → Get Contents of URL POST `https://ntfy.sh/<topic>`, body File = Text. Walked through with the user; they confirmed the action layout but not a working end-to-end send.
- Gmail/Calendar: the user was given Google Cloud steps (Web client, JS origin `https://alexunderscorem.github.io`, redirect URI `https://alexunderscorem.github.io/standby-dash/`, test user). **Not confirmed done.**
- Settings are separate per device, browser, Safari tab and Home Screen app (separate localStorage). Safari extensions (Userscripts) **don't run in Home Screen web apps**, so the usage checks need a Safari tab.

## Open items / next steps
1. Confirm a visible Claude check with v11 works on the device; if not, get the pill text or a screen recording.
2. Help the user run the PC agent if they want silent checks, and verify that headless Chrome gets past Claude's checks.
3. Confirm Gmail/Calendar OAuth on the device.
4. Possible: diagnose the quiet-check 403 (check for a `cf-mitigated` header vs. a login problem), though it's likely unfixable without an app.

## Testing approach used
There's no device access from the build environment. Tests used Playwright Chromium: serve the repo locally, mock external hosts with `page.route`, simulate Userscripts with an injected `GM` shim (`exposeFunction` for storage and xhr), and emulate the iPad with `devices['iPad Pro 11 landscape']`. Gotchas:
- Burn-in drift makes elements "unstable", so inject `#app{transition:none;transform:none}` in tests.
- Match URLs by host, because `go.html`'s hash contains "claude".

## Working style the user asked for
- Ponytail: the smallest complete change, terse replies.
- Grill-me before large features.
- Orchestration: Haiku for routine work, Opus only for escalations.
- Push straight to `main`, no PRs.
