/**
 * Tournament Management System
 * Supports Round-Robin, Knockout (Single Elimination), and Group Stages.
 * Automatic points table, goal difference, match history, and live scoreboard connection.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.TournamentManager = factory();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const DB_KEY = 'SPORTS_PLATFORM_TOURNAMENTS_DB';

    function createDefaultDB() {
        const defaultTeams = [
            { id: 'tm_1', name: 'Thunder FC', shortCode: 'THU', primaryColor: '#dc2626', secondaryColor: '#ffffff', group: 'A' },
            { id: 'tm_2', name: 'Lightning United', shortCode: 'LIU', primaryColor: '#2563eb', secondaryColor: '#facc15', group: 'A' },
            { id: 'tm_3', name: 'Phoenix Rovers', shortCode: 'PHX', primaryColor: '#ea580c', secondaryColor: '#1e293b', group: 'A' },
            { id: 'tm_4', name: 'Titan City', shortCode: 'TTC', primaryColor: '#059669', secondaryColor: '#ffffff', group: 'A' },
            { id: 'tm_5', name: 'Viper Athletic', shortCode: 'VPR', primaryColor: '#7c3aed', secondaryColor: '#ffffff', group: 'B' },
            { id: 'tm_6', name: 'Apex Warriors', shortCode: 'APX', primaryColor: '#0891b2', secondaryColor: '#000000', group: 'B' }
        ];

        const defaultTournament = {
            id: 'tour_university_cup',
            name: 'University Championship Cup 2026',
            season: '2026',
            format: 'round_robin', // 'round_robin', 'knockout', 'group_knockout'
            status: 'active', // 'upcoming', 'active', 'completed'
            pointsForWin: 3,
            pointsForDraw: 1,
            pointsForLoss: 0,
            teamIds: defaultTeams.map(t => t.id),
            matches: [
                {
                    id: 'mat_101',
                    tournamentId: 'tour_university_cup',
                    homeTeamId: 'tm_1',
                    awayTeamId: 'tm_2',
                    homeScore: 2,
                    awayScore: 1,
                    status: 'completed',
                    round: 'Round 1',
                    date: '2026-11-20',
                    venue: 'Campus Arena'
                },
                {
                    id: 'mat_102',
                    tournamentId: 'tour_university_cup',
                    homeTeamId: 'tm_3',
                    awayTeamId: 'tm_4',
                    homeScore: 0,
                    awayScore: 0,
                    status: 'completed',
                    round: 'Round 1',
                    date: '2026-11-21',
                    venue: 'West Stadium'
                },
                {
                    id: 'mat_103',
                    tournamentId: 'tour_university_cup',
                    homeTeamId: 'tm_1',
                    awayTeamId: 'tm_3',
                    homeScore: 0,
                    awayScore: 0,
                    status: 'scheduled',
                    round: 'Round 2',
                    date: '2026-11-29',
                    venue: 'Central Stadium'
                },
                {
                    id: 'mat_104',
                    tournamentId: 'tour_university_cup',
                    homeTeamId: 'tm_2',
                    awayTeamId: 'tm_4',
                    homeScore: 0,
                    awayScore: 0,
                    status: 'scheduled',
                    round: 'Round 2',
                    date: '2026-11-30',
                    venue: 'Campus Arena'
                }
            ]
        };

        return {
            tournaments: [defaultTournament],
            teams: defaultTeams,
            activeTournamentId: 'tour_university_cup'
        };
    }

    class TournamentManager {
        constructor() {
            this.db = this.loadDB();
        }

        loadDB() {
            if (typeof localStorage !== 'undefined') {
                try {
                    const raw = localStorage.getItem(DB_KEY);
                    if (raw) {
                        return JSON.parse(raw);
                    }
                } catch (e) {
                    console.error('Failed to parse tournament DB:', e);
                }
            }
            const defaultDb = createDefaultDB();
            this.saveDB(defaultDb);
            return defaultDb;
        }

        saveDB(data = this.db) {
            this.db = data;
            if (typeof localStorage !== 'undefined') {
                try {
                    localStorage.setItem(DB_KEY, JSON.stringify(data));
                } catch (e) {
                    console.error('Failed to save tournament DB:', e);
                }
            }
        }

        // --- Tournament CRUD ---
        createTournament({ name, format = 'round_robin', season = '2026', teamIds = [] }) {
            const tournament = {
                id: 'tour_' + Date.now(),
                name,
                format,
                season,
                status: 'upcoming',
                pointsForWin: 3,
                pointsForDraw: 1,
                pointsForLoss: 0,
                teamIds: [...teamIds],
                matches: []
            };
            this.db.tournaments.push(tournament);
            this.saveDB();
            return tournament;
        }

        getTournament(id) {
            return this.db.tournaments.find(t => t.id === id) || null;
        }

        getActiveTournament() {
            return this.getTournament(this.db.activeTournamentId) || this.db.tournaments[0] || null;
        }

        setActiveTournament(id) {
            if (this.getTournament(id)) {
                this.db.activeTournamentId = id;
                this.saveDB();
            }
        }

        // --- Teams CRUD ---
        addTeam({ name, shortCode, primaryColor = '#dc2626', secondaryColor = '#ffffff', group = 'A', logo = '' }) {
            const team = {
                id: 'tm_' + Date.now() + '_' + Math.random().toString(36).substr(2, 3),
                name,
                shortCode: (shortCode || name.substring(0, 3)).toUpperCase(),
                primaryColor,
                secondaryColor,
                group,
                logo
            };
            this.db.teams.push(team);
            this.saveDB();
            return team;
        }

        getTeam(id) {
            return this.db.teams.find(t => t.id === id) || null;
        }

        getAllTeams() {
            return this.db.teams;
        }

        // --- Fixture Scheduling ---
        scheduleRoundRobin(tournamentId) {
            const tour = this.getTournament(tournamentId);
            if (!tour || tour.teamIds.length < 2) return [];

            const teams = [...tour.teamIds];
            if (teams.length % 2 !== 0) {
                teams.push(null); // 'BYE'
            }

            const rounds = teams.length - 1;
            const matchesPerRound = teams.length / 2;
            const generatedMatches = [];

            let roundTeams = [...teams];
            for (let r = 0; r < rounds; r++) {
                for (let m = 0; m < matchesPerRound; m++) {
                    const home = roundTeams[m];
                    const away = roundTeams[roundTeams.length - 1 - m];
                    if (home !== null && away !== null) {
                        generatedMatches.push({
                            id: `mat_${tournamentId}_r${r + 1}_m${m + 1}`,
                            tournamentId,
                            homeTeamId: home,
                            awayTeamId: away,
                            homeScore: 0,
                            awayScore: 0,
                            status: 'scheduled',
                            round: `Round ${r + 1}`,
                            date: new Date(Date.now() + r * 86400000).toISOString().split('T')[0],
                            venue: 'Stadium'
                        });
                    }
                }
                // Rotate array keeping index 0 fixed (standard round-robin schedule algorithm)
                roundTeams = [roundTeams[0], ...roundTeams.slice(-1), ...roundTeams.slice(1, -1)];
            }

            tour.matches = generatedMatches;
            tour.status = 'active';
            this.saveDB();
            return generatedMatches;
        }

        recordMatchResult(matchId, homeScore, awayScore, status = 'completed') {
            for (const tour of this.db.tournaments) {
                const match = tour.matches.find(m => m.id === matchId);
                if (match) {
                    match.homeScore = parseInt(homeScore, 10);
                    match.awayScore = parseInt(awayScore, 10);
                    match.status = status;
                    this.saveDB();
                    return match;
                }
            }
            return null;
        }

        // --- Automatic Points Table & Standings ---
        calculateStandings(tournamentId) {
            const tour = this.getTournament(tournamentId);
            if (!tour) return [];

            const statsMap = {};
            tour.teamIds.forEach(teamId => {
                const team = this.getTeam(teamId);
                statsMap[teamId] = {
                    teamId,
                    name: team ? team.name : 'Unknown Team',
                    shortCode: team ? team.shortCode : 'UNK',
                    primaryColor: team ? team.primaryColor : '#475569',
                    played: 0,
                    won: 0,
                    drawn: 0,
                    lost: 0,
                    goalsFor: 0,
                    goalsAgainst: 0,
                    goalDiff: 0,
                    points: 0
                };
            });

            tour.matches.forEach(m => {
                if (m.status !== 'completed') return;
                const home = statsMap[m.homeTeamId];
                const away = statsMap[m.awayTeamId];
                if (!home || !away) return;

                home.played++;
                away.played++;
                home.goalsFor += m.homeScore;
                home.goalsAgainst += m.awayScore;
                away.goalsFor += m.awayScore;
                away.goalsAgainst += m.homeScore;

                if (m.homeScore > m.awayScore) {
                    home.won++;
                    home.points += tour.pointsForWin;
                    away.lost++;
                    away.points += tour.pointsForLoss;
                } else if (m.homeScore < m.awayScore) {
                    away.won++;
                    away.points += tour.pointsForWin;
                    home.lost++;
                    home.points += tour.pointsForLoss;
                } else {
                    home.drawn++;
                    away.drawn++;
                    home.points += tour.pointsForDraw;
                    away.points += tour.pointsForDraw;
                }
            });

            // Calculate goal differences and sort
            const standings = Object.values(statsMap).map(s => {
                s.goalDiff = s.goalsFor - s.goalsAgainst;
                return s;
            });

            // Sorting: Points desc -> Goal Difference desc -> Goals For desc -> Name asc
            standings.sort((a, b) => {
                if (b.points !== a.points) return b.points - a.points;
                if (b.goalDiff !== a.goalDiff) return b.goalDiff - a.goalDiff;
                if (b.goalsFor !== a.goalsFor) return b.goalsFor - a.goalsFor;
                return a.name.localeCompare(b.name);
            });

            return standings;
        }

        // --- Load Match Into Live Scoreboard ---
        loadMatchIntoScoreboard(matchId, scoreboardStateManager) {
            let foundMatch = null;
            let foundTour = null;

            for (const tour of this.db.tournaments) {
                const m = tour.matches.find(item => item.id === matchId);
                if (m) {
                    foundMatch = m;
                    foundTour = tour;
                    break;
                }
            }

            if (!foundMatch) return false;

            const homeTeam = this.getTeam(foundMatch.homeTeamId) || { name: 'Home Team', shortCode: 'HOM', primaryColor: '#dc2626' };
            const awayTeam = this.getTeam(foundMatch.awayTeamId) || { name: 'Away Team', shortCode: 'AWY', primaryColor: '#2563eb' };

            const updatePatch = {
                id: foundMatch.id,
                matchTitle: `${homeTeam.name} vs ${awayTeam.name}`,
                tournamentName: foundTour ? foundTour.name : 'Championship Tournament',
                venue: foundMatch.venue || 'Stadium',
                matchDate: foundMatch.date || new Date().toISOString().split('T')[0],
                matchStatus: foundMatch.status === 'completed' ? 'fulltime' : 'live',
                homeName: homeTeam.name,
                awayName: awayTeam.name,
                homeCode: homeTeam.shortCode,
                awayCode: awayTeam.shortCode,
                homeScore: foundMatch.homeScore || 0,
                awayScore: foundMatch.awayScore || 0,
                homeColor: homeTeam.primaryColor,
                awayColor: awayTeam.primaryColor,
                homeLogo: homeTeam.logo || '',
                awayLogo: awayTeam.logo || '',
                homeDesc: foundMatch.round || 'Tournament Match',
                awayDesc: foundMatch.venue || 'Live Stadium'
            };
            if (Array.isArray(homeTeam.players)) updatePatch.homeRoster = JSON.parse(JSON.stringify(homeTeam.players));
            if (Array.isArray(awayTeam.players)) updatePatch.awayRoster = JSON.parse(JSON.stringify(awayTeam.players));

            scoreboardStateManager.update(updatePatch);

            return true;
        }
    }

    return TournamentManager;
}));
