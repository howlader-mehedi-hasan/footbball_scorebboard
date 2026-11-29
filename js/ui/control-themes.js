/**
 * Visual Theme Gallery, Visual Transition Gallery & Theme Customizer
 */
(function (root) {
    'use strict';

    const THEME_COLOR_FIELDS = [
        { key: 'homeBarColor', label: 'Home Bar' },
        { key: 'awayBarColor', label: 'Away Bar' },
        { key: 'scoreBoxBgColor', label: 'Score Box' },
        { key: 'scoreTextColor', label: 'Score Text' },
        { key: 'centerBgColor', label: 'Center Bg' },
        { key: 'centerTextColor', label: 'Center Text' },
        { key: 'centerBrandLeftColor', label: 'Sponsor Text' },
        { key: 'timerBgColor', label: 'Clock Bg' },
        { key: 'timerTextColor', label: 'Clock Text' },
        { key: 'trimColor', label: 'Wing Slash' },
        { key: 'textColor', label: 'Team Name' }
    ];

    const TRANSITION_CARDS = [
        { id: 'wipe-skew', label: 'TV Diagonal Wipe', desc: 'Crisp broadcast swipe reveal' },
        { id: 'slide-up', label: 'Slide Up', desc: 'Smooth rise from bottom' },
        { id: 'slide-down', label: 'Slide Down', desc: 'Smooth drop from top' },
        { id: 'fade-zoom', label: 'Fade & Zoom', desc: 'Subtle scale dissolve' },
        { id: 'clean-cut', label: 'Instant Cut', desc: 'Zero-delay hard cut' }
    ];

    root.ControlThemes = {
        getActiveScene() {
            const id = root.stateManager.state.activeSceneId || 'scorebug';
            return root.stateManager.getScene(id);
        },

        getSelectedKey() {
            const scene = this.getActiveScene();
            return (scene && scene.themeId) || root.stateManager.state.themePreset || 'championship_tv';
        },

        switchTargetScene(sceneId) {
            root.stateManager.update({ activeSceneId: sceneId }, false);
        },

        selectTheme(key) {
            const activeId = root.stateManager.state.activeSceneId || 'scorebug';
            const sc = root.stateManager.getScene(activeId);
            if (sc) sc.overrides = {};
            root.stateManager.upsertScene(activeId, { themeId: key });
            if (activeId === 'scorebug') {
                root.stateManager.applyTheme(key);
            }
            this.render();
            if (typeof root.showToast === 'function') {
                const t = root.stateManager.getThemes()[key];
                root.showToast(`Applied "${t ? t.name : key}" to ${activeId}`);
            }
        },

        selectTransition(txId) {
            const activeId = root.stateManager.state.activeSceneId || 'scorebug';
            root.stateManager.upsertScene(activeId, { transition: txId });
            if (typeof root.replayPreviewTransition === 'function') {
                root.replayPreviewTransition();
            }
            if (typeof root.showToast === 'function') root.showToast(`Transition: ${txId}`);
        },

        updateThemeField(field, value) {
            const key = this.getSelectedKey();
            root.stateManager.updateTheme(key, { [field]: value });
        },

        cloneCurrentTheme() {
            const current = root.stateManager.getThemes()[this.getSelectedKey()] || root.stateManager.state;
            const name = prompt('Name for your new custom theme:', 'My Broadcast Theme');
            if (!name || !name.trim()) return;
            const res = root.stateManager.saveCustomTheme(name.trim(), current);
            if (res) {
                const activeId = root.stateManager.state.activeSceneId || 'scorebug';
                root.stateManager.upsertScene(activeId, { themeId: res.key });
                this.render();
                if (typeof root.showToast === 'function') root.showToast(`Saved "${name.trim()}"`);
            }
        },

        resetSelectedTheme() {
            const key = this.getSelectedKey();
            if (key.startsWith('custom_')) {
                if (confirm('Delete this custom theme?')) {
                    root.stateManager.deleteCustomTheme(key);
                    this.selectTheme('championship_tv');
                }
                return;
            }
            root.stateManager.resetTheme(key);
            this.render();
            if (typeof root.showToast === 'function') root.showToast('Theme reset to default');
        },

        _renderMiniThemeBar(t) {
            const homeBar = t.homeBarColor || t.bgColor || '#0044cc';
            const awayBar = t.awayBarColor || t.bgColor || '#0044cc';
            const scoreBg = t.scoreBoxBgColor || t.accentColor || '#00a8e8';
            const scoreTxt = t.scoreTextColor || '#ffffff';
            const centerBg = t.centerBgColor || '#ffffff';
            const centerTxt = t.centerTextColor || '#0f172a';
            const timerBg = t.timerBgColor || '#0b0e14';
            const timerTxt = t.timerTextColor || '#ffffff';
            const trim = t.trimColor || '#f1f5f9';
            const teamTxt = t.textColor || '#ffffff';

            return `
                <div class="w-full py-2.5 px-1.5 flex flex-col items-center justify-center bg-slate-950/80">
                    <div style="display:flex; align-items:stretch; height:22px; width:100%; max-width:210px; box-shadow:0 3px 8px rgba(0,0,0,0.45); border-radius:2px; overflow:hidden;">
                        <div style="width:12px; background:#059669; border-right:2px solid ${trim};"></div>
                        <div style="flex:1; background:${homeBar}; color:${teamTxt}; font-size:8px; font-weight:900; display:flex; align-items:center; justify-content:center;">HOM</div>
                        <div style="width:18px; background:${scoreBg}; color:${scoreTxt}; font-size:10px; font-weight:900; display:flex; align-items:center; justify-content:center;">2</div>
                        <div style="width:42px; background:${centerBg}; color:${centerTxt}; font-size:6px; font-weight:900; display:flex; align-items:center; justify-content:center; letter-spacing:0.04em;">LIVE</div>
                        <div style="width:18px; background:${scoreBg}; color:${scoreTxt}; font-size:10px; font-weight:900; display:flex; align-items:center; justify-content:center;">1</div>
                        <div style="flex:1; background:${awayBar}; color:${teamTxt}; font-size:8px; font-weight:900; display:flex; align-items:center; justify-content:center;">AWY</div>
                        <div style="width:12px; background:#2563eb; border-left:2px solid ${trim};"></div>
                    </div>
                    <div style="background:${timerBg}; color:${timerTxt}; font-size:8px; font-weight:900; padding:1px 10px; clip-path:polygon(0 0, 100% 0, 90% 100%, 10% 100%); margin-top:-1px; font-family:monospace;">14:45</div>
                </div>
            `;
        },

        render() {
            const themes = root.stateManager.getThemes();
            const scenes = root.stateManager.getScenes();
            const activeScene = this.getActiveScene();
            const activeSceneId = activeScene ? activeScene.id : 'scorebug';
            const currentKey = this.getSelectedKey();
            const currentTx = (activeScene && activeScene.transition) || 'wipe-skew';

            // Target Scene selector inside Design & Themes tab
            const targetSel = document.getElementById('design-target-scene');
            if (targetSel) {
                targetSel.innerHTML = Object.values(scenes).map(s => `
                    <option value="${s.id}" ${s.id === activeSceneId ? 'selected' : ''}>${s.label} (?scene=${s.id})</option>
                `).join('');
            }

            // 1. Visual Theme Gallery (every theme has a real miniature scoreboard preview!)
            const gallery = document.getElementById('theme-visual-gallery');
            if (gallery) {
                gallery.innerHTML = Object.keys(themes).map(k => {
                    const t = themes[k];
                    const isActive = k === currentKey;
                    return `
                        <button type="button" onclick="ControlThemes.selectTheme('${k}')" class="text-left rounded-xl overflow-hidden border transition-all cursor-pointer ${isActive ? 'border-blue-500 ring-2 ring-blue-500/60 bg-blue-950/30' : 'border-slate-800 hover:border-slate-600 bg-slate-900'}">
                            ${this._renderMiniThemeBar(t)}
                            <div class="px-2.5 py-2 flex items-center justify-between gap-1 bg-slate-900/90 border-t border-slate-800">
                                <span class="text-[11px] font-bold text-slate-200 truncate">${t.name}</span>
                                ${isActive ? '<span class="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-blue-600 text-white">Active</span>' : ''}
                            </div>
                        </button>
                    `;
                }).join('');
            }

            // 2. Visual Transition Gallery (hover or click to see & test each animation!)
            const txGallery = document.getElementById('transition-visual-gallery');
            if (txGallery) {
                txGallery.innerHTML = TRANSITION_CARDS.map(tx => {
                    const isActive = tx.id === currentTx;
                    return `
                        <button type="button" onclick="ControlThemes.selectTransition('${tx.id}')" class="tx-card ${isActive ? 'active border-blue-500 ring-2 ring-blue-500/50 bg-blue-950/20' : 'border-slate-800 hover:border-slate-600 bg-slate-900'} rounded-xl p-2.5 border text-left transition-all cursor-pointer">
                            <div class="tx-demo-stage mb-2">
                                <div class="tx-demo-pill tx-demo-${tx.id}"></div>
                            </div>
                            <div class="flex items-center justify-between">
                                <span class="text-xs font-bold text-white">${tx.label}</span>
                                ${isActive ? '<span class="text-[9px] font-black text-blue-400 uppercase">Selected</span>' : ''}
                            </div>
                            <div class="text-[10px] text-slate-400 mt-0.5">${tx.desc}</div>
                        </button>
                    `;
                }).join('');
            }

            // 3. Per-Element Color Customizer for the active theme
            const editorGrid = document.getElementById('theme-studio-color-grid');
            if (editorGrid) {
                const activeTheme = themes[currentKey] || root.stateManager.state;
                editorGrid.innerHTML = THEME_COLOR_FIELDS.map(f => {
                    const val = activeTheme[f.key] || root.stateManager.state[f.key] || '#ffffff';
                    return `
                        <div class="flex items-center justify-between bg-slate-800/70 p-2 rounded-lg border border-slate-700/70">
                            <label class="text-xs text-slate-300">${f.label}</label>
                            <input type="color" value="${val}" onchange="ControlThemes.updateThemeField('${f.key}', this.value)" class="w-9 h-6 rounded cursor-pointer bg-transparent">
                        </div>
                    `;
                }).join('');
            }
        }
    };
}(window));
