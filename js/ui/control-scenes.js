/**
 * Single-URL Multi-Overlay Deck, Positioning Center & Choosable Animations
 */
(function (root) {
    'use strict';

    const TEMPLATES = [
        { id: 'score_bug', label: 'Championship Broadcast Bar (TV Wings)' },
        { id: 'compact_bug', label: 'Compact Corner Pill' },
        { id: 'lower_third', label: 'Lower Third Broadcast Strip' },
        { id: 'lineup_split', label: 'Starting XI & Squad Lineup' },
        { id: 'squad_home', label: 'Home Team Player Chart' },
        { id: 'squad_away', label: 'Away Team Player Chart' },
        { id: 'stats_card', label: 'Match Statistics Breakdown' },
        { id: 'full_card', label: 'Full Match Card (Pre/Post Game)' },
        { id: 'ticker', label: 'Live Score & Event Ticker' },
        { id: 'sponsors_card', label: 'Thank You Sponsors Strip' },
        { id: 'logo_showcase', label: 'Logo Showcase (Multi-Logo)' },
        { id: 'clock_widget', label: 'Live Time & Date (With Seconds)' }
    ];

    const TRANSITIONS = [
        { id: 'wipe-skew', label: 'TV Diagonal Wipe' },
        { id: 'slide-down', label: 'Slide Down (From Top)' },
        { id: 'slide-up', label: 'Slide Up (From Bottom)' },
        { id: 'slide-left', label: 'Slide In Left' },
        { id: 'slide-right', label: 'Slide In Right' },
        { id: 'fade-zoom', label: 'Fade & Zoom Pop' },
        { id: 'flip-bar', label: '3D Perspective Flip' },
        { id: 'pop-scale', label: 'Bouncy Pop & Scale' },
        { id: 'clean-cut', label: 'Instant Clean Cut' }
    ];

    const POSITIONS = [
        { id: 'top_center', label: 'Top Center' },
        { id: 'top_left', label: 'Top Left' },
        { id: 'top_right', label: 'Top Right' },
        { id: 'bottom_center', label: 'Bottom Center' },
        { id: 'bottom_left', label: 'Bottom Left' },
        { id: 'bottom_right', label: 'Bottom Right' },
        { id: 'center', label: 'Screen Center' }
    ];

    function buildSingleObsUrl(chroma = '') {
        const url = new URL('scoreboard.html', window.location.href);
        if (chroma && chroma !== 'transparent') {
            url.searchParams.set('chroma', chroma);
        }
        return url.href;
    }

    function buildSceneUrl(sceneId, chroma = '') {
        const url = new URL('scoreboard.html', window.location.href);
        url.searchParams.set('scene', sceneId);
        if (chroma && chroma !== 'transparent') {
            url.searchParams.set('chroma', chroma);
        }
        return url.href;
    }

    function copyTextToClipboard(text, msg) {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(() => {
                if (typeof root.showToast === 'function') root.showToast(msg || 'Copied to clipboard!');
            }).catch(() => fallbackCopy(text, msg));
        } else {
            fallbackCopy(text, msg);
        }
    }

    function fallbackCopy(text, msg) {
        const temp = document.createElement('input');
        temp.value = text;
        document.body.appendChild(temp);
        temp.select();
        document.execCommand('copy');
        document.body.removeChild(temp);
        if (typeof root.showToast === 'function') root.showToast(msg || 'Copied to clipboard!');
    }

    root.ControlScenes = {
        TEMPLATES,
        TRANSITIONS,
        POSITIONS,
        _deckView: 'list',
        buildSingleObsUrl,
        buildSceneUrl,

        setDeckView(mode) {
            this._deckView = mode === 'grid' ? 'grid' : 'list';
            this.render();
        },

        copySingleObsUrl() {
            const chroma = root.stateManager.state.chromaKey || 'transparent';
            const url = buildSingleObsUrl(chroma);
            copyTextToClipboard(url, 'Copied Single Unified OBS URL (1920x1080)!');
        },

        openSingleObsWindow() {
            const chroma = root.stateManager.state.chromaKey || 'transparent';
            window.open(buildSingleObsUrl(chroma), '_blank');
        },

        copySceneUrl(sceneId) {
            const chroma = root.stateManager.state.chromaKey || 'transparent';
            const url = buildSceneUrl(sceneId, chroma);
            copyTextToClipboard(url, `Copied OBS URL for "${sceneId}"`);
        },

        openSceneWindow(sceneId) {
            const chroma = root.stateManager.state.chromaKey || 'transparent';
            window.open(buildSceneUrl(sceneId, chroma), '_blank');
        },

        toggleOnAir(sceneId) {
            const scene = root.stateManager.getScene(sceneId);
            if (!scene) return;
            const nextVisible = !scene.visible;
            root.stateManager.upsertScene(sceneId, { visible: nextVisible });
            if (typeof root.showToast === 'function') {
                root.showToast(`${scene.label}: ${nextVisible ? 'ON AIR (Opening animation)' : 'OFF AIR (Closing animation)'}`);
            }
        },

        updateSceneProp(sceneId, prop, value) {
            const patch = {};
            const isContinuous = (prop === 'x' || prop === 'y' || prop === 'scale');
            patch[prop] = isContinuous ? Number(value) : value;
            root.stateManager.upsertScene(sceneId, patch, !isContinuous);
        },

        resetPosition(sceneId) {
            root.stateManager.upsertScene(sceneId, { x: 0, y: 0, scale: 1.0 });
            if (typeof root.showToast === 'function') root.showToast(`Reset position for "${sceneId}"`);
        },

        testAnimation(sceneId) {
            const scene = root.stateManager.getScene(sceneId);
            if (!scene) return;
            const wasVisible = scene.visible !== false;

            if (wasVisible) {
                // Test closing animation then re-open
                root.stateManager.upsertScene(sceneId, { visible: false });
                setTimeout(() => {
                    root.stateManager.upsertScene(sceneId, { visible: true });
                }, 800);
            } else {
                // Test opening animation then close
                root.stateManager.upsertScene(sceneId, { visible: true });
                setTimeout(() => {
                    root.stateManager.upsertScene(sceneId, { visible: false });
                }, 2400);
            }
            if (typeof root.showToast === 'function') root.showToast(`Testing In/Out transition: ${scene.transition || 'wipe-skew'}`);
        },

        addCustomScene() {
            const nameEl = document.getElementById('new-scene-name');
            const tplEl = document.getElementById('new-scene-template');
            const themeEl = document.getElementById('new-scene-theme');
            const txEl = document.getElementById('new-scene-transition');

            const rawLabel = (nameEl?.value || '').trim();
            if (!rawLabel) {
                if (typeof root.showToast === 'function') root.showToast('Please enter a section name');
                return;
            }
            const id = rawLabel.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || ('scene_' + Date.now());
            root.stateManager.upsertScene(id, {
                label: rawLabel,
                template: tplEl?.value || 'score_bug',
                themeId: themeEl?.value || 'championship_tv',
                transition: txEl?.value || 'wipe-skew',
                position: 'top_center',
                x: 0,
                y: 0,
                scale: 1.0,
                visible: true
            });
            if (nameEl) nameEl.value = '';
            if (typeof root.showToast === 'function') root.showToast(`Created section "${rawLabel}"`);
        },

        deleteScene(sceneId) {
            if (confirm(`Delete overlay section "${sceneId}"?`)) {
                root.stateManager.deleteScene(sceneId);
            }
        },

        render() {
            const container = document.getElementById('scene-deck-grid');
            const quickBar = document.getElementById('quick-scene-switches');
            const singleUrlInput = document.getElementById('single-obs-url-input');
            const themes = root.stateManager.getThemes();
            const scenes = root.stateManager.getScenes();
            const chroma = root.stateManager.state.chromaKey || 'transparent';
            const singleUrl = buildSingleObsUrl(chroma);

            if (singleUrlInput) {
                singleUrlInput.value = singleUrl;
            }

            // Populate New Scene dropdowns once
            const newThemeSelect = document.getElementById('new-scene-theme');
            if (newThemeSelect && newThemeSelect.options.length === 0) {
                newThemeSelect.innerHTML = Object.keys(themes).map(k => `<option value="${k}">${themes[k].name}</option>`).join('');
            }
            const newTplSelect = document.getElementById('new-scene-template');
            if (newTplSelect && newTplSelect.options.length === 0) {
                newTplSelect.innerHTML = TEMPLATES.map(t => `<option value="${t.id}">${t.label}</option>`).join('');
            }
            const newTxSelect = document.getElementById('new-scene-transition');
            if (newTxSelect && newTxSelect.options.length === 0) {
                newTxSelect.innerHTML = TRANSITIONS.map(t => `<option value="${t.id}">${t.label}</option>`).join('');
            }

            // Quick ON-AIR Strip in Match Desk / Preview Header
            if (quickBar) {
                quickBar.innerHTML = Object.values(scenes).map(s => {
                    const isOn = s.visible !== false;
                    return `
                        <button type="button" onclick="ControlScenes.toggleOnAir('${s.id}')" class="tactile-btn flex items-center space-x-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${isOn ? 'bg-red-600/90 text-white border-red-500 shadow-sm shadow-red-500/30' : 'bg-slate-800 text-slate-400 border-slate-700 hover:text-white'}">
                            <span class="w-2 h-2 rounded-full ${isOn ? 'bg-white animate-pulse' : 'bg-slate-500'}"></span>
                            <span class="truncate max-w-[85px]">${s.label}</span>
                            <span class="text-[9px] uppercase font-mono font-black ${isOn ? 'text-red-200' : 'text-slate-400'}">${isOn ? 'ON' : 'OFF'}</span>
                        </button>
                    `;
                }).join('');
            }

            if (!container) return;
            // Never rebuild DOM while dragging a range slider or typing in a number input
            if (container.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') {
                return;
            }

            const isGrid = this._deckView === 'grid';
            container.className = isGrid ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3' : 'space-y-4';

            container.innerHTML = Object.values(scenes).map(s => {
                const isOn = s.visible !== false;
                const currentX = s.x !== undefined ? s.x : 0;
                const currentY = s.y !== undefined ? s.y : 0;
                const currentScale = s.scale !== undefined ? s.scale : 1.0;
                const currentPos = s.position || 'top_center';
                const currentTx = s.transition || 'wipe-skew';
                const currentTheme = s.themeId || 'championship_tv';

                if (isGrid) {
                    return `
                        <div class="bg-slate-950/80 border ${isOn ? 'border-emerald-500/50' : 'border-slate-800'} rounded-xl p-3.5 shadow-lg space-y-2.5 flex flex-col justify-between">
                            <div class="flex items-start justify-between gap-2 pb-2 border-b border-slate-800">
                                <div class="min-w-0">
                                    <h4 class="font-black text-xs text-white truncate">${s.label}</h4>
                                    <span class="text-[10px] font-bold ${isOn ? 'text-emerald-400' : 'text-slate-500'}">${isOn ? '● ON AIR' : '○ OFF AIR'}</span>
                                </div>
                                <div class="flex items-center gap-1 flex-shrink-0">
                                    <button type="button" onclick="ControlScenes.toggleOnAir('${s.id}')" class="tactile-btn px-2 py-1 rounded-lg font-black text-[10px] uppercase ${isOn ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-300 border border-slate-700'}">${isOn ? 'ON' : 'OFF'}</button>
                                    <button type="button" onclick="ControlScenes.testAnimation('${s.id}')" class="px-2 py-1 rounded-lg bg-indigo-600/20 text-indigo-400 border border-indigo-500/30 text-[10px] font-bold" title="Test In/Out">▶</button>
                                    ${s.id !== 'scorebug' ? `<button type="button" onclick="ControlScenes.deleteScene('${s.id}')" class="px-1.5 py-1 rounded-lg bg-slate-800 text-rose-400 text-[10px]">✕</button>` : ''}
                                </div>
                            </div>
                            <div class="grid grid-cols-2 gap-1.5 text-[11px]">
                                <select onchange="ControlScenes.updateSceneProp('${s.id}', 'transition', this.value)" class="w-full bg-slate-900 border border-slate-700 rounded p-1 text-white font-semibold" title="In/Out Animation">
                                    ${TRANSITIONS.map(tx => `<option value="${tx.id}" ${tx.id === currentTx ? 'selected' : ''}>${tx.label}</option>`).join('')}
                                </select>
                                <select onchange="ControlScenes.updateSceneProp('${s.id}', 'position', this.value)" class="w-full bg-slate-900 border border-slate-700 rounded p-1 text-white font-semibold" title="Anchor Position">
                                    ${POSITIONS.map(p => `<option value="${p.id}" ${p.id === currentPos ? 'selected' : ''}>${p.label}</option>`).join('')}
                                </select>
                                <select onchange="ControlScenes.updateSceneProp('${s.id}', 'themeId', this.value)" class="col-span-2 w-full bg-slate-900 border border-slate-700 rounded p-1 text-slate-200" title="Theme Preset">
                                    ${Object.keys(themes).map(k => `<option value="${k}" ${k === currentTheme ? 'selected' : ''}>${themes[k].name}</option>`).join('')}
                                </select>
                            </div>
                            <div class="grid grid-cols-3 gap-1.5 pt-1 border-t border-slate-800/80 text-[10px]">
                                <div>
                                    <div class="flex justify-between text-slate-400"><span>X</span><span id="label-x-${s.id}" class="font-mono text-amber-400">${currentX}</span></div>
                                    <input type="range" min="-500" max="500" step="5" value="${currentX}" oninput="document.getElementById('label-x-${s.id}').textContent = this.value; ControlScenes.updateSceneProp('${s.id}', 'x', this.value)" class="w-full h-1 bg-slate-800 rounded cursor-pointer">
                                </div>
                                <div>
                                    <div class="flex justify-between text-slate-400"><span>Y</span><span id="label-y-${s.id}" class="font-mono text-cyan-400">${currentY}</span></div>
                                    <input type="range" min="-500" max="500" step="5" value="${currentY}" oninput="document.getElementById('label-y-${s.id}').textContent = this.value; ControlScenes.updateSceneProp('${s.id}', 'y', this.value)" class="w-full h-1 bg-slate-800 rounded cursor-pointer">
                                </div>
                                <div>
                                    <div class="flex justify-between text-slate-400"><span>Scale</span><span id="label-scale-${s.id}" class="font-mono text-emerald-400">${Math.round(currentScale * 100)}%</span></div>
                                    <input type="range" min="0.5" max="1.5" step="0.05" value="${currentScale}" oninput="document.getElementById('label-scale-${s.id}').textContent = Math.round(this.value * 100) + '%'; ControlScenes.updateSceneProp('${s.id}', 'scale', this.value)" class="w-full h-1 bg-slate-800 rounded cursor-pointer">
                                </div>
                            </div>
                        </div>
                    `;
                }

                return `
                    <div class="bg-slate-900 border ${isOn ? 'border-emerald-500/50 shadow-emerald-500/10' : 'border-slate-800'} rounded-2xl p-5 shadow-xl space-y-4 transition">
                        <!-- Top Row: Section Title, Status Badge & View ON/OFF Button -->
                        <div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800">
                            <div>
                                <div class="flex items-center space-x-2">
                                    <h4 class="font-black text-base text-white">${s.label}</h4>
                                    <span class="text-[10px] uppercase font-mono px-2 py-0.5 rounded-full font-bold ${isOn ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'bg-slate-800 text-slate-400 border border-slate-700'}">
                                        ${isOn ? '● ON AIR' : '○ OFF AIR'}
                                    </span>
                                </div>
                                <span class="text-xs text-slate-400">Template: <strong>${TEMPLATES.find(t => t.id === s.template)?.label || s.template}</strong></span>
                            </div>

                            <div class="flex items-center space-x-2">
                                <button type="button" onclick="ControlScenes.toggleOnAir('${s.id}')" class="tactile-btn px-4 py-2 rounded-xl font-black text-xs uppercase flex items-center space-x-1.5 ${isOn ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-600/30' : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700'}">
                                    <span>${isOn ? '👁 VIEW: ON' : '✕ VIEW: OFF'}</span>
                                </button>
                                <button type="button" onclick="ControlScenes.testAnimation('${s.id}')" class="tactile-btn px-3 py-2 rounded-xl bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-400 border border-indigo-500/30 text-xs font-bold" title="Test Opening and Closing Animation">
                                    ▶ Test In/Out
                                </button>
                                ${s.id !== 'scorebug' ? `<button type="button" onclick="ControlScenes.deleteScene('${s.id}')" class="px-2.5 py-2 rounded-xl bg-slate-800 hover:bg-rose-900/40 text-rose-400 text-xs font-bold border border-slate-700" title="Delete section">✕</button>` : ''}
                            </div>
                        </div>

                        <!-- Mid Row: Choosable Animation & Anchor Position -->
                        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                            <div>
                                <label class="block text-[11px] text-amber-400 uppercase font-black mb-1.5">🎬 In/Out Animation</label>
                                <select onchange="ControlScenes.updateSceneProp('${s.id}', 'transition', this.value)" class="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-white font-bold focus:border-amber-500">
                                    ${TRANSITIONS.map(tx => `<option value="${tx.id}" ${tx.id === currentTx ? 'selected' : ''}>${tx.label}</option>`).join('')}
                                </select>
                            </div>
                            <div>
                                <label class="block text-[11px] text-cyan-400 uppercase font-black mb-1.5">📍 Anchor Position</label>
                                <select onchange="ControlScenes.updateSceneProp('${s.id}', 'position', this.value)" class="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-white font-bold focus:border-cyan-500">
                                    ${POSITIONS.map(p => `<option value="${p.id}" ${p.id === currentPos ? 'selected' : ''}>${p.label}</option>`).join('')}
                                </select>
                            </div>
                            <div>
                                <label class="block text-[11px] text-slate-400 uppercase font-black mb-1.5">🎨 Theme Preset</label>
                                <select onchange="ControlScenes.updateSceneProp('${s.id}', 'themeId', this.value)" class="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-white font-semibold">
                                    ${Object.keys(themes).map(k => `<option value="${k}" ${k === currentTheme ? 'selected' : ''}>${themes[k].name}</option>`).join('')}
                                </select>
                            </div>
                        </div>

                        <!-- Bottom Section: Separated X, Y Positioning Control Center -->
                        <div class="bg-slate-950/70 border border-slate-800/80 rounded-xl p-3.5 space-y-3">
                            <div class="flex items-center justify-between text-xs font-bold text-slate-300">
                                <span class="uppercase tracking-wider text-[11px] text-slate-400">Positioning Control Center (Fine Tune X, Y & Scale)</span>
                                <button type="button" onclick="ControlScenes.resetPosition('${s.id}')" class="text-xs text-rose-400 hover:text-rose-300 underline font-semibold">Reset Position</button>
                            </div>

                            <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
                                <!-- X Offset -->
                                <div>
                                    <div class="flex justify-between text-[11px] text-slate-300 mb-1">
                                        <span>↔ X Offset (Horizontal)</span>
                                        <span id="label-x-${s.id}" class="font-mono font-bold text-amber-400">${currentX}px</span>
                                    </div>
                                    <div class="flex items-center space-x-2">
                                        <input type="range" min="-500" max="500" step="5" value="${currentX}" oninput="document.getElementById('label-x-${s.id}').textContent = this.value + 'px'; document.getElementById('num-x-${s.id}').value = this.value; ControlScenes.updateSceneProp('${s.id}', 'x', this.value)" class="w-full h-1.5 bg-slate-800 rounded-lg cursor-pointer">
                                        <input type="number" id="num-x-${s.id}" min="-500" max="500" value="${currentX}" oninput="document.getElementById('label-x-${s.id}').textContent = this.value + 'px'; ControlScenes.updateSceneProp('${s.id}', 'x', this.value)" class="w-14 bg-slate-800 border border-slate-700 text-center text-xs font-mono rounded p-1 text-white">
                                    </div>
                                </div>

                                <!-- Y Offset -->
                                <div>
                                    <div class="flex justify-between text-[11px] text-slate-300 mb-1">
                                        <span>↕ Y Offset (Vertical)</span>
                                        <span id="label-y-${s.id}" class="font-mono font-bold text-cyan-400">${currentY}px</span>
                                    </div>
                                    <div class="flex items-center space-x-2">
                                        <input type="range" min="-500" max="500" step="5" value="${currentY}" oninput="document.getElementById('label-y-${s.id}').textContent = this.value + 'px'; document.getElementById('num-y-${s.id}').value = this.value; ControlScenes.updateSceneProp('${s.id}', 'y', this.value)" class="w-full h-1.5 bg-slate-800 rounded-lg cursor-pointer">
                                        <input type="number" id="num-y-${s.id}" min="-500" max="500" value="${currentY}" oninput="document.getElementById('label-y-${s.id}').textContent = this.value + 'px'; ControlScenes.updateSceneProp('${s.id}', 'y', this.value)" class="w-14 bg-slate-800 border border-slate-700 text-center text-xs font-mono rounded p-1 text-white">
                                    </div>
                                </div>

                                <!-- Scale -->
                                <div>
                                    <div class="flex justify-between text-[11px] text-slate-300 mb-1">
                                        <span>🔍 Overlay Scale</span>
                                        <span id="label-scale-${s.id}" class="font-mono font-bold text-emerald-400">${Math.round(currentScale * 100)}%</span>
                                    </div>
                                    <div class="flex items-center space-x-2">
                                        <input type="range" min="0.5" max="1.5" step="0.05" value="${currentScale}" oninput="document.getElementById('label-scale-${s.id}').textContent = Math.round(this.value * 100) + '%'; ControlScenes.updateSceneProp('${s.id}', 'scale', this.value)" class="w-full h-1.5 bg-slate-800 rounded-lg cursor-pointer">
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                `;
            }).join('');
        }
    };
}(window));
