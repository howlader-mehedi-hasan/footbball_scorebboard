/**
 * Broadcast Overlay Renderer & Controller (v3.0 Keyed Zero-Flicker Engine)
 * Optimized for OBS Browser Source: keyed DOM patching, GPU scene transitions,
 * score-pop animations, Lineup Split, Ticker, and multi-scene isolation.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.OverlayRenderer = factory();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const FLAG_SVGS = {
        'flag:BAN': '<svg viewBox="0 0 90 54" preserveAspectRatio="none"><rect width="90" height="54" fill="#006a4e"/><circle cx="40" cy="27" r="16" fill="#f42a41"/></svg>',
        'flag:SRI': '<svg viewBox="0 0 90 54" preserveAspectRatio="none"><rect width="90" height="54" fill="#ffbe29"/><rect x="5" y="4" width="12" height="46" fill="#00534e"/><rect x="17" y="4" width="12" height="46" fill="#eb7400"/><rect x="33" y="4" width="52" height="46" fill="#8d153a"/><circle cx="59" cy="27" r="11" fill="#ffbe29"/><text x="59" y="31" text-anchor="middle" font-size="11" font-weight="900" fill="#8d153a">SL</text></svg>',
        'flag:IND': '<svg viewBox="0 0 90 54" preserveAspectRatio="none"><rect width="90" height="18" fill="#ff9933"/><rect y="18" width="90" height="18" fill="#ffffff"/><rect y="36" width="90" height="18" fill="#138808"/><circle cx="45" cy="27" r="7" fill="none" stroke="#000080" stroke-width="1.5"/></svg>',
        'flag:PAK': '<svg viewBox="0 0 90 54" preserveAspectRatio="none"><rect width="90" height="54" fill="#01411c"/><rect width="22" height="54" fill="#ffffff"/><circle cx="57" cy="27" r="13" fill="#ffffff"/><circle cx="61" cy="24" r="11" fill="#01411c"/></svg>',
        'flag:NEP': '<svg viewBox="0 0 90 54" preserveAspectRatio="none"><rect width="90" height="54" fill="#003893"/><polygon points="10,4 70,27 10,27" fill="#dc143c" stroke="#003893" stroke-width="2"/><polygon points="10,24 76,50 10,50" fill="#dc143c" stroke="#003893" stroke-width="2"/></svg>',
        'flag:MDV': '<svg viewBox="0 0 90 54" preserveAspectRatio="none"><rect width="90" height="54" fill="#d21034"/><rect x="14" y="10" width="62" height="34" fill="#007e3a"/><circle cx="48" cy="27" r="10" fill="#ffffff"/><circle cx="52" cy="27" r="9" fill="#007e3a"/></svg>',
        'flag:ARG': '<svg viewBox="0 0 90 54" preserveAspectRatio="none"><rect width="90" height="18" fill="#74acdf"/><rect y="18" width="90" height="18" fill="#ffffff"/><rect y="36" width="90" height="18" fill="#74acdf"/><circle cx="45" cy="27" r="6" fill="#f6b40e"/></svg>',
        'flag:BRA': '<svg viewBox="0 0 90 54" preserveAspectRatio="none"><rect width="90" height="54" fill="#009c3b"/><polygon points="45,6 82,27 45,48 8,27" fill="#ffdf00"/><circle cx="45" cy="27" r="11" fill="#002776"/></svg>',
        'flag:ENG': '<svg viewBox="0 0 90 54" preserveAspectRatio="none"><rect width="90" height="54" fill="#ffffff"/><rect x="38" width="14" height="54" fill="#ce1124"/><rect y="20" width="90" height="14" fill="#ce1124"/></svg>',
        'flag:FRA': '<svg viewBox="0 0 90 54" preserveAspectRatio="none"><rect width="30" height="54" fill="#0055a4"/><rect x="30" width="30" height="54" fill="#ffffff"/><rect x="60" width="30" height="54" fill="#ef4135"/></svg>',
        'flag:GER': '<svg viewBox="0 0 90 54" preserveAspectRatio="none"><rect width="90" height="18" fill="#000000"/><rect y="18" width="90" height="18" fill="#dd0000"/><rect y="36" width="90" height="18" fill="#ffce00"/></svg>',
        'flag:ESP': '<svg viewBox="0 0 90 54" preserveAspectRatio="none"><rect width="90" height="13" fill="#aa151b"/><rect y="13" width="90" height="28" fill="#f1bf00"/><rect y="41" width="90" height="13" fill="#aa151b"/></svg>'
    };

    class OverlayRenderer {
        constructor(containerEl, options = {}) {
            this.container = typeof containerEl === 'string' ? document.getElementById(containerEl) : containerEl;
            this.options = options;
            this.activeGraphicTimer = null;
            this._mountedSignature = null;
            this._lastHomeScore = null;
            this._lastAwayScore = null;
            this._lastGraphicId = null;
            this._lastLogoCache = { home: null, away: null, center: null };
        }

        render(state, timerFormat) {
            if (!this.container) return;

            // 1. Apply Theme CSS Variables & Chroma Key
            this._applyThemeVars(state);
            this._applyChromaKey(state.chromaKey);

            // 2. Ensure Stage + Graphic Slot exist (mount once per structural signature)
            const mode = state.overlayMode || 'score_bug';
            const showLogos = state.showLogos !== false;
            const showCenter = state.showCenterBadge !== false;
            const showTimer = state.showTimer !== false;
            const isStraight = Number(state.slantAngle) === 0;
            const signature = `${mode}|${showLogos}|${showCenter}|${showTimer}|${isStraight}`;

            if (this._mountedSignature !== signature) {
                this._mountSkeleton(mode, state, timerFormat);
                this._mountedSignature = signature;
                this._lastLogoCache = { home: null, away: null, center: null };
            }

            // 3. Patch Scene Visibility & Transition Class (GPU-accelerated ON/OFF Air)
            const stage = this._q('[data-role="scene-stage"]');
            if (stage) {
                const tx = state.sceneTransition || 'wipe-skew';
                const isVisible = state.sceneVisible !== false;
                stage.className = `scene-stage tx-${tx} ${isVisible ? 'is-on-air' : 'is-off-air'}`;
            }

            // 4. Patch Dynamic Content Without Tearing Down DOM
            this._patchContent(mode, state, timerFormat);

            // 5. Render / Update Active Event Popups (Goal, Card, Sub, Player Spotlight)
            this._renderActiveGraphic(state.activeGraphic);
        }

        _q(sel) {
            return this.container && typeof this.container.querySelector === 'function'
                ? this.container.querySelector(sel)
                : null;
        }

        _setText(role, value) {
            const el = this._q(`[data-bind="${role}"]`);
            if (el && el.textContent !== String(value)) {
                el.textContent = String(value);
            }
        }

        _triggerScorePop(role, nextScore, prevScore) {
            if (prevScore === null || prevScore === nextScore) return;
            const el = this._q(`[data-bind="${role}"]`);
            if (!el || !el.classList) return;
            el.classList.remove('score-pop');
            void el.offsetWidth; // Force reflow to restart animation cleanly
            el.classList.add('score-pop');
        }

        _mountSkeleton(mode, state, timerFormat) {
            let inner = '';
            switch (mode) {
                case 'score_bug':
                    inner = this._buildChampionshipBarHTML(state);
                    break;
                case 'compact_bug':
                    inner = this._buildCompactBugHTML(state);
                    break;
                case 'lower_third':
                    inner = this._buildLowerThirdHTML();
                    break;
                case 'lineup_split':
                    inner = this._buildLineupSplitHTML();
                    break;
                case 'squad_home':
                    inner = this._buildSquadChartHTML('home');
                    break;
                case 'squad_away':
                    inner = this._buildSquadChartHTML('away');
                    break;
                case 'full_card':
                    inner = this._buildFullCardHTML();
                    break;
                case 'stats_card':
                    inner = this._buildStatsCardHTML();
                    break;
                case 'ticker':
                    inner = this._buildTickerHTML();
                    break;
                case 'classic':
                default:
                    inner = this._buildClassicHTML();
                    break;
            }

            this.container.innerHTML = `
                <div data-role="scene-stage" class="scene-stage tx-${this._escape(state.sceneTransition || 'wipe-skew')} is-on-air">
                    ${inner}
                </div>
                <div class="graphic-slot" data-role="graphic-slot"></div>
            `;
            this._lastGraphicId = null;
        }

        _patchContent(mode, state, timerFormat) {
            const timeStr = timerFormat ? timerFormat.display : '00:00';
            const stoppage = timerFormat && timerFormat.stoppageDisplay ? timerFormat.stoppageDisplay : '';
            const periodLabel = timerFormat ? timerFormat.periodLabel : '1st Half';
            const homeLabel = state.homeCode || (state.homeName || 'HOM').substring(0, 3);
            const awayLabel = state.awayCode || (state.awayName || 'AWY').substring(0, 3);

            // Position class for Championship bar
            const wrapper = this._q('[data-role="cb-wrapper"]');
            if (wrapper) {
                wrapper.className = `championship-bar-wrapper pos-${state.overlayPosition || 'top_center'}`;
            }

            // Score change pop detection
            this._triggerScorePop('homeScore', state.homeScore, this._lastHomeScore);
            this._triggerScorePop('awayScore', state.awayScore, this._lastAwayScore);
            this._lastHomeScore = state.homeScore;
            this._lastAwayScore = state.awayScore;

            // Common text patches
            this._setText('homeScore', state.homeScore);
            this._setText('awayScore', state.awayScore);
            this._setText('homeCode', homeLabel);
            this._setText('awayCode', awayLabel);
            this._setText('homeName', state.homeName || 'Home Team');
            this._setText('awayName', state.awayName || 'Away Team');
            this._setText('homeDesc', state.homeDesc || '');
            this._setText('awayDesc', state.awayDesc || '');
            this._setText('timer', timeStr);
            this._setText('periodLabel', periodLabel);
            this._setText('periodCode', state.timer?.period || '1H');
            this._setText('tournamentName', state.tournamentName || 'Football Championship');
            this._setText('matchTitle', state.matchTitle || 'Live Match');
            this._setText('venue', state.venue || 'Live Stadium');
            this._setText('matchStatus', (state.matchStatus || 'LIVE').toUpperCase());
            this._setText('eventMessage', state.eventMessage || '');
            this._setText('bottomText', state.bottomText || '');
            this._setText('centerBrandLeft', state.centerBrandLeft ?? 'LIVE');
            this._setText('centerBrandRight', state.centerBrandRight ?? 'PRO');
            this._setText('centerTitle', state.centerTitle ?? state.tournamentName ?? 'CHAMPIONSHIP');
            this._setText('centerSubtitle', state.centerSubtitle ?? '');
            this._setText('homeFormation', state.homeFormation || '4-3-3');
            this._setText('awayFormation', state.awayFormation || '4-4-2');

            // Stoppage badge visibility
            const stoppageEl = this._q('[data-bind="stoppage"]');
            if (stoppageEl) {
                stoppageEl.textContent = stoppage;
                stoppageEl.style.display = stoppage ? 'inline-block' : 'none';
            }

            // Logos / Flags (only update DOM when logo key actually changes)
            const homeLogoKey = `${state.homeLogo || ''}|${state.homeColor || ''}|${homeLabel}`;
            const homeWing = this._q('[data-role="home-wing-media"]');
            if (homeWing && this._lastLogoCache.home !== homeLogoKey) {
                homeWing.innerHTML = this._renderWingMedia(state.homeLogo, state.homeColor, homeLabel);
                this._lastLogoCache.home = homeLogoKey;
            }

            const awayLogoKey = `${state.awayLogo || ''}|${state.awayColor || ''}|${awayLabel}`;
            const awayWing = this._q('[data-role="away-wing-media"]');
            if (awayWing && this._lastLogoCache.away !== awayLogoKey) {
                awayWing.innerHTML = this._renderWingMedia(state.awayLogo, state.awayColor, awayLabel);
                this._lastLogoCache.away = awayLogoKey;
            }

            const centerBadge = this._q('[data-role="center-badge-content"]');
            if (centerBadge) {
                const centerKey = state.centerLogo || 'text';
                if (this._lastLogoCache.center !== centerKey) {
                    centerBadge.innerHTML = state.centerLogo
                        ? `<img src="${this._escape(state.centerLogo)}" alt="" class="max-h-11 max-w-[160px] object-contain" />`
                        : `
                            <div class="cb-center-brands">
                                <span class="cb-brand-left" data-bind="centerBrandLeft">${this._escape(state.centerBrandLeft ?? 'LIVE')}</span>
                                <span class="cb-brand-divider">|</span>
                                <span data-bind="centerBrandRight">${this._escape(state.centerBrandRight ?? 'PRO')}</span>
                            </div>
                            <div class="cb-center-title" data-bind="centerTitle">${this._escape(state.centerTitle ?? state.tournamentName ?? 'CHAMPIONSHIP')}</div>
                            <div class="cb-center-sub" data-bind="centerSubtitle">${this._escape(state.centerSubtitle ?? '')}</div>
                        `;
                    this._lastLogoCache.center = centerKey;
                }
            }

            // Classic mode dynamic background colors
            const classicBoard = this._q('#scoreboard');
            if (classicBoard) {
                classicBoard.style.backgroundColor = this._hexToRgba(state.bgColor || '#3b82f6', state.bgOpacity !== undefined ? state.bgOpacity : 1.0);
                classicBoard.style.color = state.textColor || '#000000';
                classicBoard.querySelectorAll('.score-box').forEach(b => {
                    b.style.backgroundColor = this._hexToRgba(state.boxBgColor || '#ffffff', 1.0);
                });
                classicBoard.querySelectorAll('.row-container').forEach(r => {
                    r.style.backgroundColor = this._hexToRgba(state.rowBgColor || '#dddddd', 1.0);
                });
            }

            // Stats card dynamic bars
            if (mode === 'stats_card') {
                this._patchStatsCard(state);
            }

            // Lineup & Single-Team Squad Chart lists
            if (mode === 'lineup_split') {
                this._patchLineupSplit(state);
            } else if (mode === 'squad_home') {
                this._patchSquadChart('home', state);
            } else if (mode === 'squad_away') {
                this._patchSquadChart('away', state);
            }

            // Ticker message
            if (mode === 'ticker') {
                const latestEvt = state.events && state.events[0];
                const evtText = latestEvt
                    ? `Latest: ${latestEvt.minute}' ${latestEvt.type.replace('_', ' ').toUpperCase()} — ${latestEvt.player || latestEvt.playerIn || ''}`
                    : '';
                this._setText('tickerContent', [state.eventMessage, evtText, state.bottomText].filter(Boolean).join('   •   '));
            }
        }

        _applyThemeVars(state) {
            if (typeof document === 'undefined' || !document.documentElement) return;
            const root = document.documentElement;
            root.style.setProperty('--overlay-bg', state.bgColor || '#0044cc');
            root.style.setProperty('--overlay-box-bg', state.boxBgColor || '#00a8e8');
            root.style.setProperty('--overlay-row-bg', state.rowBgColor || '#0b0e14');
            root.style.setProperty('--overlay-text', state.textColor || '#ffffff');
            root.style.setProperty('--overlay-accent', state.accentColor || '#00a8e8');
            root.style.setProperty('--home-color', state.homeColor || '#dc2626');
            root.style.setProperty('--away-color', state.awayColor || '#2563eb');
            root.style.setProperty('--home-bar-color', state.homeBarColor || state.bgColor || '#0044cc');
            root.style.setProperty('--away-bar-color', state.awayBarColor || state.bgColor || '#0044cc');
            root.style.setProperty('--score-box-bg', state.scoreBoxBgColor || state.boxBgColor || '#00a8e8');
            root.style.setProperty('--score-text-color', state.scoreTextColor || state.textColor || '#ffffff');
            root.style.setProperty('--center-bg', state.centerBgColor || '#ffffff');
            root.style.setProperty('--center-text', state.centerTextColor || '#0f172a');
            root.style.setProperty('--center-brand-left', state.centerBrandLeftColor || '#0077cc');
            root.style.setProperty('--timer-bg', state.timerBgColor || state.rowBgColor || '#0b0e14');
            root.style.setProperty('--timer-text', state.timerTextColor || '#ffffff');
            root.style.setProperty('--trim-color', state.trimColor || '#f1f5f9');
            root.style.setProperty('--border-radius', state.borderRadius || '0.25rem');
            root.style.setProperty('--overlay-opacity', state.bgOpacity !== undefined ? state.bgOpacity : 0.98);
            root.style.setProperty('--overlay-scale', state.overlayScale || 1.0);
        }

        _applyChromaKey(chromaKey) {
            if (typeof document === 'undefined' || !document.body) return;
            document.body.classList.remove('chroma-green', 'chroma-blue');
            if (chromaKey === 'green') document.body.classList.add('chroma-green');
            else if (chromaKey === 'blue') document.body.classList.add('chroma-blue');
        }

        _renderWingMedia(logoValue, fallbackColor, fallbackCode) {
            if (logoValue && FLAG_SVGS[logoValue]) return FLAG_SVGS[logoValue];
            if (logoValue && typeof logoValue === 'string' && logoValue.trim() !== '') {
                return `<img src="${this._escape(logoValue)}" class="crest-logo" alt="${this._escape(fallbackCode)}" />`;
            }
            const color = this._escape(fallbackColor || '#1e293b');
            const code = this._escape((fallbackCode || 'TM').substring(0, 3));
            return `
                <svg viewBox="0 0 90 54" preserveAspectRatio="none">
                    <rect width="90" height="54" fill="${color}" />
                    <path d="M0,0 L90,54 M90,0 L0,54" stroke="rgba(255,255,255,0.12)" stroke-width="3"/>
                    <text x="45" y="33" text-anchor="middle" font-size="16" font-weight="900" fill="#ffffff" font-family="sans-serif">${code}</text>
                </svg>
            `;
        }

        // --- Template 1: Championship TV Horizontal Broadcast Bar ---
        _buildChampionshipBarHTML(state) {
            const showLogos = state.showLogos !== false;
            const showCenter = state.showCenterBadge !== false;
            const showTimer = state.showTimer !== false;
            const isStraight = Number(state.slantAngle) === 0;
            const straightStyle = isStraight ? 'clip-path: none !important; margin-left: 0 !important; margin-right: 0 !important; padding-left: 18px !important; padding-right: 18px !important;' : '';

            return `
                <div data-role="cb-wrapper" class="championship-bar-wrapper pos-${state.overlayPosition || 'top_center'}">
                    <div class="cb-main-row">
                        ${showLogos ? `
                            <div class="cb-flag-wing home" data-role="home-wing-media" style="${isStraight ? 'clip-path: none; width: 76px;' : ''}"></div>
                            <div class="cb-slash home" style="${isStraight ? 'clip-path: none; width: 4px; margin-left: 0;' : ''}"></div>
                        ` : ''}

                        <div class="cb-team-bar home ${!showLogos ? 'no-wing' : ''}" style="${straightStyle}" data-bind="homeCode">HOM</div>
                        <div class="cb-score-box home" data-bind="homeScore">0</div>

                        ${showCenter ? `<div class="cb-center-badge" data-role="center-badge-content"></div>` : ''}

                        <div class="cb-score-box away" data-bind="awayScore">0</div>
                        <div class="cb-team-bar away ${!showLogos ? 'no-wing' : ''}" style="${straightStyle}" data-bind="awayCode">AWY</div>

                        ${showLogos ? `
                            <div class="cb-slash away" style="${isStraight ? 'clip-path: none; width: 4px; margin-right: 0;' : ''}"></div>
                            <div class="cb-flag-wing away" data-role="away-wing-media" style="${isStraight ? 'clip-path: none; width: 76px;' : ''}"></div>
                        ` : ''}
                    </div>

                    ${showTimer ? `
                        <div class="cb-timer-drawer" style="${isStraight ? 'clip-path: none;' : ''}">
                            ${state.showPeriod ? `<span class="cb-timer-period-tag" data-bind="periodCode">1H</span>` : ''}
                            <span class="cb-timer-value bug-time" data-bind="timer">00:00</span>
                            <span class="bug-stoppage" data-bind="stoppage" style="display:none;"></span>
                        </div>
                    ` : ''}
                </div>
            `;
        }

        // --- Template 2: Compact Corner Pill ---
        _buildCompactBugHTML() {
            return `
                <div class="layout-score-bug">
                    <div class="bug-team home"><span data-bind="homeCode">HOM</span></div>
                    <div class="bug-score" data-bind="homeScore">0</div>
                    <div class="bug-clock-container">
                        <span class="bug-period" data-bind="periodLabel">1st Half</span>
                        <div class="flex items-center">
                            <span class="bug-time" data-bind="timer">00:00</span>
                            <span class="bug-stoppage" data-bind="stoppage" style="display:none;"></span>
                        </div>
                    </div>
                    <div class="bug-score" data-bind="awayScore">0</div>
                    <div class="bug-team away"><span data-bind="awayCode">AWY</span></div>
                </div>
            `;
        }

        // --- Template 3: Lower Third ---
        _buildLowerThirdHTML() {
            return `
                <div class="layout-lower-third">
                    <div class="l3-header">
                        <span data-bind="tournamentName">Football Championship</span>
                        <span><span data-bind="venue">Live Match</span> &bull; <span class="bug-time" data-bind="timer">00:00</span></span>
                    </div>
                    <div class="l3-body">
                        <div class="l3-team-block home">
                            <span class="w-3 h-10 rounded-full" style="background:var(--home-color);"></span>
                            <span class="l3-team-name" data-bind="homeName">Home Team</span>
                        </div>
                        <div class="l3-score-center">
                            <span class="l3-score-display" data-bind="homeScore">0</span>
                            <span class="text-xl font-bold opacity-40">&mdash;</span>
                            <span class="l3-score-display" data-bind="awayScore">0</span>
                        </div>
                        <div class="l3-team-block away">
                            <span class="l3-team-name" data-bind="awayName">Away Team</span>
                            <span class="w-3 h-10 rounded-full" style="background:var(--away-color);"></span>
                        </div>
                    </div>
                </div>
            `;
        }

        _formatPlayerRow(p) {
            const badges = [
                p.goals ? `⚽${p.goals > 1 ? p.goals : ''}` : '',
                p.yellowCards ? '🟨' : '',
                p.redCards ? '🟥' : ''
            ].filter(Boolean).join(' ');
            return `
                <div class="lineup-player-row">
                    <div class="flex items-center min-w-0 flex-1">
                        <span class="lineup-jersey flex-shrink-0">${p.number}</span>
                        <span class="truncate">${this._escape(p.name)}${p.captain ? ' <strong style="color:var(--overlay-accent);">(C)</strong>' : ''}</span>
                        ${badges ? `<span class="ml-1.5 text-xs flex-shrink-0">${badges}</span>` : ''}
                    </div>
                    <span class="lineup-pos-tag flex-shrink-0">${this._escape(p.position || 'PL')}</span>
                </div>
            `;
        }

        // --- Template 4: Both Teams Starting XI & Substitutes Lineup Split ---
        _buildLineupSplitHTML() {
            return `
                <div class="layout-lineup-split">
                    <div class="lineup-header">
                        <span data-bind="tournamentName">Championship</span>
                        <span>TEAM LINEUPS</span>
                        <span data-bind="venue">Main Stadium</span>
                    </div>
                    <div class="lineup-columns">
                        <div class="lineup-team-col">
                            <div class="lineup-team-title">
                                <div class="flex items-center gap-2.5 min-w-0">
                                    <div class="lineup-logo-badge" data-role="lineup-home-logo"></div>
                                    <span class="truncate" data-bind="homeName">Home Team</span>
                                </div>
                                <span class="text-xs px-2 py-0.5 rounded bg-white/10 flex-shrink-0" data-bind="homeFormation">4-3-3</span>
                            </div>
                            <div data-role="home-lineup-list"></div>
                        </div>
                        <div class="lineup-team-col">
                            <div class="lineup-team-title">
                                <div class="flex items-center gap-2.5 min-w-0">
                                    <div class="lineup-logo-badge" data-role="lineup-away-logo"></div>
                                    <span class="truncate" data-bind="awayName">Away Team</span>
                                </div>
                                <span class="text-xs px-2 py-0.5 rounded bg-white/10 flex-shrink-0" data-bind="awayFormation">4-4-2</span>
                            </div>
                            <div data-role="away-lineup-list"></div>
                        </div>
                    </div>
                </div>
            `;
        }

        _patchLineupSplit(state) {
            const renderList = (roster) => {
                const starters = (roster || []).filter(p => p.isStarter !== false);
                const bench = (roster || []).filter(p => p.isStarter === false);
                return `<div class="lineup-subgrid">${starters.map(p => this._formatPlayerRow(p)).join('')}</div>` +
                    (bench.length
                        ? `<div class="text-[10px] uppercase tracking-wider opacity-60 mt-2.5 mb-1 font-bold">Substitutes</div><div class="lineup-subgrid">${bench.map(p => this._formatPlayerRow(p)).join('')}</div>`
                        : '');
            };

            const hLogo = this._q('[data-role="lineup-home-logo"]');
            const aLogo = this._q('[data-role="lineup-away-logo"]');
            if (hLogo) hLogo.innerHTML = this._renderWingMedia(state.homeLogo, state.homeColor, state.homeCode || 'HOM');
            if (aLogo) aLogo.innerHTML = this._renderWingMedia(state.awayLogo, state.awayColor, state.awayCode || 'AWY');

            const hEl = this._q('[data-role="home-lineup-list"]');
            const aEl = this._q('[data-role="away-lineup-list"]');
            if (hEl) hEl.innerHTML = renderList(state.homeRoster);
            if (aEl) aEl.innerHTML = renderList(state.awayRoster);
        }

        // --- Template 4b: Single-Team Full Squad Chart (squad_home / squad_away) ---
        _buildSquadChartHTML(side) {
            return `
                <div class="layout-squad-chart">
                    <div class="squad-chart-header" data-role="squad-header-${side}">
                        <div class="flex items-center gap-4">
                            <div class="squad-chart-crest" data-role="squad-crest-${side}"></div>
                            <div>
                                <div class="text-xs font-bold uppercase tracking-widest opacity-80" data-bind="tournamentName">Tournament</div>
                                <h2 class="text-2xl font-black uppercase tracking-wide" data-role="squad-team-name-${side}">Team Name</h2>
                                <div class="text-xs opacity-85 mt-0.5" data-role="squad-manager-${side}"></div>
                            </div>
                        </div>
                        <div class="text-right">
                            <div class="text-[10px] font-bold uppercase tracking-widest opacity-75">OFFICIAL SQUAD</div>
                            <div class="text-lg font-black px-3 py-0.5 rounded bg-black/30 border border-white/15 mt-1" data-role="squad-formation-${side}">4-3-3</div>
                        </div>
                    </div>
                    <div class="squad-chart-body">
                        <div class="squad-chart-col">
                            <div class="squad-chart-section-label">Starting XI</div>
                            <div class="lineup-subgrid" data-role="squad-starters-${side}"></div>
                        </div>
                        <div class="squad-chart-col">
                            <div class="squad-chart-section-label">Substitutes / Bench</div>
                            <div data-role="squad-bench-${side}"></div>
                        </div>
                    </div>
                    <div class="px-5 py-2.5 bg-black/30 border-t border-white/10 flex items-center justify-between text-xs opacity-80">
                        <span data-bind="matchTitle">Match</span>
                        <span data-bind="venue">Main Stadium</span>
                    </div>
                </div>
            `;
        }

        _patchSquadChart(side, state) {
            const isAway = side === 'away';
            const teamName = isAway ? (state.awayName || 'Away Team') : (state.homeName || 'Home Team');
            const teamCode = isAway ? (state.awayCode || 'AWY') : (state.homeCode || 'HOM');
            const teamColor = isAway ? (state.awayColor || '#2563eb') : (state.homeColor || '#dc2626');
            const teamLogo = isAway ? state.awayLogo : state.homeLogo;
            const formation = isAway ? (state.awayFormation || '4-4-2') : (state.homeFormation || '4-3-3');
            const coach = isAway ? state.awayCoach : state.homeCoach;
            const roster = isAway ? (state.awayRoster || []) : (state.homeRoster || []);

            const headerEl = this._q(`[data-role="squad-header-${side}"]`);
            if (headerEl) {
                headerEl.style.background = `linear-gradient(120deg, ${teamColor}, var(--timer-bg, #0b0e14))`;
            }
            const crestEl = this._q(`[data-role="squad-crest-${side}"]`);
            if (crestEl) crestEl.innerHTML = this._renderWingMedia(teamLogo, teamColor, teamCode);

            const nameEl = this._q(`[data-role="squad-team-name-${side}"]`);
            if (nameEl) nameEl.textContent = `${teamName} (${teamCode})`;

            const mgrEl = this._q(`[data-role="squad-manager-${side}"]`);
            if (mgrEl) mgrEl.textContent = coach ? `Manager: ${coach}` : `${roster.length} Registered Players`;

            const formEl = this._q(`[data-role="squad-formation-${side}"]`);
            if (formEl) formEl.textContent = formation;

            const starters = roster.filter(p => p.isStarter !== false);
            const bench = roster.filter(p => p.isStarter === false);

            const startersEl = this._q(`[data-role="squad-starters-${side}"]`);
            if (startersEl) startersEl.innerHTML = starters.map(p => this._formatPlayerRow(p)).join('');

            const benchEl = this._q(`[data-role="squad-bench-${side}"]`);
            if (benchEl) {
                benchEl.innerHTML = bench.length
                    ? bench.map(p => this._formatPlayerRow(p)).join('')
                    : '<div class="text-xs opacity-60 py-2">No substitutes listed</div>';
            }
        }

        // --- Template 5: Full Match Card ---
        _buildFullCardHTML() {
            return `
                <div class="layout-full-card">
                    <div class="fc-header">
                        <span data-bind="tournamentName">Championship</span> &bull; <span data-bind="matchTitle">Live Match</span>
                    </div>
                    <div class="fc-body">
                        <div class="fc-team">
                            <div class="fc-team-badge" style="background:var(--home-color);" data-bind="homeCode">HOM</div>
                            <h2 class="text-2xl font-black uppercase tracking-wide" data-bind="homeName">Home Team</h2>
                            <p class="text-sm opacity-70 mt-1" data-bind="homeDesc"></p>
                        </div>
                        <div class="fc-score-box">
                            <div class="flex items-center gap-4">
                                <span class="fc-score-number" data-bind="homeScore">0</span>
                                <span class="text-4xl font-light opacity-30">:</span>
                                <span class="fc-score-number" data-bind="awayScore">0</span>
                            </div>
                            <div class="mt-2 inline-block px-4 py-1 rounded-full text-sm font-mono font-bold border border-white/15" style="background:var(--timer-bg, #0b0e14); color:var(--timer-text, #ffffff);">
                                <span class="bug-time" data-bind="timer">00:00</span> &bull; <span data-bind="matchStatus">LIVE</span>
                            </div>
                        </div>
                        <div class="fc-team">
                            <div class="fc-team-badge" style="background:var(--away-color);" data-bind="awayCode">AWY</div>
                            <h2 class="text-2xl font-black uppercase tracking-wide" data-bind="awayName">Away Team</h2>
                            <p class="text-sm opacity-75 mt-1" data-bind="awayDesc"></p>
                        </div>
                    </div>
                    <div class="p-3 border-t border-white/10 text-center text-xs tracking-widest uppercase font-bold" style="background:var(--timer-bg, #0b0e14); color:var(--timer-text, #ffffff);" data-bind="bottomText">
                        Live Broadcast Stream
                    </div>
                </div>
            `;
        }

        // --- Template 6: Match Statistics Card ---
        _buildStatsCardHTML() {
            return `
                <div class="layout-lower-third" style="max-width: 900px;">
                    <div class="l3-header">
                        <span>MATCH STATISTICS</span>
                        <span><span data-bind="homeName">Home</span> vs <span data-bind="awayName">Away</span></span>
                    </div>
                    <div class="p-6 text-sm" data-role="stats-rows"></div>
                </div>
            `;
        }

        _patchStatsCard(state) {
            const container = this._q('[data-role="stats-rows"]');
            if (!container) return;
            const stats = state.stats || {
                home: { possession: 50, shots: 0, shotsOnTarget: 0, corners: 0, fouls: 0 },
                away: { possession: 50, shots: 0, shotsOnTarget: 0, corners: 0, fouls: 0 }
            };
            const rows = [
                { label: 'Ball Possession', h: stats.home.possession + '%', a: stats.away.possession + '%', hw: stats.home.possession, aw: stats.away.possession },
                { label: 'Total Shots', h: stats.home.shots, a: stats.away.shots, ...this._pctPair(stats.home.shots, stats.away.shots) },
                { label: 'Shots On Target', h: stats.home.shotsOnTarget, a: stats.away.shotsOnTarget, ...this._pctPair(stats.home.shotsOnTarget, stats.away.shotsOnTarget) },
                { label: 'Corners', h: stats.home.corners, a: stats.away.corners, ...this._pctPair(stats.home.corners, stats.away.corners) },
                { label: 'Fouls', h: stats.home.fouls, a: stats.away.fouls, ...this._pctPair(stats.home.fouls, stats.away.fouls) }
            ];
            container.innerHTML = rows.map(r => `
                <div class="flex justify-between font-bold mb-1">
                    <span>${r.h}</span>
                    <span class="opacity-75 uppercase text-xs tracking-wider">${r.label}</span>
                    <span>${r.a}</span>
                </div>
                <div class="stats-comparison-bar">
                    <div class="stats-bar-home" style="width: ${r.hw}%;"></div>
                    <div class="stats-bar-away" style="width: ${r.aw}%;"></div>
                </div>
            `).join('');
        }

        _pctPair(h, a) {
            const sum = (Number(h) || 0) + (Number(a) || 0);
            if (sum <= 0) return { hw: 50, aw: 50 };
            const hw = Math.round((h / sum) * 100);
            return { hw, aw: 100 - hw };
        }

        // --- Template 7: Live Broadcast Ticker ---
        _buildTickerHTML() {
            return `
                <div class="layout-ticker">
                    <div class="ticker-badge">LIVE</div>
                    <div class="ticker-score-pill">
                        <span data-bind="homeCode">HOM</span>
                        <span data-bind="homeScore">0</span>
                        <span>-</span>
                        <span data-bind="awayScore">0</span>
                        <span data-bind="awayCode">AWY</span>
                        <span class="opacity-60 font-mono text-xs bug-time" data-bind="timer">00:00</span>
                    </div>
                    <div class="ticker-text" data-bind="tickerContent">Live Broadcast Coverage</div>
                </div>
            `;
        }

        // --- Template 8: Classic 4-Row Grid (100% Backward Compatible) ---
        _buildClassicHTML() {
            return `
                <div id="scoreboard" class="w-full h-full flex flex-col justify-center items-center p-6 md:p-12">
                    <div class="max-w-4xl w-full mx-auto p-4 md:p-8">
                        <div id="display-eventMessage" data-bind="eventMessage" class="score-box mb-6 text-center text-xl md:text-2xl font-semibold tracking-wider">Message</div>
                        <div class="row-container flex justify-center items-stretch space-x-3 md:space-x-5 mb-4 md:mb-6">
                            <div id="display-homeName" data-bind="homeName" class="score-box flex-1 min-w-0 text-lg md:text-3xl font-bold uppercase overflow-hidden whitespace-nowrap text-ellipsis">Home Team</div>
                            <div id="display-homeScore" data-bind="homeScore" class="score-box w-16 md:w-24 text-4xl md:text-6xl font-extrabold">0</div>
                            <div id="display-timer" data-bind="timer" class="score-box flex-1 text-2xl md:text-5xl font-mono font-black tracking-wider min-w-[150px] bug-time">00:00</div>
                            <div id="display-awayScore" data-bind="awayScore" class="score-box w-16 md:w-24 text-4xl md:text-6xl font-extrabold">0</div>
                            <div id="display-awayName" data-bind="awayName" class="score-box flex-1 min-w-0 text-lg md:text-3xl font-bold uppercase overflow-hidden whitespace-nowrap text-ellipsis">Away Team</div>
                        </div>
                        <div class="row-container flex justify-center items-center space-x-3 md:space-x-5 mb-6 md:mb-8 text-sm md:text-lg font-medium">
                            <div id="display-homeDesc" data-bind="homeDesc" class="score-box flex-1">Home Desc</div>
                            <div class="score-box font-black text-xl md:text-2xl">vs</div>
                            <div id="display-awayDesc" data-bind="awayDesc" class="score-box flex-1">Away Desc</div>
                        </div>
                        <div id="display-bottomText" data-bind="bottomText" class="score-box text-center text-sm md:text-base font-medium tracking-wider">LIVE</div>
                    </div>
                </div>
            `;
        }

        // --- Scoped Event Popups (Goal, Card, Sub, Player Spotlight) ---
        _renderActiveGraphic(graphic) {
            const slot = this._q('[data-role="graphic-slot"]');
            if (!slot) return;

            if (!graphic || (graphic.expiresAt && Date.now() > graphic.expiresAt)) {
                if (this._lastGraphicId !== null) {
                    if (this.activeGraphicTimer) clearTimeout(this.activeGraphicTimer);
                    slot.innerHTML = '';
                    this._lastGraphicId = null;
                }
                return;
            }

            if (this._lastGraphicId === graphic.id) return; // Already animating this graphic
            this._lastGraphicId = graphic.id;

            const badgeClass = (graphic.type === 'goal' || graphic.type === 'penalty') ? 'goal'
                : (graphic.type === 'red_card' ? 'red_card'
                : (graphic.type === 'yellow_card' ? 'yellow_card'
                : (graphic.type === 'sub' ? 'sub'
                : (graphic.type === 'var' ? 'var' : 'goal'))));

            const iconMap = {
                goal: '⚽',
                penalty: '⚽',
                owngoal: '⚽',
                red_card: '<span style="display:inline-block;width:16px;height:22px;background:#ffffff;border-radius:2px;box-shadow:0 2px 4px rgba(0,0,0,0.4);transform:rotate(-8deg);border:2px solid #991b1b;"></span>',
                yellow_card: '<span style="display:inline-block;width:16px;height:22px;background:#fef08a;border-radius:2px;box-shadow:0 2px 4px rgba(0,0,0,0.35);transform:rotate(-8deg);border:2px solid #854d0e;"></span>',
                sub: '🔄',
                var: '📺',
                spotlight: '⭐'
            };
            const iconHtml = iconMap[graphic.type] || '⚽';
            const borderColor = graphic.type === 'red_card' ? '#dc2626'
                : (graphic.type === 'yellow_card' ? '#facc15' : (graphic.teamColor || '#eab308'));

            let detailHtml = '';
            if (graphic.playerIn && graphic.playerOut) {
                detailHtml = `
                    <div class="text-emerald-400 font-bold text-sm">▲ IN: ${this._escape(graphic.playerIn)}</div>
                    <div class="text-rose-400 font-bold text-sm">▼ OUT: ${this._escape(graphic.playerOut)}</div>
                `;
            } else if (graphic.player) {
                detailHtml = `<div class="event-banner-player">${this._escape(graphic.player)} ${graphic.minute !== undefined && graphic.minute !== '' ? `(${graphic.minute}')` : ''}</div>`;
                if (graphic.assist) {
                    detailHtml += `<div class="event-banner-detail">Assist: ${this._escape(graphic.assist)}</div>`;
                }
            }

            slot.innerHTML = `
                <div class="broadcast-event-banner" style="border-color: ${this._escape(borderColor)};">
                    <div class="event-banner-badge ${badgeClass}">
                        <span>${iconHtml}</span>
                        <span>${this._escape(graphic.title || 'MATCH EVENT')}</span>
                    </div>
                    <div class="event-banner-content">
                        ${detailHtml}
                        ${graphic.teamName ? `<div class="event-banner-detail font-bold">${this._escape(graphic.teamName)}</div>` : ''}
                        ${graphic.detail ? `<div class="event-banner-detail">${this._escape(graphic.detail)}</div>` : ''}
                    </div>
                </div>
            `;

            if (this.activeGraphicTimer) clearTimeout(this.activeGraphicTimer);
            const remaining = Math.max(500, (graphic.expiresAt || 0) - Date.now());
            this.activeGraphicTimer = setTimeout(() => {
                const banner = slot.querySelector ? slot.querySelector('.broadcast-event-banner') : null;
                if (banner && banner.classList) {
                    banner.classList.add('is-leaving');
                    setTimeout(() => {
                        slot.innerHTML = '';
                        this._lastGraphicId = null;
                    }, 300);
                } else {
                    slot.innerHTML = '';
                    this._lastGraphicId = null;
                }
            }, remaining);
        }

        _escape(str) {
            if (str === null || str === undefined) return '';
            return String(str)
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#39;');
        }

        _hexToRgba(hex, alpha = 1.0) {
            if (!hex || typeof hex !== 'string') return `rgba(59, 130, 246, ${alpha})`;
            let c = hex.replace(/^#/, '');
            if (c.length === 3) c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2];
            const bigint = parseInt(c, 16);
            if (isNaN(bigint)) return `rgba(59, 130, 246, ${alpha})`;
            const r = (bigint >> 16) & 255;
            const g = (bigint >> 8) & 255;
            const b = bigint & 255;
            return `rgba(${r}, ${g}, ${b}, ${alpha})`;
        }
    }

    return OverlayRenderer;
}));
