/**
 * Automated Unit Test for TournamentManager
 */
const assert = require('assert');
const TournamentManager = require('../js/modules/tournaments.js');

console.log('Testing TournamentManager...');

const tm = new TournamentManager();
const active = tm.getActiveTournament();
assert.ok(active, 'Active tournament should exist');

// Test standings calculation on default tournament
// tm_1 (Thunder FC) won 2-1 against tm_2 (Lightning United)
// tm_3 (Phoenix) drew 0-0 with tm_4 (Titan City)
const standings = tm.calculateStandings(active.id);
assert.strictEqual(standings.length, active.teamIds.length);

const leader = standings[0];
assert.strictEqual(leader.teamId, 'tm_1', 'Thunder FC should be 1st with 3 points');
assert.strictEqual(leader.points, 3);
assert.strictEqual(leader.played, 1);
assert.strictEqual(leader.won, 1);
assert.strictEqual(leader.goalDiff, 1);

// Test scheduling round-robin
const newTour = tm.createTournament({
    name: 'Winter Invitational 2026',
    teamIds: ['tm_1', 'tm_2', 'tm_3', 'tm_4']
});
const fixtures = tm.scheduleRoundRobin(newTour.id);
// 4 teams -> 3 rounds * 2 matches = 6 total matches
assert.strictEqual(fixtures.length, 6, '4 teams should produce 6 round-robin matches');

// Record a result
tm.recordMatchResult(fixtures[0].id, 3, 0);
const newStandings = tm.calculateStandings(newTour.id);
assert.strictEqual(newStandings[0].points, 3);
assert.strictEqual(newStandings[0].goalsFor, 3);
assert.strictEqual(newStandings[0].goalDiff, 3);

console.log('✅ All TournamentManager unit tests passed successfully!');
