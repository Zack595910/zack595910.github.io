/* =====================================================================
 * EZNT - 生态系统原生技术
 * EznK 架构 | L5 服务层
 *
 *   文件 : js/service/lan.js
 *   模块 : EznK.Service.lan
 *   层级 : L5 服务层
 *
 * ---------------------------------------------------------------------
 * 局域网通道（纯前端版）
 * ---------------------------------------------------------------------
 * 浏览器没法直接连 socket，但同一个浏览器里的多个标签页 / 窗口可以
 * 通过 BroadcastChannel 互通。这里把它封装成"局域网"语义：
 *
 *   lan.open(name)          加入一个频道（如 'chat'）
 *   lan.send(text)          广播消息
 *   lan.on('message', fn)   收到消息
 *   lan.nodes()             当前在线节点（= 打开的其它标签页）
 *   lan.sendFile(name, b64) 传文件（base64 分块广播）
 *
 * 同时用 localStorage 做持久化的"公告板"，跨刷新也能看到最近消息。
 *
 * EXC 里可直接用：Lan.join('room') / Lan.send(msg) / Lan.onMessage(fn)
 * ===================================================================== */

(function (root) {
    'use strict';
    var G = root || (typeof globalThis !== 'undefined' ? globalThis : this);
    if (G.EznK && G.EznK.Service && G.EznK.Service.lan) { return; }

    var CORE = G.EznK.Platform.Core;
    var S = CORE.STATUS;
    var LOG = CORE.createLogger('EznK/L5:lan');

    var NODE_ID = 'node_' + Math.random().toString(36).slice(2, 10);
    var channel = null;
    var currentRoom = null;
    var listeners = { message: [], file: [], system: [], presence: [] };
    var nodes = {};                 /* id -> { id, name, lastSeen } */
    var log = [];                   /* { at, from, type, text } */
    var LOG_MAX = 500;
    var LS_KEY = 'eznt.lan.board.';

    function emit(type, ev) {
        var arr = listeners[type] || [];
        for (var i = 0; i < arr.length; i++) {
            try { arr[i](ev); } catch (_) {}
        }
    }

    function boardKey(room) { return LS_KEY + room; }

    function readBoard(room) {
        try {
            var raw = G.localStorage.getItem(boardKey(room));
            if (!raw) { return []; }
            var arr = JSON.parse(raw);
            return Array.isArray(arr) ? arr : [];
        } catch (_) { return []; }
    }

    function writeBoard(room, arr) {
        try { G.localStorage.setItem(boardKey(room), JSON.stringify(arr.slice(-200))); } catch (_) {}
    }

    /* =================================================================
     * 1. 打开 / 关闭频道
     * ============================================================== */

    /**
     * open(room, opts) -> { status, value: { room, nodeId } }
     *   opts.name: 本节点显示名（默认 '用户'）
     */
    function open(room, opts) {
        if (typeof room !== 'string' || !room.trim().length) {
            return CORE.fail(S.EINVAL, { reason: '频道名不能为空' });
        }
        if (typeof G.BroadcastChannel !== 'function') {
            return CORE.fail(S.ENOSYS, { reason: '当前环境不支持 BroadcastChannel' });
        }

        close();   /* 先关旧的 */

        var o = opts || {};
        currentRoom = room.trim();
        channel = new G.BroadcastChannel('eznt.lan.' + currentRoom);
        channel.onmessage = function (ev) {
            var msg = ev.data || {};
            if (!msg || !msg.from) { return; }
            if (msg.from === NODE_ID) { return; }   /* 自己发的不重复处理 */

            if (msg.type === 'presence') {
                nodes[msg.from] = { id: msg.from, name: msg.name || '用户', lastSeen: Date.now() };
                emit('presence', { nodes: list() });
                return;
            }
            if (msg.type === 'bye') {
                delete nodes[msg.from];
                emit('presence', { nodes: list() });
                return;
            }
            if (msg.type === 'file') {
                emit('file', msg);
                log.push({ at: msg.at || Date.now(), from: msg.name || msg.from, type: 'file', text: msg.fileName });
                trimLog();
                return;
            }
            if (msg.type === 'message') {
                log.push({ at: msg.at || Date.now(), from: msg.name || msg.from, type: 'message', text: msg.text || '' });
                trimLog();
                /* 写入公告板，跨刷新可见 */
                var board = readBoard(currentRoom);
                board.push(log[log.length - 1]);
                writeBoard(currentRoom, board);
                emit('message', { from: msg.from, name: msg.name || '用户', text: msg.text || '', at: msg.at || Date.now() });
                return;
            }
            emit('system', msg);
        };

        /* 广播自己的存在 */
        channel.postMessage({ type: 'presence', from: NODE_ID, name: o.name || '用户', at: Date.now() });
        nodes[NODE_ID] = { id: NODE_ID, name: o.name || '用户', lastSeen: Date.now() };

        LOG.info('LAN 频道已打开: ' + currentRoom + ' (节点 ' + NODE_ID + ')');
        return CORE.ok({ room: currentRoom, nodeId: NODE_ID });
    }

    function close() {
        if (channel) {
            try { channel.postMessage({ type: 'bye', from: NODE_ID }); } catch (_) {}
            try { channel.close(); } catch (_) {}
            channel = null;
        }
        currentRoom = null;
        nodes = {};
    }

    function isOpen() { return !!channel; }
    function room() { return currentRoom; }
    function nodeId() { return NODE_ID; }

    /* =================================================================
     * 2. 发消息
     * ============================================================== */

    function send(text, opts) {
        if (!channel) { return CORE.fail(S.EINVAL, { reason: '频道未打开' }); }
        var o = opts || {};
        var msg = {
            type: 'message',
            from: NODE_ID,
            name: o.name || '用户',
            text: String(text === undefined ? '' : text),
            at: Date.now()
        };
        try { channel.postMessage(msg); } catch (err) {
            return CORE.fail(S.EIO, { reason: err && err.message });
        }
        /* 自己也记一条 */
        log.push({ at: msg.at, from: msg.name, type: 'message', text: msg.text, self: true });
        trimLog();
        var board = readBoard(currentRoom);
        board.push(log[log.length - 1]);
        writeBoard(currentRoom, board);
        return CORE.ok(msg);
    }

    /**
     * sendFile(fileName, base64, opts) - 通过频道广播一个文件
     */
    function sendFile(fileName, base64, opts) {
        if (!channel) { return CORE.fail(S.EINVAL, { reason: '频道未打开' }); }
        var o = opts || {};
        var msg = {
            type: 'file',
            from: NODE_ID,
            name: o.name || '用户',
            fileName: String(fileName || 'file'),
            data: String(base64 || ''),
            size: String(base64 || '').length,
            at: Date.now()
        };
        try { channel.postMessage(msg); } catch (err) {
            return CORE.fail(S.EIO, { reason: err && err.message });
        }
        return CORE.ok(msg);
    }

    /* =================================================================
     * 3. 订阅 / 状态
     * ============================================================== */

    function on(type, fn) {
        if (typeof fn !== 'function') { return function () {}; }
        if (!listeners[type]) { listeners[type] = []; }
        listeners[type].push(fn);
        return function off() {
            listeners[type] = listeners[type].filter(function (f) { return f !== fn; });
        };
    }
    function off(type, fn) {
        if (!listeners[type]) { return; }
        listeners[type] = listeners[type].filter(function (f) { return f !== fn; });
    }

    function trimLog() {
        if (log.length > LOG_MAX) { log = log.slice(-LOG_MAX); }
    }

    function history(roomName) {
        var arr = roomName ? readBoard(roomName) : (currentRoom ? readBoard(currentRoom) : []);
        return CORE.ok(arr);
    }

    function list() {
        var out = [];
        Object.keys(nodes).forEach(function (k) { out.push(nodes[k]); });
        return out;
    }

    var Lan = {
        version: '1.0.0',
        open: open,
        close: close,
        isOpen: isOpen,
        room: room,
        nodeId: nodeId,
        send: send,
        sendFile: sendFile,
        on: on,
        off: off,
        history: history,
        nodes: list
    };

    if (!G.EznK.Service) { G.EznK.Service = {}; }
    G.EznK.Service.lan = Lan;
    G.ezn32.api.lan = Lan;

    LOG.info('js/service/lan.js 已加载');

}(typeof globalThis !== 'undefined' ? globalThis : this));
