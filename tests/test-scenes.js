/**
 * Automated Unit Tests for Multi-Scene Registry, Isolation, Themes, and Player Rosters
 */
const assert = require('assert');
const BroadcastThemes = require('../js/modules/themes.js');
const ScoreboardStateManager = require('../js/core/state.js');

console.log('Testing Multi-Scene Registry, Themes & Rosters...');

const manager = new ScoreboardStateManager();

// 1. Verify 14 Real-TV Themes
const themes = manager.getThemes();
assert.ok(Object.keys(themes).length >= 14, 'Should provide at least 14 Real-TV themes');

// 2. Verify Scene Registry & Per-Scene Isolation
const scenes = manager.getScenes();
assert.ok(scenes.scorebug && scenes.lineup && scenes.lower_third && scenes.stats && scenes.match_card && scenes.ticker);

// Scene A uses championship_tv; Scene B uses uefa_champions
const renderA = manager.resolveRenderState('scorebug');
const renderB = manager.resolveRenderState('lineup');
assert.strictEqual(renderA.themePreset, 'championship_tv');
assert.strictEqual(renderB.themePreset, 'uefa_champions');
assert.strictEqual(renderA.overlayMode, 'score_bug');
assert.strictEqual(renderB.overlayMode, 'lineup_split');

// URL overrides on Scene A must NOT mutate global state or Scene B
const renderAOverride = manager.resolveRenderState('scorebug', { theme: 'premier_broadcast', chroma: 'green' });
assert.strictEqual(renderAOverride.themePreset, 'premier_broadcast');
assert.strictEqual(renderAOverride.chromaKey, 'green');
assert.strictEqual(manager.getState().themePreset, 'championship_tv', 'Global theme must stay untouched');
assert.strictEqual(manager.resolveRenderState('lineup').themePreset, 'uefa_champions', 'Sibling scene must stay untouched');

// 3. Toggle Scene Visibility (ON AIR / OFF AIR)
manager.toggleSceneVisibility('lower_third');
assert.strictEqual(manager.resolveRenderState('lower_third').sceneVisible, false);
manager.toggleSceneVisibility('lower_third');
assert.strictEqual(manager.resolveRenderState('lower_third').sceneVisible, true);

// 4. Custom Scene Creation & Deletion
manager.upsertScene('halftime_custom', {
    label: 'Halftime Panel',
    template: 'full_card',
    themeId: 'sky_sports_live',
    transition: 'slide-up'
});
const customRender = manager.resolveRenderState('halftime_custom');
assert.strictEqual(customRender.themePreset, 'sky_sports_live');
assert.strictEqual(customRender.overlayMode, 'full_card');
assert.strictEqual(manager.deleteScene('halftime_custom'), true);
assert.strictEqual(manager.deleteScene('scorebug'), false, 'Default scorebug scene cannot be deleted');

// 5. Editable Theme & Reset
manager.updateTheme('sky_sports_live', { scoreBoxBgColor: '#ff00ff' });
assert.strictEqual(manager.getThemes().sky_sports_live.scoreBoxBgColor, '#ff00ff');
manager.resetTheme('sky_sports_live');
assert.strictEqual(manager.getThemes().sky_sports_live.scoreBoxBgColor, '#dc2626');

// 6. Player Roster Management & Event Attribution
const newPlayer = manager.addPlayer('home', { number: 99, name: 'Test Striker', position: 'FW', isStarter: true });
manager.addEvent({ type: 'goal', team: 'home', playerId: newPlayer.id, minute: 42 });
const updatedPlayer = manager.getState().homeRoster.find(p => p.id === newPlayer.id);
assert.strictEqual(updatedPlayer.goals, 1);
assert.strictEqual(manager.getState().homeScore, 1);

// 7. Yellow / Red Card Single-Notify & Stat Attribution (No Blink / No Double Notify)
let notifyCount = 0;
const unsub = manager.subscribe(() => notifyCount++);
const prevYellow = manager.getState().stats.home.yellowCards;
manager.addEvent({ type: 'yellow_card', team: 'home', playerId: newPlayer.id, description: 'Late tackle', minute: 55 });
assert.strictEqual(notifyCount, 1, 'Card event must trigger exactly 1 notification (no double-emit blink)');
assert.strictEqual(manager.getState().stats.home.yellowCards, prevYellow + 1);
assert.strictEqual(manager.getState().activeGraphic.type, 'yellow_card');
assert.strictEqual(manager.getState().activeGraphic.detail, 'Late tackle');
assert.strictEqual(manager.getState().activeGraphic.expiresAt, null, 'Card banner must stay persistent until dismissed');
manager.clearGraphic();
assert.strictEqual(manager.getState().activeGraphic, null, 'clearGraphic must dismiss active banner');
unsub();

// 8. Single-URL Composite State & X/Y Positioning
const defaultScorebug = manager.getScene('scorebug');
assert.strictEqual(defaultScorebug.x, 0);
assert.strictEqual(defaultScorebug.y, 0);
assert.strictEqual(defaultScorebug.scale, 1.0);

// Update X, Y, Scale & Transition
manager.upsertScene('scorebug', { x: 45, y: -20, scale: 1.15, transition: 'slide-down' });
const updatedScorebug = manager.getScene('scorebug');
assert.strictEqual(updatedScorebug.x, 45);
assert.strictEqual(updatedScorebug.y, -20);
assert.strictEqual(updatedScorebug.scale, 1.15);
assert.strictEqual(updatedScorebug.transition, 'slide-down');

// Composite Render State (Single OBS URL)
const compositeRender = manager.resolveRenderState(null);
assert.strictEqual(compositeRender.isComposite, true);
assert.ok(compositeRender.scenes && compositeRender.scenes.scorebug);
assert.strictEqual(compositeRender.scenes.scorebug.x, 45);

console.log('✅ All Multi-Scene, Theme & Roster unit tests passed!');
