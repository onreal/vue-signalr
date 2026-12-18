'use strict';

Object.defineProperty(exports, "__esModule", {
    value: true
});

var _getOwnPropertyNames = require('babel-runtime/core-js/object/get-own-property-names');

var _getOwnPropertyNames2 = _interopRequireDefault(_getOwnPropertyNames);

var _defineProperties = require('babel-runtime/core-js/object/define-properties');

var _defineProperties2 = _interopRequireDefault(_defineProperties);

var _promise = require('babel-runtime/core-js/promise');

var _promise2 = _interopRequireDefault(_promise);

var _toConsumableArray2 = require('babel-runtime/helpers/toConsumableArray');

var _toConsumableArray3 = _interopRequireDefault(_toConsumableArray2);

var _assign = require('babel-runtime/core-js/object/assign');

var _assign2 = _interopRequireDefault(_assign);

var _regenerator = require('babel-runtime/regenerator');

var _regenerator2 = _interopRequireDefault(_regenerator);

var _asyncToGenerator2 = require('babel-runtime/helpers/asyncToGenerator');

var _asyncToGenerator3 = _interopRequireDefault(_asyncToGenerator2);

var _getPrototypeOf = require('babel-runtime/core-js/object/get-prototype-of');

var _getPrototypeOf2 = _interopRequireDefault(_getPrototypeOf);

var _classCallCheck2 = require('babel-runtime/helpers/classCallCheck');

var _classCallCheck3 = _interopRequireDefault(_classCallCheck2);

var _createClass2 = require('babel-runtime/helpers/createClass');

var _createClass3 = _interopRequireDefault(_createClass2);

var _possibleConstructorReturn2 = require('babel-runtime/helpers/possibleConstructorReturn');

var _possibleConstructorReturn3 = _interopRequireDefault(_possibleConstructorReturn2);

var _inherits2 = require('babel-runtime/helpers/inherits');

var _inherits3 = _interopRequireDefault(_inherits2);

var _signalr = require('@microsoft/signalr');

var SignalR = _interopRequireWildcard(_signalr);

function _interopRequireWildcard(obj) { if (obj && obj.__esModule) { return obj; } else { var newObj = {}; if (obj != null) { for (var key in obj) { if (Object.prototype.hasOwnProperty.call(obj, key)) newObj[key] = obj[key]; } } newObj.default = obj; return newObj; } }

function _interopRequireDefault(obj) { return obj && obj.__esModule ? obj : { default: obj }; }

var EventEmitter = require('events');

var defaultOptions = {
    log: false
};

var RECONNECT_MIN_DELAY = 1000;
var RECONNECT_MAX_DELAY = 30000;
// A rejected connection opens briefly before the hub closes it, so the delay
// resets only after a connection has stayed open for this long.
var STABLE_CONNECTION_TIME = 30000;

var SocketConnection = function (_EventEmitter) {
    (0, _inherits3.default)(SocketConnection, _EventEmitter);

    function SocketConnection(connection) {
        (0, _classCallCheck3.default)(this, SocketConnection);

        var _this = (0, _possibleConstructorReturn3.default)(this, (SocketConnection.__proto__ || (0, _getPrototypeOf2.default)(SocketConnection)).call(this));

        _this.connection = connection;
        _this.listened = [];
        _this.socket = false;

        _this.toSend = [];

        _this.offline = false;
        _this._isMounted = false;

        _this._reconnectTimer = null;
        _this._reconnectAttempts = 0;
        _this._connectedAt = 0;
        return _this;
    }

    (0, _createClass3.default)(SocketConnection, [{
        key: '_scheduleReconnect',
        value: function _scheduleReconnect(con, onDone) {
            var _this2 = this;

            if (this._reconnectTimer) return;

            if (this._connectedAt && Date.now() - this._connectedAt >= STABLE_CONNECTION_TIME) {
                this._reconnectAttempts = 0;
            }
            this._connectedAt = 0;

            var delay = Math.min(RECONNECT_MIN_DELAY * Math.pow(2, this._reconnectAttempts), RECONNECT_MAX_DELAY);
            this._reconnectAttempts += 1;

            this._reconnectTimer = setTimeout((0, _asyncToGenerator3.default)( /*#__PURE__*/_regenerator2.default.mark(function _callee() {
                return _regenerator2.default.wrap(function _callee$(_context) {
                    while (1) {
                        switch (_context.prev = _context.next) {
                            case 0:
                                _this2._reconnectTimer = null;
                                _context.next = 3;
                                return _this2._initialize(con);

                            case 3:
                                if (onDone) onDone();

                            case 4:
                            case 'end':
                                return _context.stop();
                        }
                    }
                }, _callee, _this2);
            })), delay);
        }
    }, {
        key: '_cancelReconnect',
        value: function _cancelReconnect() {
            clearTimeout(this._reconnectTimer);
            this._reconnectTimer = null;
        }
    }, {
        key: '_initialize',
        value: function () {
            var _ref2 = (0, _asyncToGenerator3.default)( /*#__PURE__*/_regenerator2.default.mark(function _callee3() {
                var _this3 = this;

                var connection = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : '';
                var con, rejected, logLevel, socket;
                return _regenerator2.default.wrap(function _callee3$(_context3) {
                    while (1) {
                        switch (_context3.prev = _context3.next) {
                            case 0:
                                con = connection || this.connection;
                                rejected = false;
                                logLevel = this.options.log ? SignalR.LogLevel.Information : SignalR.LogLevel.None;
                                _context3.prev = 3;
                                socket = new SignalR.HubConnectionBuilder().withUrl(con).withAutomaticReconnect().configureLogging(logLevel).build();

                                // Registered before start: the hub can reject before start() resolves.

                                socket.on('connectionRejected', function (reason) {
                                    rejected = true;
                                    _this3._cancelReconnect();
                                    _this3._isMounted = false;
                                    _this3.socket = false;
                                    if (_this3.options.log) console.log('Connection rejected', reason);
                                    _this3.emit('rejected', reason);
                                });

                                socket.connection.onclose = function () {
                                    var _ref3 = (0, _asyncToGenerator3.default)( /*#__PURE__*/_regenerator2.default.mark(function _callee2(error) {
                                        return _regenerator2.default.wrap(function _callee2$(_context2) {
                                            while (1) {
                                                switch (_context2.prev = _context2.next) {
                                                    case 0:
                                                        if (!(rejected || _this3.socket !== socket)) {
                                                            _context2.next = 2;
                                                            break;
                                                        }

                                                        return _context2.abrupt('return');

                                                    case 2:
                                                        if (!_this3._isMounted) {
                                                            _context2.next = 8;
                                                            break;
                                                        }

                                                        if (_this3.options.log) console.log('Reconnecting...', error);

                                                        if (!(_this3.options.forbiddenRestartExceptions && _this3.options.forbiddenRestartExceptions.some(function (e) {
                                                            return String(error).includes(e);
                                                        }))) {
                                                            _context2.next = 6;
                                                            break;
                                                        }

                                                        return _context2.abrupt('return');

                                                    case 6:
                                                        _this3.socket = false;
                                                        /* eslint-disable no-underscore-dangle */
                                                        _this3._scheduleReconnect(con, function () {
                                                            return _this3.emit('reconnect');
                                                        });

                                                    case 8:
                                                    case 'end':
                                                        return _context2.stop();
                                                }
                                            }
                                        }, _callee2, _this3);
                                    }));

                                    return function (_x2) {
                                        return _ref3.apply(this, arguments);
                                    };
                                }();

                                _context3.next = 9;
                                return socket.start();

                            case 9:
                                if (!rejected) {
                                    _context3.next = 11;
                                    break;
                                }

                                return _context3.abrupt('return');

                            case 11:

                                this.socket = socket;
                                this._isMounted = true;
                                this._connectedAt = Date.now();
                                this.emit('init');
                                _context3.next = 23;
                                break;

                            case 17:
                                _context3.prev = 17;
                                _context3.t0 = _context3['catch'](3);

                                if (!rejected) {
                                    _context3.next = 21;
                                    break;
                                }

                                return _context3.abrupt('return');

                            case 21:
                                if (this.options.log) console.log('Error, reconnecting...', _context3.t0);

                                this._scheduleReconnect(con);

                            case 23:
                            case 'end':
                                return _context3.stop();
                        }
                    }
                }, _callee3, this, [[3, 17]]);
            }));

            function _initialize() {
                return _ref2.apply(this, arguments);
            }

            return _initialize;
        }()
    }, {
        key: 'start',
        value: function () {
            var _ref4 = (0, _asyncToGenerator3.default)( /*#__PURE__*/_regenerator2.default.mark(function _callee4() {
                var options = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : {};
                return _regenerator2.default.wrap(function _callee4$(_context4) {
                    while (1) {
                        switch (_context4.prev = _context4.next) {
                            case 0:
                                this.options = (0, _assign2.default)(defaultOptions, options);
                                this._cancelReconnect();
                                this._reconnectAttempts = 0;
                                this._connectedAt = 0;

                                _context4.next = 6;
                                return this._initialize();

                            case 6:
                            case 'end':
                                return _context4.stop();
                        }
                    }
                }, _callee4, this);
            }));

            function start() {
                return _ref4.apply(this, arguments);
            }

            return start;
        }()
    }, {
        key: 'stop',
        value: function () {
            var _ref5 = (0, _asyncToGenerator3.default)( /*#__PURE__*/_regenerator2.default.mark(function _callee5() {
                var socket;
                return _regenerator2.default.wrap(function _callee5$(_context5) {
                    while (1) {
                        switch (_context5.prev = _context5.next) {
                            case 0:
                                if (this._reconnectTimer) {
                                    this._cancelReconnect();
                                    this._isMounted = false;
                                }

                                if (!(typeof this.socket.stop !== 'function')) {
                                    _context5.next = 3;
                                    break;
                                }

                                return _context5.abrupt('return');

                            case 3:
                                this._isMounted = false;
                                this.emit('destroy');
                                socket = this.socket;

                                this.socket = false;
                                _context5.next = 9;
                                return socket.stop();

                            case 9:
                            case 'end':
                                return _context5.stop();
                        }
                    }
                }, _callee5, this);
            }));

            function stop() {
                return _ref5.apply(this, arguments);
            }

            return stop;
        }()
    }, {
        key: 'authenticate',
        value: function () {
            var _ref6 = (0, _asyncToGenerator3.default)( /*#__PURE__*/_regenerator2.default.mark(function _callee6(accessToken) {
                var options = arguments.length > 1 && arguments[1] !== undefined ? arguments[1] : {};
                return _regenerator2.default.wrap(function _callee6$(_context6) {
                    while (1) {
                        switch (_context6.prev = _context6.next) {
                            case 0:
                                this.connection = this.connection + '?authorization=' + accessToken;

                                /* eslint-disable no-underscore-dangle */
                                _context6.next = 3;
                                return this.start(options);

                            case 3:
                            case 'end':
                                return _context6.stop();
                        }
                    }
                }, _callee6, this);
            }));

            function authenticate(_x5) {
                return _ref6.apply(this, arguments);
            }

            return authenticate;
        }()
    }, {
        key: 'listen',
        value: function listen(method) {
            var _this4 = this;

            if (this.offline) return;

            if (this.listened.some(function (v) {
                return v === method;
            })) return;
            this.listened.push(method);
            var callback = function callback(data) {
                if (_this4.options.log) console.log({ type: 'receive', method: method, data: data });

                _this4.emit(method, data);
            };

            this.on('init', function () {
                _this4.socket.on(method, callback);
            });

            this.on('destroy', function () {
                if (!_this4.socket) {
                    return;
                }
                _this4.socket.off(method);
            });
        }
    }, {
        key: 'send',
        value: function send(methodName) {
            var _this5 = this;

            for (var _len = arguments.length, args = Array(_len > 1 ? _len - 1 : 0), _key = 1; _key < _len; _key++) {
                args[_key - 1] = arguments[_key];
            }

            if (this.options.log) console.log({ type: 'send', methodName: methodName, args: args });
            if (this.offline) return;

            if (this.socket) {
                var _socket;

                (_socket = this.socket).send.apply(_socket, [methodName].concat(args));
                return;
            }

            this.once('init', function () {
                var _socket2;

                return (_socket2 = _this5.socket).send.apply(_socket2, [methodName].concat(args));
            });
        }
    }, {
        key: 'invoke',
        value: function () {
            var _ref7 = (0, _asyncToGenerator3.default)( /*#__PURE__*/_regenerator2.default.mark(function _callee8(methodName) {
                var _this6 = this;

                for (var _len2 = arguments.length, args = Array(_len2 > 1 ? _len2 - 1 : 0), _key2 = 1; _key2 < _len2; _key2++) {
                    args[_key2 - 1] = arguments[_key2];
                }

                var _socket3;

                return _regenerator2.default.wrap(function _callee8$(_context8) {
                    while (1) {
                        switch (_context8.prev = _context8.next) {
                            case 0:
                                if (this.options.log) console.log({ type: 'invoke', methodName: methodName, args: args });

                                if (!this.offline) {
                                    _context8.next = 3;
                                    break;
                                }

                                return _context8.abrupt('return', false);

                            case 3:
                                if (!this.socket) {
                                    _context8.next = 5;
                                    break;
                                }

                                return _context8.abrupt('return', (_socket3 = this.socket).invoke.apply(_socket3, [methodName].concat((0, _toConsumableArray3.default)(args))));

                            case 5:
                                return _context8.abrupt('return', new _promise2.default(function () {
                                    var _ref8 = (0, _asyncToGenerator3.default)( /*#__PURE__*/_regenerator2.default.mark(function _callee7(resolve) {
                                        return _regenerator2.default.wrap(function _callee7$(_context7) {
                                            while (1) {
                                                switch (_context7.prev = _context7.next) {
                                                    case 0:
                                                        return _context7.abrupt('return', _this6.once('init', function () {
                                                            var _socket4;

                                                            return resolve((_socket4 = _this6.socket).invoke.apply(_socket4, [methodName].concat((0, _toConsumableArray3.default)(args))));
                                                        }));

                                                    case 1:
                                                    case 'end':
                                                        return _context7.stop();
                                                }
                                            }
                                        }, _callee7, _this6);
                                    }));

                                    return function (_x7) {
                                        return _ref8.apply(this, arguments);
                                    };
                                }()));

                            case 6:
                            case 'end':
                                return _context8.stop();
                        }
                    }
                }, _callee8, this);
            }));

            function invoke(_x6) {
                return _ref7.apply(this, arguments);
            }

            return invoke;
        }()
    }]);
    return SocketConnection;
}(EventEmitter);

if (!SignalR) {
    throw new Error('[Vue-SignalR] Cannot locate signalr-client');
}

function install(Vue, connection) {
    if (!connection) {
        throw new Error('[Vue-SignalR] Cannot locate connection');
    }

    var Socket = new SocketConnection(connection);

    Vue.socket = Socket;

    (0, _defineProperties2.default)(Vue.prototype, {

        $socket: {
            get: function get() {
                return Socket;
            }
        }

    });

    Vue.mixin({
        created: function created() {
            var _this7 = this;

            if (this.$socket.socket) {
                return;
            }
            if (this.$options.sockets) {
                var methods = (0, _getOwnPropertyNames2.default)(this.$options.sockets);

                methods.forEach(function (method) {
                    Socket.listen(method);

                    Socket.on(method, function (data) {
                        return _this7.$options.sockets[method].call(_this7, data);
                    });
                });
            }

            if (this.$options.subscribe) {
                Socket.on('authenticated', function () {
                    _this7.$options.subscribe.forEach(function (channel) {
                        Socket.invoke('join', channel);
                    });
                });
            }
        }
    });
}

exports.default = install;
