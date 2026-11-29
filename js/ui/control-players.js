/**
 * Player List, Squad & Starting XI Manager
 */
(function (root) {
    'use strict';

    root.ControlPlayers = {
        applyTeamPreset(side, presetId) {
            if (!presetId || !root.TeamPresets) return;
            const team = root.TeamPresets.getTeam(presetId);
            if (!team) return;
            const rosterCopy = JSON.parse(JSON.stringify(team.players));
            if (side === 'away') {
                root.stateManager.update({
                    awayName: team.name,
                    awayCode: team.shortCode,
                    awayColor: team.primaryColor,
                    awayLogo: team.logo || '',
                    awayCoach: team.manager || '',
                    awayDesc: team.fullName || team.name,
                    awayRoster: rosterCopy
                });
            } else {
                root.stateManager.update({
                    homeName: team.name,
                    homeCode: team.shortCode,
                    homeColor: team.primaryColor,
                    homeLogo: team.logo || '',
                    homeCoach: team.manager || '',
                    homeDesc: team.fullName || team.name,
                    homeRoster: rosterCopy
                });
            }
            if (typeof root.showToast === 'function') {
                root.showToast(`Loaded ${team.name} (${rosterCopy.length} players) to ${side.toUpperCase()}`);
            }
        },

        populatePresetSelects() {
            if (!root.TeamPresets) return;
            const list = root.TeamPresets.getTeamList();
            const opts = `<option value="">-- Load NWU Team Template --</option>` +
                list.map(t => `<option value="${t.id}">${t.name} (${t.shortCode} • ${t.players.length} Players)</option>`).join('');
            ['home-team-preset-select', 'away-team-preset-select', 'players-home-preset-select', 'players-away-preset-select'].forEach(id => {
                const el = document.getElementById(id);
                if (el && el.options.length === 0) el.innerHTML = opts;
            });
        },

        addPlayer(side) {
            const numEl = document.getElementById(`${side}-add-num`);
            const nameEl = document.getElementById(`${side}-add-name`);
            const posEl = document.getElementById(`${side}-add-pos`);
            const startEl = document.getElementById(`${side}-add-starter`);

            const name = (nameEl?.value || '').trim();
            if (!name) {
                if (typeof root.showToast === 'function') root.showToast('Enter player name');
                return;
            }

            root.stateManager.addPlayer(side, {
                number: parseInt(numEl?.value, 10) || 0,
                name,
                position: posEl?.value || 'MF',
                isStarter: startEl ? startEl.checked : true
            });

            if (numEl) numEl.value = '';
            if (nameEl) nameEl.value = '';
            if (typeof root.showToast === 'function') root.showToast(`Added ${name} to ${side} squad`);
        },

        toggleStarter(side, id) {
            const roster = side === 'away' ? root.stateManager.state.awayRoster : root.stateManager.state.homeRoster;
            const p = roster.find(item => item.id === id);
            if (p) root.stateManager.updatePlayer(side, id, { isStarter: !p.isStarter });
        },

        toggleCaptain(side, id) {
            const roster = side === 'away' ? root.stateManager.state.awayRoster : root.stateManager.state.homeRoster;
            const p = roster.find(item => item.id === id);
            if (p) root.stateManager.updatePlayer(side, id, { captain: !p.captain });
        },

        removePlayer(side, id) {
            root.stateManager.removePlayer(side, id);
        },

        spotlightPlayer(side, id) {
            const st = root.stateManager.state;
            const roster = side === 'away' ? st.awayRoster : st.homeRoster;
            const p = roster.find(item => item.id === id);
            if (!p) return;
            root.stateManager.triggerGraphic({
                type: 'spotlight',
                title: 'PLAYER SPOTLIGHT',
                team: side,
                teamName: side === 'away' ? st.awayName : st.homeName,
                teamColor: side === 'away' ? st.awayColor : st.homeColor,
                player: `#${p.number} ${p.name}`,
                detail: `${p.position}${p.captain ? ' • Captain' : ''}${p.goals ? ` • ${p.goals} Goal(s)` : ''}`,
                durationMs: 6000
            });
            if (typeof root.showToast === 'function') root.showToast(`Spotlighted ${p.name} on OBS`);
        },

        populateModalSelects(side, selectId) {
            const sel = document.getElementById(selectId);
            if (!sel) return;
            const roster = side === 'away' ? root.stateManager.state.awayRoster : root.stateManager.state.homeRoster;
            sel.innerHTML = `<option value="">-- Pick from Squad (or type below) --</option>` +
                (roster || []).map(p => `<option value="${p.id}">#${p.number} ${p.name} (${p.position}${p.isStarter === false ? ' - SUB' : ''})</option>`).join('');
        },

        render() {
            this.populatePresetSelects();
            const st = root.stateManager.state;
            ['home', 'away'].forEach(side => {
                const listEl = document.getElementById(`${side}-squad-list`);
                const titleEl = document.getElementById(`${side}-squad-team-title`);
                const formEl = document.getElementById(`${side}Formation-input`);
                if (titleEl) titleEl.textContent = side === 'home' ? st.homeName : st.awayName;
                if (formEl) formEl.value = side === 'home' ? (st.homeFormation || '4-3-3') : (st.awayFormation || '4-4-2');
                if (!listEl) return;

                const roster = side === 'home' ? (st.homeRoster || []) : (st.awayRoster || []);
                if (roster.length === 0) {
                    listEl.innerHTML = '<div class="text-xs text-slate-500 text-center py-4">No players added yet.</div>';
                    return;
                }

                listEl.innerHTML = roster.map(p => `
                    <div class="flex items-center justify-between gap-2 p-2 rounded-lg bg-slate-800/70 border border-slate-700/70 text-xs">
                        <div class="flex items-center gap-2 min-w-0">
                            <span class="w-7 h-6 rounded bg-slate-900 border border-slate-700 flex items-center justify-center font-mono font-black text-amber-400 flex-shrink-0">${p.number}</span>
                            <div class="truncate">
                                <span class="font-bold text-white">${p.name}</span>
                                ${p.captain ? '<span class="ml-1 text-[10px] font-black text-amber-400">(C)</span>' : ''}
                                <div class="text-[10px] text-slate-400 flex items-center gap-1.5">
                                    <span>${p.position}</span>
                                    <span>&bull;</span>
                                    <span class="${p.isStarter !== false ? 'text-emerald-400 font-bold' : 'text-slate-500'}">${p.isStarter !== false ? 'Starter XI' : 'Bench'}</span>
                                    ${p.goals ? `<span>⚽${p.goals}</span>` : ''}
                                    ${p.yellowCards ? `<span>🟨${p.yellowCards}</span>` : ''}
                                    ${p.redCards ? `<span>🟥${p.redCards}</span>` : ''}
                                </div>
                            </div>
                        </div>
                        <div class="flex items-center gap-1 flex-shrink-0">
                            <button type="button" onclick="ControlPlayers.spotlightPlayer('${side}', '${p.id}')" class="px-1.5 py-1 rounded bg-amber-500/20 hover:bg-amber-500/40 text-amber-400 font-bold" title="Show Player Spotlight on OBS">⭐</button>
                            <button type="button" onclick="ControlPlayers.toggleStarter('${side}', '${p.id}')" class="px-1.5 py-1 rounded bg-slate-700 hover:bg-slate-600 text-slate-200 text-[10px] font-bold" title="Toggle Starter / Bench">${p.isStarter !== false ? 'XI' : 'SUB'}</button>
                            <button type="button" onclick="ControlPlayers.toggleCaptain('${side}', '${p.id}')" class="px-1.5 py-1 rounded ${p.captain ? 'bg-amber-500 text-black' : 'bg-slate-700 text-slate-300'} text-[10px] font-black" title="Captain">C</button>
                            <button type="button" onclick="ControlPlayers.removePlayer('${side}', '${p.id}')" class="px-1.5 py-1 rounded bg-slate-800 hover:bg-rose-900/50 text-rose-400">✕</button>
                        </div>
                    </div>
                `).join('');
            });
        }
    };
}(window));
