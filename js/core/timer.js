/**
 * Drift-Free Timestamp-Anchored Sports Match Timer Engine
 * Ponytail principles: Zero external dependencies, pure mathematical timestamps,
 * resilient to background tab throttling, multi-window drift, and browser reloads.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.MatchTimer = factory();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const PERIOD_CONFIG = {
        'UPCOMING': { label: 'Upcoming', defaultBase: 0, maxRegular: 0, autoStop: false },
        '1H': { label: '1st Half', defaultBase: 0, maxRegular: 2700, targetMinutes: 45 },
        'HT': { label: 'Half Time', defaultBase: 2700, maxRegular: 2700, autoStop: true },
        '2H': { label: '2nd Half', defaultBase: 2700, maxRegular: 5400, targetMinutes: 90 },
        'ET1': { label: 'Extra Time 1st', defaultBase: 5400, maxRegular: 6300, targetMinutes: 105 },
        'ET_HT': { label: 'ET Break', defaultBase: 6300, maxRegular: 6300, autoStop: true },
        'ET2': { label: 'Extra Time 2nd', defaultBase: 6300, maxRegular: 7200, targetMinutes: 120 },
        'PENS': { label: 'Penalties', defaultBase: 7200, maxRegular: 7200, autoStop: true },
        'FT': { label: 'Full Time', defaultBase: 5400, maxRegular: 5400, autoStop: true }
    };

    class MatchTimer {
        constructor(initialState = {}) {
            this.period = '1H';
            this.stoppageMinutes = 0;
            this.onTick = null;
            this._intervalId = null;
            this._applySnapshot(initialState, Date.now());
        }

        _applySnapshot(raw, now = Date.now()) {
            const src = raw && typeof raw === 'object' ? raw : {};
            const base = Number(src.baseSeconds ?? src.timerSeconds ?? 0);
            const stoppage = Number(src.stoppageMinutes ?? this.stoppageMinutes ?? 0);
            const started = src.startedAt !== null && src.startedAt !== undefined && src.startedAt !== ''
                ? Number(src.startedAt)
                : NaN;

            this.baseSeconds = Number.isFinite(base) ? Math.max(0, Math.floor(base)) : 0;
            this.isRunning = Boolean(src.isRunning ?? src.timerRunning ?? false);
            this.startedAt = this.isRunning ? (Number.isFinite(started) ? started : now) : null;
            this.period = (src.period && PERIOD_CONFIG[src.period]) ? src.period : this.period;
            this.stoppageMinutes = Number.isFinite(stoppage) ? Math.max(0, Math.floor(stoppage)) : 0;
        }

        /**
         * Get exact current seconds based on wall-clock timestamp
         */
        getCurrentSeconds(now = Date.now()) {
            if (this.isRunning && this.startedAt) {
                const elapsedSinceStart = Math.max(0, Math.floor((now - this.startedAt) / 1000));
                return this.baseSeconds + elapsedSinceStart;
            }
            return Math.max(0, this.baseSeconds);
        }

        /**
         * Start or resume the timer
         */
        start(now = Date.now()) {
            if (this.isRunning) return this.toJSON();
            this.isRunning = true;
            this.startedAt = now;
            this._startLoop();
            return this.toJSON();
        }

        /**
         * Pause the timer
         */
        pause(now = Date.now()) {
            if (!this.isRunning) return this.toJSON();
            this.baseSeconds = this.getCurrentSeconds(now);
            this.startedAt = null;
            this.isRunning = false;
            this._stopLoop();
            return this.toJSON();
        }

        /**
         * Toggle play/pause
         */
        toggle(now = Date.now()) {
            return this.isRunning ? this.pause(now) : this.start(now);
        }

        /**
         * Reset to specified seconds
         */
        reset(targetSeconds = 0) {
            this._stopLoop();
            this.isRunning = false;
            this.startedAt = null;
            this.baseSeconds = Math.max(0, Number(targetSeconds) || 0);
            return this.toJSON();
        }

        /**
         * Adjust current time by +/- delta seconds
         */
        adjust(deltaSeconds, now = Date.now()) {
            const current = this.getCurrentSeconds(now);
            const newSeconds = Math.max(0, current + deltaSeconds);
            if (this.isRunning) {
                this.baseSeconds = newSeconds;
                this.startedAt = now;
            } else {
                this.baseSeconds = newSeconds;
            }
            return this.toJSON();
        }

        /**
         * Set custom minutes and seconds
         */
        setTime(minutes, seconds = 0, now = Date.now()) {
            const total = Math.max(0, (parseInt(minutes, 10) || 0) * 60 + (parseInt(seconds, 10) || 0));
            if (this.isRunning) {
                this.baseSeconds = total;
                this.startedAt = now;
            } else {
                this.baseSeconds = total;
            }
            return this.toJSON();
        }

        /**
         * Switch match period
         */
        setPeriod(periodKey, autoSetBaseTime = true) {
            if (!PERIOD_CONFIG[periodKey]) return this.toJSON();
            this.period = periodKey;
            const cfg = PERIOD_CONFIG[periodKey];

            if (autoSetBaseTime && cfg.defaultBase !== undefined) {
                this.pause();
                this.baseSeconds = cfg.defaultBase;
            } else if (cfg.autoStop) {
                this.pause();
            }
            return this.toJSON();
        }

        /**
         * Set stoppage/added time in minutes (+1, +3, +5 etc.)
         */
        setStoppage(minutes) {
            this.stoppageMinutes = Math.max(0, parseInt(minutes, 10) || 0);
            return this.toJSON();
        }

        /**
         * Formatted time display
         */
        format(now = Date.now()) {
            const totalSeconds = this.getCurrentSeconds(now);
            const totalMinutes = Math.floor(totalSeconds / 60);
            const secs = totalSeconds % 60;
            const pad = (n) => String(n).padStart(2, '0');

            const standardDisplay = `${pad(totalMinutes)}:${pad(secs)}`;

            // Stoppage time breakdown (e.g. 45:00 +2' or 90:00 +4')
            const cfg = PERIOD_CONFIG[this.period];
            let display = standardDisplay;
            let stoppageDisplay = '';

            if (cfg && cfg.maxRegular && totalSeconds > cfg.maxRegular) {
                const regularMinutes = Math.floor(cfg.maxRegular / 60);
                const extraSeconds = totalSeconds - cfg.maxRegular;
                const extraMinutes = Math.floor(extraSeconds / 60);
                const extraSecsRemainder = extraSeconds % 60;
                stoppageDisplay = `+${extraMinutes}:${pad(extraSecsRemainder)}`;
            } else if (this.stoppageMinutes > 0) {
                stoppageDisplay = `+${this.stoppageMinutes}'`;
            }

            return {
                totalSeconds,
                minutes: totalMinutes,
                seconds: secs,
                minutesStr: pad(totalMinutes),
                secondsStr: pad(secs),
                display,
                stoppageDisplay,
                periodLabel: cfg ? cfg.label : this.period,
                isRunning: this.isRunning
            };
        }

        /**
         * Update internal state from another source
         */
        syncFrom(raw = {}, now = Date.now()) {
            this._applySnapshot(raw, now);

            if (this.isRunning) {
                this._startLoop();
            } else {
                this._stopLoop();
            }
        }

        _startLoop() {
            if (this._intervalId) return;
            this._intervalId = setInterval(() => {
                if (typeof this.onTick === 'function') {
                    this.onTick(this.format());
                }
            }, 250); // 250ms poll keeps second transitions crisp and prevents visible skips
        }

        _stopLoop() {
            if (this._intervalId) {
                clearInterval(this._intervalId);
                this._intervalId = null;
            }
        }

        destroy() {
            this._stopLoop();
            this.onTick = null;
        }

        toJSON() {
            return {
                baseSeconds: this.baseSeconds,
                startedAt: this.startedAt,
                isRunning: this.isRunning,
                period: this.period,
                stoppageMinutes: this.stoppageMinutes,
                // Backward-compatible fields:
                timerSeconds: this.getCurrentSeconds(),
                timerRunning: this.isRunning
            };
        }
    }

    MatchTimer.PERIOD_CONFIG = PERIOD_CONFIG;
    return MatchTimer;
}));
