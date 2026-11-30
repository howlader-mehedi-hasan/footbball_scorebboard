/**
 * Pre-loaded NWU Inter-Department Football Tournament 2026 Team Templates
 * Built from `List of player/` using each player's short/jersey name and jersey number.
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.TeamPresets = factory();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    function makeRoster(prefix, list) {
        return list.map((p, idx) => ({
            id: `${prefix}_${idx + 1}`,
            number: p[0],
            name: p[1],
            position: p[2] || 'MF',
            isStarter: idx < 11,
            captain: Boolean(p[3]),
            goals: 0,
            yellowCards: 0,
            redCards: 0
        }));
    }

    const TEAM_PRESETS = {
        'nwu_cse': {
            id: 'nwu_cse',
            name: 'CSE',
            fullName: 'Computer Science & Engineering (CSE)',
            shortCode: 'CSE',
            primaryColor: '#2563eb',
            secondaryColor: '#ffffff',
            logo: 'Logo/CSE.png',
            manager: 'Md. Asaduzzaman',
            players: makeRoster('cse', [
                [1, 'SHAKIB', 'MF', true],
                [32, 'NAIM', 'GK'],
                [5, 'ASHISH', 'DF'],
                [16, 'MONAIM', 'DF'],
                [69, 'SM ARAFAT', 'MF'],
                [6, 'WALEULLAH', 'DF'],
                [17, 'SOURAV', 'MF'],
                [12, 'HRIDOY', 'MF'],
                [81, 'RAYEM', 'FW'],
                [21, 'ARIF', 'FW'],
                [30, 'JIHAD', 'FW'],
                [20, 'JIM', 'MF'],
                [19, 'ASIF', 'DF'],
                [4, 'SADDAM', 'DF'],
                [9, 'SURJO', 'FW'],
                [7, 'SABUJ', 'MF'],
                [10, 'AKASH', 'FW'],
                [95, 'MEHEDI', 'MF']
            ])
        },
        'nwu_eee': {
            id: 'nwu_eee',
            name: 'EEE',
            fullName: 'Electrical & Electronic Engineering (EEE)',
            shortCode: 'EEE',
            primaryColor: '#dc2626',
            secondaryColor: '#facc15',
            logo: 'Logo/EEE.png',
            manager: 'Md. Rezanul Islam',
            players: makeRoster('eee', [
                [22, 'ISMAM', 'MF', true],
                [23, 'SAZZAD', 'GK'],
                [2, 'MUNNA', 'DF'],
                [3, 'REFATH', 'DF'],
                [4, 'UMESH', 'DF'],
                [5, 'MAHARAB', 'DF'],
                [6, 'SAMI', 'MF'],
                [7, 'HERO', 'MF'],
                [8, 'NAHID', 'MF'],
                [9, 'NISHAD', 'FW'],
                [10, 'SAJID', 'FW'],
                [11, 'OBAIDUR', 'FW'],
                [12, 'ARNOB', 'MF'],
                [13, 'MUNTAKIM', 'MF'],
                [14, 'SHUVO', 'DF'],
                [15, 'SHAJOL', 'MF'],
                [16, 'KAFI', 'FW'],
                [17, 'SHOVON', 'DF']
            ])
        },
        'nwu_bba': {
            id: 'nwu_bba',
            name: 'BA HUNTERS',
            fullName: 'BA HUNTERS (Business Administration)',
            shortCode: 'BBA',
            primaryColor: '#eab308',
            secondaryColor: '#0f172a',
            logo: 'Logo/BBA.png',
            manager: 'Md Sohel Rana',
            players: makeRoster('bba', [
                [1, 'Shamim', 'GK'],
                [54, 'S.P. Roy', 'DF'],
                [10, 'Samin', 'MF'],
                [19, 'Fardin', 'FW'],
                [6, 'Prosad', 'DF'],
                [7, 'Mahadi', 'MF'],
                [9, 'Kalyan', 'FW'],
                [5, 'Swadesh', 'DF'],
                [29, 'Asif', 'MF'],
                [14, 'Subrato', 'DF'],
                [11, 'Targaryen', 'FW'],
                [3, 'Saad', 'DF'],
                [17, 'Nisad', 'MF'],
                [12, 'Sami', 'MF'],
                [13, 'Ethun', 'FW'],
                [30, 'Mahi', 'MF'],
                [31, 'Rafid', 'DF']
            ])
        },
        'nwu_eng': {
            id: 'nwu_eng',
            name: 'English Elegance',
            fullName: 'English Elegance',
            shortCode: 'ENG',
            primaryColor: '#7c3aed',
            secondaryColor: '#ffffff',
            logo: 'Logo/English.png',
            manager: 'Anik Khan',
            players: makeRoster('eng', [
                [12, 'M. SANA', 'MF', true],
                [1, 'RIFAT', 'GK'],
                [19, 'DWIP', 'DF'],
                [43, 'SAROOF', 'GK'],
                [10, 'KABIR', 'MF'],
                [0, 'SHOWROV', 'DF'],
                [8, 'FAHIM', 'MF'],
                [6, 'NAHID', 'DF'],
                [22, 'PRITHU', 'MF'],
                [61, 'ASAD', 'DF'],
                [14, 'RAHAT', 'FW'],
                [4, 'UTSO', 'DF'],
                [30, 'TANVIR', 'MF'],
                [5, 'MAHAMUD', 'DF'],
                [99, 'EVAN', 'FW'],
                [17, 'PROTIK', 'FW'],
                [18, 'NAIM', 'MF'],
                [66, 'TOUFIK', 'FW']
            ])
        },
        'nwu_law': {
            id: 'nwu_law',
            name: 'LAW',
            fullName: 'NWU LAW',
            shortCode: 'LAW',
            primaryColor: '#059669',
            secondaryColor: '#ffffff',
            logo: 'Logo/LAW.png',
            manager: 'S.M. Minhazul Kabir',
            players: makeRoster('law', [
                [1, 'Bappy', 'GK'],
                [9, 'Raihan', 'FW'],
                [10, 'Abdur Rahman', 'MF'],
                [11, 'J. RAKIB', 'FW'],
                [22, 'SIAM', 'MF'],
                [27, 'J.RIFAT', 'MF'],
                [3, 'SHEPON', 'DF'],
                [12, 'Rezbul', 'DF'],
                [30, 'Sovon', 'MF'],
                [14, 'Shihab', 'DF'],
                [23, 'Sami', 'FW'],
                [6, 'Jim', 'DF'],
                [7, 'RAJA', 'MF'],
                [42, 'AMAN', 'DF'],
                [2, 'F NAIM', 'DF'],
                [29, 'Ekramul', 'MF'],
                [18, 'F.A. Huda', 'MF'],
                [4, 'Mahin', 'DF']
            ])
        },
        'nwu_civil': {
            id: 'nwu_civil',
            name: 'CIVIL SPARTAN',
            fullName: 'CIVIL SPARTAN',
            shortCode: 'CE',
            primaryColor: '#ea580c',
            secondaryColor: '#ffffff',
            logo: 'Logo/Civil.png',
            manager: 'Md. Monowar Islam',
            players: makeRoster('ce', [
                [1, 'TALHA', 'GK'],
                [23, 'JIHADUL', 'GK'],
                [7, 'SHIMUL', 'MF'],
                [27, 'SABA', 'DF'],
                [9, 'SHARIF', 'FW'],
                [12, 'SUNNY', 'MF'],
                [2, 'ALVE', 'DF'],
                [25, 'ROHIT', 'MF'],
                [11, 'DEPU', 'FW'],
                [19, 'SK KIRON', 'DF'],
                [3, 'F. ABIR', 'DF'],
                [5, 'PALLAB AR.', 'DF'],
                [62, 'ASHIK', 'MF'],
                [10, 'BAYZID', 'FW'],
                [18, 'ABRAR', 'MF'],
                [20, 'PARVEZ', 'DF'],
                [8, 'ALI', 'MF'],
                [4, 'O. RAJJ', 'DF']
            ])
        },
        'nwu_amigos': {
            id: 'nwu_amigos',
            name: 'NWU Amigos',
            fullName: 'NWU Amigos (Teachers)',
            shortCode: 'AMG',
            primaryColor: '#0891b2',
            secondaryColor: '#ffffff',
            manager: 'Teachers & Faculty',
            players: makeRoster('amg', [
                [7, 'ASAD', 'FW'],
                [10, 'SOHEL', 'MF'],
                [1, 'AROJ', 'GK'],
                [8, 'KALLOL', 'MF'],
                [17, 'SHAMIM', 'DF'],
                [21, 'MAHEDI', 'DF'],
                [34, 'ANIS', 'MF'],
                [5, 'TANBIR', 'DF'],
                [75, 'SHAKIL', 'FW'],
                [0, 'SHAKIL', 'MF'],
                [99, 'MAHRUF', 'FW'],
                [3, 'TAJUL', 'DF'],
                [10, 'MILON', 'MF'],
                [11, 'BIPLOB', 'FW'],
                [3, 'ARIF', 'DF']
            ])
        },
        'nwu_comrades': {
            id: 'nwu_comrades',
            name: 'NWU Comrades',
            fullName: 'NWU Comrades (Teachers)',
            shortCode: 'CMD',
            primaryColor: '#be123c',
            secondaryColor: '#ffffff',
            manager: 'Teachers & Faculty',
            players: makeRoster('cmd', [
                [26, 'MK', 'MF'],
                [5, 'SJS', 'DF'],
                [5, 'FAHAD', 'DF'],
                [23, 'SAGAR', 'FW'],
                [41, 'DJ', 'MF'],
                [9, 'MHN', 'FW'],
                [15, 'MEHEDI', 'MF'],
                [10, 'EH', 'FW'],
                [29, 'MAHMUD', 'DF'],
                [0, 'APURBO', 'GK'],
                [17, 'TARIKUL', 'MF'],
                [64, 'AMZAD', 'DF'],
                [23, 'ANIK', 'MF'],
                [5, 'SWAPNIL', 'DF'],
                [20, 'ISTYAQUE', 'FW']
            ])
        },
        'nwu_admin': {
            id: 'nwu_admin',
            name: 'NWU Administration',
            fullName: 'NWU Administration',
            shortCode: 'ADM',
            primaryColor: '#475569',
            secondaryColor: '#fbbf24',
            manager: 'Administration',
            players: makeRoster('adm', [
                [1, 'K. L. SARKAR', 'GK'],
                [7, 'INZAMAM', 'FW'],
                [2, 'DR. SHAFIQ', 'DF'],
                [4, 'FARZANA', 'MF'],
                [0, 'MIZAN', 'MF'],
                [0, 'HAFIZ', 'DF']
            ])
        },
        'nwu_amigos': {
            id: 'nwu_amigos',
            name: 'NWU Amigos',
            fullName: 'NWU Amigos',
            shortCode: 'AMG',
            primaryColor: '#059669',
            secondaryColor: '#ffffff',
            logo: 'Logo/Amigose.png',
            manager: 'NWU Amigos',
            players: makeRoster('amg', [
                [7, 'ASAD', 'MF', true],
                [10, 'SOHEL', 'FW'],
                [1, 'AROJ', 'GK'],
                [8, 'KALLOL', 'MF'],
                [17, 'SHAMIM', 'MF'],
                [21, 'MAHEDI', 'MF'],
                [34, 'ANIS', 'DF'],
                [5, 'TANBIR', 'DF'],
                [75, 'SHAKIL', 'MF'],
                [0, 'SHAKIL', 'DF'],
                [99, 'MAHRUF', 'FW'],
                [3, 'TAJUL', 'DF'],
                [10, 'MILON', 'FW'],
                [11, 'BIPLOB', 'FW'],
                [3, 'ARIF', 'DF']
            ])
        }
    };

    const CUSTOM_TEAMS_KEY = 'SPORTS_CUSTOM_TEAMS';

    function loadCustomTeams() {
        if (typeof localStorage === 'undefined') return {};
        try {
            const raw = localStorage.getItem(CUSTOM_TEAMS_KEY);
            return raw ? JSON.parse(raw) : {};
        } catch (e) {
            return {};
        }
    }

    function saveCustomTeamsMap(map) {
        if (typeof localStorage === 'undefined') return;
        try {
            localStorage.setItem(CUSTOM_TEAMS_KEY, JSON.stringify(map));
        } catch (e) {
            console.warn('Failed to save custom teams:', e);
        }
    }

    let customTeams = loadCustomTeams();

    function parseRosterText(text, prefix = 'team') {
        const lines = String(text || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
        return lines.map((line, idx) => {
            const parts = line.split(',').map(s => s.trim());
            const num = parseInt(parts[0], 10);
            const pos = (parts[2] || 'MF').toUpperCase();
            const validPos = ['GK', 'DF', 'MF', 'FW'].includes(pos) ? pos : 'MF';
            return {
                id: `${prefix}_${idx + 1}_${Date.now().toString(36).slice(-3)}`,
                number: Number.isFinite(num) ? num : 0,
                name: parts[1] || parts[0] || `Player ${idx + 1}`,
                position: validPos,
                isStarter: idx < 11,
                captain: /^(c|true|yes|captain)$/i.test(parts[3] || ''),
                goals: 0,
                yellowCards: 0,
                redCards: 0
            };
        });
    }

    function formatRosterText(players = []) {
        return players.map(p => `${p.number}, ${p.name}, ${p.position || 'MF'}${p.captain ? ', C' : ''}`).join('\n');
    }

    return {
        TEAM_PRESETS,
        TOURNAMENT_LOGO: 'Logo/Fotball_2026_logo.png',
        parseRosterText,
        formatRosterText,
        getTeamList() {
            return Object.values({ ...TEAM_PRESETS, ...customTeams });
        },
        getTeam(id) {
            return customTeams[id] || TEAM_PRESETS[id] || null;
        },
        isCustomOrOverridden(id) {
            return Boolean(customTeams[id]);
        },
        saveCustomTeam(team) {
            const id = (team.id || '').trim() || ('custom_' + (team.shortCode || team.name || Date.now()).toLowerCase().replace(/[^a-z0-9]+/g, '_'));
            const entry = {
                id,
                name: (team.name || 'New Team').trim(),
                fullName: (team.fullName || team.name || 'New Team').trim(),
                shortCode: (team.shortCode || (team.name || 'TM').slice(0, 4)).trim().toUpperCase(),
                primaryColor: team.primaryColor || '#2563eb',
                secondaryColor: team.secondaryColor || '#ffffff',
                logo: team.logo || '',
                manager: (team.manager || '').trim(),
                players: Array.isArray(team.players) ? team.players : []
            };
            customTeams[id] = entry;
            saveCustomTeamsMap(customTeams);
            return entry;
        },
        deleteCustomTeam(id) {
            if (!customTeams[id]) return false;
            delete customTeams[id];
            saveCustomTeamsMap(customTeams);
            return true;
        }
    };
}));
