/* =====================================================================
 * EZNT - 生态系统原生技术
 * EznK 架构 | L4 界面层
 *
 *   文件 : js/ui/controls/canvasview.js
 *   模块 : ezn32.ui.controls.CanvasView
 *   层级 : L4 界面层
 *
 * ---------------------------------------------------------------------
 * CanvasView —— 给"内核类"应用（浏览器内核、代码渲染器、图表）用的
 * 可绘制控件。它把一块真实的 <canvas> 嵌进 EZNT 的窗口体系，
 * 因此天然享有窗口层级、裁剪、焦点管理与拖动同步。
 *
 * 对外接口（内核按这套写）：
 *   ctl.getContext('2d')  -> CanvasRenderingContext2D
 *   ctl.setSize(w, h)     -> void        内容变高时调整（同步触发 onResize）
 *   ctl.clear()           -> void
 *   ctl.canvas            -> HTMLCanvasElement
 *
 * 事件转发：
 *   ctl.onMouse(type, x, y, ev)     type: down|up|move|click|dblclick|leave
 *   ctl.onWheel(deltaY, x, y, ev)
 *   ctl.onKey(type, key, ev)        type: down|up
 *   ctl.onResize(w, h)
 *   ctl.setCursor('pointer'|'default'|'text'|...)
 *
 * 坐标约定：x/y 一律是相对 CanvasView 左上角的 CSS 像素。
 * ===================================================================== */

(function (root) {
    'use strict';
    var G = root || (typeof globalThis !== 'undefined' ? globalThis : this);
    if (G.ezn32 && G.ezn32.ui && G.ezn32.ui.controls && G.ezn32.ui.controls.CanvasView) { return; }

    var CORE = G.EznK.Platform.Core;
    var S = CORE.STATUS;
    var LOG = CORE.createLogger('Ezn32/UI:canvasview');

    var CTRL = ezn32.ui.Control;
    var CANVAS = ezn32.ui.canvas;
    var DOM = G.EznK.Platform.DOM;

    /**
     * CanvasView(spec)
     *   spec: { id, x, y, width, height, dpr, background, cursor }
     */
    function CanvasView(spec) {
        var s = spec || {};
        CTRL.call(this, {
            id: s.id,
            x: s.x || 0,
            y: s.y || 0,
            width: s.width || 320,
            height: s.height || 200
        });

        var self = this;
        this.cursor = s.cursor || 'default';
        this.dpr = (typeof s.dpr === 'number' && s.dpr > 0)
            ? s.dpr
            : ((G.devicePixelRatio && G.devicePixelRatio > 0) ? G.devicePixelRatio : 1);
        this.background = typeof s.background === 'string' ? s.background : null;

        /* 回调（内核挂上去） */
        this.onMouse = null;
        this.onWheel = null;
        this.onKey = null;
        this.onResize = null;

        /* 内嵌的 DOM canvas */
        this._el = null;
        this._ctx = null;
        /* 画布缓冲区的 CSS 尺寸（与控件尺寸一致） */
        this._cssW = this.width;
        this._cssH = this.height;

        this._ensureElement();
        /* 延迟同步：addChild 之后才拿得到 owner/surface */
        var self0 = this;
        setTimeout(function () { if (self0._scheduleSync) { self0._scheduleSync(); } }, 0);
    }

    /**
     * _scheduleSync() - 控件被 addChild 之后才拿到 owner/surface，
     * 所以要延迟若干帧持续同步位置，直到位置稳定。
     * 这比"只在 mousemove 时同步"可靠：首次渲染就能对齐。
     */
    CanvasView.prototype._scheduleSync = function () {
        var self = this;
        var tries = 0;
        var MAX = 40;
        function tick() {
            if (!self._el || self.disposed) { return; }
            try { self._syncPosition(); } catch (_) {}
            tries++;
            if (tries < MAX) { schedule(tick); }
        }
        function schedule(fn) {
            /* 用 setTimeout 而不是 rAF：rAF 在页面不可见或
             * 被其他渲染抢占时会延迟很大，定位会明显滞后。 */
            if (typeof G.setTimeout === 'function') { G.setTimeout(fn, 16); }
            else if (G.requestAnimationFrame) { G.requestAnimationFrame(fn); }
        }
        schedule(tick);
    };

    CanvasView.prototype = Object.create(CTRL.prototype);
    CanvasView.prototype.constructor = CanvasView;

    /* =================================================================
     * DOM 元素生命周期
     * ============================================================== */

    /** _ensureElement() - 创建真实 canvas 并挂到桌面根节点上 */
    CanvasView.prototype._ensureElement = function () {
        if (this._el) { return this._el; }
        var created = DOM.create('canvas', {
            styles: {
                display: 'block',
                position: 'absolute',
                left: '0px',
                top: '0px',
                margin: '0',
                padding: '0',
                border: '0',
                outline: 'none',
                zIndex: '3'
            }
        }, 'root');
        if (created.status !== S.OK) {
            LOG.error('无法创建 canvas 元素: ' + created.reason);
            return null;
        }
        var el = created.value;
        el.setAttribute('tabindex', '0');
        this._el = el;
        this.canvas = el;
        try {
            this._ctx = el.getContext('2d', { alpha: true });
        } catch (_) {
            this._ctx = null;
        }
        this._bindDomEvents();
        this._applySize();
        return el;
    };

    /** 把 CSS 尺寸 + dpr 应用到 canvas 缓冲区 */
    CanvasView.prototype._applySize = function () {
        if (!this._el) { return; }
        var w = Math.max(1, Math.round(this._cssW));
        var h = Math.max(1, Math.round(this._cssH));
        var dpr = this.dpr || 1;
        this._el.style.width = w + 'px';
        this._el.style.height = h + 'px';
        var bw = Math.max(1, Math.round(w * dpr));
        var bh = Math.max(1, Math.round(h * dpr));
        if (this._el.width !== bw) { this._el.width = bw; }
        if (this._el.height !== bh) { this._el.height = bh; }
        if (this._ctx) {
            try { this._ctx.setTransform(dpr, 0, 0, dpr, 0, 0); } catch (_) {}
        }
    };

    /**
     * _syncPosition() - 把 canvas 对齐到控件在屏幕上的真实位置。
     *   控件坐标体系由 Control.paint 的绝对原点决定，
     *   这里用 absolutePosition() 取到相对桌面根节点的偏移。
     */
    CanvasView.prototype._syncPosition = function () {
        if (!this._el) { LOG.error('sync: no element'); return; }
        var ab = this.absolutePosition ? this.absolutePosition() : { x: this.x, y: this.y };
        /* Control 的祖先链最终挂在窗口 surface 上，surface 自己可能是 fixed。
         * owner 只有在控件被 addChild 之后才存在，所以这里要沿 parent 链找。 */
        var surf = null;
        var owner = this.owner;
        if (!owner) {
            var n = this;
            while (n && !surf) {
                if (n.element) { surf = n.element; }
                else if (n.canvas) { surf = n.canvas; }
                n = n.parent;
            }
        }
        if (owner && owner.element) { surf = owner.element; }
        else if (owner && owner.canvas) { surf = owner.canvas; }
        var offX = 0, offY = 0, zBase = 10;
        if (surf && surf.getBoundingClientRect) {
            var r = surf.getBoundingClientRect();
            offX = r.left;
            offY = r.top;
            var zz = parseInt(surf.style.zIndex, 10);
            if (zz) { zBase = zz; }
        }
        this._el.style.position = 'fixed';
        this._el.style.left = Math.round(offX + ab.x) + 'px';
        this._el.style.top = Math.round(offY + ab.y) + 'px';
        this._el.style.zIndex = String(zBase + 2);
        this._el.style.cursor = this.cursor;
        if (this.background) { this._el.style.background = this.background; }
    };

    /* =================================================================
     * 公开接口（内核用）
     * ============================================================== */

    CanvasView.prototype.getContext = function (kind) {
        if (!this._el) { this._ensureElement(); }
        if (!this._ctx && this._el) {
            try { this._ctx = this._el.getContext(kind || '2d'); } catch (_) {}
        }
        return this._ctx;
    };

    CanvasView.prototype.setSize = function (w, h) {
        var changed = (w !== this._cssW || h !== this._cssH);
        this.width = Math.max(1, Math.round(w));
        this.height = Math.max(1, Math.round(h));
        this._cssW = this.width;
        this._cssH = this.height;
        this._applySize();
        this._syncPosition();
        if (changed && typeof this.onResize === 'function') {
            try { this.onResize(this.width, this.height); } catch (_) {}
        }
        return this;
    };

    CanvasView.prototype.clear = function () {
        var ctx = this.getContext('2d');
        if (!ctx) { return; }
        try { ctx.clearRect(0, 0, this._cssW, this._cssH); } catch (_) {}
    };

    /**
     * setRect(x, y, w, h) - 一次性改位置和尺寸。
     * 内核做布局时常用：重排后整体更新。
     */
    CanvasView.prototype.setRect = function (x, y, w, h) {
        var changed = (x !== this.x || y !== this.y ||
                       w !== this.width || h !== this.height);
        if (typeof x === 'number') { this.x = x; }
        if (typeof y === 'number') { this.y = y; }
        if (typeof w === 'number') { this._cssW = Math.max(1, Math.round(w)); this.width = this._cssW; }
        if (typeof h === 'number') { this._cssH = Math.max(1, Math.round(h)); this.height = this._cssH; }
        this._applySize();
        this._syncPosition();
        if (changed && typeof this.onResize === 'function') {
            try { this.onResize(this.width, this.height); } catch (_) {}
        }
        return this;
    };

    /** getSize() -> { width, height } */
    CanvasView.prototype.getSize = function () {
        return { width: this.width, height: this.height };
    };

    /** toDataURL(type) - 截帧（内核做"图片另存为"用） */
    CanvasView.prototype.toDataURL = function (type) {
        if (!this._el) { return ''; }
        try { return this._el.toDataURL(type || 'image/png'); } catch (_) { return ''; }
    };

    /** 手动触发一次位置同步（窗口拖动后内核可主动调） */
    CanvasView.prototype.sync = function () {
        this._syncPosition();
        return this;
    };

    CanvasView.prototype.setCursor = function (name) {
        this.cursor = name || 'default';
        if (this._el) { this._el.style.cursor = this.cursor; }
        return this;
    };

    /** focus() - 让 canvas 接收键盘事件 */
    CanvasView.prototype.focusInput = function () {
        if (!this._el) { return; }
        try { this._el.focus({ preventScroll: true }); } catch (_) {}
    };

    /* =================================================================
     * 事件转发
     * ============================================================== */

    CanvasView.prototype._bindDomEvents = function () {
        var self = this;
        var el = this._el;
        if (!el) { return; }

        function local(ev) {
            var r = el.getBoundingClientRect();
            return { x: ev.clientX - r.left, y: ev.clientY - r.top };
        }
        function fireMouse(type, ev) {
            if (typeof self.onMouse !== 'function') { return; }
            var p = local(ev);
            try { self.onMouse(type, p.x, p.y, ev); } catch (err) {
                LOG.error('onMouse 抛出: ' + (err && err.message));
            }
        }

        el.addEventListener('mousedown', function (ev) {
            try { el.focus({ preventScroll: true }); } catch (_) {}
            fireMouse('down', ev);
            ev.preventDefault();
        });
        el.addEventListener('mouseup', function (ev) { fireMouse('up', ev); });
        el.addEventListener('mousemove', function (ev) { fireMouse('move', ev); });
        el.addEventListener('click', function (ev) { fireMouse('click', ev); });
        el.addEventListener('dblclick', function (ev) { fireMouse('dblclick', ev); });
        el.addEventListener('mouseleave', function (ev) { fireMouse('leave', ev); });
        el.addEventListener('contextmenu', function (ev) {
            ev.preventDefault();
            fireMouse('contextmenu', ev);
        });

        el.addEventListener('wheel', function (ev) {
            if (typeof self.onWheel !== 'function') { return; }
            var p = local(ev);
            try { self.onWheel(ev.deltaY || 0, p.x, p.y, ev); } catch (err) {
                LOG.error('onWheel 抛出: ' + (err && err.message));
            }
            ev.preventDefault();
        }, { passive: false });

        el.addEventListener('keydown', function (ev) {
            if (typeof self.onKey !== 'function') { return; }
            try { self.onKey('down', ev.key, ev); } catch (err) {
                LOG.error('onKey 抛出: ' + (err && err.message));
            }
        });
        el.addEventListener('keyup', function (ev) {
            if (typeof self.onKey !== 'function') { return; }
            try { self.onKey('up', ev.key, ev); } catch (err) {
                LOG.error('onKey 抛出: ' + (err && err.message));
            }
        });
        /* 文本输入（输入法上屏 / 粘贴）走这里 */
        el.addEventListener('keypress', function (ev) {
            if (typeof self.onKey !== 'function') { return; }
            if (typeof ev.key === 'string' && ev.key.length === 1) {
                try { self.onKey('char', ev.key, ev); } catch (_) {}
            }
        });
    };

    /* =================================================================
     * Control 协议实现
     * ============================================================== */

    /** onPaint - canvas 是独立 DOM 元素，控件本身只留空 */
    CanvasView.prototype.onPaint = function (dc) {
        /* 用主题色打底，避免透明处看见桌面 */
        var th = ezn32.ui.res.theme().value;
        ezn32.api.gdi.FillRect(dc, 0, 0, this.width, this.height,
            this.background || th.windowBody);
    };

    /** onMessage - 窗口移动/缩放/重绘时同步 DOM canvas 的位置与尺寸 */
    CanvasView.prototype.onMessage = function (msg) {
        var r = CTRL.prototype.onMessage.call(this, msg);
        if (!this._el) { return r; }
        /* 任何事件都顺手同步一次位置 —— 这是最可靠的时机：
         * 控件只要收到任何消息，说明它已经挂进控件树了。 */
        try { this._syncPosition(); } catch (_) {}
        if (msg.type === 'layout') {
            this.setSize(this.width, this.height);
        }
        return r;
    };

    /**
     * onPaint - 每次重绘时也同步位置。
     * 这是最保险的钩子：控件被真正绘制出来时，owner/surface 一定就绪。
     */
    CanvasView.prototype.paint = function (dc) {
        if (CTRL.prototype.paint) { CTRL.prototype.paint.call(this, dc); }
        else if (this.onPaint) { this.onPaint(dc); }
        try { this._syncPosition(); } catch (_) {}
    };

    /** dispose - 移除 DOM 元素，避免残留 */
    CanvasView.prototype.dispose = function () {
        if (this._el) {
            try { DOM.remove(this._el); } catch (_) {}
            this._el = null;
            this._ctx = null;
            this.canvas = null;
        }
        if (CTRL.prototype.dispose) { CTRL.prototype.dispose.call(this); }
    };

    /* =================================================================
     * 导出
     * ============================================================== */

    if (!G.ezn32.ui.controls) { G.ezn32.ui.controls = {}; }
    G.ezn32.ui.controls.CanvasView = CanvasView;

    LOG.info('js/ui/controls/canvasview.js 已加载');

}(typeof globalThis !== 'undefined' ? globalThis : this));
