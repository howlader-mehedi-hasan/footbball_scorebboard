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
            const opts = `<option value="">-- Load Team Template --</option>` +
                list.map(t => `<option value="${t.id}">${t.name} (${t.shortCode} • ${t.players.length} Players)</option>`).join('');
            ['home-team-preset-select', 'away-team-preset-select', 'players-home-preset-select', 'players-away-preset-select'].forEach(id => {
                const el = document.getElementById(id);
                if (!el) return;
                const prev = el.value;
                el.innerHTML = opts;
                if (prev) el.value = prev;
            });

            const dirSel = document.getElementById('team-dir-select');
            if (dirSel) {
                const prev = dirSel.value;
                dirSel.innerHTML = `<option value="">-- Select Team to Edit / Load --</option>` +
                    list.map(t => `<option value="${t.id}">${t.name} (${t.shortCode})${root.TeamPresets.isCustomOrOverridden(t.id) ? ' ★' : ''}</option>`).join('');
                if (prev) dirSel.value = prev;
                const delBtn = document.getElementById('btn-team-dir-delete');
                if (delBtn) delBtn.classList.toggle('hidden', !root.TeamPresets.isCustomOrOverridden(dirSel.value));
            }
        },

        loadTeamToEditor(teamId) {
            if (!root.TeamPresets) return;
            const delBtn = document.getElementById('btn-team-dir-delete');
            if (delBtn) delBtn.classList.toggle('hidden', !root.TeamPresets.isCustomOrOverridden(teamId));
            const team = root.TeamPresets.getTeam(teamId);
            if (!team) return;
            document.getElementById('team-dir-id').value = team.id || '';
            document.getElementById('team-dir-name').value = team.name || '';
            document.getElementById('team-dir-fullname').value = team.fullName || '';
            document.getElementById('team-dir-code').value = team.shortCode || '';
            document.getElementById('team-dir-color').value = team.primaryColor || '#2563eb';
            document.getElementById('team-dir-manager').value = team.manager || '';
            document.getElementById('team-dir-logo').value = team.logo || '';
            document.getElementById('team-dir-players').value = root.TeamPresets.formatRosterText(team.players || []);
        },

        newTeamForm() {
            const sel = document.getElementById('team-dir-select');
            if (sel) sel.value = '';
            const delBtn = document.getElementById('btn-team-dir-delete');
            if (delBtn) delBtn.classList.add('hidden');
            ['team-dir-id', 'team-dir-name', 'team-dir-fullname', 'team-dir-code', 'team-dir-manager', 'team-dir-logo', 'team-dir-players'].forEach(id => {
                const el = document.getElementById(id);
                if (el) el.value = '';
            });
            const col = document.getElementById('team-dir-color');
            if (col) col.value = '#2563eb';
        },

        handleTeamLogoUpload(event) {
            const file = event.target.files && event.target.files[0];
            if (!file) return;
            const done = (dataUrl) => {
                const el = document.getElementById('team-dir-logo');
                if (el) el.value = dataUrl;
                if (typeof root.showToast === 'function') root.showToast('Team logo loaded — click Save Team to apply');
            };
            if (typeof root.readLogoDataUrl === 'function') {
                root.readLogoDataUrl(file, done);
            } else {
                const reader = new FileReader();
                reader.onload = (e) => done(e.target.result);
                reader.readAsDataURL(file);
            }
            event.target.value = '';
        },

        saveTeamFromEditor() {
            if (!root.TeamPresets) return;
            const name = (document.getElementById('team-dir-name')?.value || '').trim();
            if (!name) {
                if (typeof root.showToast === 'function') root.showToast('Please enter a Team Name');
                return;
            }
            const id = (document.getElementById('team-dir-id')?.value || '').trim();
            const playersText = document.getElementById('team-dir-players')?.value || '';
            const saved = root.TeamPresets.saveCustomTeam({
                id: id || undefined,
                name,
                fullName: document.getElementById('team-dir-fullname')?.value || name,
                shortCode: document.getElementById('team-dir-code')?.value || name.slice(0, 4),
                primaryColor: document.getElementById('team-dir-color')?.value || '#2563eb',
                manager: document.getElementById('team-dir-manager')?.value || '',
                logo: document.getElementById('team-dir-logo')?.value || '',
                players: root.TeamPresets.parseRosterText(playersText, name.toLowerCase().replace(/[^a-z0-9]+/g, '_') || 'tm')
            });
            this.populatePresetSelects();
            const sel = document.getElementById('team-dir-select');
            if (sel) sel.value = saved.id;
            document.getElementById('team-dir-id').value = saved.id;
            const delBtn = document.getElementById('btn-team-dir-delete');
            if (delBtn) delBtn.classList.remove('hidden');

            // Sync live Home/Away scoreboard immediately if this team is currently on-air
            const st = root.stateManager.state;
            if (st.homeCode === saved.shortCode || st.homeName === saved.name) {
                root.stateManager.update({
                    homeName: saved.name,
                    homeCode: saved.shortCode,
                    homeColor: saved.primaryColor,
                    homeLogo: saved.logo,
                    homeDesc: saved.fullName,
                    homeCoach: saved.manager
                });
            }
            if (st.awayCode === saved.shortCode || st.awayName === saved.name) {
                root.stateManager.update({
                    awayName: saved.name,
                    awayCode: saved.shortCode,
                    awayColor: saved.primaryColor,
                    awayLogo: saved.logo,
                    awayDesc: saved.fullName,
                    awayCoach: saved.manager
                });
            }
            if (typeof root.showToast === 'function') root.showToast(`Saved "${saved.name}" (${saved.players.length} players)`);
        },

        saveActiveSideAsTeam(side) {
            if (!root.TeamPresets) return;
            const st = root.stateManager.state;
            const isAway = side === 'away';
            const name = isAway ? st.awayName : st.homeName;
            const shortCode = isAway ? st.awayCode : st.homeCode;
            const saved = root.TeamPresets.saveCustomTeam({
                name,
                fullName: (isAway ? st.awayDesc : st.homeDesc) || name,
                shortCode,
                primaryColor: isAway ? st.awayColor : st.homeColor,
                logo: isAway ? st.awayLogo : st.homeLogo,
                manager: isAway ? st.awayCoach : st.homeCoach,
                players: JSON.parse(JSON.stringify((isAway ? st.awayRoster : st.homeRoster) || []))
            });
            this.populatePresetSelects();
            this.loadTeamToEditor(saved.id);
            const sel = document.getElementById('team-dir-select');
            if (sel) sel.value = saved.id;
            if (typeof root.showToast === 'function') root.showToast(`Saved ${side.toUpperCase()} squad as "${saved.name}"`);
        },

        applySelectedDirTeam(side) {
            const id = document.getElementById('team-dir-select')?.value;
            if (!id) {
                if (typeof root.showToast === 'function') root.showToast('Select a team from the directory first');
                return;
            }
            this.applyTeamPreset(side, id);
        },

        deleteSelectedTeam() {
            const sel = document.getElementById('team-dir-select');
            const id = sel?.value;
            if (!id || !root.TeamPresets.isCustomOrOverridden(id)) return;
            if (confirm(`Remove custom/edited version of "${id}"?`)) {
                root.TeamPresets.deleteCustomTeam(id);
                this.newTeamForm();
                this.populatePresetSelects();
                if (typeof root.showToast === 'function') root.showToast('Team deleted / reverted');
            }
        },

        updatePlayerField(side, id, patch) {
            root.stateManager.updatePlayer(side, id, patch);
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
            if (!p) return;
            const currentlyStarter = p.isStarter !== false;
            if (!currentlyStarter) {
                const xiCount = roster.filter(item => item.isStarter !== false).length;
                if (xiCount >= 11) {
                    if (typeof root.showToast === 'function') root.showToast('Best 11 full (11/11) — deselect a starter first');
                    return;
                }
            }
            root.stateManager.updatePlayer(side, id, { isStarter: !currentlyStarter });
        },

        setBest11Mode(side, mode) {
            const st = root.stateManager.state;
            const key = side === 'away' ? 'awayRoster' : 'homeRoster';
            const roster = (st[key] || []).map((p, idx) => ({
                ...p,
                isStarter: mode === 'first11' ? idx < 11 : false
            }));
            root.stateManager.update({ [key]: roster });
            if (typeof root.showToast === 'function') {
                root.showToast(mode === 'first11' ? `Selected first 11 as Starting XI (${side.toUpperCase()})` : `Cleared Starting XI (${side.toUpperCase()}) — pick your Best 11`);
            }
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
            if (st.activeGraphic?.type === 'spotlight' && st.activeGraphic?.playerId === id) {
                root.stateManager.clearGraphic();
                if (typeof root.showToast === 'function') root.showToast('Dismissed Player Spotlight');
                return;
            }
            const roster = side === 'away' ? st.awayRoster : st.homeRoster;
            const p = roster.find(item => item.id === id);
            if (!p) return;
            root.stateManager.triggerGraphic({
                type: 'spotlight',
                playerId: id,
                title: 'PLAYER SPOTLIGHT',
                team: side,
                teamName: side === 'away' ? st.awayName : st.homeName,
                teamColor: side === 'away' ? st.awayColor : st.homeColor,
                player: `#${p.number} ${p.name}`,
                detail: `${p.position}${p.captain ? ' • Captain' : ''}${p.goals ? ` • ${p.goals} Goal(s)` : ''}`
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
                const roster = side === 'home' ? (st.homeRoster || []) : (st.awayRoster || []);
                if (titleEl) titleEl.textContent = `${side === 'home' ? st.homeName : st.awayName} (${roster.length})`;
                if (formEl) formEl.value = side === 'home' ? (st.homeFormation || '4-3-3') : (st.awayFormation || '4-4-2');
                if (!listEl) return;

                if (roster.length === 0) {
                    listEl.innerHTML = '<div class="text-xs text-slate-500 text-center py-4">No players added yet.</div>';
                    return;
                }

                const xiCount = roster.filter(p => p.isStarter !== false).length;
                const xiBar = `
                    <div class="flex flex-wrap items-center justify-between gap-2 pb-2 mb-2 border-b border-slate-800 text-[11px]">
                        <span class="font-black px-2 py-0.5 rounded ${xiCount === 11 ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'}">
                            Best 11 Selected: ${xiCount} / 11
                        </span>
                        <div class="flex items-center gap-1.5">
                            <button type="button" onclick="ControlPlayers.setBest11Mode('${side}', 'first11')" class="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-bold">First 11</button>
                            <button type="button" onclick="ControlPlayers.setBest11Mode('${side}', 'clear')" class="px-2 py-0.5 rounded bg-slate-800 hover:bg-rose-900/40 text-rose-400 border border-slate-700 font-bold">Clear XI</button>
                        </div>
                    </div>
                `;

                listEl.innerHTML = xiBar + roster.map((p, idx) => {
                    const isSpotlit = st.activeGraphic?.type === 'spotlight' && st.activeGraphic?.playerId === p.id;
                    const isXI = p.isStarter !== false;
                    return `
                    <div class="flex items-center justify-between gap-2 p-2 rounded-lg bg-slate-800/70 border ${isXI ? 'border-slate-700/70 border-l-4 border-l-emerald-500' : 'border-slate-800 opacity-80'} text-xs">
                        <div class="flex items-center gap-2 min-w-0">
                            <span class="w-5 text-[11px] font-mono font-bold text-slate-500 text-right flex-shrink-0">${idx + 1}.</span>
                            <span class="w-7 h-6 rounded bg-slate-900 border border-slate-700 flex items-center justify-center font-mono font-black text-amber-400 flex-shrink-0">${p.number}</span>
                            <div class="truncate">
                                <span class="font-bold text-white">${p.name}</span>
                                ${p.captain ? '<span class="ml-1 text-[10px] font-black text-amber-400">(C)</span>' : ''}
                                <div class="text-[10px] text-slate-400 flex items-center gap-1.5">
                                    <span>${p.position}</span>
                                    <span>&bull;</span>
                                    <span class="${isXI ? 'text-emerald-400 font-bold' : 'text-slate-500'}">${isXI ? 'Starter XI' : 'Bench'}</span>
                                    ${p.goals ? `<span>⚽${p.goals}</span>` : ''}
                                    ${p.yellowCards ? `<span>🟨${p.yellowCards}</span>` : ''}
                                    ${p.redCards ? `<span>🟥${p.redCards}</span>` : ''}
                                </div>
                            </div>
                        </div>
                        <div class="flex items-center gap-1 flex-shrink-0">
                            <select onchange="ControlPlayers.updatePlayerField('${side}', '${p.id}', { position: this.value })" class="bg-slate-900 border border-slate-700 rounded px-1 py-0.5 text-[10px] font-bold text-slate-300" title="Position">
                                <option value="GK" ${p.position === 'GK' ? 'selected' : ''}>GK</option>
                                <option value="DF" ${p.position === 'DF' ? 'selected' : ''}>DF</option>
                                <option value="MF" ${p.position === 'MF' ? 'selected' : ''}>MF</option>
                                <option value="FW" ${p.position === 'FW' ? 'selected' : ''}>FW</option>
                            </select>
                            <button type="button" onclick="ControlPlayers.spotlightPlayer('${side}', '${p.id}')" class="px-1.5 py-1 rounded font-bold ${isSpotlit ? 'bg-amber-500 text-black ring-2 ring-white' : 'bg-amber-500/20 hover:bg-amber-500/40 text-amber-400'}" title="${isSpotlit ? 'Click again to hide Spotlight' : 'Show Player Spotlight on OBS'}">⭐</button>
                            <button type="button" onclick="ControlPlayers.toggleStarter('${side}', '${p.id}')" class="px-1.5 py-1 rounded ${isXI ? 'bg-emerald-600 text-white' : 'bg-slate-700 hover:bg-slate-600 text-slate-300'} text-[10px] font-bold" title="Toggle Best 11 / Bench">${isXI ? '✓ XI' : 'SUB'}</button>
                            <button type="button" onclick="ControlPlayers.toggleCaptain('${side}', '${p.id}')" class="px-1.5 py-1 rounded ${p.captain ? 'bg-amber-500 text-black' : 'bg-slate-700 text-slate-300'} text-[10px] font-black" title="Captain">C</button>
                            <button type="button" onclick="ControlPlayers.removePlayer('${side}', '${p.id}')" class="px-1.5 py-1 rounded bg-slate-800 hover:bg-rose-900/50 text-rose-400">✕</button>
                        </div>
                    </div>
                `;
                }).join('');
            });
        }
    };
}(window));
