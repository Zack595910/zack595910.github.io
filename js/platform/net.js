/* =====================================================================
 * EZNT - Ecosystem Native Technology
 * EznK Architecture | Level 1 - Platform Layer
 *
 *   File    : js/platform/net.js
 *   Module  : EznK.Platform.Net  (alias: EZNT.Net)
 *   Layer   : L1 平台层
 *
 * ---------------------------------------------------------------------
 * 职责 (RESPONSIBILITY)
 * ---------------------------------------------------------------------
 *   The only network entry point of EZNT. Every fetch-based capability
 *   (Pyodide load, KD store downloads, sys update downloads, C2 module
 *   fetching) resolves through this module.
 *
 *   Provides:
 *     - fetchJson(url, opts)   -> {status, value: parsed}
 *     - fetchText(url, opts)   -> {status, value: string}
 *     - fetchBlob(url, opts)   -> {status, value: Blob}
 *     - fetchArrayBuffer(url)  -> {status, value: ArrayBuffer}
 *     - loadScript(url)        -> injects a <script src> and resolves on load
 *     - loadStyle(url)         -> injects <link rel=stylesheet>
 *     - isOnline() / onStatus  -> navigator.onLine + online/offline events
 *     - request(url, opts)     -> generic, with timeout / retry / abort
 *
 *   All calls return {status, value} promises (never reject). Aborted
 *   requests return EBUSY; a timeout returns EBUSY with reason
 *   "timeout"; network failures return EIO with the browser message.
 *
 * ---------------------------------------------------------------------
 * 契典 (CONTRACT)
 * ============================================================== */

(function (root) {
    'use strict';

    var G = root || (typeof globalThis !== 'undefined' ? globalThis : this);

    if (G.EznK && G.EznK.Platform && G.EznK.Platform.Net &&
        G.EznK.Platform.Net.__isEZNTNet === true) {
        return;
    }

    var CORE = (G.EznK && G.EznK.Platform && G.EznK.Platform.Core);
    if (!CORE) {
        throw new Error('[EznK/L1] platform/net.js requires platform/core.js to load first');
    }

    var S = CORE.STATUS;
    var ok = CORE.ok;
    var fail = CORE.fail;
    var asyncFail = CORE.asyncFail;
    var LOG = CORE.createLogger('EznK/L1:net');

    var DOC = G.document || null;
    var DEFAULT_TIMEOUT = 30000;

    /* Track injected resources so dispose() can remove them. */
    var injected = [];

    /* =================================================================
     * 1. Core request
     * ============================================================== */

    /**
     * request(url, opts) -> Promise<{status, value: Response}>
     *   opts: { method='GET', headers={}, body, timeout=DEFAULT, retry=0,
     *           retryDelay=300, signal, mode, cache }
     */
    function request(url, opts) {
        var o = opts || {};
        if (typeof url !== 'string' || url.length === 0) {
            return asyncFail(S.EINVAL, { reason: 'url must be a non-empty string' });
        }
        if (typeof G.fetch !== 'function') {
            return asyncFail(S.ENOSYS, { reason: 'fetch unavailable in this environment' });
        }
        var triesLeft = Math.max(0, (typeof o.retry === 'number' ? o.retry : 0));
        var timeout = (typeof o.timeout === 'number' && o.timeout > 0) ? o.timeout : DEFAULT_TIMEOUT;
        var retryDelay = typeof o.retryDelay === 'number' ? o.retryDelay : 300;

        function attempt(n) {
            var controller = (typeof G.AbortController === 'function') ? new G.AbortController() : null;
            var timer = null;
            var aborted = false;
            if (o.signal && controller) {
                if (o.signal.aborted) { return asyncFail(S.EBUSY, { reason: 'aborted before start' }); }
                o.signal.addEventListener('abort', function () {
                    aborted = true;
                    try { controller.abort(); } catch (_) { /* ignore */ }
                }, { once: true });
            }
            if (controller) {
                timer = G.setTimeout(function () {
                    aborted = true;
                    try { controller.abort(); } catch (_) { /* ignore */ }
                }, timeout);
            }
            var init = {
                method: o.method || 'GET',
                headers: o.headers || {},
                mode: o.mode || 'cors',
                cache: o.cache || 'default',
                credentials: o.credentials || 'same-origin'
            };
            if (o.body !== undefined && o.body !== null) { init.body = o.body; }
            if (controller) { init.signal = controller.signal; }

            return G.fetch(url, init).then(function (res) {
                if (timer) { G.clearTimeout(timer); }
                if (!res.ok) {
                    if (n < triesLeft) {
                        return new Promise(function (res2) {
                            G.setTimeout(function () { res2(attempt(n + 1)); }, retryDelay);
                        });
                    }
                    return fail(S.EIO, {
                        reason: 'HTTP ' + res.status + ' ' + res.statusText,
                        httpStatus: res.status,
                        url: url
                    });
                }
                return ok(res);
            }, function (err) {
                if (timer) { G.clearTimeout(timer); }
                var isAbort = aborted || (err && err.name === 'AbortError');
                if (isAbort) {
                    return fail(S.EBUSY, { reason: aborted ? 'aborted or timed out' : 'aborted', url: url });
                }
                if (n < triesLeft) {
                    return new Promise(function (res) {
                        G.setTimeout(function () { res(attempt(n + 1)); }, retryDelay);
                    });
                }
                return fail(S.EIO, { reason: 'network error: ' + (err && err.message ? err.message : String(err)), url: url });
            });
        }

        return attempt(0);
    }

    /* =================================================================
     * 2. Typed helpers
     * ============================================================== */

    function checkUrl(url, opts) {
        if (typeof url !== 'string' || url.length === 0) {
            return asyncFail(S.EINVAL, { reason: 'url must be a non-empty string' });
        }
        return null;
    }

    /** fetchJson(url, opts) -> Promise<{status, value: any}> */
    function fetchJson(url, opts) {
        var bad = checkUrl(url, opts);
        if (bad) { return bad; }
        return request(url, opts).then(function (r) {
            if (r.status !== S.OK) { return r; }
            return r.value.text().then(function (text) {
                try {
                    return ok(JSON.parse(text));
                } catch (err) {
                    return fail(S.EBADIMAGE, { reason: 'response is not valid JSON', url: url });
                }
            }, function (err) {
                return fail(S.EIO, { reason: 'failed to read response body: ' + err.message });
            });
        });
    }

    /** fetchText(url, opts) -> Promise<{status, value: string}> */
    function fetchText(url, opts) {
        var bad = checkUrl(url, opts);
        if (bad) { return bad; }
        return request(url, opts).then(function (r) {
            if (r.status !== S.OK) { return r; }
            return r.value.text().then(function (t) { return ok(t); },
                function (err) { return fail(S.EIO, { reason: 'read error: ' + err.message }); });
        });
    }

    /** fetchBlob(url, opts) -> Promise<{status, value: Blob}> */
    function fetchBlob(url, opts) {
        var bad = checkUrl(url, opts);
        if (bad) { return bad; }
        return request(url, opts).then(function (r) {
            if (r.status !== S.OK) { return r; }
            return r.value.blob().then(function (b) { return ok(b); },
                function (err) { return fail(S.EIO, { reason: 'read error: ' + err.message }); });
        });
    }

    /* =================================================================
     * 二进制资源接口（浏览器内核依赖）
     * ============================================================== */

    /**
     * getBinary(url, opts) -> Promise<{status, value:{data, contentType, size, url}}>
     *   一次请求拿全二进制内容 + Content-Type + 字节数 + 最终 URL。
     *   图片/SVG/视频/字体都走这里。
     *
     *   opts: { headers, timeout, signal, retry, mode, credentials }
     *
     *   底层：fetch + response.arrayBuffer()，signal 直接透传原生 AbortSignal。
     */
    function getBinary(url, opts) {
        var bad = checkUrl(url, opts);
        if (bad) { return bad; }
        var o = opts || {};
        return request(url, o).then(function (r) {
            if (r.status !== S.OK) { return r; }
            var res = r.value;
            if (!res.ok) {
                return asyncFail(S.EIO, {
                    reason: 'HTTP ' + res.status + ' ' + (res.statusText || ''),
                    httpStatus: res.status,
                    url: res.url || url
                });
            }
            return res.arrayBuffer().then(function (buf) {
                var ct = '';
                try { ct = res.headers.get('content-type') || ''; } catch (_) {}
                return ok({
                    data: buf,
                    contentType: ct,
                    size: buf.byteLength,
                    url: res.url || url,
                    status: res.status
                });
            }, function (err) {
                return asyncFail(S.EIO, { reason: 'arrayBuffer failed: ' + (err && err.message) });
            });
        });
    }

    /**
     * head(url, opts) -> Promise<{status, value:{ok, status, headers, url, size}}>
     *   只取响应头，用来提前知道 Content-Type / Content-Length。
     */
    function head(url, opts) {
        var bad = checkUrl(url, opts);
        if (bad) { return bad; }
        var o = {};
        if (opts) { Object.keys(opts).forEach(function (k) { o[k] = opts[k]; }); }
        o.method = 'HEAD';
        /* HEAD 不需要 body，但某些 CDN 会拒绝，失败由调用方回退到 getBinary */
        return request(url, o).then(function (r) {
            if (r.status !== S.OK) { return r; }
            var res = r.value;
            var headers = {};
            try {
                res.headers.forEach(function (v, k) { headers[k.toLowerCase()] = v; });
            } catch (_) {}
            var len = parseInt(headers['content-length'] || '0', 10) || 0;
            return ok({
                ok: res.ok,
                status: res.status,
                headers: headers,
                url: res.url || url,
                contentType: headers['content-type'] || '',
                size: len
            });
        });
    }

    /**
     * download(url, opts) -> Promise<{status, value:{data, contentType, size, url}}>
     *   带进度的二进制下载。用于视频/大图的进度条。
     *
     *   opts.onProgress({ loaded, total, percent, speed, phase })
     *        phase: 'connect' | 'download' | 'done'
     *   opts: { headers, timeout, signal, onProgress }
     */
    function download(url, opts) {
        var bad = checkUrl(url, opts);
        if (bad) { return bad; }
        var o = opts || {};
        var report = function (info) {
            if (typeof o.onProgress === 'function') {
                try { o.onProgress(info); } catch (_) {}
            }
        };
        report({ phase: 'connect', loaded: 0, total: 0, percent: 0 });

        var init = {
            method: o.method || 'GET',
            headers: o.headers || {},
            mode: o.mode || 'cors',
            credentials: o.credentials || 'same-origin'
        };
        var controller = null;
        if (typeof G.AbortController === 'function') {
            controller = new G.AbortController();
            init.signal = controller.signal;
            if (o.signal) {
                if (o.signal.aborted) {
                    return asyncFail(S.EBUSY, { reason: 'aborted before start' });
                }
                o.signal.addEventListener('abort', function () {
                    try { controller.abort(); } catch (_) {}
                }, { once: true });
            }
        } else if (o.signal) {
            init.signal = o.signal;
        }

        return G.fetch(url, init).then(function (res) {
            if (!res.ok) {
                return asyncFail(S.EIO, {
                    reason: 'HTTP ' + res.status,
                    httpStatus: res.status,
                    url: res.url || url
                });
            }
            var total = parseInt(res.headers.get('content-length') || '0', 10) || 0;
            var ct = res.headers.get('content-type') || '';

            /* 无法拿到 reader 时退回整块读取 */
            if (!res.body || typeof res.body.getReader !== 'function') {
                return res.arrayBuffer().then(function (buf) {
                    report({ phase: 'done', loaded: buf.byteLength, total: total,
                             percent: 100 });
                    return ok({ data: buf, contentType: ct,
                                size: buf.byteLength, url: res.url || url });
                });
            }

            var reader = res.body.getReader();
            var loaded = 0;
            var chunks = [];
            var t0 = Date.now();
            var lastT = t0, lastB = 0;

            function pump() {
                return reader.read().then(function (r) {
                    if (r.done) {
                        var all = new Uint8Array(loaded);
                        var off = 0;
                        chunks.forEach(function (c) { all.set(c, off); off += c.length; });
                        report({ phase: 'done', loaded: loaded, total: total,
                                 percent: 100 });
                        return ok({
                            data: all.buffer, contentType: ct,
                            size: loaded, url: res.url || url
                        });
                    }
                    chunks.push(r.value);
                    loaded += r.value.length;
                    var now = Date.now();
                    var dt = (now - lastT) / 1000;
                    if (dt >= 0.15) {
                        var speed = (loaded - lastB) / dt;
                        report({
                            phase: 'download',
                            loaded: loaded, total: total,
                            percent: total > 0 ? (loaded / total) * 100 : 0,
                            speed: speed
                        });
                        lastT = now; lastB = loaded;
                    }
                    return pump();
                });
            }
            return pump();
        }).catch(function (err) {
            if (err && err.name === 'AbortError') {
                return asyncFail(S.EBUSY, { reason: 'aborted' });
            }
            return asyncFail(S.EIO, { reason: 'download failed: ' + (err && err.message) });
        });
    }

    /**
     * abort(signal) - 便捷取消：直接调用 signal 所属的 controller.abort()。
     *   实际上 AbortController 的 abort 是它的方法，这里只是包装一层，
     *   让内核可以统一写 Net.abort(signal)。
     */
    function abort(signal) {
        if (!signal) { return CORE.ok(false); }
        /* 标准 AbortSignal 没有 abort 方法，要拿到 controller；
         * 我们给 signal 挂一个 _controller 反向引用（见 Net.abortable）。 */
        if (typeof signal.abort === 'function') {
            try { signal.abort(); return CORE.ok(true); } catch (_) {}
        }
        if (signal._ezntController && typeof signal._ezntController.abort === 'function') {
            try { signal._ezntController.abort(); return CORE.ok(true); } catch (_) {}
        }
        return CORE.fail(S.EINVAL, { reason: 'signal 无法取消（请用 Net.abortable() 创建）' });
    }

    /**
     * abortable() -> { signal, abort }
     *   给内核一个可直接用的取消句柄：
     *     var a = Net.abortable();
     *     Net.getBinary(url, { signal: a.signal });
     *     a.abort();          // 或 Net.abort(a.signal)
     */
    function abortable() {
        if (typeof G.AbortController !== 'function') {
            return { signal: null, abort: function () {} };
        }
        var ctrl = new G.AbortController();
        try {
            Object.defineProperty(ctrl.signal, '_ezntController', {
                value: ctrl, enumerable: false
            });
        } catch (_) {}
        return { signal: ctrl.signal, abort: function () { try { ctrl.abort(); } catch (_) {} } };
    }

    /**
     * refStore - 资源引用计数。
     *   内核挂载一张图时 ref(url)，元素移除时 unref(url)；
     *   计数归零时自动取消该 url 在途的请求（避免无谓流量）。
     *     ref(url, cancelFn) 记录一个可取消句柄
     *     unref(url)         计数 -1，归零时调用 cancelFn
     *     count(url)         当前计数
     */
    var refMap = new Map();
    var refStore = {
        ref: function (url, cancelFn) {
            var e = refMap.get(url) || { n: 0, cancel: null };
            e.n++;
            if (typeof cancelFn === 'function') { e.cancel = cancelFn; }
            refMap.set(url, e);
            return e.n;
        },
        unref: function (url) {
            var e = refMap.get(url);
            if (!e) { return 0; }
            e.n--;
            if (e.n <= 0) {
                if (typeof e.cancel === 'function') {
                    try { e.cancel(); } catch (_) {}
                }
                refMap.delete(url);
                return 0;
            }
            return e.n;
        },
        count: function (url) {
            var e = refMap.get(url);
            return e ? e.n : 0;
        },
        clear: function () { refMap.clear(); }
    };

    /**
     * cache - 简单内存 LRU，供内核复用同一份资源。
     *   get(key)           -> 值 或 undefined
     *   set(key, val, ttl) -> void
     *   has(key)           -> boolean
     *   clear()            -> void
     */
    var cacheMap = new Map();
    var CACHE_MAX = 64;
    var NetCache = {
        get: function (key) {
            var e = cacheMap.get(key);
            if (!e) { return undefined; }
            if (e.expire && e.expire < Date.now()) { cacheMap.delete(key); return undefined; }
            /* LRU：命中后挪到末尾 */
            cacheMap.delete(key);
            cacheMap.set(key, e);
            return e.val;
        },
        set: function (key, val, ttlMs) {
            if (cacheMap.has(key)) { cacheMap.delete(key); }
            cacheMap.set(key, {
                val: val,
                expire: (typeof ttlMs === 'number' && ttlMs > 0) ? (Date.now() + ttlMs) : 0
            });
            while (cacheMap.size > CACHE_MAX) {
                var oldest = cacheMap.keys().next();
                if (oldest.done) { break; }
                cacheMap.delete(oldest.value);
            }
        },
        has: function (key) {
            var e = cacheMap.get(key);
            if (!e) { return false; }
            if (e.expire && e.expire < Date.now()) { cacheMap.delete(key); return false; }
            return true;
        },
        clear: function () { cacheMap.clear(); },
        size: function () { return cacheMap.size; }
    };

    /** fetchArrayBuffer(url, opts) -> Promise<{status, value: ArrayBuffer}> */
    function fetchArrayBuffer(url, opts) {
        var bad = checkUrl(url, opts);
        if (bad) { return bad; }
        return request(url, opts).then(function (r) {
            if (r.status !== S.OK) { return r; }
            return r.value.arrayBuffer().then(function (b) { return ok(b); },
                function (err) { return fail(S.EIO, { reason: 'read error: ' + err.message }); });
        });
    }

    /* =================================================================
     * 3. Script / style loading
     * ============================================================== */

    /**
     * loadScript(src, opts) -> Promise<{status, value: HTMLScriptElement}>
     *   Used for Pyodide and other CDN libraries. Tracks the element so
     *   dispose() can remove it. opts.timeout default 30s.
     */
    function loadScript(src, opts) {
        if (!DOC) { return asyncFail(S.ENOSYS, { reason: 'no document' }); }
        if (typeof src !== 'string' || src.length === 0) {
            return asyncFail(S.EINVAL, { reason: 'src required' });
        }
        var o = opts || {};
        var timeout = (typeof o.timeout === 'number' && o.timeout > 0) ? o.timeout : DEFAULT_TIMEOUT;
        return new Promise(function (resolve) {
            var el = DOC.createElement('script');
            el.src = src;
            if (o.async === false) { el.async = false; }
            if (o.id) { el.id = o.id; }
            var timer = G.setTimeout(function () {
                cleanup();
                resolve(fail(S.EBUSY, { reason: 'script load timed out', src: src }));
            }, timeout);
            function cleanup() {
                G.clearTimeout(timer);
                el.onload = null;
                el.onerror = null;
            }
            el.onload = function () {
                cleanup();
                injected.push(el);
                resolve(ok(el));
            };
            el.onerror = function () {
                cleanup();
                try { el.remove(); } catch (_) { /* ignore */ }
                resolve(fail(S.EIO, { reason: 'script failed to load', src: src }));
            };
            var parent = o.parent || DOC.head || DOC.documentElement;
            parent.appendChild(el);
        });
    }

    /** loadStyle(href, opts) -> Promise<{status, value: HTMLLinkElement}> */
    function loadStyle(href, opts) {
        if (!DOC) { return asyncFail(S.ENOSYS, { reason: 'no document' }); }
        if (typeof href !== 'string' || href.length === 0) {
            return asyncFail(S.EINVAL, { reason: 'href required' });
        }
        var o = opts || {};
        var timeout = (typeof o.timeout === 'number' && o.timeout > 0) ? o.timeout : DEFAULT_TIMEOUT;
        return new Promise(function (resolve) {
            var el = DOC.createElement('link');
            el.rel = 'stylesheet';
            el.href = href;
            if (o.id) { el.id = o.id; }
            var timer = G.setTimeout(function () {
                cleanup();
                resolve(fail(S.EBUSY, { reason: 'style load timed out', href: href }));
            }, timeout);
            function cleanup() {
                G.clearTimeout(timer);
                el.onload = null;
                el.onerror = null;
            }
            el.onload = function () {
                cleanup();
                injected.push(el);
                resolve(ok(el));
            };
            el.onerror = function () {
                cleanup();
                try { el.remove(); } catch (_) { /* ignore */ }
                resolve(fail(S.EIO, { reason: 'style failed to load', href: href }));
            };
            var parent = o.parent || DOC.head || DOC.documentElement;
            parent.appendChild(el);
        });
    }

    /* =================================================================
     * 4. Connectivity
     * ============================================================== */

    var onlineListeners = [];
    var navOnline = (typeof G.navigator !== 'undefined' && G.navigator)
        ? (G.navigator.onLine !== false) : true;

    function isOnline() {
        return ok(navOnline);
    }

    /** onStatus(fn) -> { status, value: handle }  fn(online:boolean) */
    function onStatus(fn) {
        if (typeof fn !== 'function') {
            return fail(S.EINVAL, { reason: 'callback must be a function' });
        }
        if (typeof G.addEventListener !== 'function') {
            return fail(S.ENOSYS, { reason: 'no event target' });
        }
        var handle = 'net' + (onlineListeners.length + 1) + '_' + Date.now();
        var rec = { handle: handle, fn: fn };
        onlineListeners.push(rec);
        var onUp = function () { navOnline = true; safeCall(fn, true); };
        var onDown = function () { navOnline = false; safeCall(fn, false); };
        G.addEventListener('online', onUp);
        G.addEventListener('offline', onDown);
        rec.off = function () {
            G.removeEventListener('online', onUp);
            G.removeEventListener('offline', onDown);
        };
        return ok(handle);
    }

    function safeCall(fn, v) {
        try { fn(v); } catch (err) {
            LOG.error('net status callback threw: ' + (err && err.message));
        }
    }

    /** offStatus(handle) -> { status, value: boolean } */
    function offStatus(handle) {
        for (var i = 0; i < onlineListeners.length; i++) {
            if (onlineListeners[i].handle === handle) {
                onlineListeners[i].off();
                onlineListeners.splice(i, 1);
                return ok(true);
            }
        }
        return fail(S.ENOENT, { reason: 'unknown status handle' });
    }

    /* =================================================================
     * 5. Lifecycle
     * ============================================================== */

    function dispose() {
        for (var i = 0; i < injected.length; i++) {
            try { injected[i].remove(); } catch (_) { /* ignore */ }
        }
        injected = [];
        onlineListeners.forEach(function (r) { r.off(); });
        onlineListeners = [];
        LOG.info('net disposed');
        return ok(true);
    }

    /* =================================================================
     * 6. Public handles
     * ============================================================== */

    var Net = {};
    Net.__isEZNTNet = true;
    Net.version = '1.0.0';
    Net.STATUS = S;

    Net.request = request;
    Net.fetchJson = fetchJson;
    Net.fetchText = fetchText;
    Net.fetchBlob = fetchBlob;
    Net.fetchArrayBuffer = fetchArrayBuffer;
    /* ---- 内核依赖接口 ---- */
    Net.getBinary = getBinary;
    Net.head = head;
    Net.cache = NetCache;
    Net.download = download;
    Net.abort = abort;
    Net.abortable = abortable;
    /* 文本读取统一别名：内核只认 getText；其余保留兼容 */
    Net.getText = fetchText;
    Net.get = fetchText;
    Net.getJSON = fetchJson;
    Net.loadText = fetchText;

    /* 资源引用计数：内核用来在"最后一个引用消失时取消在途请求" */
    Net.refs = refStore;
    Net.loadScript = loadScript;
    Net.loadStyle = loadStyle;
    Net.isOnline = isOnline;
    Net.onStatus = onStatus;
    Net.offStatus = offStatus;
    Net.dispose = dispose;

    CORE.attach('Net', Net);
    LOG.info('platform/net.js 已加载');

}(typeof globalThis !== 'undefined' ? globalThis : this));
