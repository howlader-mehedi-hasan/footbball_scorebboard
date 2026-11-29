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

        if ($('homeDesc-input')) $('homeDesc-input').value = state.homeDesc || '';
        if ($('awayDesc-input')) $('awayDesc-input').value = state.awayDesc || '';
        if ($('eventMessage-input')) $('eventMessage-input').value = state.eventMessage || '';
        if ($('bottomText-input')) $('bottomText-input').value = state.bottomText || '';
        if ($('tournamentName-input')) $('tournamentName-input').value = state.tournamentName || '';

        if ($('centerBrandLeft-input')) $('centerBrandLeft-input').value = state.centerBrandLeft ?? 'LIVE';
        if ($('centerBrandRight-input')) $('centerBrandRight-input').value = state.centerBrandRight ?? 'PRO';
        if ($('centerTitle-input')) $('centerTitle-input').value = state.centerTitle ?? 'CHAMPIONSHIP';
        if ($('centerSubtitle-input')) $('centerSubtitle-input').value = state.centerSubtitle ?? '';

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

        if (root.ControlScenes) root.ControlScenes.render();
        if (root.ControlPlayers) root.ControlPlayers.render();
        if (root.ControlThemes) root.ControlThemes.render();

        if ($('preview-layout-name') && scene) {
            $('preview-layout-name').textContent = `${scene.label} (${scene.visible !== false ? 'ON AIR' : 'OFF AIR'})`;
        }
        if (previewRenderer) {
            previewRenderer.render(renderState, stateManager.timer.format());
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

    root.handleLogoSelect = (side, value) => {
        const key = side === 'home' ? 'homeLogo' : 'awayLogo';
        if (value === 'custom') {
            const url = prompt(`Paste image URL for ${side} team logo/flag:`, '');
            if (url !== null) stateManager.update({ [key]: url.trim() });
            return;
        }
        stateManager.update({ [key]: value });
    };

    root.handleLogoUpload = (target, event) => {
        const file = event.target.files && event.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (e) => {
            const key = target === 'home' ? 'homeLogo' : (target === 'away' ? 'awayLogo' : 'centerLogo');
            stateManager.update({ [key]: e.target.result });
            root.showToast(`Uploaded ${target} image`);
        };
        reader.readAsDataURL(file);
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

    // --- Event Modals (with Roster Picker) ---
    root.openGoalModal = (team = 'home') => {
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
        $('modal-card-type').value = cardType === 'red' ? 'red_card' : 'yellow_card';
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
            stateManager.triggerGraphic({
                type: 'var',
                title: 'VAR CHECK',
                detail: 'Decision Under Official Review',
                durationMs: 6000
            });
            root.showToast('Triggered VAR Graphic on OBS');
        }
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
        stateManager.loadFromStorage();
        previewRenderer = new root.OverlayRenderer('live-mini-preview');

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
