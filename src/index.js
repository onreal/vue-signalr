import * as SignalR from '@microsoft/signalr';

const EventEmitter = require('events');

const defaultOptions = {
    log: false,
};

const RECONNECT_MIN_DELAY = 1000;
const RECONNECT_MAX_DELAY = 30000;
// A rejected connection opens briefly before the hub closes it, so the delay
// resets only after a connection has stayed open for this long.
const STABLE_CONNECTION_TIME = 30000;

class SocketConnection extends EventEmitter {
    constructor(connection) {
        super();

        this.connection = connection;
        this.listened = [];
        this.socket = false;

        this.toSend = [];

        this.offline = false;
        this._isMounted = false;

        this._reconnectTimer = null;
        this._reconnectAttempts = 0;
        this._connectedAt = 0;
    }

    _scheduleReconnect(con, onDone) {
        if (this._reconnectTimer) return;

        if (this._connectedAt && Date.now() - this._connectedAt >= STABLE_CONNECTION_TIME) {
            this._reconnectAttempts = 0;
        }
        this._connectedAt = 0;

        const delay = Math.min(RECONNECT_MIN_DELAY * (2 ** this._reconnectAttempts), RECONNECT_MAX_DELAY);
        this._reconnectAttempts += 1;

        this._reconnectTimer = setTimeout(async () => {
            this._reconnectTimer = null;
            await this._initialize(con);
            if (onDone) onDone();
        }, delay);
    }

    _cancelReconnect() {
        clearTimeout(this._reconnectTimer);
        this._reconnectTimer = null;
    }

    async _initialize(connection = '') {
        const con = connection || this.connection;
        let rejected = false;
        const logLevel = this.options.log ? SignalR.LogLevel.Information : SignalR.LogLevel.None
        try {
            const socket = new SignalR.HubConnectionBuilder()
                .withUrl(con)
                .withAutomaticReconnect()
                .configureLogging(logLevel)
                .build()

            // Registered before start: the hub can reject before start() resolves.
            socket.on('connectionRejected', (reason) => {
                rejected = true;
                this._cancelReconnect();
                this._isMounted = false;
                this.socket = false;
                if (this.options.log) console.log('Connection rejected', reason);
                this.emit('rejected', reason);
            });

            socket.connection.onclose = async (error) => {
                if (rejected || this.socket !== socket) return;
                if (this._isMounted) {
                    if (this.options.log) console.log('Reconnecting...', error);
                    if (this.options.forbiddenRestartExceptions
                        && this.options.forbiddenRestartExceptions.some(e => String(error).includes(e))) return;
                    this.socket = false;
                    /* eslint-disable no-underscore-dangle */
                    this._scheduleReconnect(con, () => this.emit('reconnect'));
                }
            };

            await socket.start();
            if (rejected) return;

            this.socket = socket;
            this._isMounted = true;
            this._connectedAt = Date.now();
            this.emit('init');
        } catch (error) {
            if (rejected) return;
            if (this.options.log) console.log('Error, reconnecting...', error);

            this._scheduleReconnect(con);
        }
    }

    async start(options = {}) {
        this.options = Object.assign(defaultOptions, options);
        this._cancelReconnect();
        this._reconnectAttempts = 0;
        this._connectedAt = 0;

        await this._initialize();
    }

    async stop() {
        if (this._reconnectTimer) {
            this._cancelReconnect();
            this._isMounted = false;
        }
        if (typeof this.socket.stop !== 'function') {
            return
        }
        this._isMounted = false;
        this.emit('destroy');
        const socket = this.socket;
        this.socket = false;
        await socket.stop();
    }

    async authenticate(accessToken, options = {}) {
        this.connection = `${this.connection}?authorization=${accessToken}`;

        /* eslint-disable no-underscore-dangle */
        await this.start(options);
    }

    listen(method) {
        if (this.offline) return;

        if (this.listened.some(v => v === method)) return;
        this.listened.push(method);
        const callback = (data) => {
            if (this.options.log) console.log({type: 'receive', method, data});

            this.emit(method, data);
        };

        this.on('init', () => {
            this.socket.on(method, callback);
        });

        this.on('destroy', () => {
            if (!this.socket) {
                return
            }
            this.socket.off(method);
        });
    }

    send(methodName, ...args) {
        if (this.options.log) console.log({type: 'send', methodName, args});
        if (this.offline) return;

        if (this.socket) {
            this.socket.send(methodName, ...args);
            return;
        }

        this.once('init', () => this.socket.send(methodName, ...args));
    }

    async invoke(methodName, ...args) {
        if (this.options.log) console.log({type: 'invoke', methodName, args});
        if (this.offline) return false;

        if (this.socket) {
            return this.socket.invoke(methodName, ...args);
        }

        return new Promise(async resolve =>
            this.once('init', () =>
                resolve(this.socket.invoke(methodName, ...args))));
    }

}

if (!SignalR) {
    throw new Error('[Vue-SignalR] Cannot locate signalr-client');
}

function install(Vue, connection) {
    if (!connection) {
        throw new Error('[Vue-SignalR] Cannot locate connection');
    }

    const Socket = new SocketConnection(connection);

    Vue.socket = Socket;

    Object.defineProperties(Vue.prototype, {

        $socket: {
            get() {
                return Socket;
            },
        },

    });

    Vue.mixin({

        created() {
            if (this.$socket.socket) {
                return;
            }
            if (this.$options.sockets) {
                const methods = Object.getOwnPropertyNames(this.$options.sockets);

                methods.forEach((method) => {
                    Socket.listen(method);

                    Socket.on(method, data =>
                        this.$options.sockets[method].call(this, data));
                });
            }

            if (this.$options.subscribe) {
                Socket.on('authenticated', () => {
                    this.$options.subscribe.forEach((channel) => {
                        Socket.invoke('join', channel);
                    });
                });
            }
        },

    });
}

export default install;
