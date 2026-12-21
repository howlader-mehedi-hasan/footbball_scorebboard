const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const ScoreboardState = require('../js/core/state');
let keydown, navigate, restore, preview, modal = false;
const window = {
    ScoreboardState,
    MatchTimer: require('../js/core/timer'),
    ScoreboardSyncClient: class { onStatusChange() {} },
    OverlayRenderer: class { render(output) { preview = output; } },
    addEventListener(type, fn) {
        if (type === 'keydown') keydown = fn;
        if (type === 'hashchange') navigate = fn;
    }
};
const document = {
    getElementById: () => null,
    querySelectorAll: () => [],
    querySelector: () => modal
};
vm.runInNewContext(fs.readFileSync('js/ui/control-app.js', 'utf8'), {
    window, document, console, clearTimeout, setTimeout(fn) { restore = fn; }
});
window.showToast = () => {};
window.onload();
const manager = window.stateManager;
const target = {tagName:'BODY', closest: () => null};
const press = (key, extra) => keydown({key, target, preventDefault() {}, ...extra});
press('a', {metaKey:true});
press('a', {repeat:true});
modal = true;
press('a');
modal = false;
assert.equal(manager.state.awayScore, 0);
press('a');
assert.equal(manager.state.awayScore, 1);
for (const id of ['scorebug', 'lineup']) {
    const visible = manager.getScene(id).visible;
    const count = manager.history.length;
    window.replayPreviewTransition(id);
    assert.equal(preview.scenes[id].visible, !visible);
    assert.equal(manager.getScene(id).visible, visible);
    restore();
    assert.equal(preview.scenes[id].visible, visible);
    assert.equal(manager.history.length, count);
}
console.log('Control shortcuts and preview isolation passed');

// The gallery and monitor should preview the editing scene even when it is off air.
const samples = Object.keys(manager.getThemes()).map(() => ({
    firstElementChild: {}, nextElementSibling: {firstElementChild:{}}
}));
const gallery = {querySelectorAll: () => samples};
document.getElementById = id => id === 'theme-visual-gallery' ? gallery : null;
window.OverlayRenderer = class {
    constructor(layer) { this.layer = layer; }
    renderLayer(template, data) { Object.assign(this.layer, {template, color:data.bgColor}); }
    dispose() {}
};
vm.runInNewContext(fs.readFileSync('js/ui/control-themes.js','utf8'), {
    window, document, ResizeObserver:class { disconnect() {} observe() {} }
});
window.location = {hash:'#themes'};
navigate();
const layers = JSON.stringify(manager.getScenes());
for (const scene of Object.values(manager.getScenes())) {
    window.ControlThemes.switchTargetScene(scene.id);
    assert.deepEqual(Object.keys(preview.scenes), [scene.id]);
    assert.equal(preview.scenes[scene.id].visible, true);
    assert.ok(samples.every(box => box.firstElementChild.template === scene.template));
    assert.deepEqual(samples.map(box => box.firstElementChild.color),
        Object.values(manager.getThemes()).map(t => t.bgColor));
}
window.ControlThemes.switchTargetScene('logos');
window.replayPreviewTransition();
assert.equal(preview.scenes.logos.visible, false);
restore();
assert.equal(preview.scenes.logos.visible, true);
window.location.hash = '#scenes';
navigate();
assert.equal(preview.scenes.logos.visible, false);
assert.equal(preview.scenes.scorebug.visible, true);
assert.equal(JSON.stringify(manager.getScenes()), layers);
console.log('Theme gallery, off-air monitor and navigation passed');

// Rendering the new layer list must not switch any layer on or off.
const quickBar = {replaceChildren(...buttons) { this.buttons = buttons; }};
document.getElementById = id => id === 'quick-scene-switches' ? quickBar : null;
document.createElement = () => ({setAttribute(key, value) { this[key] = value; }});
window.location = {href:'http://localhost:8080/control.html#dashboard'};
vm.runInNewContext(fs.readFileSync('js/ui/control-scenes.js','utf8'), {window,document,URL});
const before = JSON.stringify(manager.state);
window.setWorkspaceView('grid');
window.setWorkspaceView('list');
assert.equal(JSON.stringify(manager.state), before);
assert.equal(quickBar.buttons.length, Object.keys(manager.state.scenes).length);
assert.equal(quickBar.buttons[0].textContent, manager.getScene('scorebug').label);
assert.equal(quickBar.buttons[0]['aria-pressed'], String(manager.getScene('scorebug').visible));
assert.equal(window.ControlScenes.buildSingleObsUrl(), 'http://localhost:8080/scoreboard.html');
console.log('Workspace view, layer controls and OBS URL passed');

// Exercise the same modal submissions and keys as the desk without a browser or socket.
window.location.hash = '#desk';
window.liveDesk = new (require('../js/ui/live-desk'))(manager);
const controls = {};
document.getElementById = id => controls[id] ??= {
    value:'', classList:{add(){},remove(){}}, querySelector:()=>({focus(){}})
};
const field = document.getElementById;
manager.subscribers.clear();
window.openCardModal('yellow');
field('card-team-select').value='home';
field('card-player-name').value='Test midfielder';
window.submitCardModal();
assert.equal(manager.state.events.length,0);
press('F8');
assert.equal(manager.state.activeGraphic.type,'yellow_card');
press('F10');
assert.equal(manager.state.activeGraphic,null);
field('sub-team-select').value='home';
field('sub-player-in').value='Forward';
field('sub-player-out').value='Defender';
window.submitSubModal();
press('F9');
assert.equal(manager.state.events[0].playerIn,'Forward');
assert.ok(manager.state.cutId);
window.triggerQuickGraphic('var');
press('Escape');
assert.equal(window.liveDesk.pending,false);
window.openGoalModal('away');
field('goal-player-name').value='Test scorer';
window.submitGoalModal();
const prior = manager.state.awayScore;
press('F8');
press('F8');
assert.equal(manager.state.awayScore,prior+1);
press(' ',{code:'Space'});
assert.ok(manager.timer.isRunning);
press(' ',{code:'Space'});
assert.ok(!manager.timer.isRunning);
console.log('Desk modal submissions, timer and shortcut checks passed');
