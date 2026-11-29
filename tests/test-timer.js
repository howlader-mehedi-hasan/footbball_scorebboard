/**
 * Automated Unit Test for MatchTimer
 */
const assert = require('assert');
const MatchTimer = require('../js/core/timer.js');

console.log('Testing MatchTimer engine...');

// 1. Initial State
const timer = new MatchTimer({ baseSeconds: 0 });
assert.strictEqual(timer.getCurrentSeconds(), 0);
assert.strictEqual(timer.isRunning, false);
assert.strictEqual(timer.format().display, '00:00');

// 2. Start and Time Advancement
const t0 = 1000000000000;
timer.start(t0);
assert.strictEqual(timer.isRunning, true);
assert.strictEqual(timer.getCurrentSeconds(t0 + 45000), 45); // 45 seconds later
assert.strictEqual(timer.format(t0 + 45000).display, '00:45');

// 3. Pause
timer.pause(t0 + 75000); // Paused after 75s
assert.strictEqual(timer.isRunning, false);
assert.strictEqual(timer.baseSeconds, 75);
assert.strictEqual(timer.getCurrentSeconds(t0 + 999999), 75); // Clock stopped
assert.strictEqual(timer.format().display, '01:15');

// 4. Adjust time
timer.adjust(15); // +15s -> 90s
assert.strictEqual(timer.getCurrentSeconds(), 90);
assert.strictEqual(timer.format().display, '01:30');

// 5. Stoppage Time format
timer.setPeriod('1H');
timer.setTime(45, 0); // 45:00
timer.setStoppage(3); // +3 min announced
assert.strictEqual(timer.format().stoppageDisplay, "+3'");

// Actual stoppage past 45m (2700s)
timer.setTime(47, 15); // 47:15
const stoppageFmt = timer.format();
assert.strictEqual(stoppageFmt.stoppageDisplay, '+2:15');

// 6. Drift-Resilience check across simulated background tab throttle
const timerDrift = new MatchTimer({ baseSeconds: 100 });
const startWall = Date.now();
timerDrift.start(startWall);
// Simulate 500 seconds later without interval firing
assert.strictEqual(timerDrift.getCurrentSeconds(startWall + 500000), 600);

// 7. Malformed / null snapshot & missing startedAt healing
const badTimer = new MatchTimer({ baseSeconds: 'invalid', stoppageMinutes: NaN });
assert.strictEqual(badTimer.format().display, '00:00');
assert.strictEqual(badTimer.stoppageMinutes, 0);

badTimer.syncFrom({ baseSeconds: 90, isRunning: true }, t0);
assert.strictEqual(badTimer.getCurrentSeconds(t0 + 15000), 105);

badTimer.syncFrom(null);
assert.strictEqual(badTimer.isRunning, false);
assert.strictEqual(badTimer.format().display, '00:00');

timer.setPeriod('2H', true);
assert.strictEqual(timer.isRunning, false);
assert.strictEqual(timer.format().display, '45:00');

timer.destroy();
timerDrift.destroy();
badTimer.destroy();

console.log('✅ All MatchTimer unit tests passed successfully!');
process.exit(0);
