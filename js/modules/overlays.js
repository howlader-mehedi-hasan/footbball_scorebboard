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
            this.layers = new Map();
            this._mountedSignature = null;
            this._lastHomeScore = null;
            this._lastAwayScore = null;
            this._lastGraphicId = null;
            this._lastLogoCache = { home: null, away: null, center: null };
        }

        static logoSource(logo) {
            const flag = FLAG_SVGS[logo];
            if (!flag || typeof flag !== 'string') return logo;
            return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(flag.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '));
        }

        static fit(width, height) {
            return Math.min(width / 1920, height / 1080);
        }

        dispose() {
            for (const layer of this.layers.values()) layer.dispose();
            this.layers.clear();
            this._resize?.disconnect();
            clearInterval(this._clockWidgetTimer);
            clearInterval(this._showcaseTimer);
            clearTimeout(this.activeGraphicTimer);
            this._clockWidgetTimer = this._showcaseTimer = this._lastShowcaseKey = null;
        }

        render(state, timerFormat) {
            if (!this.container) return;

            // 1. Apply Theme CSS Variables & Chroma Key
            this._applyThemeVars(state, this.options.isPreview ? this.container : null);
            if (!this.options.isPreview) this._applyChromaKey(state.chromaKey);
            const cut = state.cutId && state.cutId !== this._lastCut;
            this._lastCut = state.cutId;
            if (cut) this.container.classList.add('instant-switch');

            const isComposite = state.isComposite !== false && state.scenes && typeof state.scenes === 'object';

            if (isComposite) {
                this._renderCompositeStage(state, timerFormat);
            } else {
                this._renderSingleSceneStage(state, timerFormat);
                this._patchContent(state.overlayMode || 'score_bug', state, timerFormat, false);
            }

            this._renderActiveGraphic(state.activeGraphic, state);
            if (cut) {
                void this.container.offsetWidth;
                this.container.classList.remove('instant-switch');
            }
        }

        _renderCompositeStage(state, timerFormat) {
            const first = this._mountedSignature !== 'composite';
            if (first) {
                this.dispose();
                const html = '<div class="broadcast-stage" data-role="broadcast-stage"><div class="graphic-slot" data-role="graphic-slot"></div></div>';
                this.container.innerHTML = this.options.isPreview
                    ? `<div class="preview-stage-scaler safe-margins">${html}</div>` : html;
                if (this.options.isPreview) {
                    const box = this.container.parentElement;
                    this._resize = new ResizeObserver(([entry]) => {
                        const { width, height } = entry.contentRect;
                        this.container.style.setProperty('--preview-zoom', String(OverlayRenderer.fit(width, height)));
                    });
                    this._resize.observe(box);
                }
                this._mountedSignature = 'composite';
                this._lastGraphicId = null;
            }

            const stage = this._q('[data-role="broadcast-stage"]');
            for (const [id, layer] of this.layers) {
                if (!Object.hasOwn(state.scenes, id)) {
                    layer.dispose();
                    layer.container.remove();
                    this.layers.delete(id);
                }
            }
            for (const [id, sc] of Object.entries(state.scenes)) {
                let layer = this.layers.get(id);
                if (!layer) {
                    const el = document.createElement('div');
                    el.id = 'layer-' + id;
                    el.dataset.sceneId = id;
                    stage.append(el);
                    layer = new OverlayRenderer(el);
                    this.layers.set(id, layer);
                }
                const el = layer.container;
                const visible = sc.visible !== false;
                const classes = `broadcast-layer layer-${sc.template} pos-${sc.position || 'top_center'} tx-${sc.transition || 'wipe-skew'}`;
                el.style.zIndex = String(sc.priority ?? 10);
                el.style.setProperty('--pos-x', (Number(sc.x) || 0) + 'px');
                el.style.setProperty('--pos-y', (Number(sc.y) || 0) + 'px');
                el.style.setProperty('--layer-scale', Number(sc.scale) || 1);
                if (!visible) {
                    if (layer.visible) layer.dispose();
                    layer.visible = false;
                    el.className = classes + ' is-off-air';
                    continue;
                }

                const data = { ...state, ...state.themes?.[sc.themeId], ...sc.overrides, themePreset: sc.themeId };
                layer.renderLayer(sc.template, data, timerFormat);
                if (!first && !layer.visible) {
                    el.className = classes + ' is-off-air';
                    void el.offsetWidth;
                }
                el.className = classes + ' is-on-air';
                layer.visible = true;
            }
        }

        renderLayer(template, data, timerFormat) {
            const el = this.container;
            el.dataset.theme = data.themePreset;
            const signature = [template, data.themePreset === 'apex', data.showLogos, data.showCenterBadge, data.showTimer, Number(data.slantAngle) === 0].join('|');
            if (signature !== this._mountedSignature) {
                this.dispose();
                el.innerHTML = this._buildTemplateForScene(template, data);
                this._mountedSignature = signature;
                this._lastLogoCache = {};
            }
            this._applyThemeVars(data, el);
            this._patchContent(template, data, timerFormat, true);
        }

        _renderSingleSceneStage(state, timerFormat) {
            const mode = state.overlayMode || 'score_bug';
            const showLogos = state.showLogos !== false;
            const showCenter = state.showCenterBadge !== false;
            const showTimer = state.showTimer !== false;
            const isStraight = Number(state.slantAngle) === 0;
            const signature = `single|${mode}|${state.themePreset === 'apex'}|${showLogos}|${showCenter}|${showTimer}|${isStraight}`;

            if (this._mountedSignature !== signature) {
                this.dispose();
                this._mountSkeleton(mode, state, timerFormat);
                this._mountedSignature = signature;
                this._lastGraphicId = null;
                this._lastLogoCache = { home: null, away: null, center: null };
            }

            const stage = this._q('[data-role="scene-stage"]');
            if (stage) {
                stage.dataset.theme = state.themePreset;
                const tx = state.sceneTransition || 'wipe-skew';
                const isVisible = state.sceneVisible !== false;
                stage.className = `scene-stage pos-${state.overlayPosition || 'top_center'} tx-${tx} ${isVisible ? 'is-on-air' : 'is-off-air'}`;
                stage.setAttribute('style', `--pos-x: ${state.sceneX || 0}px; --pos-y: ${state.sceneY || 0}px; --layer-scale: ${state.overlayScale || 1};`);
            }
        }

        _buildTemplateForScene(template, state) {
            switch (template) {
                case 'score_bug':
                    if (state.themePreset === 'apex') return this._buildApexBug(state);
                    return this._buildChampionshipBarHTML(state);
                case 'compact_bug':
                    return this._buildCompactBugHTML(state);
                case 'lower_third':
                    return this._buildLowerThirdHTML();
                case 'lineup_split':
                    return this._buildLineupSplitHTML();
                case 'squad_home':
                    return this._buildSquadChartHTML('home');
                case 'squad_away':
                    return this._buildSquadChartHTML('away');
                case 'full_card':
                    return this._buildFullCardHTML();
                case 'stats_card':
                    return this._buildStatsCardHTML();
                case 'ticker':
                    return this._buildTickerHTML();
                case 'sponsors_card':
                    return this._buildSponsorsCardHTML();
                case 'logo_showcase':
                    return this._buildLogoShowcaseHTML();
                case 'clock_widget':
                    return this._buildClockWidgetHTML();
                case 'classic':
                default:
                    return this._buildClassicHTML();
            }
        }

        _q(sel) {
            return this.container && typeof this.container.querySelector === 'function'
                ? this.container.querySelector(sel)
                : null;
        }

        _setText(role, value) {
            const strVal = String(value);
            if (this.container && typeof this.container.querySelectorAll === 'function') {
                this.container.querySelectorAll(`[data-bind="${role}"]`).forEach(el => {
                    if (el.textContent !== strVal) {
                        el.textContent = strVal;
                    }
                });
            }
        }

        _triggerScorePop(role, nextScore, prevScore) {
            if (prevScore === null || prevScore === nextScore) return;
            if (this.container && typeof this.container.querySelectorAll === 'function') {
                this.container.querySelectorAll(`[data-bind="${role}"]`).forEach(el => {
                    el.classList.remove('score-pop');
                    void el.offsetWidth; // Force reflow to restart animation cleanly
                    el.classList.add('score-pop');
                });
            }
        }

        _mountSkeleton(mode, state, timerFormat) {
            const inner = this._buildTemplateForScene(mode, state);

            this.container.innerHTML = `
                <div data-role="scene-stage" class="scene-stage tx-${this._escape(state.sceneTransition || 'wipe-skew')} is-on-air">
                    ${inner}
                </div>
                <div class="graphic-slot" data-role="graphic-slot"></div>
            `;
            this._lastGraphicId = null;
        }

        _patchContent(mode, state, timerFormat, isComposite = false) {
            const timeStr = timerFormat ? timerFormat.display : '00:00';
            const stoppage = timerFormat && timerFormat.stoppageDisplay ? timerFormat.stoppageDisplay : '';
            const periodLabel = timerFormat ? timerFormat.periodLabel : '1st Half';
            const homeLabel = state.homeCode || (state.homeName || 'HOM').substring(0, 3);
            const awayLabel = state.awayCode || (state.awayName || 'AWY').substring(0, 3);

            // Position class for Championship bar (only in single-scene legacy mode; composite layers handle position)
            if (!isComposite) {
                const wrapper = this._q('[data-role="cb-wrapper"]');
                if (wrapper) {
                    wrapper.className = `championship-bar-wrapper pos-${state.overlayPosition || 'top_center'}`;
                }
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
            for (const side of ['home','away']) {
                const logo = state[side + 'Logo'];
                const color = state[side + 'Color'];
                const label = side === 'home' ? homeLabel : awayLabel;
                const key = `${logo || ''}|${color || ''}|${label}`;
                if (this._lastLogoCache[side] === key) continue;
                const el = this._q(`[data-role="${side}-wing-media"]`);
                if (el) el.innerHTML = logo || !el.classList.contains('crest-only')
                    ? this._renderWingMedia(logo, color, label) : '';
                this._lastLogoCache[side] = key;
            }

            const showFootball = state.showCenterFootball !== false;
            const tLogoSrc = state.centerLogo || 'Logo/Fotball_2026_logo.png';
            this.container.querySelectorAll('[data-role="l3-tournament-logo"]').forEach(el => {
                if (el.getAttribute('src') !== tLogoSrc) el.setAttribute('src', tLogoSrc);
            });
            const centerBadgeKey = `${state.centerLogo || ''}|${state.centerBrandLeft || ''}|${state.centerBrandRight || ''}|${state.centerTitle || ''}|${state.centerSubtitle || ''}|${showFootball}`;
            if (this._lastLogoCache.center !== centerBadgeKey) {
                const badge = this._q('[data-role="bug-brand"]');
                if (badge) badge.innerHTML = state.centerLogo ? `<img src="${this._escape(state.centerLogo)}" alt="">` : '';
                const footballSVG = showFootball ? `
                    <svg class="cb-football-icon" viewBox="0 0 64 64" aria-hidden="true">
                        <circle cx="32" cy="32" r="29" fill="var(--center-bg, #ffffff)" stroke="var(--center-brand-left, #0077cc)" stroke-width="3.5"/>
                        <polygon points="32,19 43,27 39,40 25,40 21,27" fill="var(--score-box-bg, #00a8e8)" stroke="var(--center-text, #0f172a)" stroke-width="1.8" stroke-linejoin="round"/>
                        <path d="M32 19 L32 6 M43 27 L56 22 M39 40 L48 53 M25 40 L16 53 M21 27 L8 22" stroke="var(--center-text, #0f172a)" stroke-width="2" stroke-linecap="round"/>
                        <polygon points="32,3 38,9 26,9" fill="var(--center-brand-left, #0077cc)"/>
                        <polygon points="58,20 55,28 61,27" fill="var(--center-brand-left, #0077cc)"/>
                        <polygon points="6,20 9,28 3,27" fill="var(--center-brand-left, #0077cc)"/>
                        <polygon points="49,56 42,52 46,60" fill="var(--center-brand-left, #0077cc)"/>
                        <polygon points="15,56 22,52 18,60" fill="var(--center-brand-left, #0077cc)"/>
                    </svg>
                ` : '';
                const badgeHTML = state.centerLogo
                    ? `<img src="${this._escape(state.centerLogo)}" alt="" class="max-h-11 max-w-[160px] object-contain" />`
                    : `
                        <div class="cb-center-inner">
                            ${footballSVG}
                            <div class="text-center">
                                <div class="cb-center-brands">
                                    <span class="cb-brand-left" data-bind="centerBrandLeft">${this._escape(state.centerBrandLeft ?? 'LIVE')}</span>
                                    <span class="cb-brand-divider">|</span>
                                    <span data-bind="centerBrandRight">${this._escape(state.centerBrandRight ?? 'PRO')}</span>
                                </div>
                                <div class="cb-center-title" data-bind="centerTitle">${this._escape(state.centerTitle ?? state.tournamentName ?? 'CHAMPIONSHIP')}</div>
                                <div class="cb-center-sub" data-bind="centerSubtitle">${this._escape(state.centerSubtitle ?? '')}</div>
                            </div>
                        </div>
                    `;
                this.container.querySelectorAll('[data-role="center-badge-content"]').forEach(el => el.innerHTML = badgeHTML);
                this._lastLogoCache.center = centerBadgeKey;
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

            // Stats card dynamic bars (patch if present in DOM)
            if (this._q('[data-role="stats-rows"]')) {
                this._patchStatsCard(state);
            }

            // Lineup & Single-Team Squad Chart lists (patch if present in DOM)
            if (this._q('[data-role="home-lineup-list"]')) {
                this._patchLineupSplit(state);
            }
            if (this._q('[data-role="squad-starters-home"]')) {
                this._patchSquadChart('home', state);
            }
            if (this._q('[data-role="squad-starters-away"]')) {
                this._patchSquadChart('away', state);
            }

            // Ticker message
            if (this._q('.layout-ticker')) {
                const latestEvt = state.events && state.events[0];
                const evtText = latestEvt
                    ? `Latest: ${latestEvt.minute}' ${latestEvt.type.replace('_', ' ').toUpperCase()} — ${latestEvt.player || latestEvt.playerIn || ''}`
                    : '';
                const lines = [...new Set([state.eventMessage, evtText, state.bottomText]
                    .filter(Boolean)
                    .flatMap(t => String(t).split(/\r?\n/).map(s => s.trim()).filter(Boolean)))];
                this._setText('tickerContent', lines.join('   •   '));
            }

            // Thank You Sponsors card
            if (this._q('[data-role="sponsors-grid"]')) {
                this._patchSponsorsCard(state);
            }

            // Logo Showcase (Multi-Logo)
            if (this._q('[data-role="showcase-logos-grid"]')) {
                this._patchLogoShowcase(state);
            }

            // Live Time & Date Widget (With Seconds)
            if (this._q('[data-role="clock-time"]')) {
                this._patchClockWidget(state);
            }
        }

        _applyThemeVars(state, targetEl = null) {
            if (typeof document === 'undefined' || !document.documentElement) return;
            const root = targetEl || document.documentElement;
            root.style.setProperty('--font-family', state.fontFamily || 'Inter, sans-serif');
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
            root.style.setProperty('--football-size', `${Number(state.centerFootballSize) || 44}px`);
            const outsidePct = state.centerFootballOutsidePct !== undefined ? Number(state.centerFootballOutsidePct) : 80;
            root.style.setProperty('--football-offset-y', `-${Math.max(0, Math.min(100, outsidePct))}%`);
            root.style.setProperty('--timer-font-size', `${Number(state.timerFontSize) || 30}px`);
            root.style.setProperty('--showcase-logo-size', `${Number(state.showcaseLogoSize) || 72}px`);
            root.style.setProperty('--clock-time-size', `${Number(state.clockTimeSize) || 30}px`);
            root.style.setProperty('--clock-date-size', `${Number(state.clockDateSize) || 12}px`);
            root.style.setProperty('--clock-time-font', state.clockTimeFont || 'ui-monospace, SFMono-Regular, Menlo, monospace');
            root.style.setProperty('--clock-date-font', state.clockDateFont || "'Inter', sans-serif");
            root.style.setProperty('--additional-text-size', `${Number(state.additionalTextSize) || 13}px`);
            root.style.setProperty('--ticker-speed', `${Math.max(4, Number(state.tickerSpeedSec) || 16)}s`);
            root.style.setProperty('--ticker-bg', state.tickerBgColor || '#0b0e14');
            root.style.setProperty('--ticker-text', state.tickerTextColor || '#ffffff');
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

        _buildApexBug(state) {
            const team = side => `
                <div class="apex-team ${side}">
                    ${state.showLogos !== false ? `<span class="crest-only" data-role="${side}-wing-media"></span>` : ''}
                    <b data-bind="${side}Code"></b>
                </div>`;
            return `<div class="apex-bug">
                ${state.showCenterBadge !== false ? '<span data-role="bug-brand"></span>' : ''}
                ${team('home')}
                <div class="apex-score"><b data-bind="homeScore"></b><i></i><b data-bind="awayScore"></b></div>
                ${team('away')}
                ${state.showTimer === false ? '' : `<div class="apex-time">
                    <span data-bind="periodCode"></span><b data-bind="timer"></b><span data-bind="stoppage"></span>
                </div>`}
            </div>`;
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
                            <span class="cb-timer-value bug-time" data-bind="timer">00:00</span>
                            <span class="bug-stoppage" data-bind="stoppage" style="display:none;"></span>
                        </div>
                    ` : ''}
                </div>
            `;
        }

        // --- Template 2: Compact Corner Pill ---
        _buildCompactBugHTML(state) {
            const crest = side => state.showLogos === false ? '' : `<span class="crest-only" data-role="${side}-wing-media"></span>`;
            return `
                <div class="layout-score-bug">
                    ${state.showCenterBadge !== false ? '<span data-role="bug-brand"></span>' : ''}
                    <div class="bug-team home">${crest('home')}<span data-bind="homeCode">HOM</span></div>
                    <div class="bug-score" data-bind="homeScore">0</div>
                    <div class="bug-clock-container">
                        <span class="bug-period" data-bind="periodLabel">1st Half</span>
                        <div class="flex items-center">
                            <span class="bug-time" data-bind="timer">00:00</span>
                            <span class="bug-stoppage" data-bind="stoppage" style="display:none;"></span>
                        </div>
                    </div>
                    <div class="bug-score" data-bind="awayScore">0</div>
                    <div class="bug-team away"><span data-bind="awayCode">AWY</span>${crest('away')}</div>
                </div>
            `;
        }

        // --- Template 3: Lower Third (Broadcast TV Strip with Tournament & Team Logos) ---
        _buildLowerThirdHTML() {
            return `
                <div class="layout-lower-third">
                    <div class="l3-header">
                        <div class="l3-header-left">
                            <img data-role="l3-tournament-logo" src="Logo/Fotball_2026_logo.png" alt="" class="l3-tourney-logo" />
                            <span class="l3-tourney-name" data-bind="tournamentName">Football Championship</span>
                            <span class="l3-match-pill" data-bind="matchTitle">Live Match</span>
                        </div>
                        <div class="l3-header-right">
                            <span data-bind="venue">Main Stadium</span>
                            <span class="l3-sep">&bull;</span>
                            <span class="l3-period-pill" data-bind="periodLabel">1st Half</span>
                            <span class="l3-timer-pill">
                                <span class="bug-time" data-bind="timer">00:00</span>
                                <span class="bug-stoppage" data-bind="stoppage" style="display:none;"></span>
                            </span>
                        </div>
                    </div>
                    <div class="l3-body">
                        <div class="l3-team-block home">
                            <span class="l3-accent-bar" style="background:var(--home-color);"></span>
                            <div class="l3-team-logo" data-role="home-wing-media"></div>
                            <div class="l3-team-text">
                                <div class="l3-team-name" data-bind="homeName">Home Team</div>
                                <div class="l3-team-sub" data-bind="homeDesc"></div>
                            </div>
                        </div>
                        <div class="l3-score-center">
                            <span class="l3-score-box" data-bind="homeScore">0</span>
                            <span class="l3-score-vs">-</span>
                            <span class="l3-score-box" data-bind="awayScore">0</span>
                        </div>
                        <div class="l3-team-block away">
                            <div class="l3-team-text text-right">
                                <div class="l3-team-name" data-bind="awayName">Away Team</div>
                                <div class="l3-team-sub" data-bind="awayDesc"></div>
                            </div>
                            <div class="l3-team-logo" data-role="away-wing-media"></div>
                            <span class="l3-accent-bar" style="background:var(--away-color);"></span>
                        </div>
                    </div>
                    <div class="l3-footer-bar">
                        <span class="ticker-marquee-track" data-bind="bottomText">LIVE BROADCAST STREAM</span>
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
                        <span class="lineup-jersey flex-shrink-0">${this._escape(p.number)}</span>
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
                const starters = (roster || []).filter(p => p.isStarter !== false).slice(0, 11);
                return `<div class="lineup-subgrid">${starters.map(p => this._formatPlayerRow(p)).join('')}</div>`;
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
                <div class="layout-lower-third match-stats" style="max-width: 900px;">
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
                    <span>${this._escape(r.h)}</span>
                    <span class="opacity-75 uppercase text-xs tracking-wider">${r.label}</span>
                    <span>${this._escape(r.a)}</span>
                </div>
                <div class="stats-comparison-bar">
                    <div class="stats-bar-home" style="width: ${Math.max(0, Math.min(100, Number(r.hw) || 0))}%;"></div>
                    <div class="stats-bar-away" style="width: ${Math.max(0, Math.min(100, Number(r.aw) || 0))}%;"></div>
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
                    <div class="ticker-text">
                        <span class="ticker-marquee-track" data-bind="tickerContent">Live Broadcast Coverage</span>
                    </div>
                </div>
            `;
        }

        // --- Template 7b: Thank You Sponsors Card ---
        _buildSponsorsCardHTML() {
            return `
                <div class="layout-sponsors-card">
                    <div class="sponsors-header">
                        <span data-bind="sponsorTitle">THANK YOU TO OUR SPONSORS</span>
                        <span class="opacity-75" data-bind="tournamentName">Tournament</span>
                    </div>
                    <div class="sponsors-grid" data-role="sponsors-grid"></div>
                </div>
            `;
        }

        _patchSponsorsCard(state) {
            this._setText('sponsorTitle', state.sponsorTitle || 'THANK YOU TO OUR SPONSORS');
            const grid = this._q('[data-role="sponsors-grid"]');
            if (!grid) return;
            const list = Array.isArray(state.sponsors) ? state.sponsors : [];
            if (list.length === 0) {
                grid.innerHTML = `<div class="text-xs opacity-65 py-2">Add sponsors in Control Room → Thank You Sponsors</div>`;
                return;
            }
            grid.innerHTML = list.map(sp => `
                <div class="sponsor-item-card">
                    ${sp.logo ? `<img src="${this._escape(sp.logo)}" alt="${this._escape(sp.name)}" class="sponsor-item-logo" />` : `<div class="sponsor-item-fallback">${this._escape((sp.name || 'SP').slice(0, 2).toUpperCase())}</div>`}
                    <div class="min-w-0">
                        <div class="sponsor-item-name">${this._escape(sp.name || 'Sponsor')}</div>
                        <div class="sponsor-item-role">${this._escape(sp.role || 'Thank you for your support!')}</div>
                    </div>
                </div>
            `).join('');
        }

        // --- Template 7c: Multi-Logo Showcase ---
        _buildLogoShowcaseHTML() {
            return `<div class="layout-logo-showcase" data-role="showcase-logos-grid"></div>`;
        }

        _patchLogoShowcase(state) {
            const grid = this._q('[data-role="showcase-logos-grid"]');
            if (!grid) return;
            const list = Array.isArray(state.showcaseLogos) ? state.showcaseLogos : [];
            if (list.length === 0) {
                if (this._showcaseTimer) { clearInterval(this._showcaseTimer); this._showcaseTimer = null; }
                this._lastShowcaseKey = null;
                grid.innerHTML = `<div class="showcase-logo-empty">Upload 1 or more logos in Control Room</div>`;
                return;
            }

            const tx = state.showcaseLogoTransition || 'fade-zoom';
            const intervalMs = Math.max(1000, Math.round((Number(state.showcaseLogoIntervalSec) || 4) * 1000));
            const key = `${list.map(i => i.id).join(',')}|${tx}|${intervalMs}`;

            const applyItemStyles = () => {
                const items = grid.querySelectorAll('.showcase-logo-item');
                list.forEach((item, idx) => {
                    const card = items[idx];
                    if (!card) return;
                    const bg = item.bg || '#ffffff';
                    card.style.background = bg === 'transparent' ? 'transparent' : bg;
                    card.style.borderColor = bg === 'transparent' ? 'transparent' : '';
                    card.style.boxShadow = bg === 'transparent' ? 'none' : '';
                    card.style.borderRadius = item.radius !== undefined ? `${item.radius}px` : '';
                    card.style.padding = item.fit === 'cover' ? '0px' : '6px';
                    const img = card.querySelector('.showcase-logo-img');
                    if (img) {
                        img.style.objectFit = item.fit || 'contain';
                        img.style.transform = `translate(${Number(item.cropX) || 0}%, ${Number(item.cropY) || 0}%) scale(${item.zoom !== undefined ? Number(item.zoom) : 1})`;
                    }
                });
            };

            if (this._lastShowcaseKey === key) {
                applyItemStyles();
                return;
            }
            this._lastShowcaseKey = key;
            if (this._showcaseTimer) { clearInterval(this._showcaseTimer); this._showcaseTimer = null; }

            this._showcaseIndex = (this._showcaseIndex || 0) % list.length;
            grid.innerHTML = list.map((item, idx) => `
                <div class="showcase-logo-item tx-${this._escape(tx)} ${idx === this._showcaseIndex ? 'is-active' : ''}">
                    <img src="${this._escape(item.src)}" alt="${this._escape(item.label || '')}" class="showcase-logo-img" />
                </div>
            `).join('');
            applyItemStyles();

            if (list.length > 1) {
                this._showcaseTimer = setInterval(() => {
                    const items = grid.querySelectorAll('.showcase-logo-item');
                    if (!items || items.length < 2) return;
                    items[this._showcaseIndex % items.length].classList.remove('is-active');
                    this._showcaseIndex = (this._showcaseIndex + 1) % items.length;
                    items[this._showcaseIndex].classList.add('is-active');
                }, intervalMs);
            }
        }

        // --- Template 7d: Live Time & Date Widget (With Seconds) ---
        _buildClockWidgetHTML() {
            return `
                <div class="layout-clock-widget">
                    <div class="clock-time-text" data-role="clock-time">00:00:00</div>
                    <div class="clock-date-text" data-role="clock-date">Mon, 01 Jan 2026</div>
                </div>
            `;
        }

        _patchClockWidget(state) {
            this._clockOpts = {
                showDate: state.clockShowDate !== false,
                hour24: Boolean(state.clockHour24)
            };
            const updateNow = () => {
                const timeEl = this._q('[data-role="clock-time"]');
                const dateEl = this._q('[data-role="clock-date"]');
                if (!timeEl) return;
                const now = new Date();
                const opts = this._clockOpts || {};
                const timeStr = now.toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                    hour12: !opts.hour24
                });
                if (timeEl.textContent !== timeStr) timeEl.textContent = timeStr;
                if (dateEl) {
                    if (opts.showDate === false) {
                        dateEl.style.display = 'none';
                    } else {
                        dateEl.style.display = 'block';
                        const dateStr = now.toLocaleDateString([], { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });
                        if (dateEl.textContent !== dateStr) dateEl.textContent = dateStr;
                    }
                }
            };
            updateNow();
            if (!this._clockWidgetTimer) {
                this._clockWidgetTimer = setInterval(updateNow, 500);
            }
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
        _apexEvent(g) {
            const text = value => this._escape(value);
            const minute = g.minute != null && g.minute !== '' ? `<b>${text(g.minute)}′</b>` : '';
            const player = g.playerIn || g.playerOut
                ? `<strong><em>IN</em>${text(g.playerIn)}</strong><strong><em>OUT</em>${text(g.playerOut)}</strong>`
                : g.player ? `<strong>${text(g.player)}</strong>` : '';
            const notes = [g.assist && 'Assist · ' + g.assist, g.detail].filter(Boolean).join('  /  ');
            return `<div class="apex-label"><i></i>${text(g.title || 'Match event')}</div>
                <div class="apex-detail">
                    <div class="apex-meta">${minute}${text(g.teamName)}</div>
                    ${player}${notes ? `<small>${text(notes)}</small>` : ''}
                </div>`;
        }

        _renderActiveGraphic(graphic, state = {}) {
            const slot = this._q('[data-role="graphic-slot"]');
            if (!slot) return;

            slot.style.setProperty('--gfx-x', `${Number(state.graphicX) || 0}px`);
            slot.style.setProperty('--gfx-y', `${Number(state.graphicY) || 0}px`);
            slot.style.setProperty('--gfx-scale', `${state.graphicScale !== undefined ? Number(state.graphicScale) : 1}`);

            if (!graphic || (graphic.expiresAt && Date.now() >= graphic.expiresAt)) {
                if (this._lastGraphicId !== null) {
                    if (this.activeGraphicTimer) clearTimeout(this.activeGraphicTimer);
                    this._lastGraphicId = null;
                    const banner = slot.querySelector ? slot.querySelector('.broadcast-event-banner') : null;
                    if (banner && banner.classList) {
                        banner.classList.add('is-leaving');
                        this.activeGraphicTimer = setTimeout(() => {
                            if (this._lastGraphicId === null) slot.innerHTML = '';
                        }, 360);
                    } else {
                        slot.innerHTML = '';
                    }
                }
                return;
            }

            const apex = state.themePreset === 'apex';
            if (this._lastGraphicId === graphic.id && this._lastApex === apex) {
                const existing = slot.querySelector ? slot.querySelector('.broadcast-event-banner') : null;
                if (existing && state.graphicTransition) {
                    existing.className = `broadcast-event-banner tx-${this._escape(state.graphicTransition)}`;
                }
                return; // Already animating this graphic
            }
            this._lastGraphicId = graphic.id;
            this._lastApex = apex;
            const gfxTx = this._escape(state.graphicTransition || 'slide-down');
            slot.innerHTML = apex
                ? `<div class="broadcast-event-banner tx-${gfxTx} is-entering" data-apex="${this._escape(graphic.type)}">${this._apexEvent(graphic)}</div>`
                : this._standardEvent(graphic, gfxTx);

            const mountedBanner = slot.querySelector ? slot.querySelector('.broadcast-event-banner') : null;
            if (mountedBanner) {
                void mountedBanner.offsetWidth;
                mountedBanner.classList.remove('is-entering');
            }

            if (this.activeGraphicTimer) {
                clearTimeout(this.activeGraphicTimer);
                this.activeGraphicTimer = null;
            }
        }

        _standardEvent(graphic, gfxTx) {
            const badgeClass = (graphic.type === 'goal' || graphic.type === 'penalty') ? 'goal'
                : (graphic.type === 'red_card' ? 'red_card'
                : (graphic.type === 'yellow_card' ? 'yellow_card'
                : (graphic.type === 'sub' ? 'sub'
                : (graphic.type === 'var' ? 'var' : 'goal'))));

            const iconMap = {
                goal: '⚽',
                penalty: '⚽',
                owngoal: '⚽',
                red_card: '<span style="display:inline-block;width:16px;height:22px;background:#ef4444;border-radius:2px;box-shadow:0 2px 4px rgba(0,0,0,0.4);transform:rotate(-8deg);border:2px solid #ffffff;"></span>',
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

            return `
                <div class="broadcast-event-banner tx-${gfxTx} is-entering" style="border-color: ${this._escape(borderColor)};">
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
