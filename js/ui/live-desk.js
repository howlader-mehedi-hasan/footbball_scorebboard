class LiveDesk {
    constructor(manager) {
        this.manager = manager;
        this.durationSec = 0;
    }

    selectPackage(packageId) {
        if (packageId === this.manager.state.packageId) return;
        const scenes = {...this.manager.getScenes()};
        for (const [id, scene] of Object.entries(scenes)) {
            if (scene.useOwnTheme) scenes[id] = {...scene, useOwnTheme:false};
        }
        this.manager.update({packageId, scenes});
    }

    toggle(id) {
        this.manager.toggleSceneVisibility(id);
    }

    publish(event) {
        const state = this.manager.state;
        const roster = event.team === 'away' ? state.awayRoster : state.homeRoster;
        if (['playerId','playerInId','playerOutId'].some(key =>
            event[key] && !roster.some(p => p.id === event[key]))) return false;
        const patch = event.type === 'var'
            ? {activeGraphic:this.manager.makeGraphic(event)}
            : this.manager.projectEvent(event);
        if (patch.activeGraphic && this.durationSec > 0) {
            patch.activeGraphic.expiresAt = Date.now() + 1000 * this.durationSec;
        }
        this.manager.update(patch);
        return true;
    }

    out() {
        if (this.manager.state.activeGraphic) this.manager.update({activeGraphic:null});
    }

    hideAll() {
        const scenes = {...this.manager.getScenes()};
        if (!this.manager.state.activeGraphic && Object.values(scenes).every(s => s.visible === false)) return;
        for (const id of Object.keys(scenes)) scenes[id] = {...scenes[id], visible:false, expiresAt:null};
        this.manager.update({scenes, activeGraphic:null, cutId:Date.now() + Math.random()});
    }
}
if (typeof module !== 'undefined') module.exports = LiveDesk;
else window.liveDesk = new LiveDesk(window.stateManager);
