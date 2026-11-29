/**
 * Automated Unit Tests for ScoreboardStateManager
 */
const assert = require('assert');
const MatchTimer = require('../js/core/timer.js');
const ScoreboardStateManager = require('../js/core/state.js');

console.log('Testing ScoreboardStateManager...');

const manager = new ScoreboardStateManager();
const initial = manager.getState();

// 1. Initial Defaults
assert.strictEqual(initial.homeScore, 0);
assert.strictEqual(initial.awayScore, 0);
assert.strictEqual(initial.matchStatus, 'live');
assert.strictEqual(initial.homeName, 'Home Team');

// 2. Score adjustments and undo
manager.adjustScore('home', 1);
assert.strictEqual(manager.getState().homeScore, 1);
manager.adjustScore('home', 1);
assert.strictEqual(manager.getState().homeScore, 2);
manager.adjustScore('away', 1);
assert.strictEqual(manager.getState().awayScore, 1);

// Test undo
manager.undo();
assert.strictEqual(manager.getState().awayScore, 0);
assert.strictEqual(manager.getState().homeScore, 2);

// 3. Event Logging (Goal auto-increment)
manager.addEvent({
    type: 'goal',
    team: 'home',
    player: 'Marcus Sterling',
    minute: 23
});
const stateAfterGoal = manager.getState();
assert.strictEqual(stateAfterGoal.homeScore, 3);
assert.strictEqual(stateAfterGoal.events.length, 1);
assert.strictEqual(stateAfterGoal.events[0].player, 'Marcus Sterling');
assert.strictEqual(stateAfterGoal.activeGraphic.title, 'GOAL!');

// 4. Own Goal auto-increment (scores for opponent)
manager.addEvent({
    type: 'owngoal',
    team: 'home',
    player: 'David Lee',
    minute: 34
});
assert.strictEqual(manager.getState().awayScore, 1);

// 5. Dynamic Theme Engine (At least 10 dynamic themes)
const themes = manager.getThemes();
const themeKeys = Object.keys(themes);
console.log(`Found ${themeKeys.length} dynamic theme presets:`, themeKeys.join(', '));
assert.ok(themeKeys.length >= 10, 'Should have at least 10 dynamic themes');

// Test applying championship_tv and different themes
manager.applyTheme('championship_tv');
assert.strictEqual(manager.getState().homeBarColor, '#0044cc');
assert.strictEqual(manager.getState().scoreBoxBgColor, '#00a8e8');
assert.strictEqual(manager.getState().centerBgColor, '#ffffff');
assert.strictEqual(manager.getState().timerBgColor, '#0b0e14');

// Test alias resolution + new Real-TV themes
manager.applyTheme('premier_cyan');
assert.strictEqual(manager.getState().themePreset, 'premier_broadcast');
assert.strictEqual(manager.getState().accentColor, '#00ff87');

manager.applyTheme('cyber_esports');
assert.strictEqual(manager.getState().themePreset, 'cyber_esports');
assert.strictEqual(manager.getState().accentColor, '#f43f5e');

manager.applyTheme('bundesliga_sharp');
assert.strictEqual(manager.getState().themePreset, 'bundesliga_sharp');
assert.strictEqual(manager.getState().accentColor, '#d20515');

// Test saving custom theme
const customResult = manager.saveCustomTheme('My Tournament Theme', {
    bgColor: '#112233',
    textColor: '#ffffff',
    accentColor: '#ff00aa'
});
assert.ok(customResult && customResult.key, 'Custom theme should return key');
assert.strictEqual(manager.getState().themePreset, customResult.key);
assert.strictEqual(manager.getState().bgColor, '#112233');

// 6. Reset Match
manager.resetMatch();
assert.strictEqual(manager.getState().homeScore, 0);
assert.strictEqual(manager.getState().awayScore, 0);
assert.strictEqual(manager.getState().events.length, 0);

console.log('✅ All ScoreboardStateManager unit tests passed successfully!');
