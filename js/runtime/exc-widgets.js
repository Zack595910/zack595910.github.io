/* =====================================================================
 * EZNT - 生态系统原生技术
 * EznK 架构 | L2 运行时层
 *
 *   文件 : js/runtime/exc-widgets.js
 *   模块 : EznK.Runtime.excWidgets
 *   层级 : L2 运行时层
 *
 * ---------------------------------------------------------------------
 * EXC 扩展控件 —— 给 .exc 应用用的 4 个高级控件
 * ---------------------------------------------------------------------
 *   progress : 进度条
 *   output   : 输出框（滚动文本，只读）
 *   tabs     : 标签页容器（多页切换）
 *   scroll   : 滚动容器（内容超出可滚动）
 *
 * 每个控件都是 ui.Control 的子类，可直接 addChild 到 .exc 的窗口里。
 * ===================================================================== */

(function (root) {
    'use strict';
    var G = root || (typeof globalThis !== 'undefined' ? globalThis : this);
    if (G.EznK && G.EznK.Runtime && G.EznK.Runtime.excWidgets) { return; }

    var CORE = G.EznK.Platform.Core;
    var S = CORE.STATUS;
    var LOG = CORE.createLogger('EznK/L2:excWidgets');

    var ui = G.ezn32.ui;
    var Control = ui.Control;
    var GDI = G.ezn32.api.gdi;

    function res() { return ui.res; }
    function theme() { return res().theme().value; }

    /* =================================================================
     * 1. Progress —— 进度条
     * ============================================================== */

    function Progress(spec) {
        var s = spec || {};
        Control.call(this, {
            id: s.id,
            x: s.x || 0, y: s.y || 0,
            width: s.width || 220, height: s.height || 20
        });
        this.value = (typeof s.value === 'number') ? s.value : 0;   /* 0..1 */
        this.text = s.text || '';
        this.showText = s.showText !== false;
        this.barColor = s.color || null;
        this.indeterminate = s.indeterminate === true;
        this._phase = 0;
        if (this.indeterminate) {
            var self = this;
            this._timer = setInterval(function () {
                self._phase = (self._phase + 0.04) % 1;
                self.invalidate();
            }, 40);
        }
    }
    Progress.prototype = Object.create(Control.prototype);
    Progress.prototype.constructor = Progress;

    Progress.prototype.setValue = function (v) {
        this.value = Math.max(0, Math.min(1, Number(v) || 0));
        this.invalidate();
        return this;
    };
    Progress.prototype.getValue = function () { return this.value; };
    Progress.prototype.onPaint = function (dc) {
        var th = theme();
        /* 背景槽 */
        GDI.FillRect(dc, 0, 0, this.width, this.height, th.inputBg || th.surfaceAlt || '#2a2a2a');
        GDI.DrawRect(dc, 0, 0, this.width, this.height, th.border, 1);
        var innerW = this.width - 4;
        if (this.indeterminate) {
            var bw = Math.max(30, innerW * 0.3);
            var bx = Math.round(this._phase * (innerW + bw)) - bw;
            bx = Math.max(0, bx);
            GDI.FillRect(dc, 2 + bx, 2, Math.min(bw, this.width - 4 - bx), this.height - 4,
                this.barColor || th.accent);
        } else {
            var fw = Math.round(innerW * this.value);
            if (fw > 0) {
                GDI.FillRect(dc, 2, 2, fw, this.height - 4,
                    this.barColor || th.accent);
            }
        }
        if (this.showText) {
            GDI.SelectObject(dc, res().font('small'));
            GDI.SetTextColor(dc, th.text);
            GDI.SetTextAlign(dc, 'center');
            var label = this.text || (Math.round(this.value * 100) + '%');
            GDI.DrawText(dc, label, this.width / 2,
                Math.round((this.height - 11) / 2));
            GDI.SetTextAlign(dc, 'left');
        }
    };
    Progress.prototype.dispose = function () {
        if (this._timer) { clearInterval(this._timer); }
        if (Control.prototype.dispose) { Control.prototype.dispose.call(this); }
    };

    /* =================================================================
     * 2. Output —— 输出框（只读滚动文本）
     * ============================================================== */

    function Output(spec) {
        var s = spec || {};
        Control.call(this, {
            id: s.id,
            x: s.x || 0, y: s.y || 0,
            width: s.width || 400, height: s.height || 200
        });
        this.lines = [];
        this.scrollTop = 0;
        this.maxLines = 2000;
        this.clipChildren = true;
        this.readOnly = true;
        this._ctxMenu = null;
        if (s.text) { this.setLines(String(s.text).split('\n')); }
    }
    Output.prototype = Object.create(Control.prototype);
    Output.prototype.constructor = Output;

    Output.prototype.setLines = function (lines) {
        this.lines = Array.isArray(lines) ? lines.slice(0) : [];
        this._clamp();
        this.invalidate();
        return this;
    };
    Output.prototype.setText = function (text) {
        this.lines = String(text === undefined ? '' : text).split('\n');
        this._clamp();
        this.invalidate();
        return this;
    };
    Output.prototype.append = function (line) {
        var add = String(line === undefined ? '' : line).split('\n');
        for (var i = 0; i < add.length; i++) { this.lines.push(add[i]); }
        if (this.lines.length > this.maxLines) {
            this.lines.splice(0, this.lines.length - this.maxLines);
        }
        /* 自动滚到底 */
        this.scrollTop = Math.max(0, this.lines.length - this._pageLines());
        this.invalidate();
        return this;
    };
    Output.prototype.clear = function () {
        this.lines = [];
        this.scrollTop = 0;
        this.invalidate();
        return this;
    };
    Output.prototype.getValue = function () { return this.lines.join('\n'); };
    Output.prototype._pageLines = function () {
        var font = res().font('small');
        var lineH = font ? Math.round(font.size * 1.35) : 15;
        return Math.max(1, Math.floor((this.height - 8) / lineH));
    };
    Output.prototype._clamp = function () {
        var page = this._pageLines();
        var max = Math.max(0, this.lines.length - page);
        if (this.scrollTop > max) { this.scrollTop = max; }
        if (this.scrollTop < 0) { this.scrollTop = 0; }
    };
    Output.prototype.onPaint = function (dc) {
        var th = theme();
        GDI.FillRect(dc, 0, 0, this.width, this.height, th.inputBg || '#1a1a1a');
        GDI.DrawRect(dc, 0, 0, this.width, this.height, th.border, 1);

        var font = res().font('small');
        GDI.SelectObject(dc, font);
        var lineH = Math.round(font.size * 1.35);
        var page = this._pageLines();

        for (var i = 0; i < page; i++) {
            var idx = this.scrollTop + i;
            if (idx >= this.lines.length) { break; }
            var line = this.lines[idx];
            var color = th.text;
            if (line.indexOf('ERROR') >= 0 || line.indexOf('错误') >= 0) { color = '#ff6b6b'; }
            else if (line.indexOf('WARN') >= 0 || line.indexOf('警告') >= 0) { color = '#ffd166'; }
            else if (line.indexOf('OK') >= 0 || line.indexOf('成功') >= 0) { color = '#6bff9e'; }
            GDI.SetTextColor(dc, color);
            GDI.DrawTextTruncated(dc, line, 6, 4 + i * lineH, this.width - 14);
        }

        /* 滚动条指示 */
        var total = this.lines.length;
        if (total > page) {
            var trackH = this.height - 8;
            var barH = Math.max(20, Math.round(trackH * page / total));
            var maxScroll = total - page;
            var pos = maxScroll > 0 ? (this.scrollTop / maxScroll) : 0;
            var barY = 4 + Math.round((trackH - barH) * pos);
            GDI.FillRect(dc, this.width - 6, barY, 4, barH, th.border);
        }
    };
    Output.prototype.onControlMessage = function (msg) {
        if (msg.type === 'wheel') {
            var d = msg.data || {};
            var dy = d.deltaY || 0;
            var step = dy > 0 ? 3 : (dy < 0 ? -3 : 0);
            var max = Math.max(0, this.lines.length - this._pageLines());
            this.scrollTop = Math.max(0, Math.min(max, this.scrollTop + step));
            this.invalidate();
            return 'scroll';
        }
        return Control.prototype.onControlMessage.call(this, msg);
    };

    /* =================================================================
     * 3. Scroll —— 滚动容器
     * ============================================================== */

    function Scroll(spec) {
        var s = spec || {};
        Control.call(this, {
            id: s.id,
            x: s.x || 0, y: s.y || 0,
            width: s.width || 400, height: s.height || 300
        });
        this.scrollTop = 0;
        this.scrollLeft = 0;
        this.contentHeight = s.contentHeight || 0;   /* 内容总高，由外部设置 */
        this.contentWidth = s.contentWidth || 0;
        this.clipChildren = true;
    }
    Scroll.prototype = Object.create(Control.prototype);
    Scroll.prototype.constructor = Scroll;

    Scroll.prototype.setContentSize = function (w, h) {
        this.contentWidth = Math.max(0, w || 0);
        this.contentHeight = Math.max(0, h || 0);
        this._clamp();
        this.invalidate();
        return this;
    };
    Scroll.prototype._clamp = function () {
        var maxY = Math.max(0, (this.contentHeight || this._autoHeight()) - this.height);
        var maxX = Math.max(0, (this.contentWidth || 0) - this.width);
        if (this.scrollTop > maxY) { this.scrollTop = maxY; }
        if (this.scrollTop < 0) { this.scrollTop = 0; }
        if (this.scrollLeft > maxX) { this.scrollLeft = maxX; }
        if (this.scrollLeft < 0) { this.scrollLeft = 0; }
    };
    Scroll.prototype._autoHeight = function () {
        var max = 0;
        for (var i = 0; i < this.children.length; i++) {
            var c = this.children[i];
            max = Math.max(max, (c.y || 0) + (c.height || 0));
        }
        return max;
    };
    Scroll.prototype.onPaint = function (dc) {
        var th = theme();
        GDI.FillRect(dc, 0, 0, this.width, this.height, th.windowBody || th.surface);
        GDI.DrawRect(dc, 0, 0, this.width, this.height, th.border, 1);
        /* 滚动条 */
        var content = this.contentHeight || this._autoHeight();
        if (content > this.height) {
            var trackH = this.height - 8;
            var barH = Math.max(20, Math.round(trackH * this.height / content));
            var maxScroll = content - this.height;
            var pos = maxScroll > 0 ? (this.scrollTop / maxScroll) : 0;
            var barY = 4 + Math.round((trackH - barH) * pos);
            GDI.FillRect(dc, this.width - 8, barY, 5, barH, th.border);
        }
    };
    Scroll.prototype.paint = function (dc) {
        /* 覆盖父类：在 SetOrigin 之前做 clip，再画子控件（子控件 y 要减去 scrollTop） */
        if (!this.visible || this.disposed) { return; }
        GDI.SaveDC(dc);
        var prevOrigin = dc.origin || { x: 0, y: 0 };
        var absX = prevOrigin.x + (this.x || 0);
        var absY = prevOrigin.y + (this.y || 0);
        GDI.ClipRect(dc, (this.x || 0), (this.y || 0), this.width, this.height);
        GDI.SetOrigin(dc, absX, absY);
        try {
            if (typeof this.onPaint === 'function') { this.onPaint(dc); }
            /* 子控件按 scrollTop 位移 */
            var saved = [];
            for (var i = 0; i < this.children.length; i++) {
                var ch = this.children[i];
                if (typeof ch.y !== 'number') { saved.push(null); continue; }
                saved.push(ch.y);
                ch.y = ch.y - this.scrollTop;
                _paintChild(ch, dc);
                ch.y = saved[i];
            }
        } catch (err) {
            LOG.error('Scroll paint 抛出: ' + (err && err.message));
        }
        GDI.RestoreDC(dc);
    };
    function _paintChild(ch, dc) {
        if (ch && typeof ch.paint === 'function') { ch.paint(dc); }
    }
    Scroll.prototype.onControlMessage = function (msg) {
        if (msg.type === 'wheel') {
            var d = msg.data || {};
            var dy = d.deltaY || 0;
            var step = dy > 0 ? 40 : (dy < 0 ? -40 : 0);
            this.scrollTop += step;
            this._clamp();
            this.invalidate();
            return 'scroll';
        }
        return Control.prototype.onControlMessage.call(this, msg);
    };

    /* =================================================================
     * 4. Tabs —— 标签页容器
     * ============================================================== */

    function Tabs(spec) {
        var s = spec || {};
        Control.call(this, {
            id: s.id,
            x: s.x || 0, y: s.y || 0,
            width: s.width || 400, height: s.height || 300
        });
        this.tabHeight = 26;
        this.tabs = [];          /* { id, title, content: Control[] } */
        this.activeIndex = 0;
        this.clipChildren = true;
    }
    Tabs.prototype = Object.create(Control.prototype);
    Tabs.prototype.constructor = Tabs;

    Tabs.prototype.addTab = function (id, title, contentControl) {
        this.tabs.push({ id: id, title: title, content: contentControl || null });
        this._layoutTabs();
        this.invalidate();
        return this;
    };
    Tabs.prototype.setActive = function (index) {
        if (index < 0 || index >= this.tabs.length) { return this; }
        this.activeIndex = index;
        this._layoutTabs();
        this.invalidate();
        return this;
    };
    Tabs.prototype.getActive = function () {
        return this.tabs[this.activeIndex] || null;
    };
    Tabs.prototype._layoutTabs = function () {
        /* 内容控件铺满主体区 */
        for (var i = 0; i < this.tabs.length; i++) {
            var c = this.tabs[i].content;
            if (!c) { continue; }
            c.x = 0;
            c.y = this.tabHeight;
            c.width = this.width;
            c.height = Math.max(20, this.height - this.tabHeight);
        }
    };
    Tabs.prototype.onPaint = function (dc) {
        var th = theme();
        GDI.FillRect(dc, 0, 0, this.width, this.height, th.windowBody || th.surface);
        GDI.SelectObject(dc, res().font('ui'));
        var tabW = this.tabs.length ? Math.max(80, Math.min(140, Math.floor(this.width / this.tabs.length))) : 100;
        for (var i = 0; i < this.tabs.length; i++) {
            var tx = i * tabW;
            var active = (i === this.activeIndex);
            GDI.FillRect(dc, tx, 0, tabW, this.tabHeight,
                active ? th.accent : (th.surfaceAlt || th.surface));
            GDI.SetTextColor(dc, active ? '#fff' : th.text);
            GDI.SetTextAlign(dc, 'center');
            GDI.DrawText(dc, this.tabs[i].title || '',
                tx + tabW / 2, Math.round((this.tabHeight - 12) / 2));
            GDI.SetTextAlign(dc, 'left');
        }
        GDI.DrawRect(dc, 0, 0, this.width, this.height, th.border, 1);
    };
    Tabs.prototype.onControlMessage = function (msg) {
        if (msg.type === 'click') {
            var d = msg.data || {};
            var x = d.x || (d.event ? d.event.offsetX : 0);
            var y = d.y || (d.event ? d.event.offsetY : 0);
            if (y <= this.tabHeight) {
                var tabW = this.tabs.length ? Math.max(80, Math.min(140, Math.floor(this.width / this.tabs.length))) : 100;
                var idx = Math.floor(x / tabW);
                if (idx >= 0 && idx < this.tabs.length) {
                    this.setActive(idx);
                    return 'tab';
                }
            }
        }
        return Control.prototype.onControlMessage.call(this, msg);
    };

    /* =================================================================
     * 5. 导出
     * ============================================================== */

    var ExcWidgets = {
        version: '1.0.0',
        Progress: Progress,
        Output: Output,
        Scroll: Scroll,
        Tabs: Tabs
    };

    if (!G.EznK.Runtime) { G.EznK.Runtime = {}; }
    G.EznK.Runtime.excWidgets = ExcWidgets;
    if (G.ezn32 && G.ezn32.ui && G.ezn32.ui.controls) {
        G.ezn32.ui.controls.Progress = Progress;
        G.ezn32.ui.controls.Output = Output;
        G.ezn32.ui.controls.Scroll = Scroll;
        G.ezn32.ui.controls.Tabs = Tabs;
    }

    LOG.info('js/runtime/exc-widgets.js 已加载 (Progress/Output/Scroll/Tabs)');

}(typeof globalThis !== 'undefined' ? globalThis : this));
