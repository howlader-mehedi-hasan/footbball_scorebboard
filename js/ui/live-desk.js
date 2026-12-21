// Only commands live here. Never retain a snapshot that could roll back a running match.
class LiveDesk {
    constructor(manager) {
        this.manager = manager;
        this.layers = new Map();
        this.event = null;
        this.packageId = null;
        this.durationSec = 0;
        this.changed = () => {};
    }

    get pending() { return !!this.event || this.layers.size > 0 || this.packageId !== null; }

    clear() {
        this.event = null;
        this.layers.clear();
        this.packageId = null;
        this.changed();
    }

    cue(event) {
        const s = this.manager.state;
        this.event = {...event, minute: event.minute ?? Math.floor(this.manager.timer.getCurrentSeconds() / 60)};
        this.source = [s.id, s.homeName, s.awayName, s.homeScore, s.awayScore, s.events[0]?.id];
        this.previewId = 'preview-' + Date.now();
        this.changed();
    }

    selectPackage(id) {
        this.packageId = id === this.manager.state.packageId ? null : id;
        this.changed();
    }

    toggle(id) {
        const scene = this.manager.getScene(id);
        if (!scene) return;
        const preview = this.manager.projectLayers(this.layers, true);
        const visible = preview[id].visible === false;
        const next = this.manager.projectLayers([[id, visible]], true, preview);
        for (const [key, on] of this.layers) {
            if (on && next[key]?.visible === false) this.layers.delete(key);
        }
        if (visible === scene.visible) this.layers.delete(id);
        else this.layers.set(id, visible);
        this.changed();
    }

    // Reconcile only unchanged inputs. Stale events require an operator review.
    reconcile() {
        const s = this.manager.state;
        if (this.packageId === s.packageId) this.packageId = null;
        for (const [id, visible] of this.layers) {
            if (!s.scenes[id] || s.scenes[id].visible === visible) this.layers.delete(id);
        }
        if (!this.event) return true;
        const current = [s.id, s.homeName, s.awayName, s.homeScore, s.awayScore, s.events[0]?.id];
        const roster = this.event.team === 'away' ? s.awayRoster : s.homeRoster;
        const missing = ['playerId','playerInId','playerOutId'].some(key =>
            this.event[key] && !roster.some(p => p.id === this.event[key]));
        if (missing || current.some((value,i) => value !== this.source[i])) {
            this.event = null;
            this.changed();
            return false;
        }
        return true;
    }

    patch(preview = false) {
        let patch = {};
        if (this.event?.type === 'var') {
            patch.activeGraphic = this.manager.makeGraphic(this.event);
        } else if (this.event) {
            patch = this.manager.projectEvent(this.event);
        }
        if (this.packageId !== null) patch.packageId = this.packageId;
        if (this.layers.size) patch.scenes = this.manager.projectLayers(this.layers, preview);
        if (patch.activeGraphic) {
            if (preview) patch.activeGraphic.id = this.previewId;
            else if (this.durationSec > 0) patch.activeGraphic.expiresAt = Date.now() + 1000 * this.durationSec;
        }
        return patch;
    }

    preview() {
        return this.manager.resolveRenderState(null, {}, this.patch(true));
    }

    take(cut = false) {
        if (!this.reconcile() || !this.pending) return false;
        const patch = this.patch();
        this.clear();
        if (cut) patch.cutId = Date.now() + Math.random();
        this.manager.update(patch);
        return true;
    }

    out() {
        if (this.manager.state.activeGraphic) this.manager.update({activeGraphic:null});
    }

    hideAll() {
        this.clear();
        const scenes = {...this.manager.getScenes()};
        if (!this.manager.state.activeGraphic && Object.values(scenes).every(s => s.visible === false)) return;
        for (const id of Object.keys(scenes)) scenes[id] = {...scenes[id], visible:false};
        this.manager.update({scenes, activeGraphic:null, cutId:Date.now() + Math.random()});
    }
}
if (typeof module !== 'undefined') module.exports = LiveDesk;
else window.liveDesk = new LiveDesk(window.stateManager);
