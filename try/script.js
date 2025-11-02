let matchTime = 0;
let timerInterval;
let isMatchStarted = false;

const scores = {
    home: 0,
    away: 0
};

function updateScore(team, change) {
    scores[team] += change;
    if (scores[team] < 0) scores[team] = 0;
    document.querySelector(`#${team}Score`).textContent = scores[team];
}

function updateTeamName(team) {
    const newName = document.querySelector(`#${team}TeamName`).value;
    if (newName.trim() !== '') {
        document.querySelector(`#${team}TeamDisplay`).textContent = newName;
    }
}

function toggleTimer() {
    if (!isMatchStarted) {
        isMatchStarted = true;
        timerInterval = setInterval(updateTimer, 1000);
    } else {
        isMatchStarted = false;
        clearInterval(timerInterval);
    }
}

function adjustTime(seconds) {
    matchTime += seconds;
    if (matchTime < 0) matchTime = 0;
    updateDisplay();
}

function resetMatch() {
    isMatchStarted = false;
    clearInterval(timerInterval);
    matchTime = 0;
    scores.home = 0;
    scores.away = 0;
    updateDisplay();
}

function updateTimer() {
    matchTime++;
    updateDisplay();
}

function updateDisplay() {
    const minutes = Math.floor(matchTime / 60);
    const seconds = matchTime % 60;
    document.querySelector('.timer').textContent = 
        `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    document.querySelector('#homeScore').textContent = scores.home;
    document.querySelector('#awayScore').textContent = scores.away;
}
