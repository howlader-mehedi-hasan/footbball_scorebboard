/**
 * Control Room Bootstrap & Match Operations Desk
 */
(function (root) {
    'use strict';

    const $ = (id) => document.getElementById(id);
    const stateManager = new root.ScoreboardState();
    const syncClient = new root.ScoreboardSyncClient(stateManager);
    let previewRenderer = null;

    root.stateManager = stateManager;
    root.syncClient = syncClient;

    const COLOR_KEY_MAP = {
        bg: 'bgColor',
        box: 'boxBgColor',
        row: 'rowBgColor',
        text: 'textColor'
    };

    root.showToast = function (msg) {
        const el = document.createElement('div');
        el.className = 'fixed bottom-5 left-1/2 transform -translate-x-1/2 bg-slate-800 text-white font-bold text-xs px-4 py-2.5 rounded-full border border-slate-700 shadow-2xl z-50 transition-opacity duration-300';
        el.textContent = msg;
        document.body.appendChild(el);
        setTimeout(() => {
            el.style.opacity = '0';
            setTimeout(() => el.remove(), 300);
        }, 2000);
    };

    let workspaceView = 'list';

    root.setWorkspaceView = function (mode) {
        workspaceView = mode === 'grid' ? 'grid' : 'list';
        const isGrid = workspaceView === 'grid';

        if ($('btn-view-list')) $('btn-view-list').className = `px-2.5 py-1.5 rounded-lg text-xs font-bold ${!isGrid ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'}`;
        if ($('btn-view-grid')) $('btn-view-grid').className = `px-2.5 py-1.5 rounded-lg text-xs font-bold ${isGrid ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'}`;

        if ($('workspace-main')) {
            $('workspace-main').className = 'w-full grid grid-cols-1 lg:grid-cols-12 gap-6';
        }
        if ($('workspace-left-col')) {
            $('workspace-left-col').className = isGrid ? 'lg:col-span-12 space-y-6' : 'lg:col-span-8 space-y-6';
        }

        const panelLayout = {
            'panel-desk': isGrid ? 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-start' : 'space-y-6',
            'panel-scenes': 'space-y-6',
            'panel-players': 'space-y-6',
            'panel-themes': isGrid ? 'grid grid-cols-1 lg:grid-cols-2 gap-4 items-start' : 'space-y-6'
        };
        Object.keys(panelLayout).forEach(id => {
            const el = $(id);
            if (!el) return;
            const isHidden = el.classList.contains('hidden');
            el.className = `${panelLayout[id]}${isHidden ? ' hidden' : ''}`;
        });

        if (root.ControlScenes && typeof root.ControlScenes.setDeckView === 'function') {
            root.ControlScenes.setDeckView(workspaceView);
        }
    };

    root.toggleControlUiTheme = function () {
        const isLight = document.body.classList.toggle('ui-light');
        try { localStorage.setItem('CONTROL_UI_THEME', isLight ? 'light' : 'dark'); } catch (e) {}
        const btn = $('btn-ui-theme-toggle');
        if (btn) btn.textContent = isLight ? '🌙 Dark Theme' : '☀ White Theme';
    };

    root.switchStudioTab = function (tabId) {
        ['desk', 'scenes', 'players', 'themes'].forEach(id => {
            const btn = $(`tab-btn-${id}`);
            const panel = $(`panel-${id}`);
            if (btn) btn.classList.toggle('active', id === tabId);
            if (panel) panel.classList.toggle('hidden', id !== tabId);
        });
    };

    function updateTimerUI(fmt) {
        if ($('live-timer-text')) $('live-timer-text').textContent = fmt.display;
        if ($('live-stoppage-text')) $('live-stoppage-text').textContent = fmt.stoppageDisplay;
        if ($('timer-minutes') && document.activeElement !== $('timer-minutes')) $('timer-minutes').value = fmt.minutesStr;
        if ($('timer-seconds') && document.activeElement !== $('timer-seconds')) $('timer-seconds').value = fmt.secondsStr;

        const btn = $('btn-timer-toggle');
        if (btn) {
            if (fmt.isRunning) {
                $('timer-toggle-icon').textContent = '❚❚';
                $('timer-toggle-label').textContent = 'PAUSE';
                btn.className = 'tactile-btn flex-1 md:flex-none px-6 py-3 rounded-xl font-black text-lg bg-amber-500 hover:bg-amber-400 text-black flex items-center justify-center space-x-2 min-w-[130px]';
            } else {
                $('timer-toggle-icon').textContent = '▶';
                $('timer-toggle-label').textContent = 'START';
                btn.className = 'tactile-btn flex-1 md:flex-none px-6 py-3 rounded-xl font-black text-lg bg-emerald-600 hover:bg-emerald-500 text-white flex items-center justify-center space-x-2 min-w-[130px]';
            }
        }

        // Fast in-place clock patch inside mini preview
        document.querySelectorAll('#live-mini-preview .bug-time, #live-mini-preview [data-bind="timer"]').forEach(el => {
            if (el.textContent !== fmt.display) el.textContent = fmt.display;
        });
        document.querySelectorAll('#live-mini-preview .bug-stoppage, #live-mini-preview [data-bind="stoppage"]').forEach(el => {
            el.textContent = fmt.stoppageDisplay;
            el.style.display = fmt.stoppageDisplay ? 'inline-block' : 'none';
        });
    }

    function renderEventsTimeline(events) {
        const container = $('events-timeline-list');
        if (!container) return;
        if (!events || events.length === 0) {
            container.innerHTML = '<div class="text-center text-xs text-slate-500 py-3">No match events logged yet.</div>';
            return;
        }
        container.innerHTML = events.map(evt => {
            const icon = (evt.type === 'goal' || evt.type === 'penalty') ? '⚽' : (evt.type === 'red_card' ? '🟥' : (evt.type === 'yellow_card' ? '🟨' : '🔄'));
            const teamLabel = evt.team === 'home' ? stateManager.state.homeName : stateManager.state.awayName;
            const detail = evt.playerIn ? `IN: ${evt.playerIn} / OUT: ${evt.playerOut}` : (evt.player || evt.description);
            return `
                <div class="flex items-center justify-between p-2 rounded bg-slate-900 border border-slate-800 text-xs">
                    <div class="flex items-center space-x-2">
                        <span>${icon}</span>
                        <span class="font-mono font-bold text-amber-400">${evt.minute}'</span>
                        <span class="font-bold text-slate-200">${teamLabel}:</span>
                        <span class="text-slate-300">${detail}</span>
                    </div>
                    <button onclick="removeEvent('${evt.id}')" class="text-slate-500 hover:text-rose-400 p-1 text-xs">✕</button>
                </div>
            `;
        }).join('');
    }

    function refreshUI(state) {
        if ($('homeScore-display')) $('homeScore-display').textContent = state.homeScore;
        if ($('awayScore-display')) $('awayScore-display').textContent = state.awayScore;
        if ($('homeName-input') && document.activeElement !== $('homeName-input')) $('homeName-input').value = state.homeName;
        if ($('awayName-input') && document.activeElement !== $('awayName-input')) $('awayName-input').value = state.awayName;
        if ($('homeCode-input') && document.activeElement !== $('homeCode-input')) $('homeCode-input').value = state.homeCode || 'HOM';
        if ($('awayCode-input') && document.activeElement !== $('awayCode-input')) $('awayCode-input').value = state.awayCode || 'AWY';

        if ($('homeDesc-input') && document.activeElement !== $('homeDesc-input')) $('homeDesc-input').value = state.homeDesc || '';
        if ($('awayDesc-input') && document.activeElement !== $('awayDesc-input')) $('awayDesc-input').value = state.awayDesc || '';
        if ($('eventMessage-input') && document.activeElement !== $('eventMessage-input')) $('eventMessage-input').value = state.eventMessage || '';
        if ($('bottomText-input') && document.activeElement !== $('bottomText-input')) $('bottomText-input').value = state.bottomText || '';
        if ($('tournamentName-input') && document.activeElement !== $('tournamentName-input')) $('tournamentName-input').value = state.tournamentName || '';
        if ($('venue-input') && document.activeElement !== $('venue-input')) $('venue-input').value = state.venue || '';
        if ($('matchTitle-input') && document.activeElement !== $('matchTitle-input')) $('matchTitle-input').value = state.matchTitle || '';

        if ($('centerBrandLeft-input') && document.activeElement !== $('centerBrandLeft-input')) $('centerBrandLeft-input').value = state.centerBrandLeft ?? 'LIVE';
        if ($('centerBrandRight-input') && document.activeElement !== $('centerBrandRight-input')) $('centerBrandRight-input').value = state.centerBrandRight ?? 'PRO';
        if ($('centerTitle-input') && document.activeElement !== $('centerTitle-input')) $('centerTitle-input').value = state.centerTitle ?? 'CHAMPIONSHIP';
        if ($('centerSubtitle-input') && document.activeElement !== $('centerSubtitle-input')) $('centerSubtitle-input').value = state.centerSubtitle ?? '';

        if ($('homeLogo-select')) {
            const hl = state.homeLogo || '';
            $('homeLogo-select').value = (hl.startsWith('flag:') || hl.startsWith('Logo/') || hl === '') ? hl : 'custom';
        }
        if ($('awayLogo-select')) {
            const al = state.awayLogo || '';
            $('awayLogo-select').value = (al.startsWith('flag:') || al.startsWith('Logo/') || al === '') ? al : 'custom';
        }

        // Color inputs
        const setVal = (id, v) => { if ($(id)) $(id).value = v; };
        setVal('bg-color-input', state.bgColor);
        setVal('box-color-input', state.boxBgColor);
        setVal('row-color-input', state.rowBgColor);
        setVal('text-color-input', state.textColor);
        setVal('home-color-input', state.homeColor || '#dc2626');
        setVal('away-color-input', state.awayColor || '#2563eb');
        setVal('homeBar-color-input', state.homeBarColor || state.bgColor || '#0044cc');
        setVal('awayBar-color-input', state.awayBarColor || state.bgColor || '#0044cc');
        setVal('scoreBox-color-input', state.scoreBoxBgColor || state.boxBgColor || '#00a8e8');
        setVal('scoreText-color-input', state.scoreTextColor || '#ffffff');
        setVal('centerBg-color-input', state.centerBgColor || '#ffffff');
        setVal('centerText-color-input', state.centerTextColor || '#0f172a');
        setVal('timerBg-color-input', state.timerBgColor || '#0b0e14');
        setVal('timerText-color-input', state.timerTextColor || '#ffffff');
        setVal('trim-color-input', state.trimColor || '#f1f5f9');

        if ($('home-color-indicator')) $('home-color-indicator').style.backgroundColor = state.homeColor || '#dc2626';
        if ($('away-color-indicator')) $('away-color-indicator').style.backgroundColor = state.awayColor || '#2563eb';

        if ($('toggle-showLogos')) $('toggle-showLogos').checked = state.showLogos !== false;
        if ($('toggle-showCenterBadge')) $('toggle-showCenterBadge').checked = state.showCenterBadge !== false;
        if ($('toggle-showCenterFootball')) $('toggle-showCenterFootball').checked = state.showCenterFootball !== false;
        const fbSize = Number(state.centerFootballSize) || 44;
        if ($('label-football-size')) $('label-football-size').textContent = `${fbSize}px`;
        if ($('range-football-size') && document.activeElement !== $('range-football-size')) $('range-football-size').value = fbSize;
        const fbOut = state.centerFootballOutsidePct !== undefined ? Number(state.centerFootballOutsidePct) : 80;
        if ($('label-football-outside')) $('label-football-outside').textContent = `${fbOut}% / ${100 - fbOut}%`;
        if ($('range-football-outside') && document.activeElement !== $('range-football-outside')) $('range-football-outside').value = fbOut;
        const timerSz = Number(state.timerFontSize) || 30;
        if ($('label-timer-size')) $('label-timer-size').textContent = `${timerSz}px`;
        if ($('range-timer-size') && document.activeElement !== $('range-timer-size')) $('range-timer-size').value = timerSz;
        if ($('toggle-showTimer')) $('toggle-showTimer').checked = state.showTimer !== false;
        if ($('toggle-angledWings')) $('toggle-angledWings').checked = Number(state.slantAngle) !== 0;

        const activeSceneId = state.activeSceneId || 'scorebug';
        const scene = stateManager.getScene(activeSceneId);
        const renderState = stateManager.resolveRenderState(activeSceneId);

        if ($('bg-opacity-input')) {
            const op = renderState.bgOpacity !== undefined ? renderState.bgOpacity : 0.98;
            $('bg-opacity-input').value = op;
            $('opacity-val-label').textContent = Math.round(op * 100) + '%';
        }
        if ($('overlay-scale-input')) {
            const sc = renderState.overlayScale || 1.0;
            $('overlay-scale-input').value = sc;
            $('scale-val-label').textContent = Math.round(sc * 100) + '%';
        }
        if ($('chroma-select')) $('chroma-select').value = state.chromaKey || 'transparent';

        const gx = Number(state.graphicX) || 0;
        const gy = Number(state.graphicY) || 0;
        const gs = state.graphicScale !== undefined ? Number(state.graphicScale) : 1.0;
        if ($('label-graphic-x')) $('label-graphic-x').textContent = `${gx}px`;
        if ($('label-graphic-y')) $('label-graphic-y').textContent = `${gy}px`;
        if ($('label-graphic-scale')) $('label-graphic-scale').textContent = `${Math.round(gs * 100)}%`;
        if ($('range-graphic-x') && document.activeElement !== $('range-graphic-x')) $('range-graphic-x').value = gx;
        if ($('num-graphic-x') && document.activeElement !== $('num-graphic-x')) $('num-graphic-x').value = gx;
        if ($('range-graphic-y') && document.activeElement !== $('range-graphic-y')) $('range-graphic-y').value = gy;
        if ($('num-graphic-y') && document.activeElement !== $('num-graphic-y')) $('num-graphic-y').value = gy;
        if ($('range-graphic-scale') && document.activeElement !== $('range-graphic-scale')) $('range-graphic-scale').value = gs;
        if ($('select-graphic-tx')) $('select-graphic-tx').value = state.graphicTransition || 'slide-down';

        const periodCfg = root.MatchTimer.PERIOD_CONFIG[state.timer.period] || { label: '1st Half' };
        if ($('match-period-badge')) $('match-period-badge').textContent = periodCfg.label;

        if (state.stats) {
            if ($('possession-slider')) $('possession-slider').value = state.stats.home.possession;
            if ($('possession-home-val')) $('possession-home-val').textContent = state.stats.home.possession + '%';
            if ($('possession-away-val')) $('possession-away-val').textContent = state.stats.away.possession + '%';
            if ($('stat-shots-display')) $('stat-shots-display').textContent = `${state.stats.home.shots} - ${state.stats.away.shots}`;
            if ($('stat-shotsOnTarget-display')) $('stat-shotsOnTarget-display').textContent = `${state.stats.home.shotsOnTarget} - ${state.stats.away.shotsOnTarget}`;
            if ($('stat-corners-display')) $('stat-corners-display').textContent = `${state.stats.home.corners} - ${state.stats.away.corners}`;
            if ($('stat-fouls-display')) $('stat-fouls-display').textContent = `${state.stats.home.fouls} - ${state.stats.away.fouls}`;
        }

        renderEventsTimeline(state.events || []);
        renderSponsorsManager(state.sponsors || []);
        renderShowcaseLogosManager(state.showcaseLogos || []);
        const scSize = Number(state.showcaseLogoSize) || 72;
        if ($('label-showcase-size')) $('label-showcase-size').textContent = `${scSize}px`;
        if ($('range-showcase-size') && document.activeElement !== $('range-showcase-size')) $('range-showcase-size').value = scSize;
        const scInt = Number(state.showcaseLogoIntervalSec) || 4;
        if ($('label-showcase-interval')) $('label-showcase-interval').textContent = `${scInt}s`;
        if ($('range-showcase-interval') && document.activeElement !== $('range-showcase-interval')) $('range-showcase-interval').value = scInt;
        if ($('toggle-clockShowDate')) $('toggle-clockShowDate').checked = state.clockShowDate !== false;
        if ($('toggle-clockHour24')) $('toggle-clockHour24').checked = Boolean(state.clockHour24);
        const ctSz = Number(state.clockTimeSize) || 30;
        const cdSz = Number(state.clockDateSize) || 12;
        if ($('label-clock-time-size')) $('label-clock-time-size').textContent = `${ctSz}px`;
        if ($('range-clock-time-size') && document.activeElement !== $('range-clock-time-size')) $('range-clock-time-size').value = ctSz;
        if ($('label-clock-date-size')) $('label-clock-date-size').textContent = `${cdSz}px`;
        if ($('range-clock-date-size') && document.activeElement !== $('range-clock-date-size')) $('range-clock-date-size').value = cdSz;
        if ($('select-clock-time-font')) $('select-clock-time-font').value = state.clockTimeFont || 'ui-monospace, SFMono-Regular, Menlo, monospace';
        if ($('select-clock-date-font')) $('select-clock-date-font').value = state.clockDateFont || "'Inter', sans-serif";
        const addSz = Number(state.additionalTextSize) || 13;
        if ($('label-additional-text-size')) $('label-additional-text-size').textContent = `${addSz}px`;
        if ($('range-additional-text-size') && document.activeElement !== $('range-additional-text-size')) $('range-additional-text-size').value = addSz;
        const tkSpd = Number(state.tickerSpeedSec) || 16;
        if ($('label-ticker-speed')) $('label-ticker-speed').textContent = `${tkSpd}s`;
        if ($('range-ticker-speed') && document.activeElement !== $('range-ticker-speed')) $('range-ticker-speed').value = tkSpd;
        if ($('color-ticker-bg') && document.activeElement !== $('color-ticker-bg')) $('color-ticker-bg').value = state.tickerBgColor || '#0b0e14';
        if ($('color-ticker-text') && document.activeElement !== $('color-ticker-text')) $('color-ticker-text').value = state.tickerTextColor || '#ffffff';
        if ($('ticker-bulletin-input') && !$('ticker-bulletin-input').value) $('ticker-bulletin-input').value = state.eventMessage || '';
        if ($('select-showcase-tx')) $('select-showcase-tx').value = state.showcaseLogoTransition || 'fade-zoom';
        if ($('sponsorTitle-input') && document.activeElement !== $('sponsorTitle-input')) {
            $('sponsorTitle-input').value = state.sponsorTitle ?? 'THANK YOU TO OUR SPONSORS';
        }
        const activeGfx = state.activeGraphic;
        const activeGfxType = activeGfx ? activeGfx.type : null;
        const isGoalActive = ['goal', 'penalty', 'owngoal'].includes(activeGfxType);
        if ($('btn-gfx-goal-home')) $('btn-gfx-goal-home').classList.toggle('ring-2', isGoalActive && activeGfx.team === 'home');
        if ($('btn-gfx-goal-away')) $('btn-gfx-goal-away').classList.toggle('ring-2', isGoalActive && activeGfx.team === 'away');
        ['yellow_card', 'red_card', 'sub', 'var'].forEach(t => {
            const btn = $(`btn-gfx-${t}`);
            if (btn) btn.classList.toggle('ring-2', activeGfxType === t);
        });

        if (root.ControlScenes) root.ControlScenes.render();
        if (root.ControlPlayers) root.ControlPlayers.render();
        if (root.ControlThemes) root.ControlThemes.render();

        if ($('preview-layout-name') && scene) {
            $('preview-layout-name').textContent = `${scene.label} (${scene.visible !== false ? 'ON AIR' : 'OFF AIR'})`;
        }
        if (previewRenderer) {
            const compositeRenderState = stateManager.resolveRenderState(null);
            previewRenderer.render(compositeRenderState, stateManager.timer.format());
        }
        updateTimerUI(stateManager.timer.format());
    }

    // --- Exposed Global Action Handlers ---
    root.toggleTimer = () => { stateManager.timer.toggle(); stateManager.update({ timer: stateManager.timer.toJSON() }); };
    root.resetMatchClock = () => { stateManager.timer.reset(0); stateManager.update({ timer: stateManager.timer.toJSON() }); };
    root.setMatchPeriod = (p) => { stateManager.timer.setPeriod(p, true); stateManager.update({ timer: stateManager.timer.toJSON() }); };
    root.setStoppageTime = (m) => { stateManager.timer.setStoppage(m); stateManager.update({ timer: stateManager.timer.toJSON() }); };
    root.applyCustomTime = () => {
        const m = parseInt($('timer-minutes').value, 10) || 0;
        const s = parseInt($('timer-seconds').value, 10) || 0;
        stateManager.timer.setTime(m, s);
        stateManager.update({ timer: stateManager.timer.toJSON() });
    };
    root.adjustTimeSeconds = (d) => { stateManager.timer.adjust(d); stateManager.update({ timer: stateManager.timer.toJSON() }); };

    root.handleScoreChange = (team, delta) => stateManager.adjustScore(team, delta);
    root.undoLastAction = () => root.showToast(stateManager.undo() ? 'Undid last action' : 'Nothing to undo');
    root.handleTextUpdate = (key, value) => stateManager.update({ [key]: value }, false);
    root.handleColorChange = (type, value) => stateManager.update({ [COLOR_KEY_MAP[type] || type]: value });
    root.handleBoolUpdate = (key, checked) => stateManager.update({ [key]: Boolean(checked) });
    root.handleFootballSizeChange = (val) => {
        const size = Number(val) || 44;
        if ($('label-football-size')) $('label-football-size').textContent = `${size}px`;
        stateManager.update({ centerFootballSize: size }, false);
    };
    root.handleFootballOutsideChange = (val) => {
        const out = Math.max(0, Math.min(100, Number(val) || 0));
        if ($('label-football-outside')) $('label-football-outside').textContent = `${out}% / ${100 - out}%`;
        stateManager.update({ centerFootballOutsidePct: out }, false);
    };
    root.handleTimerSizeChange = (val) => {
        const size = Number(val) || 30;
        if ($('label-timer-size')) $('label-timer-size').textContent = `${size}px`;
        stateManager.update({ timerFontSize: size }, false);
    };
    root.handleSlantToggle = (angled) => stateManager.update({ slantAngle: angled ? 18 : 0 });
    root.handleScaleChange = (value) => {
        const s = parseFloat(value);
        const activeId = stateManager.state.activeSceneId || 'scorebug';
        const sc = stateManager.getScene(activeId);
        if (sc) sc.scale = s;
        stateManager.update({ overlayScale: s }, false);
    };
    root.handleOpacityChange = (value) => {
        const op = parseFloat(value);
        const activeId = stateManager.state.activeSceneId || 'scorebug';
        const sc = stateManager.getScene(activeId);
        if (sc) sc.overrides = { ...(sc.overrides || {}), bgOpacity: op };
        stateManager.update({ bgOpacity: op }, false);
    };
    root.handleChromaChange = (val) => stateManager.update({ chromaKey: val });
    root.updateGraphicPos = (prop, value) => {
        const num = Number(value) || 0;
        if (prop === 'graphicX') {
            if ($('label-graphic-x')) $('label-graphic-x').textContent = `${num}px`;
            if ($('range-graphic-x') && document.activeElement !== $('range-graphic-x')) $('range-graphic-x').value = num;
            if ($('num-graphic-x') && document.activeElement !== $('num-graphic-x')) $('num-graphic-x').value = num;
        } else if (prop === 'graphicY') {
            if ($('label-graphic-y')) $('label-graphic-y').textContent = `${num}px`;
            if ($('range-graphic-y') && document.activeElement !== $('range-graphic-y')) $('range-graphic-y').value = num;
            if ($('num-graphic-y') && document.activeElement !== $('num-graphic-y')) $('num-graphic-y').value = num;
        } else if (prop === 'graphicScale') {
            if ($('label-graphic-scale')) $('label-graphic-scale').textContent = `${Math.round(num * 100)}%`;
        }
        stateManager.update({ [prop]: num }, false);
    };
    root.resetGraphicPos = () => stateManager.update({ graphicX: 0, graphicY: 0, graphicScale: 1.0 }, false);

    root.handleLogoSelect = (side, value) => {
        const key = side === 'home' ? 'homeLogo' : 'awayLogo';
        if (value === 'custom') {
            const url = prompt(`Paste image URL for ${side} team logo/flag:`, '');
            if (url !== null) stateManager.update({ [key]: url.trim() });
            return;
        }
        stateManager.update({ [key]: value });
    };

    root.readLogoDataUrl = (file, cb) => {
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (e) => {
            const rawUrl = e.target.result;
            const img = new Image();
            img.onload = () => {
                const max = 220;
                const scale = Math.min(1, max / Math.max(img.width || max, img.height || max));
                const w = Math.max(1, Math.round((img.width || max) * scale));
                const h = Math.max(1, Math.round((img.height || max) * scale));
                const canvas = document.createElement('canvas');
                canvas.width = w;
                canvas.height = h;
                const ctx = canvas.getContext('2d');
                if (ctx) {
                    ctx.drawImage(img, 0, 0, w, h);
                    cb(canvas.toDataURL('image/png'));
                    return;
                }
                cb(rawUrl);
            };
            img.onerror = () => cb(rawUrl);
            img.src = rawUrl;
        };
        reader.readAsDataURL(file);
    };

    root.handleLogoUpload = (target, event) => {
        const file = event.target.files && event.target.files[0];
        if (!file) return;
        root.readLogoDataUrl(file, (dataUrl) => {
            const key = target === 'home' ? 'homeLogo' : (target === 'away' ? 'awayLogo' : 'centerLogo');
            stateManager.update({ [key]: dataUrl });
            root.showToast(`Uploaded ${target} image`);
        });
        event.target.value = '';
    };

    root.handlePossessionChange = (val) => {
        const home = parseInt(val, 10);
        const stats = stateManager.state.stats;
        stats.home.possession = home;
        stats.away.possession = 100 - home;
        stateManager.update({ stats });
    };

    root.adjustStat = (statName, team, delta) => {
        const stats = stateManager.state.stats;
        stats[team][statName] = Math.max(0, (stats[team][statName] || 0) + delta);
        stateManager.update({ stats });
    };

    root.toggleStatsOverlay = () => {
        const sc = stateManager.toggleSceneVisibility('stats');
        if ($('btn-toggle-stats')) $('btn-toggle-stats').textContent = sc.visible ? 'Stats Scene: ON AIR' : 'Stats Scene: OFF AIR';
    };

    root.copyActiveSceneUrl = () => {
        const activeId = stateManager.state.activeSceneId || 'scorebug';
        root.ControlScenes.copySceneUrl(activeId);
    };

    root.openActiveSceneWindow = () => {
        const activeId = stateManager.state.activeSceneId || 'scorebug';
        root.ControlScenes.openSceneWindow(activeId);
    };

    root.replayPreviewTransition = () => {
        const stage = document.querySelector('#live-mini-preview [data-role="scene-stage"]');
        if (!stage) return;
        const activeId = stateManager.state.activeSceneId || 'scorebug';
        const scene = stateManager.getScene(activeId);
        const tx = (scene && scene.transition) || 'wipe-skew';
        stage.className = `scene-stage tx-${tx} is-off-air`;
        setTimeout(() => {
            stage.className = `scene-stage tx-${tx} is-on-air`;
        }, 120);
    };

    function _dismissIfActive(types, msg) {
        const active = stateManager.state.activeGraphic;
        if (active && types.includes(active.type)) {
            stateManager.clearGraphic();
            root.showToast(msg);
            return true;
        }
        return false;
    }

    // --- Event Modals (with Roster Picker) ---
    root.openGoalModal = (team = 'home') => {
        if (_dismissIfActive(['goal', 'penalty', 'owngoal'], 'Dismissed goal banner')) return;
        root.setGoalModalTeam(team);
        $('goal-player-name').value = '';
        $('goal-assist-name').value = '';
        $('goal-modal').classList.remove('hidden');
    };

    root.setGoalModalTeam = (team) => {
        $('modal-goal-team').value = team;
        $('goal-team-btn-home').className = team === 'home'
            ? 'py-2 rounded-lg font-bold text-xs border border-emerald-500 bg-emerald-500/20 text-emerald-400'
            : 'py-2 rounded-lg font-bold text-xs border border-slate-700 bg-slate-800 text-slate-400';
        $('goal-team-btn-away').className = team === 'away'
            ? 'py-2 rounded-lg font-bold text-xs border border-emerald-500 bg-emerald-500/20 text-emerald-400'
            : 'py-2 rounded-lg font-bold text-xs border border-slate-700 bg-slate-800 text-slate-400';
        if (root.ControlPlayers) root.ControlPlayers.populateModalSelects(team, 'goal-player-select');
    };

    root.submitGoalModal = () => {
        const team = $('modal-goal-team').value;
        const playerId = $('goal-player-select')?.value || '';
        const manualName = $('goal-player-name').value.trim();
        stateManager.addEvent({
            type: $('goal-type-select').value,
            team,
            playerId: playerId || undefined,
            player: manualName || (playerId ? '' : 'Player'),
            assist: $('goal-assist-name').value.trim(),
            minute: Math.floor(stateManager.timer.getCurrentSeconds() / 60)
        });
        root.closeModal('goal-modal');
        root.showToast('Goal recorded & broadcast triggered!');
    };

    root.openCardModal = (cardType) => {
        const targetType = cardType === 'red' ? 'red_card' : 'yellow_card';
        if (_dismissIfActive([targetType], 'Dismissed card banner')) return;
        $('modal-card-type').value = targetType;
        $('card-modal-title').innerHTML = cardType === 'red' ? '<span>🟥</span><span>LOG RED CARD</span>' : '<span>🟨</span><span>LOG YELLOW CARD</span>';
        $('card-modal-title').className = cardType === 'red' ? 'text-xl font-black text-rose-500 mb-4 flex items-center gap-2' : 'text-xl font-black text-amber-400 mb-4 flex items-center gap-2';
        $('card-player-name').value = '';
        $('card-reason').value = '';
        if (root.ControlPlayers) root.ControlPlayers.populateModalSelects($('card-team-select').value, 'card-player-select');
        $('card-modal').classList.remove('hidden');
    };

    root.refreshCardPlayerSelect = () => {
        if (root.ControlPlayers) root.ControlPlayers.populateModalSelects($('card-team-select').value, 'card-player-select');
    };

    root.submitCardModal = () => {
        const team = $('card-team-select').value;
        const playerId = $('card-player-select')?.value || '';
        const manualName = $('card-player-name').value.trim();
        stateManager.addEvent({
            type: $('modal-card-type').value,
            team,
            playerId: playerId || undefined,
            player: manualName || (playerId ? '' : 'Player'),
            description: $('card-reason').value.trim(),
            minute: Math.floor(stateManager.timer.getCurrentSeconds() / 60)
        });
        root.closeModal('card-modal');
        root.showToast('Card recorded & broadcast triggered!');
    };

    root.openSubstitutionModal = () => {
        if (_dismissIfActive(['sub'], 'Dismissed substitution banner')) return;
        $('sub-player-in').value = '';
        $('sub-player-out').value = '';
        root.refreshSubPlayerSelects();
        $('sub-modal').classList.remove('hidden');
    };

    root.refreshSubPlayerSelects = () => {
        if (root.ControlPlayers) {
            const team = $('sub-team-select').value;
            root.ControlPlayers.populateModalSelects(team, 'sub-in-select');
            root.ControlPlayers.populateModalSelects(team, 'sub-out-select');
        }
    };

    root.submitSubModal = () => {
        const team = $('sub-team-select').value;
        stateManager.addEvent({
            type: 'sub',
            team,
            playerInId: $('sub-in-select')?.value || undefined,
            playerOutId: $('sub-out-select')?.value || undefined,
            playerIn: $('sub-player-in').value.trim(),
            playerOut: $('sub-player-out').value.trim(),
            minute: Math.floor(stateManager.timer.getCurrentSeconds() / 60)
        });
        root.closeModal('sub-modal');
        root.showToast('Substitution recorded!');
    };

    root.triggerQuickGraphic = (type) => {
        if (type === 'var') {
            if (_dismissIfActive(['var'], 'Dismissed VAR banner')) return;
            stateManager.triggerGraphic({
                type: 'var',
                title: 'VAR CHECK',
                detail: 'Decision Under Official Review'
            });
            root.showToast('Triggered VAR Graphic on OBS');
        }
    };

    function renderSponsorsManager(sponsors) {
        const listEl = $('sponsors-manager-list');
        if (!listEl) return;
        if (listEl.contains(document.activeElement) && document.activeElement.tagName === 'INPUT' && document.activeElement.type !== 'file') return;
        if (!sponsors || sponsors.length === 0) {
            listEl.innerHTML = '<div class="text-xs text-slate-500 text-center py-2">Upload multiple sponsor logos or add one above.</div>';
            return;
        }
        listEl.innerHTML = sponsors.map(sp => `
            <div class="bg-slate-800/70 p-2.5 rounded-lg border border-slate-700/70 text-xs space-y-2">
                <div class="flex flex-wrap items-center gap-2">
                    ${sp.logo ? `<img src="${sp.logo}" class="w-9 h-9 rounded bg-white object-contain p-0.5 flex-shrink-0" />` : `<span class="w-9 h-9 rounded bg-amber-500/20 text-amber-400 flex items-center justify-center font-black flex-shrink-0">${(sp.name || 'SP').slice(0, 2).toUpperCase()}</span>`}
                    <input type="text" value="${(sp.name || '').replace(/"/g, '&quot;')}" oninput="updateSponsorField('${sp.id}', 'name', this.value)" placeholder="Sponsor Name" class="w-32 sm:w-40 p-1.5 rounded bg-slate-900 border border-slate-700 text-white font-bold">
                    <input type="text" value="${(sp.role || '').replace(/"/g, '&quot;')}" oninput="updateSponsorField('${sp.id}', 'role', this.value)" placeholder="Thank you message..." class="flex-1 min-w-[140px] p-1.5 rounded bg-slate-900 border border-slate-700 text-emerald-300">
                    <button type="button" onclick="removeSponsor('${sp.id}')" class="text-slate-400 hover:text-rose-400 px-1.5 font-bold" title="Remove Sponsor">✕</button>
                </div>
                <div class="flex flex-wrap items-center gap-2">
                    <input type="text" value="${(sp.logo || '').replace(/"/g, '&quot;')}" oninput="updateSponsorField('${sp.id}', 'logo', this.value)" placeholder="Logo URL / Base64" class="flex-1 min-w-[160px] p-1 rounded bg-slate-950 border border-slate-700 text-[11px] font-mono text-slate-300">
                    <label class="cursor-pointer px-2.5 py-1 rounded bg-slate-700 hover:bg-slate-600 text-white font-bold text-[11px] whitespace-nowrap">
                        Change Logo
                        <input type="file" accept="image/*" class="hidden" onchange="replaceSponsorLogo('${sp.id}', event)">
                    </label>
                    ${sp.logo ? `<button type="button" onclick="updateSponsorField('${sp.id}', 'logo', '')" class="px-2 py-1 rounded bg-slate-900 hover:bg-rose-900/40 text-rose-400 border border-slate-700 text-[11px] font-bold">Clear Logo</button>` : ''}
                </div>
            </div>
        `).join('');
    }

    root.handleMultiSponsorUpload = (event) => {
        const files = Array.from(event.target.files || []);
        if (files.length === 0) return;
        let remaining = files.length;
        const added = [];
        files.forEach((file) => {
            const cleanName = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || 'Sponsor';
            root.readLogoDataUrl(file, (dataUrl) => {
                added.push({
                    id: 'sp_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
                    name: cleanName,
                    role: 'Thank you for your support!',
                    logo: dataUrl
                });
                remaining--;
                if (remaining === 0) {
                    stateManager.update({ sponsors: [...(stateManager.state.sponsors || []), ...added] });
                    root.showToast(`Added ${added.length} sponsor logo(s)`);
                }
            });
        });
        event.target.value = '';
    };

    root.replaceSponsorLogo = (id, event) => {
        const file = event.target.files && event.target.files[0];
        if (!file) return;
        root.readLogoDataUrl(file, (dataUrl) => root.updateSponsorField(id, 'logo', dataUrl));
        event.target.value = '';
    };

    root.updateSponsorField = (id, field, value) => {
        const list = (stateManager.state.sponsors || []).map(sp => sp.id === id ? { ...sp, [field]: value } : sp);
        stateManager.update({ sponsors: list }, false);
    };

    root.addSponsorItem = () => {
        const name = ($('sponsor-name-input')?.value || '').trim();
        if (!name) { root.showToast('Enter sponsor name or upload logos'); return; }
        const role = ($('sponsor-role-input')?.value || '').trim() || 'Thank you for your support!';
        const logo = ($('sponsor-logo-input')?.value || '').trim();
        const list = [...(stateManager.state.sponsors || []), {
            id: 'sp_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
            name,
            role,
            logo
        }];
        stateManager.update({ sponsors: list });
        if ($('sponsor-name-input')) $('sponsor-name-input').value = '';
        if ($('sponsor-role-input')) $('sponsor-role-input').value = '';
        if ($('sponsor-logo-input')) $('sponsor-logo-input').value = '';
        root.showToast(`Added sponsor "${name}"`);
    };

    root.removeSponsor = (id) => {
        const list = (stateManager.state.sponsors || []).filter(sp => sp.id !== id);
        stateManager.update({ sponsors: list });
    };

    function renderShowcaseLogosManager(logos) {
        const listEl = $('showcase-logos-manager-list');
        if (!listEl) return;
        if (listEl.contains(document.activeElement) && document.activeElement.tagName === 'INPUT' && document.activeElement.type !== 'file') return;
        if (!logos || logos.length === 0) {
            listEl.innerHTML = '<div class="col-span-full text-xs text-slate-500 text-center py-2">No logos added yet. Upload 1 or multiple logos above.</div>';
            return;
        }
        listEl.innerHTML = logos.map(item => {
            const zoom = item.zoom !== undefined ? Number(item.zoom) : 1;
            const cx = Number(item.cropX) || 0;
            const cy = Number(item.cropY) || 0;
            const fit = item.fit || 'contain';
            const bg = item.bg || '#ffffff';
            const radius = item.radius !== undefined ? Number(item.radius) : 8;
            const frameStyle = `background:${bg === 'transparent' ? 'transparent' : bg}; border-radius:${radius}px; padding:${fit === 'cover' ? '0px' : '4px'};`;
            const imgStyle = `object-fit:${fit}; transform:translate(${cx}%, ${cy}%) scale(${zoom});`;
            return `
                <div class="bg-slate-800/70 p-3 rounded-xl border border-slate-700/70 space-y-2.5 text-xs">
                    <div class="flex items-center gap-2.5">
                        <div id="sc-frame-${item.id}" class="w-16 h-12 overflow-hidden flex items-center justify-center border border-slate-600 flex-shrink-0" style="${frameStyle}">
                            <img id="sc-img-${item.id}" src="${item.src}" alt="${item.label || ''}" class="w-full h-full" style="${imgStyle}" />
                        </div>
                        <input type="text" value="${(item.label || '').replace(/"/g, '&quot;')}" oninput="updateShowcaseLogo('${item.id}', 'label', this.value)" placeholder="Logo Label" class="flex-1 min-w-0 p-1.5 rounded bg-slate-900 border border-slate-700 text-white font-bold">
                        <button type="button" onclick="resetShowcaseLogoCrop('${item.id}')" class="px-2 py-1 rounded bg-slate-900 text-cyan-400 border border-slate-700 text-[10px] font-bold" title="Reset Crop & Zoom">Reset</button>
                        <button type="button" onclick="removeShowcaseLogo('${item.id}')" class="px-2 py-1 rounded bg-slate-900 text-rose-400 border border-slate-700 text-[10px] font-black" title="Remove">✕</button>
                    </div>
                    <div class="grid grid-cols-3 gap-2 text-[10px]">
                        <div>
                            <div class="flex justify-between text-slate-300"><span>Zoom</span><span id="sc-lbl-zoom-${item.id}" class="font-mono text-amber-400">${Math.round(zoom * 100)}%</span></div>
                            <input type="range" min="0.5" max="2.5" step="0.05" value="${zoom}" oninput="updateShowcaseLogo('${item.id}', 'zoom', this.value)" class="w-full h-1 bg-slate-900 rounded cursor-pointer">
                        </div>
                        <div>
                            <div class="flex justify-between text-slate-300"><span>Crop X</span><span id="sc-lbl-cx-${item.id}" class="font-mono text-cyan-400">${cx}%</span></div>
                            <input type="range" min="-50" max="50" step="2" value="${cx}" oninput="updateShowcaseLogo('${item.id}', 'cropX', this.value)" class="w-full h-1 bg-slate-900 rounded cursor-pointer">
                        </div>
                        <div>
                            <div class="flex justify-between text-slate-300"><span>Crop Y</span><span id="sc-lbl-cy-${item.id}" class="font-mono text-emerald-400">${cy}%</span></div>
                            <input type="range" min="-50" max="50" step="2" value="${cy}" oninput="updateShowcaseLogo('${item.id}', 'cropY', this.value)" class="w-full h-1 bg-slate-900 rounded cursor-pointer">
                        </div>
                    </div>
                    <div class="grid grid-cols-3 gap-1.5 text-[11px]">
                        <select onchange="updateShowcaseLogo('${item.id}', 'fit', this.value)" class="bg-slate-900 border border-slate-700 rounded p-1 text-white" title="Framing Mode">
                            <option value="contain" ${fit === 'contain' ? 'selected' : ''}>Fit: Full Logo</option>
                            <option value="cover" ${fit === 'cover' ? 'selected' : ''}>Fit: Fill / Crop</option>
                        </select>
                        <select onchange="updateShowcaseLogo('${item.id}', 'radius', this.value)" class="bg-slate-900 border border-slate-700 rounded p-1 text-white" title="Frame Shape">
                            <option value="8" ${radius === 8 ? 'selected' : ''}>Frame: Rounded</option>
                            <option value="0" ${radius === 0 ? 'selected' : ''}>Frame: Square</option>
                            <option value="999" ${radius === 999 ? 'selected' : ''}>Frame: Circle</option>
                        </select>
                        <select onchange="updateShowcaseLogo('${item.id}', 'bg', this.value)" class="bg-slate-900 border border-slate-700 rounded p-1 text-white" title="Frame Background">
                            <option value="#ffffff" ${bg === '#ffffff' ? 'selected' : ''}>Bg: White</option>
                            <option value="#0f172a" ${bg === '#0f172a' ? 'selected' : ''}>Bg: Dark</option>
                            <option value="transparent" ${bg === 'transparent' ? 'selected' : ''}>Bg: Transparent</option>
                        </select>
                    </div>
                </div>
            `;
        }).join('');
    }

    root.updateShowcaseLogo = (id, field, value) => {
        const isNum = field === 'zoom' || field === 'cropX' || field === 'cropY' || field === 'radius';
        const val = isNum ? Number(value) : value;
        const list = (stateManager.state.showcaseLogos || []).map(item => item.id === id ? { ...item, [field]: val } : item);
        const updated = list.find(i => i.id === id);
        if (updated) {
            const img = $(`sc-img-${id}`);
            if (img) {
                img.style.objectFit = updated.fit || 'contain';
                img.style.transform = `translate(${Number(updated.cropX) || 0}%, ${Number(updated.cropY) || 0}%) scale(${updated.zoom !== undefined ? Number(updated.zoom) : 1})`;
            }
            if ($(`sc-lbl-zoom-${id}`)) $(`sc-lbl-zoom-${id}`).textContent = `${Math.round((updated.zoom !== undefined ? Number(updated.zoom) : 1) * 100)}%`;
            if ($(`sc-lbl-cx-${id}`)) $(`sc-lbl-cx-${id}`).textContent = `${Number(updated.cropX) || 0}%`;
            if ($(`sc-lbl-cy-${id}`)) $(`sc-lbl-cy-${id}`).textContent = `${Number(updated.cropY) || 0}%`;
        }
        stateManager.update({ showcaseLogos: list }, !isNum);
    };

    root.resetShowcaseLogoCrop = (id) => {
        const list = (stateManager.state.showcaseLogos || []).map(item => item.id === id
            ? { ...item, zoom: 1, cropX: 0, cropY: 0, fit: 'contain', radius: 8, bg: '#ffffff' }
            : item);
        stateManager.update({ showcaseLogos: list });
    };

    root.handleShowcaseSizeChange = (val) => {
        const size = Number(val) || 72;
        if ($('label-showcase-size')) $('label-showcase-size').textContent = `${size}px`;
        stateManager.update({ showcaseLogoSize: size }, false);
    };

    root.handleShowcaseIntervalChange = (val) => {
        const sec = Math.max(1, Number(val) || 4);
        if ($('label-showcase-interval')) $('label-showcase-interval').textContent = `${sec}s`;
        stateManager.update({ showcaseLogoIntervalSec: sec }, false);
    };

    root.handleShowcaseTransitionChange = (tx) => {
        stateManager.update({ showcaseLogoTransition: tx });
    };

    root.handleClockStyleChange = (prop, val) => {
        const isNum = prop === 'clockTimeSize' || prop === 'clockDateSize';
        const nextVal = isNum ? (Number(val) || (prop === 'clockTimeSize' ? 30 : 12)) : val;
        if (prop === 'clockTimeSize' && $('label-clock-time-size')) $('label-clock-time-size').textContent = `${nextVal}px`;
        if (prop === 'clockDateSize' && $('label-clock-date-size')) $('label-clock-date-size').textContent = `${nextVal}px`;
        stateManager.update({ [prop]: nextVal }, !isNum);
    };

    root.handleAdditionalTextSizeChange = (val) => {
        const size = Number(val) || 13;
        if ($('label-additional-text-size')) $('label-additional-text-size').textContent = `${size}px`;
        stateManager.update({ additionalTextSize: size }, false);
    };

    root.handleTickerStyleChange = (prop, val) => {
        const isNum = prop === 'tickerSpeedSec';
        const nextVal = isNum ? (Math.max(4, Number(val) || 16)) : val;
        if (isNum && $('label-ticker-speed')) $('label-ticker-speed').textContent = `${nextVal}s`;
        stateManager.update({ [prop]: nextVal }, false);
    };

    root.saveLiveBulletin = () => {
        const text = ($('ticker-bulletin-input')?.value || '').trim();
        if (!text) { root.showToast('Enter bulletin text first'); return; }
        const singleLine = text.split(/\r?\n/).map(s => s.trim()).filter(Boolean).join('   •   ');
        stateManager.update({ eventMessage: singleLine, bottomText: singleLine });
        root.showToast('Updated live news bulletin!');
    };

    root.handleShowcaseLogosUpload = (event) => {
        const files = Array.from(event.target.files || []);
        if (files.length === 0) return;
        let remaining = files.length;
        const added = [];
        files.forEach(file => {
            const label = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || 'Logo';
            root.readLogoDataUrl(file, (src) => {
                added.push({ id: 'lg_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6), label, src });
                remaining--;
                if (remaining === 0) {
                    stateManager.update({ showcaseLogos: [...(stateManager.state.showcaseLogos || []), ...added] });
                    root.showToast(`Added ${added.length} logo(s) to Logo Showcase`);
                }
            });
        });
        event.target.value = '';
    };

    root.addShowcaseLogoUrl = () => {
        const src = ($('showcase-url-input')?.value || '').trim();
        if (!src) return;
        const list = [...(stateManager.state.showcaseLogos || []), {
            id: 'lg_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
            label: src.split('/').pop().replace(/\.[^.]+$/, '') || 'Logo',
            src
        }];
        stateManager.update({ showcaseLogos: list });
        if ($('showcase-url-input')) $('showcase-url-input').value = '';
    };

    root.removeShowcaseLogo = (id) => {
        const list = (stateManager.state.showcaseLogos || []).filter(item => item.id !== id);
        stateManager.update({ showcaseLogos: list });
    };

    root.clearActiveGraphic = () => { stateManager.clearGraphic(); root.showToast('Cleared active graphic'); };
    root.removeEvent = (id) => stateManager.removeEvent(id);
    root.closeModal = (id) => $(id).classList.add('hidden');

    root.confirmResetMatch = () => {
        if (confirm('Reset all scores, events, and timer for this match?')) {
            stateManager.resetMatch();
            root.showToast('Match reset to 0-0');
        }
    };

    root.saveResultToTournament = () => {
        if (typeof root.TournamentManager !== 'function') return;
        const tm = new root.TournamentManager();
        const st = stateManager.getState();
        const updated = tm.recordMatchResult(st.id, st.homeScore, st.awayScore, 'completed');
        if (updated) {
            root.showToast(`Saved ${st.homeScore}-${st.awayScore} to tournament standings!`);
        } else {
            root.showToast('Current match is standalone (load a fixture from Admin to link)');
        }
    };

    // Keyboard shortcuts
    window.addEventListener('keydown', (e) => {
        if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
        if (e.code === 'Space') { e.preventDefault(); root.toggleTimer(); }
        else if (e.key === 'h' || e.key === 'H') root.handleScoreChange('home', e.shiftKey ? -1 : 1);
        else if (e.key === 'a' || e.key === 'A') root.handleScoreChange('away', e.shiftKey ? -1 : 1);
        else if (e.key === 'g' || e.key === 'G') root.openGoalModal('home');
        else if ((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z')) { e.preventDefault(); root.undoLastAction(); }
    });

    window.onload = function () {
        try {
            if (localStorage.getItem('CONTROL_UI_THEME') === 'light') {
                document.body.classList.add('ui-light');
                if ($('btn-ui-theme-toggle')) $('btn-ui-theme-toggle').textContent = '🌙 Dark Theme';
            }
        } catch (e) {}
        stateManager.loadFromStorage();
        previewRenderer = new root.OverlayRenderer('live-mini-preview', { isPreview: true });

        stateManager.timer.onTick = (fmt) => updateTimerUI(fmt);
        stateManager.subscribe((st) => refreshUI(st));

        syncClient.onStatusChange((status) => {
            const pill = $('sync-pill');
            const label = $('sync-status-text');
            if (!pill || !label) return;
            if (status === 'connected') {
                pill.className = 'flex items-center space-x-2 px-3 py-1.5 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30';
                label.textContent = 'Server Connected (WS)';
            } else if (status === 'local') {
                pill.className = 'flex items-center space-x-2 px-3 py-1.5 rounded-full text-xs font-bold bg-blue-500/10 text-blue-400 border border-blue-500/30';
                label.textContent = 'Local Broadcast (Offline)';
            } else {
                pill.className = 'flex items-center space-x-2 px-3 py-1.5 rounded-full text-xs font-bold bg-amber-500/10 text-amber-400 border border-amber-500/30';
                label.textContent = 'Reconnecting...';
            }
        });

        refreshUI(stateManager.getState());
        updateTimerUI(stateManager.timer.format());
    };
}(window));
