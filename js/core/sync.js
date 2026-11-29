/**
 * Real-Time Synchronization Client (Hybrid Local + Connected Mode)
 * Ponytail principles: Native BroadcastChannel + native WebSockets.
 * Zero external libraries, automatic reconnect, graceful offline fallback.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.ScoreboardSyncClient = factory();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    class ScoreboardSyncClient {
        constructor(stateManager, options = {}) {
            this.manager = stateManager;
            this.mode = options.mode || 'auto'; // 'local', 'connected', or 'auto'
            this.serverUrl = options.serverUrl || this._detectServerUrl();
            this.ws = null;
            this.status = 'local'; // 'local', 'connecting', 'connected', 'disconnected'
            this.reconnectAttempts = 0;
            this.maxReconnectDelay = 10000;
            this.statusListeners = new Set();
            this._boundStorageHandler = this._handleStorageEvent.bind(this);

            this._init();
        }

        _detectServerUrl() {
            if (typeof window !== 'undefined' && window.location.protocol.startsWith('http')) {
                const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
                return `${proto}//${window.location.host}/ws`;
            }
            return 'ws://localhost:8080/ws';
        }

        _init() {
            // Attach bidirectional hook to stateManager
            if (this.manager && typeof this.manager.attachSyncClient === 'function') {
                this.manager.attachSyncClient(this);
            }

            // 1. Always listen to window storage event for cross-tab compatibility
            if (typeof window !== 'undefined') {
                window.addEventListener('storage', this._boundStorageHandler);
            }

            // 2. If in connected or auto mode, try WebSocket connection
            if (this.mode === 'connected' || this.mode === 'auto') {
                this.connectWebSocket();
            }
        }

        onStatusChange(callback) {
            this.statusListeners.add(callback);
            callback(this.status, { mode: this.mode });
            return () => this.statusListeners.delete(callback);
        }

        _setStatus(status) {
            this.status = status;
            this.statusListeners.forEach(cb => {
                try { cb(status, { mode: this.mode, wsUrl: this.serverUrl }); } catch (e) { }
            });
        }

        _handleStorageEvent(event) {
            if (event.key === this.manager.constructor.STORAGE_KEY && event.newValue) {
                try {
                    const parsed = JSON.parse(event.newValue);
                    this.manager.mergeRemoteState(parsed, true);
                } catch (e) {
                    console.error('Storage event parse error:', e);
                }
            }
        }

        connectWebSocket() {
            if (typeof WebSocket === 'undefined') {
                this._setStatus('local');
                return;
            }

            // Avoid duplicate connection attempts
            if (this.ws && (this.ws.readyState === WebSocket.CONNECTING || this.ws.readyState === WebSocket.OPEN)) {
                return;
            }

            this._setStatus('connecting');

            try {
                this.ws = new WebSocket(this.serverUrl);

                this.ws.onopen = () => {
                    this.reconnectAttempts = 0;
                    this._setStatus('connected');
                    // Request latest state or announce self
                    this.send({ type: 'CLIENT_HELLO', clientId: 'client_' + Date.now() });
                };

                this.ws.onmessage = (event) => {
                    try {
                        const data = JSON.parse(event.data);
                        if (data.type === 'SYNC_STATE' && data.payload) {
                            this.manager.mergeRemoteState(data.payload, true);
                        } else if (data.type === 'GRAPHIC_TRIGGER' && data.payload) {
                            this.manager._triggerGraphicLocal(data.payload);
                        }
                    } catch (e) {
                        console.error('Error handling WebSocket message:', e);
                    }
                };

                this.ws.onclose = () => {
                    if (this.status === 'connected') {
                        this._setStatus('disconnected');
                    } else if (this.mode === 'auto') {
                        // In auto mode, fallback cleanly to local
                        this._setStatus('local');
                    }
                    this._scheduleReconnect();
                };

                this.ws.onerror = (err) => {
                    // Fail silently in auto mode to allow clean offline operation
                    if (this.mode === 'connected') {
                        console.warn('WebSocket connection error:', err);
                    }
                };

            } catch (err) {
                this._setStatus('local');
                this._scheduleReconnect();
            }
        }

        _scheduleReconnect() {
            if (this.mode === 'local') return;
            const delay = Math.min(1000 * Math.pow(1.5, this.reconnectAttempts), this.maxReconnectDelay);
            this.reconnectAttempts++;
            setTimeout(() => {
                if (this.status !== 'connected') {
                    this.connectWebSocket();
                }
            }, delay);
        }

        send(message) {
            if (this.ws && this.ws.readyState === WebSocket.OPEN) {
                this.ws.send(JSON.stringify(message));
                return true;
            }
            return false;
        }

        sendState(state) {
            return this.send({
                type: 'STATE_UPDATE',
                payload: state
            });
        }

        broadcastState(state) {
            // First broadcast to local BroadcastChannel and localStorage (always works)
            this.manager.broadcast();
            this.manager.saveToStorage();

            // Then send over WebSocket if connected
            this.sendState(state);
        }

        disconnect() {
            if (this.ws) {
                this.ws.close();
                this.ws = null;
            }
            if (typeof window !== 'undefined') {
                window.removeEventListener('storage', this._boundStorageHandler);
            }
        }
    }

    return ScoreboardSyncClient;
}));
