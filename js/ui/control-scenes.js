/**
 * OBS Multi-Scene Deck & Per-Scene URL Generator
 */
(function (root) {
    'use strict';

    const TEMPLATES = [
        { id: 'score_bug', label: 'Championship Broadcast Bar (TV Wings)' },
        { id: 'compact_bug', label: 'Compact Corner Pill' },
        { id: 'lower_third', label: 'Lower Third Broadcast Strip' },
        { id: 'lineup_split', label: 'Both Teams Lineup Split' },
        { id: 'squad_home', label: 'Home Team Player Chart' },
        { id: 'squad_away', label: 'Away Team Player Chart' },
        { id: 'stats_card', label: 'Match Statistics Breakdown' },
        { id: 'full_card', label: 'Full Match Card (Pre/Post Game)' },
        { id: 'ticker', label: 'Live Score & Event Ticker' },
        { id: 'classic', label: 'Classic Centered 4-Row Box' }
    ];

    const TRANSITIONS = [
        { id: 'wipe-skew', label: 'TV Diagonal Wipe' },
        { id: 'slide-up', label: 'Slide Up' },
        { id: 'slide-down', label: 'Slide Down' },
        { id: 'fade-zoom', label: 'Fade & Zoom' },
        { id: 'clean-cut', label: 'Instant Cut' }
    ];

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
        buildSceneUrl,
        copySceneUrl(sceneId) {
            const chroma = root.stateManager.state.chromaKey || 'transparent';
            const url = buildSceneUrl(sceneId, chroma);
            copyTextToClipboard(url, `Copied OBS URL for "${sceneId}"`);
        },
        openSceneWindow(sceneId) {
            const chroma = root.stateManager.state.chromaKey || 'transparent';
            window.open(buildSceneUrl(sceneId, chroma), '_blank');
        },
        selectPreviewScene(sceneId) {
            root.stateManager.update({ activeSceneId: sceneId }, false);
            if (typeof root.showToast === 'function') root.showToast(`Previewing scene: ${sceneId}`);
        },
        toggleOnAir(sceneId) {
            root.stateManager.toggleSceneVisibility(sceneId);
        },
        updateSceneProp(sceneId, prop, value) {
            root.stateManager.upsertScene(sceneId, { [prop]: value });
        },
        addCustomScene() {
            const nameEl = document.getElementById('new-scene-name');
            const tplEl = document.getElementById('new-scene-template');
            const themeEl = document.getElementById('new-scene-theme');
            const txEl = document.getElementById('new-scene-transition');

            const rawLabel = (nameEl?.value || '').trim();
            if (!rawLabel) {
                if (typeof root.showToast === 'function') root.showToast('Please enter a scene name');
                return;
            }
            const id = rawLabel.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || ('scene_' + Date.now());
            root.stateManager.upsertScene(id, {
                label: rawLabel,
                template: tplEl?.value || 'score_bug',
                themeId: themeEl?.value || 'championship_tv',
                transition: txEl?.value || 'wipe-skew',
                visible: true
            });
            if (nameEl) nameEl.value = '';
            if (typeof root.showToast === 'function') root.showToast(`Created scene "${rawLabel}"`);
        },
        deleteScene(sceneId) {
            if (confirm(`Delete scene "${sceneId}"?`)) {
                root.stateManager.deleteScene(sceneId);
            }
        },
        render() {
            const container = document.getElementById('scene-deck-grid');
            const quickBar = document.getElementById('quick-scene-switches');
            const themes = root.stateManager.getThemes();
            const scenes = root.stateManager.getScenes();
            const activeSceneId = root.stateManager.state.activeSceneId || 'scorebug';
            const chroma = root.stateManager.state.chromaKey || 'transparent';

            // Populate New Scene dropdowns once
            const newThemeSelect = document.getElementById('new-scene-theme');
            if (newThemeSelect && newThemeSelect.options.length === 0) {
                newThemeSelect.innerHTML = Object.keys(themes).map(k => `<option value="${k}">${themes[k].name}</option>`).join('');
            }
            const newTplSelect = document.getElementById('new-scene-template');
            if (newTplSelect && newTplSelect.options.length === 0) {
                newTplSelect.innerHTML = TEMPLATES.map(t => `<option value="${t.id}">${t.label}</option>`).join('');
            }

            // Quick ON-AIR Strip in Match Desk / Preview Header
            if (quickBar) {
                quickBar.innerHTML = Object.values(scenes).map(s => `
                    <div class="flex items-center gap-1 bg-slate-800/80 border ${s.id === activeSceneId ? 'border-blue-500' : 'border-slate-700'} rounded-lg px-2 py-1 text-[11px]">
                        <button type="button" onclick="ControlScenes.selectPreviewScene('${s.id}')" class="font-bold text-slate-200 hover:text-white truncate max-w-[100px]" title="Preview Scene">${s.label}</button>
                        <button type="button" onclick="ControlScenes.toggleOnAir('${s.id}')" class="px-1.5 py-0.5 rounded font-black text-[9px] uppercase ${s.visible !== false ? 'bg-red-600 text-white' : 'bg-slate-700 text-slate-400'}">
                            ${s.visible !== false ? 'ON' : 'OFF'}
                        </button>
                    </div>
                `).join('');
            }

            if (!container) return;

            container.innerHTML = Object.values(scenes).map(s => {
                const url = buildSceneUrl(s.id, chroma);
                const isOn = s.visible !== false;
                return `
                    <div class="bg-slate-900 border ${isOn ? 'border-emerald-500/40' : 'border-slate-800'} rounded-xl p-4 shadow-lg space-y-3">
                        <div class="flex items-center justify-between gap-2 pb-2 border-b border-slate-800">
                            <div>
                                <h4 class="font-black text-sm text-white flex items-center gap-2">
                                    <span>${s.label}</span>
                                    <span class="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">?scene=${s.id}</span>
                                </h4>
                            </div>
                            <div class="flex items-center gap-1.5">
                                <button type="button" onclick="ControlScenes.toggleOnAir('${s.id}')" class="tactile-btn px-3 py-1 rounded-lg font-black text-xs uppercase ${isOn ? 'bg-red-600 text-white' : 'bg-slate-700 text-slate-300'}">
                                    ${isOn ? '🔴 ON AIR' : 'OFF AIR'}
                                </button>
                                ${s.id !== 'scorebug' ? `<button type="button" onclick="ControlScenes.deleteScene('${s.id}')" class="px-2 py-1 rounded bg-slate-800 hover:bg-rose-900/50 text-rose-400 text-xs">✕</button>` : ''}
                            </div>
                        </div>

                        <div class="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                            <div>
                                <label class="block text-[10px] text-slate-400 uppercase font-bold mb-1">Template</label>
                                <select onchange="ControlScenes.updateSceneProp('${s.id}', 'template', this.value)" class="w-full bg-slate-800 border border-slate-700 rounded p-1.5 text-white">
                                    ${TEMPLATES.map(t => `<option value="${t.id}" ${t.id === s.template ? 'selected' : ''}>${t.label}</option>`).join('')}
                                </select>
                            </div>
                            <div>
                                <label class="block text-[10px] text-slate-400 uppercase font-bold mb-1">Theme</label>
                                <select onchange="ControlScenes.updateSceneProp('${s.id}', 'themeId', this.value)" class="w-full bg-slate-800 border border-slate-700 rounded p-1.5 text-white">
                                    ${Object.keys(themes).map(k => `<option value="${k}" ${k === s.themeId ? 'selected' : ''}>${themes[k].name}</option>`).join('')}
                                </select>
                            </div>
                            <div>
                                <label class="block text-[10px] text-slate-400 uppercase font-bold mb-1">TV Transition</label>
                                <select onchange="ControlScenes.updateSceneProp('${s.id}', 'transition', this.value)" class="w-full bg-slate-800 border border-slate-700 rounded p-1.5 text-white">
                                    ${TRANSITIONS.map(tx => `<option value="${tx.id}" ${tx.id === s.transition ? 'selected' : ''}>${tx.label}</option>`).join('')}
                                </select>
                            </div>
                        </div>

                        <div class="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/80">
                            <input type="text" readonly value="${url}" class="flex-1 min-w-[160px] bg-slate-950 border border-slate-800 rounded px-2 py-1.5 text-[11px] font-mono text-emerald-400 select-all" />
                            <button type="button" onclick="ControlScenes.copySceneUrl('${s.id}')" class="tactile-btn px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold">
                                Copy URL
                            </button>
                            <button type="button" onclick="ControlScenes.openSceneWindow('${s.id}')" class="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700">
                                Open
                            </button>
                            <button type="button" onclick="ControlScenes.selectPreviewScene('${s.id}')" class="px-2.5 py-1.5 rounded-lg bg-blue-600/20 hover:bg-blue-600/30 text-blue-400 text-xs font-bold border border-blue-500/30">
                                Preview
                            </button>
                        </div>
                    </div>
                `;
            }).join('');
        }
    };
}(window));
