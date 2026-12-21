# ScorePulse Pro — Live Football Scoreboard & Sports Broadcasting Platform

A professional, feature-rich, high-performance Live Football Scoreboard, Match Management, and Sports Broadcasting Platform engineered for university sports events, football tournaments, live streaming, and professional OBS Studio broadcasting.

Designed and developed by **Howlader Mehedi Hasan** ([Portfolio](https://howlader-mehedi-hasan.github.io/portfoleo/)).

---

## 🌟 Key Capabilities

### 1. Three Core Interfaces
- **Dashboard (`control.html#dashboard`)** shows the current match, teams, clock, statistics, events and active layers. The server indicator reports WebSocket status only.
- **Live Match Control Room (`control.html`)**: High-efficiency operator console with big tactile buttons, drift-free match clock controls, event logger (Goals, Cards, Subs, VAR), live statistics, active graphics triggers, live OBS mini-preview, and non-destructive undo (`Ctrl+Z`).
- **Scoreboard & OBS Display (`scoreboard.html`)**: Lightweight, clean, zero-lag broadcast display with transparent background, chroma-key toggle, smooth transitions, and multiple TV layout modes.

### 2. Dual Operating Modes
- **Local Mode (Offline-First)**: Runs directly in your browser with zero server setup required. Browser tabs in the same profile can sync locally. Use the HTTP server for OBS and the control room so they share a WebSocket connection.
- **Connected Mode (Multi-Device / LAN)**: Powered by a lightweight Node.js HTTP + WebSocket server (`npm start`). Devices on the same private IPv4 subnet can control the match without a password. Use only on trusted networks.

### 3. Drift-Free Timestamp-Anchored Clock
- Built with an anchor-timestamp model (`startedAt`, `baseSeconds`, `isRunning`) that eliminates clock drift across browser throttling, minimized tabs, and CPU spikes during video streaming.
- Stoppage time system (+1' to +10' added time) with automatic period transitions: 1st Half (45m), Halftime, 2nd Half (90m), Extra Time 1 (105m), Extra Time 2 (120m), Penalties, and Full Time.

### 4. Broadcast Overlay Graphics
- **Layout Modes**:
  - `score_bug`: Modern TV broadcast top bar with team crests, score, clock, and stoppage badge.
  - `classic`: The original 4-row grid scoreboard with enhanced typography and glassmorphism.
  - `lower_third`: Wide lower-third broadcast banner for match introduction and score reminders.
  - `full_card`: Fullscreen pre-match, halftime, or full-time match presentation card.
  - `stats_card`: Live match statistics breakdown (possession bar, shots, shots on target, corners, fouls).
- **Dynamic On-Screen Alerts**:
  - ⚽ Animated GOAL celebration banner with scorer name.
  - 🟨 Yellow Card alert.
  - 🟥 Red Card alert.
  - 🔄 Player Substitution banner (IN / OUT).
  - 📺 VAR Review decision overlay.

### 5. Multi-Scene OBS Deck & Editable Real-TV Themes (14 Presets + Custom Studio)
Run multiple OBS scenes simultaneously—each with its own dedicated URL (`scoreboard.html?scene=scorebug`, `scoreboard.html?scene=lineup`, `scoreboard.html?scene=stats`, `scoreboard.html?scene=lower_third`, `scoreboard.html?scene=match_card`, `scoreboard.html?scene=ticker`, plus custom scenes), independent **ON AIR / OFF AIR** transition (`wipe-skew`, `slide-up`, `slide-down`, `fade-zoom`), and independent theme:
- `championship_tv` (Championship TV Blue), `premier_broadcast` (Premier League), `uefa_champions` (UCL Midnight), `sky_sports_live` (Sky Sports Live), `espn_fc` (ESPN FC Studio), `world_cup_gold` (World Cup Prestige), `la_liga_coral` (La Liga Coral), `bundesliga_sharp` (Bundesliga Carbon), `serie_a_azure` (Serie A Azure), `fox_sports_steel` (Fox Sports Metallic), `clean_daylight` (Network Daylight), `varsity_athletics` (Varsity Athletics), `cyber_esports` (Cyber Neon Arena), `retro_led` (Stadium LED Matrix).
- Every theme is editable element-by-element in the **Real-TV Theme Studio** and can be cloned or reset to factory defaults.

---

## 📂 Project Structure

```
footbball_scorebboard/
├── index.html              # Opens the match dashboard
├── control.html            # Modular Live Broadcast Control Room
├── scoreboard.html         # Zero-flicker Multi-Scene OBS Browser Source (?scene=<id>)
├── studio/main.tsx         # React dashboard and navigation
├── css/
│   ├── broadcast.css       # TV templates, transitions, score-pop & chroma modes
│   └── control.css         # Studio control room theme
├── js/
│   ├── core/
│   │   ├── timer.js        # Drift-free timestamp-anchored match clock engine
│   │   ├── state.js        # Match state + Multi-Scene registry + Rosters + Themes
│   │   └── sync.js         # Bidirectional Local (BroadcastChannel) & WebSocket sync
│   ├── modules/
│   │   ├── themes.js       # 14 customizable Real-TV broadcast themes + legacy aliases
│   │   ├── overlays.js     # Keyed zero-flicker renderer (8 templates + Lineup Split)
│   │   └── tournaments.js  # Round-robin scheduler, standings & points table calculator
│   └── ui/
│       ├── control-app.js     # Match Desk bootstrap, hotkeys, event modals
│       ├── control-scenes.js  # OBS Scene Deck, ON AIR toggles & dedicated URL builder
│       ├── control-players.js # Squad/Player List manager & TV Player Spotlight
│       └── control-themes.js  # Editable Real-TV Theme Studio
├── server/
│   └── server.js           # Lightweight Node.js HTTP & WebSocket server for LAN / Remote sync
├── tests/
│   ├── test-timer.js       # Unit tests for clock arithmetic & drift resilience
│   ├── test-state.js       # Unit tests for state mutations, events & undo stack
│   ├── test-scenes.js      # Unit tests for multi-scene isolation, themes & rosters
│   └── test-tournament.js  # Unit tests for points table & fixture generation
└── package.json            # Scripts & lightweight dependencies
```

---

## 🚀 Getting Started

### Option A: Local Mode (No Server Required, 100% Offline)
1. Clone or download the repository.
2. Double-click `index.html` to open the platform in Google Chrome or any modern browser.
3. Click **Open live desk** (`control.html#desk`) to operate the match.
4. Click **Open overlay** (`scoreboard.html`) or paste into OBS.
5. Use Connected Mode for OBS. File URL storage and tab synchronization depend on the browser.

### Option B: Connected Mode (Multi-Device & Remote Control)
1. Ensure Node.js (v18+) is installed.
2. Install lightweight dependencies:
   ```bash
   npm install
   ```
3. Start the broadcasting server:
   ```bash
   npm start
   ```
4. Access from your browser:
   - **Local PC**: `http://localhost:8080`
   - On another device, open a printed LAN Control or LAN Overlay link. Each private network interface gets its own pair. Keep this dev server running in one Terminal window and use the printed links in other windows. Do not start a second copy on port 8080. Restart after an IP change. Anyone on those subnets can edit the match. HTTP traffic is unencrypted.
   - Keep OBS and Control Room on `localhost` on the host computer. The server rejects cross-origin connections and limits each update to 32 MiB.

The compiled dashboard is checked in. To edit it, use Node 22.12+ and run `npm ci` and `npm run build` after editing `studio/main.tsx`. Vite builds only `js/ui/studio.js`. The OBS page uses the existing renderer directly. Run `npm test` for regression checks.

The app includes compiled Tailwind CSS and the Inter Latin variable font (OFL, see `fonts/Inter-LICENSE.txt`). Run `npm run build:css` after adding Tailwind classes. Building may require network access. Running the installed app does not.

---

## 🎥 OBS Studio Integration Guide

1. In OBS Studio, click **+** under **Sources** and select **Browser**.
2. Name the source (e.g. `Scoreboard Overlay`).
3. Set **URL** to:
   - Local file: `file:///path/to/scoreboard.html`
   - Or Server URL: `http://localhost:8080/scoreboard.html`
4. Set **Width**: `1920` and **Height**: `1080` (or match your canvas resolution).
5. Ensure **"Shutdown source when not visible"** is unchecked so the clock continues smoothly.
6. Click **OK**.

### Overlay URL Parameters
You can force specific layout modes or chroma settings directly from the OBS source URL:
- Top TV Score Bug: `scoreboard.html?layout=score_bug`
- Classic 4-Row Box: `scoreboard.html?layout=classic`
- Lower Third Banner: `scoreboard.html?layout=lower_third`
- Full Match Card: `scoreboard.html?layout=full_card`
- Match Statistics: `scoreboard.html?layout=stats_card`
- Green Screen Chroma: `scoreboard.html?chroma=green`
- Blue Screen Chroma: `scoreboard.html?chroma=blue`

---

## Live desk

Open `control.html#desk` and keep `scoreboard.html` in OBS. Refresh both pages after an upgrade between matches.

- Layer buttons, packages and VAR go live immediately. Goal, card and substitution dialogs publish on **Show live**. Escape closes the dialog without sending.
- **OUT** (F10) dismisses the event banner. **Hide all** immediately hides all layers and clears the banner. Undo restores the previous state.
- Clock, score corrections and stats act immediately. Click the clock to enter exact minutes and seconds. Use ±1s/±10s to correct a live clock without stopping it, or Reset to return to the selected period start. Use Space to run or pause, H/A to increase home/away scores and Shift+H/A to decrease. G opens the home goal dialog. Use Cmd/Ctrl+Z for undo. Changing the period resets the clock to the period start.
- Use Settings for crests, manual clock entry and graphic offsets. Other studio pages still apply changes directly.

### Packages and layers

- Select [Apex Football](docs/Apex-Football.png), Compact TV or Midnight TV in Live Desk to change the package immediately. A theme chosen in Themes or Graphics overrides the package design for that layer until the next package change. **Per layer** uses saved layer designs. An explicit theme in the OBS URL still takes precedence.
- **Banner** defaults to Manual OUT. A timed banner starts counting down when published. In Graphics, **Hide after** controls each layer separately (0 for manual, up to 300 seconds). Reconnecting keeps the original deadline.
- Bringing a layer on air replaces any visible layer at the same anchor and X/Y offsets unless either allows overlap. Higher priority draws in front. Check Preview for partial overlaps at different offsets.
- The transparent 1920 × 1080 canvas scales uniformly to fit the source. Use a 16:9 OBS browser source to fill the frame.

---

## 🧪 Automated Testing

Run the automated test suites:
```bash
npm test
```
Verifies:
- Monotonic clock math and background tab throttle drift resilience (`tests/test-timer.js`)
- Score adjustment, own-goal routing, undo stack, and state migrations (`tests/test-state.js`)
- Round-robin fixtures and points table calculations (`tests/test-tournament.js`)
- Package switching, layer conflicts, timed playout and canvas scaling (`tests/test-engine.js`)

---

## 👤 Author & Credits

Designed, architected, and developed by **Howlader Mehedi Hasan**.
- Portfolio: [https://howlader-mehedi-hasan.github.io/portfoleo/](https://howlader-mehedi-hasan.github.io/portfoleo/)
- License: MIT
