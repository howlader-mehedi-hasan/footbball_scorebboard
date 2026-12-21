/**
 * Core Scoreboard State Engine (v3.0 Real-TV Multi-Scene Architecture)
 * Unified Match State + Multi-Scene Registry + Editable Theme Library + Roster Stats.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory(
            require('./timer.js'),
            require('../modules/themes.js')
        );
    } else {
        root.ScoreboardState = factory(root.MatchTimer, root.BroadcastThemes);
    }
}(typeof self !== 'undefined' ? self : this, function (MatchTimer, BroadcastThemes) {
    'use strict';

    const STORAGE_KEY = 'SCOREBOARD_STATE';
    const DB_STORAGE_KEY = 'SPORTS_PLATFORM_DB';
    const CUSTOM_THEMES_KEY = 'SPORTS_CUSTOM_THEMES';
    const CHANNEL_NAME = 'SPORTS_SCOREBOARD_BROADCAST_CHANNEL';

    function getDefaultScenes() {
        return {
            'scorebug': {
                id: 'scorebug',
                label: 'Main Score Bug',
                template: 'score_bug',
                themeId: 'championship_tv',
                visible: true,
                transition: 'wipe-skew',
                position: 'top_center',
                x: 0,
                y: 0,
                scale: 1.0,
                overrides: {}
            },
            'lower_third': {
                id: 'lower_third',
                label: 'Lower Third Broadcast',
                template: 'lower_third',
                themeId: 'sky_sports_live',
                visible: true,
                transition: 'slide-up',
                position: 'bottom_center',
                x: 0,
                y: 0,
                scale: 1.0,
                overrides: {}
            },
            'lineup': {
                id: 'lineup',
                label: 'Starting XI & Squad',
                template: 'lineup_split',
                themeId: 'uefa_champions',
                visible: false,
                transition: 'fade-zoom',
                position: 'center',
                x: 0,
                y: 0,
                scale: 1.0,
                overrides: {}
            },
            'lineup_home': {
                id: 'lineup_home',
                label: 'Home Player Chart',
                template: 'squad_home',
                themeId: 'championship_tv',
                visible: false,
                transition: 'wipe-skew',
                position: 'center',
                x: 0,
                y: 0,
                scale: 1.0,
                overrides: {}
            },
            'lineup_away': {
                id: 'lineup_away',
                label: 'Away Player Chart',
                template: 'squad_away',
                themeId: 'sky_sports_live',
                visible: false,
                transition: 'wipe-skew',
                position: 'center',
                x: 0,
                y: 0,
                scale: 1.0,
                overrides: {}
            },
            'stats': {
                id: 'stats',
                label: 'Match Statistics',
                template: 'stats_card',
                themeId: 'premier_broadcast',
                visible: false,
                transition: 'slide-up',
                position: 'bottom_center',
                x: 0,
                y: 0,
                scale: 1.0,
                overrides: {}
            },
            'match_card': {
                id: 'match_card',
                label: 'Full Match Card',
                template: 'full_card',
                themeId: 'world_cup_gold',
                visible: false,
                transition: 'fade-zoom',
                position: 'center',
                x: 0,
                y: 0,
                scale: 1.0,
                overrides: {}
            },
            'ticker': {
                id: 'ticker',
                label: 'Live Event Ticker',
                template: 'ticker',
                themeId: 'espn_fc',
                visible: false,
                transition: 'slide-up',
                position: 'bottom_center',
                x: 0,
                y: 0,
                scale: 1.0,
                overrides: {}
            },
            'sponsors': {
                id: 'sponsors',
                label: 'Thank You Sponsors',
                template: 'sponsors_card',
                themeId: 'world_cup_gold',
                visible: false,
                transition: 'fade-zoom',
                position: 'bottom_center',
                x: 0,
                y: 0,
                scale: 1.0,
                overrides: {}
            },
            'logos': {
                id: 'logos',
                label: 'Logo Showcase',
                template: 'logo_showcase',
                themeId: 'championship_tv',
                visible: false,
                transition: 'fade-zoom',
                position: 'top_right',
                x: 0,
                y: 0,
                scale: 1.0,
                overrides: {}
            },
            'clock': {
                id: 'clock',
                label: 'Live Time & Date',
                template: 'clock_widget',
                themeId: 'championship_tv',
                visible: false,
                transition: 'fade-zoom',
                position: 'top_left',
                x: 0,
                y: 0,
                scale: 1.0,
                overrides: {}
            }
        };
    }

    function getDefaultState() {
        const defaultTheme = BroadcastThemes.DEFAULT_THEMES['championship_tv'];
        return {
            version: '3.0',
            id: 'match_' + Date.now(),
            matchTitle: 'Championship Final',
            tournamentName: 'University Super League',
            venue: 'Main Stadium',
            matchDate: new Date().toISOString().split('T')[0],
            matchStatus: 'live',

            // Teams & Scores
            homeName: 'Home Team',
            awayName: 'Away Team',
            homeCode: 'HOM',
            awayCode: 'AWY',
            homeScore: 0,
            awayScore: 0,
            homeColor: '#dc2626',
            awayColor: '#2563eb',
            homeLogo: '',
            awayLogo: '',
            homeFormation: '4-3-3',
            awayFormation: '4-4-2',
            homeCoach: 'Coach A',
            awayCoach: 'Coach B',
            eventMessage: 'Live Broadcast Coverage',
            homeDesc: 'Home Team',
            awayDesc: 'Away Team',
            bottomText: 'LIVE BROADCAST STREAM',

            // Drift-free Timer state
            timerSeconds: 0,
            timerRunning: false,
            timer: {
                baseSeconds: 0,
                startedAt: null,
                isRunning: false,
                period: '1H',
                stoppageMinutes: 0
            },

            // Global Active Theme & Per-Element Styling
            ...defaultTheme,
            themePreset: 'championship_tv',
            centerBrandLeft: 'LIVE',
            centerBrandRight: 'PRO',
            centerTitle: 'CHAMPIONSHIP',
            centerSubtitle: 'SUPER LEAGUE 2026',
            centerLogo: '',
            slantAngle: 18,

            // Broadcasting & OBS Configurations
            overlayMode: 'score_bug',
            chromaKey: 'transparent',
            overlayScale: 1.0,
            overlayPosition: 'top_center',
            showLogos: true,
            showCenterBadge: true,
            showCenterFootball: true,
            centerFootballSize: 44,
            centerFootballOutsidePct: 80,
            timerFontSize: 30,
            showTimer: true,
            showPeriod: true,
            showStoppage: true,
            showEventTicker: true,
            showSponsor: true,
            sponsorText: 'Sponsored by Athletics Department',
            sponsorTitle: 'THANK YOU TO OUR SPONSORS',
            sponsors: [],
            showcaseLogos: [],
            showcaseLogoSize: 72,
            showcaseLogoIntervalSec: 4,
            showcaseLogoTransition: 'fade-zoom',
            clockShowDate: true,
            clockHour24: false,
            clockTimeSize: 30,
            clockDateSize: 12,
            clockTimeFont: 'ui-monospace, SFMono-Regular, Menlo, monospace',
            clockDateFont: "'Inter', sans-serif",
            additionalTextSize: 13,
            tickerSpeedSec: 16,
            tickerBgColor: '#0b0e14',
            tickerTextColor: '#ffffff',

            // Multi-Scene Registry (Dedicated URLs & Independent Control)
            scenes: getDefaultScenes(),
            activeSceneId: 'scorebug',

            // Match Events Timeline & On-Air Graphics
            events: [],
            activeGraphic: null,
            packageId: 'individual',
            graphicX: 0,
            graphicY: 0,
            graphicScale: 1.0,
            graphicTransition: 'slide-down',

            // Match Statistics
            stats: {
                home: { possession: 52, shots: 8, shotsOnTarget: 4, corners: 5, fouls: 7, offsides: 2, yellowCards: 1, redCards: 0, saves: 3 },
                away: { possession: 48, shots: 6, shotsOnTarget: 3, corners: 3, fouls: 9, offsides: 1, yellowCards: 2, redCards: 0, saves: 4 }
            },

            // Squad & Lineup Rosters
            homeRoster: [
                { id: 'h1', number: 1, name: 'Alex Miller', position: 'GK', isStarter: true, captain: false, goals: 0, yellowCards: 0, redCards: 0 },
                { id: 'h2', number: 4, name: 'David Lee', position: 'DF', isStarter: true, captain: true, goals: 0, yellowCards: 0, redCards: 0 },
                { id: 'h3', number: 5, name: 'John Silva', position: 'DF', isStarter: true, captain: false, goals: 0, yellowCards: 0, redCards: 0 },
                { id: 'h4', number: 8, name: 'Marcus Sterling', position: 'MF', isStarter: true, captain: false, goals: 0, yellowCards: 0, redCards: 0 },
                { id: 'h5', number: 10, name: 'Lucas Martin', position: 'FW', isStarter: true, captain: false, goals: 0, yellowCards: 0, redCards: 0 },
                { id: 'h6', number: 11, name: 'Eric Vance', position: 'FW', isStarter: true, captain: false, goals: 0, yellowCards: 0, redCards: 0 },
                { id: 'h7', number: 12, name: 'Sam Taylor', position: 'FW', isStarter: false, captain: false, goals: 0, yellowCards: 0, redCards: 0 }
            ],
            awayRoster: [
                { id: 'a1', number: 1, name: 'Robert Hansen', position: 'GK', isStarter: true, captain: false, goals: 0, yellowCards: 0, redCards: 0 },
                { id: 'a2', number: 3, name: 'Carlos Ramos', position: 'DF', isStarter: true, captain: false, goals: 0, yellowCards: 0, redCards: 0 },
                { id: 'a3', number: 6, name: 'Kevin Brown', position: 'DF', isStarter: true, captain: true, goals: 0, yellowCards: 0, redCards: 0 },
                { id: 'a4', number: 7, name: 'Oliver White', position: 'MF', isStarter: true, captain: false, goals: 0, yellowCards: 0, redCards: 0 },
                { id: 'a5', number: 9, name: 'Mateo Rossi', position: 'FW', isStarter: true, captain: false, goals: 0, yellowCards: 0, redCards: 0 },
                { id: 'a6', number: 17, name: 'Liam Davies', position: 'FW', isStarter: true, captain: false, goals: 0, yellowCards: 0, redCards: 0 },
                { id: 'a7', number: 14, name: 'Daniel Clark', position: 'MF', isStarter: false, captain: false, goals: 0, yellowCards: 0, redCards: 0 }
            ],

            penalties: { home: [], away: [] },
            lastUpdated: Date.now()
        };
    }

    class ScoreboardStateManager {
        constructor() {
            this.state = getDefaultState();
            this.timer = new MatchTimer(this.state.timer);
            this.history = [];
            this.subscribers = new Set();
            this._customThemes = {};
            this._broadcastChannel = null;
            this._syncClient = null;
            this._loadCustomThemesFromStorage();
            this.state.themeOverrides = { ...this._customThemes };
            this._setupBroadcastChannel();
        }

        attachSyncClient(syncClient) {
            this._syncClient = syncClient;
        }

        _setupBroadcastChannel() {
            if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
                try {
                    this._broadcastChannel = new BroadcastChannel(CHANNEL_NAME);
                    this._broadcastChannel.onmessage = (event) => {
                        if (event.data && event.data.type === 'STATE_UPDATE') {
                            this.mergeRemoteState(event.data.payload, true);
                        } else if (event.data && event.data.type === 'GRAPHIC_TRIGGER') {
                            this._triggerGraphicLocal(event.data.payload);
                        }
                    };
                } catch (e) {
                    console.warn('BroadcastChannel initialization failed, falling back to storage events', e);
                }
            }
        }

        subscribe(callback) {
            this.subscribers.add(callback);
            return () => this.subscribers.delete(callback);
        }

        // All receivers expire the same absolute deadlines, without sending stale state back to OBS.
        _scheduleExpiry() {
            clearTimeout(this._expiryTimer);
            const now = Date.now();
            let next = Infinity;
            const expired = item => {
                if (!Number.isFinite(item?.expiresAt)) return false;
                if (item.expiresAt <= now) return true;
                next = Math.min(next, item.expiresAt);
                return false;
            };
            if (expired(this.state.activeGraphic)) this.state.activeGraphic = null;
            for (const scene of Object.values(this.state.scenes)) {
                if (scene.visible && expired(scene)) {
                    scene.visible = false;
                    scene.expiresAt = null;
                }
            }
            if (Number.isFinite(next)) {
                this._expiryTimer = setTimeout(() => this.notify(false), Math.min(next - now, 2147483647));
                this._expiryTimer.unref?.();
            }
        }

        notify(publish = true) {
            this._scheduleExpiry();
            if (publish) {
                this.saveToStorage();
                this.broadcast();
                if (this._syncClient && typeof this._syncClient.sendState === 'function') {
                    this._syncClient.sendState(this.getState());
                }
            }
            this.subscribers.forEach(cb => {
                try {
                    cb(this.state);
                } catch (err) {
                    console.error('State subscriber callback error:', err);
                }
            });
        }

        getState() {
            this.state.timerSeconds = this.timer.getCurrentSeconds();
            this.state.timerRunning = this.timer.isRunning;
            this.state.timer = this.timer.toJSON();
            return this.state;
        }

        update(partialState, recordHistory = true) {
            if (recordHistory) this._pushHistory();

            if (partialState.timer || partialState.timerSeconds !== undefined || partialState.timerRunning !== undefined) {
                const timerData = partialState.timer || {};
                if (partialState.timerSeconds !== undefined && timerData.baseSeconds === undefined) {
                    timerData.baseSeconds = partialState.timerSeconds;
                }
                if (partialState.timerRunning !== undefined && timerData.isRunning === undefined) {
                    timerData.isRunning = partialState.timerRunning;
                }
                this.timer.syncFrom(timerData);
            }

            Object.assign(this.state, partialState);
            this.state.timer = this.timer.toJSON();
            this.state.timerSeconds = this.timer.getCurrentSeconds();
            this.state.timerRunning = this.timer.isRunning;
            this.state.lastUpdated = Date.now();

            this.notify(true);
            return this.state;
        }

        _pushHistory() {
            if (this.history.length >= 25) this.history.shift();
            this.history.push(JSON.stringify(this.state));
        }

        undo() {
            if (this.history.length === 0) return false;
            this.state = JSON.parse(this.history.pop());
            if (this.state.themeOverrides) this._customThemes = { ...this.state.themeOverrides };
            this.timer.syncFrom(this.state.timer || { baseSeconds: this.state.timerSeconds, isRunning: this.state.timerRunning });
            this.notify(true);
            return true;
        }

        // --- Score Operations ---
        adjustScore(team, delta) {
            this._pushHistory();
            if (team === 'home') this.state.homeScore = Math.max(0, this.state.homeScore + delta);
            else if (team === 'away') this.state.awayScore = Math.max(0, this.state.awayScore + delta);
            this.notify(true);
            return { home: this.state.homeScore, away: this.state.awayScore };
        }

        setScore(home, away) {
            this._pushHistory();
            this.state.homeScore = Math.max(0, parseInt(home, 10) || 0);
            this.state.awayScore = Math.max(0, parseInt(away, 10) || 0);
            this.notify(true);
        }

        // --- Squad / Roster Management ---
        _getRoster(side) {
            return side === 'away' ? this.state.awayRoster : this.state.homeRoster;
        }

        addPlayer(side, player) {
            this._pushHistory();
            const roster = this._getRoster(side);
            const item = {
                id: `${side[0]}_${Date.now()}_${Math.random().toString(36).substr(2, 3)}`,
                number: parseInt(player.number, 10) || 0,
                name: (player.name || 'Player').trim(),
                position: player.position || 'MF',
                isStarter: player.isStarter !== false,
                captain: Boolean(player.captain),
                goals: 0,
                yellowCards: 0,
                redCards: 0
            };
            roster.push(item);
            this.notify(true);
            return item;
        }

        updatePlayer(side, playerId, patch) {
            const roster = this._getRoster(side);
            const player = roster.find(p => p.id === playerId);
            if (!player) return null;
            this._pushHistory();
            Object.assign(player, patch);
            this.notify(true);
            return player;
        }

        removePlayer(side, playerId) {
            this._pushHistory();
            if (side === 'away') {
                this.state.awayRoster = this.state.awayRoster.filter(p => p.id !== playerId);
            } else {
                this.state.homeRoster = this.state.homeRoster.filter(p => p.id !== playerId);
            }
            this.notify(true);
        }

        // --- Event Logging (with Automatic Roster & Stat Attribution) ---
        projectEvent(event) {
            const team = event.team || 'home';
            const roster = this._getRoster(team).map(player => ({ ...player }));
            const next = {
                homeScore: this.state.homeScore, awayScore: this.state.awayScore,
                [team + 'Roster']: roster,
                stats: structuredClone(this.state.stats),
                events: [...this.state.events]
            };
            let playerName = event.player || '';
            let playerNumber = event.playerNumber || '';
            if (event.playerId) {
                const found = roster.find(p => p.id === event.playerId);
                if (found) {
                    playerName = found.name;
                    playerNumber = found.number;
                    if (event.type === 'goal' || event.type === 'penalty') found.goals = (found.goals || 0) + 1;
                    else if (event.type === 'yellow_card') found.yellowCards = (found.yellowCards || 0) + 1;
                    else if (event.type === 'red_card') found.redCards = (found.redCards || 0) + 1;
                }
            }

            let playerInName = event.playerIn || '';
            let playerOutName = event.playerOut || '';
            if (event.type === 'sub') {
                const pIn = event.playerInId ? roster.find(p => p.id === event.playerInId) : null;
                const pOut = event.playerOutId ? roster.find(p => p.id === event.playerOutId) : null;
                if (pIn) { playerInName = `#${pIn.number} ${pIn.name}`; pIn.isStarter = true; pIn.subbedIn = true; }
                if (pOut) { playerOutName = `#${pOut.number} ${pOut.name}`; pOut.isStarter = false; pOut.subbedOut = true; }
            }

            const newEvent = {
                id: 'evt_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
                type: event.type,
                team,
                player: playerName,
                playerNumber,
                playerId: event.playerId || null,
                assist: event.assist || '',
                playerIn: playerInName,
                playerOut: playerOutName,
                minute: event.minute !== undefined ? event.minute : Math.floor(this.timer.getCurrentSeconds() / 60),
                extraMinute: event.extraMinute || 0,
                description: event.description || '',
                timestamp: Date.now()
            };

            next.events.unshift(newEvent);

            if ((event.type === 'goal' || event.type === 'penalty') && event.autoScore !== false) {
                if (team === 'home') next.homeScore++;
                else if (team === 'away') next.awayScore++;
            } else if (event.type === 'owngoal' && event.autoScore !== false) {
                if (team === 'home') next.awayScore++;
                else if (team === 'away') next.homeScore++;
            } else if (event.type === 'yellow_card' && next.stats && next.stats[team]) {
                next.stats[team].yellowCards = (next.stats[team].yellowCards || 0) + 1;
            } else if (event.type === 'red_card' && next.stats && next.stats[team]) {
                next.stats[team].redCards = (next.stats[team].redCards || 0) + 1;
            }

            if (['goal', 'penalty', 'owngoal', 'red_card', 'yellow_card', 'sub'].includes(event.type)) {
                const titles = {
                    goal: 'GOAL!',
                    penalty: 'PENALTY GOAL!',
                    owngoal: 'OWN GOAL',
                    red_card: 'RED CARD',
                    yellow_card: 'YELLOW CARD',
                    sub: 'SUBSTITUTION'
                };
                next.activeGraphic = this.makeGraphic({
                    type: event.type,
                    title: titles[event.type] || 'MATCH EVENT',
                    team,
                    teamName: team === 'home' ? this.state.homeName : this.state.awayName,
                    teamColor: team === 'home' ? this.state.homeColor : this.state.awayColor,
                    player: playerNumber ? `#${playerNumber} ${playerName}` : playerName,
                    assist: event.assist || '',
                    detail: event.description || '',
                    playerIn: playerInName,
                    playerOut: playerOutName,
                    minute: newEvent.minute
                });
            }

            return next;
        }

        addEvent(event) {
            const patch = this.projectEvent(event);
            this.update(patch);
            return patch.events[0];
        }

        removeEvent(eventId) {
            this._pushHistory();
            this.state.events = this.state.events.filter(e => e.id !== eventId);
            this.notify(true);
        }

        // --- Broadcast Graphics Popups ---
        makeGraphic(graphic) {
            return {
                ...graphic,
                id: graphic.id || ('gfx_' + Date.now() + '_' + Math.random().toString(36).substr(2, 3)),
                triggeredAt: Date.now(),
                expiresAt: graphic.durationMs ? Date.now() + graphic.durationMs : null
            };
        }

        triggerGraphic(graphic, shouldNotify = true) {
            this.state.activeGraphic = this.makeGraphic(graphic);
            if (shouldNotify) {
                this.notify(true);
            }
        }

        _triggerGraphicLocal(payload) {
            this.state.activeGraphic = payload;
            this.notify(false);
        }

        clearGraphic() {
            this.state.activeGraphic = null;
            this.notify(true);
        }

        // --- Multi-Scene OBS Registry ---
        _ensureScenes() {
            const defaults = getDefaultScenes();
            if (!this.state.scenes || typeof this.state.scenes !== 'object') {
                this.state.scenes = defaults;
            } else {
                Object.keys(defaults).forEach(k => {
                    if (!this.state.scenes[k]) this.state.scenes[k] = defaults[k];
                });
            }
            return this.state.scenes;
        }

        getScenes() {
            return this._ensureScenes();
        }

        getScene(sceneId) {
            const scenes = this._ensureScenes();
            return scenes[sceneId] || null;
        }

        // Restrict replacements to the same slot. A deliberately offset graphic may coexist.
        projectLayers(changes, preview = false, source = this.getScenes()) {
            const scenes = { ...source };
            for (const [id, visible] of changes) {
                const layer = scenes[id];
                if (!layer) continue;
                if (visible) {
                    for (const [otherId, other] of Object.entries(scenes)) {
                        if (otherId === id || other.visible === false || layer.allowOverlap || other.allowOverlap) continue;
                        if (other.position === layer.position && (other.x || 0) === (layer.x || 0)
                            && (other.y || 0) === (layer.y || 0)) {
                            scenes[otherId] = { ...other, visible: false, expiresAt: null };
                        }
                    }
                }
                const duration = Math.min(300, Math.max(0, Number(layer.durationSec) || 0));
                scenes[id] = { ...layer, visible,
                    expiresAt: visible && duration && !preview ? Date.now() + duration * 1000 : null };
            }
            return scenes;
        }

        upsertScene(sceneId, patch, recordHistory = true) {
            const scenes = this._ensureScenes();
            if (recordHistory) this._pushHistory();
            const isNew = !Object.hasOwn(scenes, sceneId);
            const existing = scenes[sceneId] || {
                id: sceneId,
                label: patch.label || sceneId,
                template: patch.template || 'score_bug',
                themeId: patch.themeId || this.state.themePreset || 'championship_tv',
                visible: true,
                transition: 'wipe-skew',
                position: 'top_center',
                x: 0,
                y: 0,
                scale: 1.0,
                overrides: {}
            };
            scenes[sceneId] = {
                ...existing,
                ...patch,
                x: patch.x !== undefined ? Number(patch.x) : (existing.x !== undefined ? Number(existing.x) : 0),
                y: patch.y !== undefined ? Number(patch.y) : (existing.y !== undefined ? Number(existing.y) : 0),
                scale: patch.scale !== undefined ? Number(patch.scale) : (existing.scale !== undefined ? Number(existing.scale) : 1.0),
                overrides: { ...(patch.themeId ? {} : existing.overrides), ...patch.overrides }
            };
            const current = scenes[sceneId];
            if (patch.themeId) current.useOwnTheme = this.state.packageId !== 'individual';
            if ('priority' in patch) current.priority = Math.min(100, Math.max(0, Math.round(Number(patch.priority) || 0)));
            if ('durationSec' in patch) current.durationSec = Math.min(300, Math.max(0, Math.round(Number(patch.durationSec) || 0)));
            if (isNew || 'visible' in patch || 'durationSec' in patch) {
                this.state.scenes = this.projectLayers([[sceneId, current.visible !== false]], false, scenes);
            }
            if (sceneId === 'scorebug' && patch.themeId) this.applyTheme(patch.themeId, false);
            else this.notify(true);
            return this.state.scenes[sceneId];
        }

        toggleSceneVisibility(sceneId) {
            const scene = this.getScene(sceneId);
            if (!scene) return false;
            return this.upsertScene(sceneId, { visible: !scene.visible });
        }

        deleteScene(sceneId) {
            const scenes = this._ensureScenes();
            if (!scenes[sceneId] || sceneId === 'scorebug') return false;
            this._pushHistory();
            delete scenes[sceneId];
            if (this.state.activeSceneId === sceneId) this.state.activeSceneId = 'scorebug';
            this.notify(true);
            return true;
        }

        /**
         * Pure read-only composition for any OBS scene or preview.
         * Never mutates this.state or localStorage.
         */
        resolveRenderState(sceneId = null, urlOverrides = {}, draft = {}) {
            const base = { ...this.state, ...draft };
            const pack = Object.hasOwn(BroadcastThemes.PACKAGES, base.packageId)
                ? BroadcastThemes.PACKAGES[base.packageId] : BroadcastThemes.PACKAGES.individual;
            const scenes = {};
            for (const [id, scene] of Object.entries(base.scenes)) {
                // An explicit layer design wins until the operator changes packages.
                const design = scene.useOwnTheme ? {} : pack;
                scenes[id] = {
                    ...scene,
                    themeId: BroadcastThemes.resolveThemeKey(urlOverrides.theme || design.themeId || scene.themeId),
                    template: design.templates?.[scene.template] || scene.template,
                    transition: pack.transition || scene.transition,
                    priority: Math.max(0, Math.min(100, Number(scene.priority ?? 10) || 0))
                };
            }
            if (pack.graphicTransition) base.graphicTransition = pack.graphicTransition;
            const scene = sceneId ? scenes[sceneId] : null;
            const themes = this.getThemes();

            const rawThemeKey = urlOverrides.theme || (scene ? scene.themeId : pack.themeId || base.themePreset);
            const resolvedThemeKey = BroadcastThemes.resolveThemeKey(rawThemeKey);
            const themeObj = themes[resolvedThemeKey] || {};

            // If rendering a specific scene, merge base -> themeObj -> scene.overrides -> urlOverrides
            // If no sceneId (composite multi-layer stage), provide all scenes for simultaneous rendering
            const composed = scene
                ? {
                    ...base,
                    ...themeObj,
                    ...(scene.overrides || {}),
                    overlayMode: urlOverrides.layout || scene.template || base.overlayMode,
                    overlayPosition: scene.position || base.overlayPosition,
                    overlayScale: scene.scale !== undefined ? scene.scale : (base.overlayScale || 1.0),
                    sceneX: scene.x !== undefined ? scene.x : 0,
                    sceneY: scene.y !== undefined ? scene.y : 0,
                    sceneVisible: scene.visible !== false,
                    sceneTransition: scene.transition || 'wipe-skew',
                    sceneId: scene.id,
                    themePreset: resolvedThemeKey,
                    isComposite: false,
                    scenes
                }
                : {
                    ...base,
                    ...((urlOverrides.theme || pack.themeId) ? themeObj : {}),
                    themePreset: resolvedThemeKey,
                    overlayMode: urlOverrides.layout || base.overlayMode,
                    sceneVisible: true,
                    sceneTransition: 'wipe-skew',
                    isComposite: true,
                    scenes,
                    themes
                };

            if (urlOverrides.chroma) composed.chromaKey = urlOverrides.chroma;
            return composed;
        }

        // --- Customizable Real-TV Theme Engine ---
        _loadCustomThemesFromStorage() {
            if (typeof localStorage !== 'undefined') {
                try {
                    const raw = localStorage.getItem(CUSTOM_THEMES_KEY);
                    if (raw) this._customThemes = JSON.parse(raw);
                } catch (e) {
                    console.warn('Failed to load custom themes:', e);
                }
            }
        }

        _persistCustomThemes() {
            this.state.themeOverrides = { ...this._customThemes };
            if (typeof localStorage !== 'undefined') {
                try {
                    localStorage.setItem(CUSTOM_THEMES_KEY, JSON.stringify(this._customThemes));
                } catch (e) {
                    console.error('Failed to save custom themes:', e);
                }
            }
        }

        getThemes() {
            const themes = BroadcastThemes.getFactoryThemes();
            for (const [id, patch] of Object.entries(this.state.themeOverrides || this._customThemes)) {
                if (!Object.hasOwn(themes, id) && !/^custom_\d+$/.test(id)) continue;
                themes[id] ||= {};
                for (const key of Object.keys(BroadcastThemes.DEFAULT_THEMES.championship_tv)) {
                    if (patch && Object.hasOwn(patch, key)) themes[id][key] = patch[key];
                }
            }
            return themes;
        }

        applyTheme(themeKey, recordHistory = true) {
            const resolvedKey = BroadcastThemes.resolveThemeKey(themeKey);
            const preset = this.getThemes()[resolvedKey];
            if (!preset) return;
            if (recordHistory) this._pushHistory();
            this.state.themePreset = resolvedKey;
            Object.assign(this.state, {
                bgColor: preset.bgColor,
                boxBgColor: preset.boxBgColor,
                rowBgColor: preset.rowBgColor,
                textColor: preset.textColor,
                accentColor: preset.accentColor,
                homeBarColor: preset.homeBarColor || preset.bgColor,
                awayBarColor: preset.awayBarColor || preset.bgColor,
                scoreBoxBgColor: preset.scoreBoxBgColor || preset.accentColor || preset.boxBgColor,
                scoreTextColor: preset.scoreTextColor || preset.textColor,
                centerBgColor: preset.centerBgColor || '#ffffff',
                centerTextColor: preset.centerTextColor || '#0f172a',
                centerBrandLeftColor: preset.centerBrandLeftColor || preset.accentColor || '#0077cc',
                timerBgColor: preset.timerBgColor || preset.rowBgColor || '#0b0e14',
                timerTextColor: preset.timerTextColor || preset.textColor || '#ffffff',
                trimColor: preset.trimColor || '#f1f5f9',
                bgOpacity: preset.bgOpacity !== undefined ? preset.bgOpacity : 0.96,
                fontFamily: preset.fontFamily || "'Inter', sans-serif",
                borderRadius: preset.borderRadius || '0.25rem'
            });
            this.notify(true);
        }

        updateTheme(themeKey, patch) {
            const resolvedKey = BroadcastThemes.resolveThemeKey(themeKey);
            const existing = this.getThemes()[resolvedKey];
            if (!existing) return null;
            this._customThemes[resolvedKey] = { ...existing, ...patch };
            this._persistCustomThemes();
            if (this.state.themePreset === resolvedKey) {
                this.applyTheme(resolvedKey);
            } else {
                this.notify(true);
            }
            return this._customThemes[resolvedKey];
        }

        resetTheme(themeKey) {
            const resolvedKey = BroadcastThemes.resolveThemeKey(themeKey);
            if (!BroadcastThemes.DEFAULT_THEMES[resolvedKey]) return false;
            delete this._customThemes[resolvedKey];
            this._persistCustomThemes();
            if (this.state.themePreset === resolvedKey) this.applyTheme(resolvedKey);
            else this.notify(true);
            return true;
        }

        saveCustomTheme(name, themeData = {}) {
            if (!name) return null;
            const themeKey = 'custom_' + Date.now();
            const source = themeData || this.state;
            const newTheme = {
                name,
                category: 'Custom',
                bgColor: source.bgColor || this.state.bgColor,
                boxBgColor: source.boxBgColor || this.state.boxBgColor,
                rowBgColor: source.rowBgColor || this.state.rowBgColor,
                textColor: source.textColor || this.state.textColor,
                accentColor: source.accentColor || this.state.accentColor,
                homeBarColor: source.homeBarColor || this.state.homeBarColor,
                awayBarColor: source.awayBarColor || this.state.awayBarColor,
                scoreBoxBgColor: source.scoreBoxBgColor || this.state.scoreBoxBgColor,
                scoreTextColor: source.scoreTextColor || this.state.scoreTextColor,
                centerBgColor: source.centerBgColor || this.state.centerBgColor,
                centerTextColor: source.centerTextColor || this.state.centerTextColor,
                centerBrandLeftColor: source.centerBrandLeftColor || this.state.centerBrandLeftColor,
                timerBgColor: source.timerBgColor || this.state.timerBgColor,
                timerTextColor: source.timerTextColor || this.state.timerTextColor,
                trimColor: source.trimColor || this.state.trimColor,
                bgOpacity: source.bgOpacity !== undefined ? source.bgOpacity : this.state.bgOpacity,
                fontFamily: source.fontFamily || this.state.fontFamily,
                borderRadius: source.borderRadius || this.state.borderRadius,
                boxShadow: source.boxShadow || '0 8px 20px rgba(0,0,0,0.3)'
            };

            this._customThemes[themeKey] = newTheme;
            this._persistCustomThemes();
            this.applyTheme(themeKey);
            return { key: themeKey, theme: newTheme };
        }

        deleteCustomTheme(themeKey) {
            if (!themeKey.startsWith('custom_')) return false;
            delete this._customThemes[themeKey];
            this._persistCustomThemes();
            this.notify(true);
            return true;
        }

        // --- Persistence & Sync ---
        saveToStorage() {
            if (typeof localStorage === 'undefined') return;
            try {
                this.state.timerSeconds = this.timer.getCurrentSeconds();
                this.state.timerRunning = this.timer.isRunning;
                this.state.timer = this.timer.toJSON();
                localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
            } catch (e) {
                console.error('Failed to save state to localStorage:', e);
            }
        }

        loadFromStorage() {
            if (typeof localStorage === 'undefined') return false;
            try {
                const raw = localStorage.getItem(STORAGE_KEY);
                if (raw) {
                    const parsed = JSON.parse(raw);
                    this.mergeRemoteState(parsed, false);
                    return true;
                }
            } catch (e) {
                console.error('Failed to load state from localStorage:', e);
            }
            return false;
        }

        mergeRemoteState(remoteState, notifySubscribers = true) {
            if (!remoteState) return;
            if (remoteState.themeOverrides) this._customThemes = { ...remoteState.themeOverrides };
            Object.keys(remoteState).forEach(key => {
                if (key === 'scenes' && remoteState.scenes) {
                    this.state.scenes = { ...getDefaultScenes(), ...remoteState.scenes };
                } else {
                    this.state[key] = remoteState[key];
                }
            });

            if (remoteState.timer) {
                this.timer.syncFrom(remoteState.timer);
            } else if (remoteState.timerSeconds !== undefined || remoteState.timerRunning !== undefined) {
                this.timer.syncFrom({
                    baseSeconds: remoteState.timerSeconds,
                    isRunning: remoteState.timerRunning
                });
            }
            this.state.timer = this.timer.toJSON();
            this.state.timerSeconds = this.timer.getCurrentSeconds();
            this.state.timerRunning = this.timer.isRunning;

            if (notifySubscribers) this.notify(false);
            else this._scheduleExpiry();
        }

        broadcast() {
            if (this._broadcastChannel) {
                try {
                    this._broadcastChannel.postMessage({
                        type: 'STATE_UPDATE',
                        payload: this.getState()
                    });
                } catch (e) {
                    console.warn('BroadcastChannel error:', e);
                }
            }
        }

        resetMatch() {
            this._pushHistory();
            this.timer.reset(0);
            this.state.homeScore = 0;
            this.state.awayScore = 0;
            this.state.events = [];
            this.state.activeGraphic = null;
            this.state.matchStatus = 'upcoming';
            this.state.stats = {
                home: { possession: 50, shots: 0, shotsOnTarget: 0, corners: 0, fouls: 0, offsides: 0, yellowCards: 0, redCards: 0, saves: 0 },
                away: { possession: 50, shots: 0, shotsOnTarget: 0, corners: 0, fouls: 0, offsides: 0, yellowCards: 0, redCards: 0, saves: 0 }
            };
            ['homeRoster', 'awayRoster'].forEach(key => {
                if (Array.isArray(this.state[key])) {
                    this.state[key].forEach(p => { p.goals = 0; p.yellowCards = 0; p.redCards = 0; p.subbedIn = false; p.subbedOut = false; });
                }
            });
            this.notify(true);
        }
    }

    ScoreboardStateManager.THEME_PRESETS = BroadcastThemes.DEFAULT_THEMES;
    ScoreboardStateManager.STORAGE_KEY = STORAGE_KEY;
    ScoreboardStateManager.DB_STORAGE_KEY = DB_STORAGE_KEY;
    ScoreboardStateManager.CHANNEL_NAME = CHANNEL_NAME;

    return ScoreboardStateManager;
}));
