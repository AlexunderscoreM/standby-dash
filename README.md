# standby-dash

iPad StandBy-style dashboard. A static PWA with no build step and no server.

**Tiles:** clock, weather (Open-Meteo, °F), Google Calendar, Gmail unread, ntfy.sh feed.
**Dock:** configurable hot-key buttons (URL / Shortcut / webhook).
**Behavior:** swipe between pages. Tap a tile to see it full screen. Press and hold to edit, then drag to reorder, ✕ to remove, or tap the letter (S, M, L, W) to resize. Night mode turns everything red on black, 22:00–06:00. The screen glides slowly against burn-in.

**Ambient mode:** after 2 minutes without a touch, the dashboard cycles through your pages and full-screen graphics, showing what matters now more often (a meeting soon, new mail, low Claude usage, bad weather, music). Touch to stop. Change or start it in edit mode → Theme → Ambient. Leave cycling on for the best burn-in protection.

## Deploy (GitHub Pages)
Settings → Pages → Deploy from branch `main` / root. Private repos need a paid GitHub plan for Pages; otherwise make the repo public (nothing secret is stored in it, since your settings live in the iPad's browser) or use Cloudflare Pages.
On the iPad: Safari → open the site → Share → Add to Home Screen. Also set Settings → Display & Brightness → Auto-Lock → Never.

## Google sign-in (one-time, ~10 min)
1. console.cloud.google.com → new project → enable **Gmail API** and **Google Calendar API**.
2. APIs & Services → OAuth consent screen → External → add yourself as a **Test user**.
3. Credentials → Create → **OAuth client ID** → Web application → Authorized JavaScript origin: `https://alexunderscorem.github.io` and Authorized redirect URI: `https://alexunderscorem.github.io/standby-dash/` (exact, with trailing slash).
4. On the iPad: edit mode (long-press) → Config → set `set.gid` to the client ID. Tap a Calendar/Mail tile → sign in.
Limit: tokens last about 1h, so a Google tile shows "Tap to sign in" again after that. No server means no refresh tokens.

## Weather dome
A 3D model of the real buildings around you, under a glass dome that shows the current weather and time of day. Edit mode → tap the dome → **Use my location** for your own street (otherwise it uses the centre of your city), and set how many metres around you to show. Tap it for full screen, then drag to turn it.
Your coordinates are sent to OpenStreetMap's map server to fetch the buildings and are stored only on that device. Map data © OpenStreetMap contributors. Buildings are plain blocks; missing ones can be added at openstreetmap.org.

## Spotify
The **Music** button shows what's playing and controls it. It needs your own free Spotify app (Spotify requires the owner to have Premium):
1. At developer.spotify.com/dashboard, create an app and choose **Web API**.
2. Add your dashboard's address as the redirect URI, exactly as the Music screen shows it (including the last `/`).
3. Copy the client ID, tap **Music** on the dashboard, paste it and tap **Connect**. You never need the client secret.

Sign in once on each device; Spotify asks again after 6 months. Playback has to be started in Spotify first. While a song plays, it also appears at the top right of the first page; drag the bar to move through it.

## My stats (numbers from your iPhone or iPad)
The **My stats** tile shows any number you send to your ntfy topic with `-stats` on the end. Write the message as a name, a number and an optional unit: `iPhone battery 82%`, `Steps 6412`, `Sleep 7.2 hr`.

Battery, in the Shortcuts app:
1. New shortcut, add **Get Battery Level**.
2. Add **Get Contents of URL** with `https://ntfy.sh/YOURTOPIC-stats/publish?message=iPhone%20battery%20` then the **Battery Level** variable, then `%25`. Leave the method on GET.
3. Automation tab → New → **Charger** (or **Time of Day**, or **Battery Level**) → **Run Immediately** → pick that shortcut.

Anyone who knows your topic name can read what you send, so don't send anything sensitive.

## Other settings (Config, JSON)
`set.city` (weather), `set.ntfy` (topic name; anyone who knows it can read it, so pick a long random one), `set.nightFrom`/`nightTo`. Copy this JSON to back up your layout.
Edit mode: tap a tile or dock button to flip it and edit its settings (city, ntfy topic, Google client ID, button action). Theme changes colors live.
Hot-key `k`: `url` (e.g. `maps://`), `shortcut` (Shortcut name), `hook` (POSTs to a webhook).

## AI usage tile (runs on your Windows PC)
The iPad can't run a browser robot, so `pc-agent/` runs on your PC with your real Chrome. It reads the 5-hour and weekly limits from Claude, then posts them to ntfy for the **usage** tile.
1. Install Node.js (LTS) from nodejs.org.
2. Download https://github.com/AlexunderscoreM/standby-dash/archive/refs/heads/main.zip and extract it somewhere it can stay, such as Documents.
3. Open `pc-agent` and double-click **setup.bat**. It asks for your ntfy topic, opens Chrome so you can log in to Claude once, runs a test check, then starts the helper hidden, now and at every Windows sign-in.
To stop it and remove it from startup, double-click **stop.bat**. Your login stays in `pc-agent/profile/`, which is git-ignored; keep that folder private.
It checks every 10 minutes and sends only changes (ntfy's free tier allows about 250 messages a day). The refresh arrow on the tile asks for a check right away.
Checks run headless, so nothing shows on your monitors. Add `--visible` after the topic only to troubleshoot. If Claude shows ⚠ "no usage found" only in hidden mode, its bot check is blocking headless Chrome. Tell me and we'll adjust.
After each run, `pc-agent/debug/<site>.txt` and `.png` show what the page looked like. If a site shows ⚠, send me that text so I can tune the parser or URL. Test: `npm test`.

## AI usage on the iPad only (free, no PC)
Uses the free **Userscripts** Safari extension (App Store, open source) and the logins already in Safari.
1. Install **Userscripts** from the App Store. Open it once and pick a folder for scripts.
2. Settings → Apps → Safari → Extensions → Userscripts → On. Set claude.ai to **Allow**.
3. In Safari open `https://alexunderscorem.github.io/standby-dash/dash-usage.user.js`. Tap the **aA**/puzzle icon → Userscripts → **Install**.
4. In Safari, log in to claude.ai once.
5. On the dashboard, flip the **usage** tile (edit mode) and tick **Add a button to check on this iPad**. Tap **Visible check** on the tile: Safari opens Claude (about 10–40 s), then returns to the dashboard.
This always shows Claude briefly, because Claude refuses hidden checks from the iPad. For checks you never see, use the PC helper above. From the Home Screen app it hands off to Safari and finishes there.
Optional auto-refresh: Shortcuts → Automation → Time of Day → Open URL `https://claude.ai/settings/usage#dashrun=YOURTOPIC` → Run Immediately.
