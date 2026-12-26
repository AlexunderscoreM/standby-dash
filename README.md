# standby-dash

iPad StandBy-style dashboard. A static PWA with no build step and no server.

**Tiles:** clock, weather (Open-Meteo, °F), Google Calendar, Gmail unread (tap an email to read it), ntfy.sh feed.
**Dock:** configurable hot-key buttons (URL / Shortcut / webhook).
**Behavior:** swipe between pages. Tap a tile to see it full screen. Press and hold to edit, then drag to reorder, ✕ to remove, or tap the letter (S, M, L, W) to resize. Night mode turns everything red on black, 22:00–06:00. The screen glides slowly against burn-in.

**Goals:** tap Goals in the bottom bar, or swipe to the last page. Set goals of any length, with steps inside steps, a number to reach, or a habit on chosen days. Map shows everything you've finished. Reminders show while the dashboard is open; use a reminder's calendar buttons to be alerted when it's closed. Config includes them, so copy that text to back them up.

**Goals on your phone:** on the Goals page, under Today, tap the phone button, allow Google, then scan the code with the iPhone camera, open it in Safari, Share → Add to Home Screen, and connect the same Google account there. Both keep themselves the same through a hidden folder in your own Google Drive that only this app can use. While the Google project is in "Testing", Google asks you to sign in again about once a week.

**Ambient mode:** after 2 minutes without a touch, the dashboard cycles through your pages and full-screen graphics, showing what matters now more often (a meeting soon, new mail, low Claude usage, bad weather). While music plays, the Spotify screen with lyrics takes a turn, and so does a running focus timer. Touch to stop. Change or start it in edit mode → Theme → Ambient. Leave cycling on for the best burn-in protection.

## Deploy (GitHub Pages)
Settings → Pages → Deploy from branch `main` / root. Private repos need a paid GitHub plan for Pages; otherwise make the repo public (nothing secret is stored in it, since your settings live in the iPad's browser) or use Cloudflare Pages.
On the iPad: Safari → open the site → Share → Add to Home Screen. Also set Settings → Display & Brightness → Auto-Lock → Never.

## Google sign-in (one-time, ~10 min)
1. console.cloud.google.com → new project → enable **Gmail API**, **Google Calendar API** and, to sync goals with a phone, **Google Drive API**.
2. APIs & Services → OAuth consent screen → External → add yourself as a **Test user**.
3. Credentials → Create → **OAuth client ID** → Web application → Authorized JavaScript origin: `https://alexunderscorem.github.io` and Authorized redirect URI: `https://alexunderscorem.github.io/standby-dash/` (exact, with trailing slash).
4. On the iPad: edit mode (long-press) → Config → set `set.gid` to the client ID. Tap a Calendar/Mail tile → sign in.
Goal reminders: the first time you add one to Google Calendar, Google asks for one more permission, to edit events. The dashboard only changes events it made.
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

## Details, beat equalizer, cursor
- **Tap the Claude or weather tile** for history: pick a range, then slide a finger along the chart to read it. Claude history starts the day you install the extension (1.2 or newer); chat counts go back to your first chat.
- **Left or used:** the switch on the Claude page (or on the back of the Claude tile) changes every Claude percentage on the dashboard at once.
- **Equalizer:** at the bottom while Spotify plays, in four parts: Bass, Drums, Vocals, Melody. When a song starts it is looked up online: lyric times (LRCLIB), genre and an official 30-second clip (Apple), tempo (ReccoBeats). The clip is split into parts on the iPad and played in time with the beat, and vocals follow the lyrics. Tap **Listen** and allow the microphone to follow the real sound in the room instead: analysed on the iPad only, never recorded or sent, off 10 seconds after a pause. Tap the bars to go from on to low (small and gray) to off. The **Tempo** tab lines up the beat: drag the ruler (slow down to zoom in) or tap along for 8 beats.
- **Lyrics:** tap the Spotify tile. Lyrics follow the song, tap a line to jump there. **About** has the album, tempo, key, a few lines about the artist (Wikipedia) and more of their songs. The song's title, artist, album and Spotify ID are sent to these services.
- **Email:** checked every minute. Slide an email left to remove it from the list and mark it as read in Gmail, with Undo. Needs the Gmail permission "read, compose and send"; the dashboard only reads mail and changes the read mark.
- **Night sky:** the weather dome shows the real stars, planets and Moon for your city. Page 2 opens inside it (**Dome** and **Sky** switch views): drag to look around, move the slider through the night, tap anything for details. Positions are worked out on the device; nothing is sent.
- **Focus timer:** a simple timer, or **Lock in**: choose a total and it plans work and breaks. Save your own timers. Keep the dashboard open: iOS stops web apps in the background, so it can't alert with the screen off.
- **Trackpad or mouse:** outlines fade in around buttons, tabs and tiles as the cursor gets close.

## Claude usage tile (Chrome extension on your PC)
A small extension in your normal Chrome reads your own usage numbers in the background and sends only percentages, reset times and chat counts to ntfy for the **usage** tile.
1. In Chrome, log in to claude.ai as usual.
2. Download https://github.com/AlexunderscoreM/standby-dash/archive/refs/heads/main.zip and extract it somewhere it can stay, such as Documents.
3. Open `chrome://extensions`, turn on **Developer mode** (top right), click **Load unpacked** and pick the `chrome-extension` folder.
4. Click the puzzle icon → **Dash Claude usage**, enter your ntfy topic and click **Check now**.

It checks every 2 minutes while the PC is awake and Chrome is running (Chrome keeps running in the background after you close its windows, unless you turned that off in Chrome's System settings). The refresh arrow on the tile fetches the newest result. Twice a day it also counts your chats by date for the history page. Chat names and text never leave Chrome. If Claude wants a login or a bot check, the icon shows a red **!**: open Claude, finish it yourself, and click **Check now**. To remove it, delete it on `chrome://extensions`.

## AI usage on the iPad only (free, no PC)
Uses the free **Userscripts** Safari extension (App Store, open source) and the logins already in Safari.
1. Install **Userscripts** from the App Store. Open it once and pick a folder for scripts.
2. Settings → Apps → Safari → Extensions → Userscripts → On. Set claude.ai to **Allow**.
3. In Safari open `https://alexunderscorem.github.io/standby-dash/dash-usage.user.js`. Tap the **aA**/puzzle icon → Userscripts → **Install**.
4. In Safari, log in to claude.ai once.
5. On the dashboard, flip the **usage** tile (edit mode) and tick **Add a button to check on this iPad**. Tap **Visible check** on the tile: Safari opens Claude (about 10–40 s), then returns to the dashboard.
This always shows Claude briefly, because Claude refuses hidden checks from the iPad. For checks you never see, use the Chrome extension above. From the Home Screen app it hands off to Safari and finishes there.
Optional auto-refresh: Shortcuts → Automation → Time of Day → Open URL `https://claude.ai/settings/usage#dashrun=YOURTOPIC` → Run Immediately.

**Calendar:** a reminder on every day of the week goes to Google or Apple Calendar as one event that repeats every day. If Apple Calendar won't take it, use the ready-made daily event, or add your Google account to the device's Calendar so Google reminders show up there.

**Home Screen:** set everything up in Safari first, then Share → Add to Home Screen: the setup comes along. You sign in to Google and Spotify once more there. The address in Safari then holds your setup, so don't share it. The app updates itself; Config shows the version and has an Update button.

**Planner:** the second page on the iPad, the Plan tab on the phone. Set your sleep, meals, school and work once, then type what you need, such as "study chemistry 5 hours by Friday". It splits long work into blocks with breaks, around everything fixed, and shows when something doesn't fit. Hold a block to move it (it then stays there); **Replan** shows changes before making them; everything can be undone. It runs on the device by simple rules. Under More, Claude can read longer requests with your own Claude API key (paid to Anthropic, off by default); the key stays on that device. Google Calendar events count as busy, and planned blocks can be written to Google Calendar.
