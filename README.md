# ScorePulse Pro — Live Football Scoreboard & Sports Broadcasting Platform

A professional, feature-rich, high-performance Live Football Scoreboard, Match Management, and Sports Broadcasting Platform engineered for university sports events, football tournaments, live streaming, and professional OBS Studio broadcasting.

Designed and developed by **Howlader Mehedi Hasan** ([Portfolio](https://howlader-mehedi-hasan.github.io/portfoleo/)).

---

## 🌟 Key Capabilities

### 1. Three Core Interfaces
- **Admin Dashboard (`admin.html`)**: Centralized tournament management, group-stage standings, automatic points table (GF, GA, GD, PTS), fixtures generator, team branding, rosters, and data backup/restore.
- **Live Match Control Room (`control.html`)**: High-efficiency operator console with big tactile buttons, drift-free match clock controls, event logger (Goals, Cards, Subs, VAR), live statistics, active graphics triggers, live OBS mini-preview, and non-destructive undo (`Ctrl+Z`).
- **Scoreboard & OBS Display (`scoreboard.html`)**: Lightweight, clean, zero-lag broadcast display with transparent background, chroma-key toggle, smooth transitions, and multiple TV layout modes.

### 2. Dual Operating Modes
- **Local Mode (Offline-First)**: Runs directly in your browser with zero server setup required. Uses native `BroadcastChannel` and `localStorage` for sub-millisecond sync between tabs and OBS Browser Source on the same machine.
- **Connected Mode (Multi-Device / LAN)**: Powered by a lightweight Node.js HTTP + WebSocket server (`npm start`). Connect multiple iPads, smartphones, and operator laptops on the same Wi-Fi network to control live matches simultaneously.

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
├── index.html              # Main Landing Portal connecting all interfaces
├── control.html            # Modular Live Broadcast Control Room
├── scoreboard.html         # Zero-flicker Multi-Scene OBS Browser Source (?scene=<id>)
├── admin.html              # Tournament Management, Fixtures & Points Table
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
3. Click **"Open Control Panel"** (`control.html`) to operate the match.
4. Click **"View Live Scoreboard"** (`scoreboard.html`) or paste into OBS.
5. All updates sync instantly across tabs using the `BroadcastChannel` API.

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
   - **Mobile / Tablet on same Wi-Fi**: `http://<YOUR_LAN_IP>:8080` (printed in terminal)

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

## ⌨️ Live Operator Keyboard Shortcuts

When in the Control Room (`control.html`):
- `Space`: Start / Pause Match Clock
- `H`: Add +1 Home Score (`Shift+H`: -1)
- `A`: Add +1 Away Score (`Shift+A`: -1)
- `G`: Quick Log Goal Modal
- `Ctrl + Z` / `Cmd + Z`: Undo Last Action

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

---

## 👤 Author & Credits

Designed, architected, and developed by **Howlader Mehedi Hasan**.
- Portfolio: [https://howlader-mehedi-hasan.github.io/portfoleo/](https://howlader-mehedi-hasan.github.io/portfoleo/)
- License: MIT
