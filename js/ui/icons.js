/* =====================================================================
 * EZNT - 生态系统原生技术
 * EznK 架构 | L4 界面层
 *
 *   文件 : js/ui/icons.js
 *   模块 : EznK.Ui.Icons
 *   层级 : L4 界面层
 *
 * ---------------------------------------------------------------------
 * Fluent 风格 SVG 图标库（对齐 Windows 11 视觉）
 * ---------------------------------------------------------------------
 * 设计规格：
 *   · 32×32 网格（比 24 留出更精细的细节空间）
 *   · 每个图标 2–5 层：投影 / 底形渐变 / 高光 / 细节描边
 *   · 线性渐变（g）：{ from, to, angle } 生成 CanvasGradient
 *   · 柔和投影：offsetY 1.2 / blur 1.8 / 透明度 0.28
 *   · 圆角统一 3–4，线宽 1.5–2.0，端点圆头
 *   · 全部可着色：main 色系跟随系统强调色
 *
 * 渲染接口（供 GDI 调用）：
 *   Icons.drawOn(ctx, name, size, pal, ox, oy)
 *   Icons.draw(dc, name, x, y, size, color)
 *   Icons.dataUrl(name, size, color)
 * ===================================================================== */

(function (root) {
    'use strict';
    var G = root || (typeof globalThis !== 'undefined' ? globalThis : this);
    if (G.EznK && G.EznK.Ui && G.EznK.Ui.Icons) { return; }

    var CORE = G.EznK.Platform.Core;
    var LOG = CORE.createLogger('EznK/L4:icons');

    var VIEW = 32;

    /* =================================================================
     * 1. 图标数据
     * --------------------------------------------------------------
     * 每个图标 = 层数组，从前到后绘制。
     * 层字段：
     *   d       SVG path
     *   fill    填充色键或渐变 {g:'名字', from:'键', to:'键', a1?, a2?}
     *   stroke  描边色键
     *   w       描边宽度
     *   shadow  是否带柔和投影
     * ============================================================== */

    var P = {};

    /* ---------------- 文件与目录 ---------------- */

    /* Win11 文件夹：后板深一档 + 前板浅一档 + 极淡的高光线，
     * 不用外投影，靠明度差做层次。 */
    P.folder = [
        /* 后板（更深、带折角） */
        { d: 'M4.2 10.4a2.6 2.6 0 0 1 2.6-2.6h5.6a2 2 0 0 1 1.5.7l1.9 2.3h9.6a2.6 2.6 0 0 1 2.6 2.6v11.4a2.6 2.6 0 0 1-2.6 2.6H6.8a2.6 2.6 0 0 1-2.6-2.6z',
          fill: 'folderBack' },
        /* 前板（浅一档，圆角更大） */
        { d: 'M4.2 15.2h23.8v9.4a2.6 2.6 0 0 1-2.6 2.6H6.8a2.6 2.6 0 0 1-2.6-2.6z',
          fill: { g: 'v', from: 'folderFront', to: 'folderFront2' } },
        /* 顶部高光细线 */
        { d: 'M4.2 15.4h23.8', stroke: 'folderHi', w: 0.8 },
        /* 标签页的亮边 */
        { d: 'M7.2 8.6h5.4a1.6 1.6 0 0 1 1.2.6l1.4 1.7',
          stroke: 'folderHi', w: 0.9 }
    ];

    P.folderOpen = [
        { d: 'M4 10.4a2.6 2.6 0 0 1 2.6-2.6h5.4a2 2 0 0 1 1.5.7l1.8 2.2h9.4a2.6 2.6 0 0 1 2.6 2.6v2.6H4z',
          fill: 'folderBack' },
        { d: 'M6 15.9h23.6l-2.4 8.4a2.6 2.6 0 0 1-2.5 1.9H6.9a2.6 2.6 0 0 1-2.5-3.2z',
          fill: { g: 'v', from: 'folderFront', to: 'folderFront2' } },
        { d: 'M6 16.1h23.6', stroke: 'folderHi', w: 0.8 }
    ];

    /* 具象文件：白纸 + 右上折角 + 三条文字线（Win11 文档图标语言） */
    P.file = [
        /* 纸张主体（带折角缺口） */
        { d: 'M7.4 3.6h10.2l7 7v17.4a2.6 2.6 0 0 1-2.6 2.6H7.4a2.6 2.6 0 0 1-2.6-2.6V6.2a2.6 2.6 0 0 1 2.6-2.6z',
          fill: { g: 'v', from: 'paperTop', to: 'paperBottom' } },
        /* 折角三角（比纸张略深） */
        { d: 'M17.6 3.6l7 7h-4.6a2.4 2.4 0 0 1-2.4-2.4z',
          fill: 'paperFold' },
        /* 文字线三条 */
        { d: 'M9.8 16h11.4M9.8 20h11.4M9.8 24h7',
          stroke: 'paperLine', w: 1.5 },
        /* 右侧一道极淡的边（提亮） */
        { d: 'M22.6 11.4v18.2', stroke: 'paperEdge', w: 0.7 }
    ];

    /* 文本文档：白纸 + 折角 + 五行文字 */
    P.text = [
        { d: 'M7.4 3.6h10.2l7 7v17.4a2.6 2.6 0 0 1-2.6 2.6H7.4a2.6 2.6 0 0 1-2.6-2.6V6.2a2.6 2.6 0 0 1 2.6-2.6z',
          fill: { g: 'v', from: 'paperTop', to: 'paperBottom' } },
        { d: 'M17.6 3.6l7 7h-4.6a2.4 2.4 0 0 1-2.4-2.4z', fill: 'paperFold' },
        { d: 'M9.8 14.6h11.4M9.8 18h11.4M9.8 21.4h11.4M9.8 24.8h11.4M9.8 28.2h7',
          stroke: 'paperLine', w: 1.3 }
    ];

    P.image = [
        /* 相框 */
        { d: 'M5.4 6.4h21.2a2.8 2.8 0 0 1 2.8 2.8v15.6a2.8 2.8 0 0 1-2.8 2.8H5.4a2.8 2.8 0 0 1-2.8-2.8V9.2a2.8 2.8 0 0 1 2.8-2.8z',
          fill: { g: 'v', from: 'photoSky1', to: 'photoSky2' } },
        /* 太阳 */
        { d: 'M11.4 12.6a2.6 2.6 0 1 1-5.2 0 2.6 2.6 0 0 1 5.2 0z',
          fill: 'photoSun' },
        /* 远山 */
        { d: 'M2.6 22.4l7.2-7.4 5.2 5 3.4-3.2 6.4 6.2v4.6H2.6z',
          fill: 'photoHill1' },
        /* 近山 */
        { d: 'M2.6 25.4l6-4.6 5.4 3.6 4-2.8 9.4 6.4v1.4H2.6z',
          fill: 'photoHill2' }
    ];

    P.video = [
        /* 屏幕 */
        { d: 'M5 6.4h22a2.8 2.8 0 0 1 2.8 2.8v14.4a2.8 2.8 0 0 1-2.8 2.8H5a2.8 2.8 0 0 1-2.8-2.8V9.2A2.8 2.8 0 0 1 5 6.4z',
          fill: { g: 'v', from: 'vidDark1', to: 'vidDark2' } },
        /* 播放三角（带白边） */
        { d: 'M13.6 11.6l8.4 5-8.4 5z', fill: 'vidPlay' },
        /* 底部进度条 */
        { d: 'M5.4 26.6h14.2', stroke: 'vidBar', w: 1.6 },
        { d: 'M5.4 26.6h6', stroke: 'vidBarFill', w: 1.6 },
        /* 支架 */
        { d: 'M12.4 29.4h7.2', stroke: 'vidStand', w: 1.6 }
    ];

    P.audio = [
        /* 双音符 */
        { d: 'M12.4 22.4V9.4l11-2.6v12.8', stroke: 'musStem', w: 2.2 },
        /* 符头 1 */
        { d: 'M12.4 22.4a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
          fill: { g: 'v', from: 'musHead1', to: 'musHead2' } },
        /* 符头 2 */
        { d: 'M23.4 19.6a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
          fill: { g: 'v', from: 'musHead1', to: 'musHead2' } },
        /* 连梁 */
        { d: 'M12.4 9.4l11-2.6', stroke: 'musStem', w: 2.6 },
        /* 高光 */
        { d: 'M13.4 10.4l8.8-2', stroke: 'musHi', w: 0.8 }
    ];

    P.archive = [
        { d: 'M6.4 6h19.2a2 2 0 0 1 2 2v4H4.4V8a2 2 0 0 1 2-2z',
          fill: { g: 'v', from: 'mainLite', to: 'mainMid' }, shadow: true },
        { d: 'M6 12h20v13.4a2.4 2.4 0 0 1-2.4 2.4H8.4A2.4 2.4 0 0 1 6 25.4z',
          fill: { g: 'v2', from: 'paperTop', to: 'paperBottom' } },
        { d: 'M13.4 17.6h5.2v4.6h-5.2z', fill: 'mainMid' },
        { d: 'M4.4 12h23.2', stroke: 'mainHi', w: 1.2 }
    ];

    P.json = [
        { d: 'M8 3.6h10.6L27 12v16.4a2.4 2.4 0 0 1-2.4 2.4H8a2.4 2.4 0 0 1-2.4-2.4V6a2.4 2.4 0 0 1 2.4-2.4z',
          fill: { g: 'v', from: 'paperTop', to: 'paperBottom' }, shadow: true },
        { d: 'M18.6 3.6L27 12h-6a2.4 2.4 0 0 1-2.4-2.4z', fill: 'paperFold', stroke: 'line', w: 1.1 },
        { d: 'M12.6 15.4c-1.4 0-1.8.7-1.8 2s-.4 2-1.8 2c1.4 0 1.8.7 1.8 2s.4 2 1.8 2M19.4 15.4c1.4 0 1.8.7 1.8 2s.4 2 1.8 2c-1.4 0-1.8.7-1.8 2s-.4 2-1.8 2',
          stroke: 'mainMid', w: 1.6 }
    ];

    /* ---------------- 代码与脚本 ---------------- */

    P.code = [
        /* 深色代码窗 */
        { d: 'M5 5.4h22a2.8 2.8 0 0 1 2.8 2.8v16.4a2.8 2.8 0 0 1-2.8 2.8H5a2.8 2.8 0 0 1-2.8-2.8V8.2A2.8 2.8 0 0 1 5 5.4z',
          fill: { g: 'v', from: 'codeDark1', to: 'codeDark2' } },
        /* 左尖括号 */
        { d: 'M11.6 11.6l-4.4 4.4 4.4 4.4', stroke: 'codeAccent', w: 2.2 },
        /* 右尖括号 */
        { d: 'M20.4 11.6l4.4 4.4-4.4 4.4', stroke: 'codeAccent', w: 2.2 },
        /* 斜杠 */
        { d: 'M18.4 9.4l-4.8 13.2', stroke: 'codeSlash', w: 1.8 }
    ];

    P.python = [
        /* 上蛇（青蓝） */
        { d: 'M15.8 4.2c-4.6 0-5 2-5 4.2v3h7.6v1.2H8.6c-3.2 0-4.8 2.2-4.8 5.8s1.4 5.6 4.2 5.6h2.8v-3.8c0-3.2 2.2-5.6 5-5.6h5.8c2.4 0 4.2-2 4.2-4.4V8.2c0-2.6-2.2-4-4.6-4z',
          fill: { g: 'v', from: 'pyLite', to: 'pyDark' } },
        /* 上蛇眼睛 */
        { d: 'M13.6 8.6a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0z', fill: 'paperTop' },
        /* 下蛇（暖黄） */
        { d: 'M16.2 27.8c4.6 0 5-2 5-4.2v-3h-7.6v-1.2h10.2c3.2 0 4.8-2.2 4.8-5.8s-1.4-5.6-4.2-5.6h-2.8v3.8c0 3.2-2.2 5.6-5 5.6H11c-2.4 0-4.2 2-4.2 4.4v4.2c0 2.6 2.2 4 4.6 4z',
          fill: { g: 'v2', from: 'pyLite2', to: 'pyDark2' } },
        /* 下蛇眼睛 */
        { d: 'M21.4 23a1.5 1.5 0 1 0 3 0 1.5 1.5 0 0 0-3 0z', fill: 'paperTop' }
    ];

    P.rf = [
        { d: 'M8 3.6h10.6L27 12v16.4a2.4 2.4 0 0 1-2.4 2.4H8a2.4 2.4 0 0 1-2.4-2.4V6a2.4 2.4 0 0 1 2.4-2.4z',
          fill: { g: 'v', from: 'paperTop', to: 'paperBottom' }, shadow: true },
        { d: 'M18.6 3.6L27 12h-6a2.4 2.4 0 0 1-2.4-2.4z', fill: 'paperFold', stroke: 'line', w: 1.1 },
        { d: 'M10.6 16.4l4 2.8-4 2.8z', fill: 'mainMid' },
        { d: 'M17 24.8h6.4', stroke: 'mainMid', w: 1.6 }
    ];

    P.exc = [
        { d: 'M8 3.6h10.6L27 12v16.4a2.4 2.4 0 0 1-2.4 2.4H8a2.4 2.4 0 0 1-2.4-2.4V6a2.4 2.4 0 0 1 2.4-2.4z',
          fill: { g: 'v', from: 'paperTop', to: 'paperBottom' }, shadow: true },
        { d: 'M18.6 3.6L27 12h-6a2.4 2.4 0 0 1-2.4-2.4z', fill: 'paperFold', stroke: 'line', w: 1.1 },
        { d: 'M10.4 19.2l3 3 7.2-7.2', stroke: 'okLite', w: 1.5 }
    ];

    P.kd = [
        { d: 'M16 3l10 5.4v12.2L16 26l-10-5.4V8.4z',
          fill: { g: 'v', from: 'mainLite', to: 'mainMid' }, shadow: true },
        { d: 'M6 8.4L16 14l10-5.6', stroke: 'mainHi', w: 1.5 },
        { d: 'M16 14v12', stroke: 'mainHi', w: 1.5 },
        { d: 'M6 8.4l10 5.6 10-5.6', fill: 'whiteFaint' }
    ];

    P.sys = [
        { d: 'M19.4 8.6a4.8 4.8 0 0 0-6.6 6.2L5.4 22.2a2 2 0 0 0 2.8 2.8l7.4-7.4a4.8 4.8 0 0 0 6.2-6.6l-2.8 2.8-2.4-2.4z',
          fill: { g: 'v', from: 'mainLite', to: 'mainMid' }, shadow: true }
    ];

    /* ---------------- 磁盘与设备 ---------------- */

    P.drive = [
        /* 机身 */
        { d: 'M5.4 7.4h21.2a2.8 2.8 0 0 1 2.8 2.8v11.6a2.8 2.8 0 0 1-2.8 2.8H5.4a2.8 2.8 0 0 1-2.8-2.8V10.2a2.8 2.8 0 0 1 2.8-2.8z',
          fill: { g: 'v', from: 'drvTop', to: 'drvBottom' } },
        /* 分隔线（分出数据区） */
        { d: 'M2.6 19.4h26.8', stroke: 'drvLine', w: 1.1 },
        /* 指示灯 */
        { d: 'M24.4 22.6h2.6', stroke: 'drvLed', w: 1.8 },
        /* 圆形盘片（左侧装饰） */
        { d: 'M13.4 15.4a4.6 4.6 0 1 0 0-9.2 4.6 4.6 0 0 0 0 9.2z',
          fill: 'drvDisc' },
        { d: 'M13.4 13a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4z', fill: 'drvHub' },
        /* 数据区横纹 */
        { d: 'M6.4 23.4h12.4', stroke: 'drvStripe', w: 1 }
    ];

    P.disk = [
        { d: 'M7 4h14.4l4.2 4.2v19.4a2.4 2.4 0 0 1-2.4 2.4H7a2.4 2.4 0 0 1-2.4-2.4V6.4A2.4 2.4 0 0 1 7 4z',
          fill: { g: 'v', from: 'metalTop', to: 'metalBottom' }, shadow: true },
        { d: 'M21.6 4v7h-11V4', fill: 'metalDark', stroke: 'line', w: 1.1 },
        { d: 'M9.6 28v-7.6h12.8V28', fill: 'mainMid', stroke: 'mainHi', w: 1.2 },
        { d: 'M11.4 8h7.2', stroke: 'paperTop', w: 1.6 }
    ];

    P.computer = [
        { d: 'M4.6 5.4h22.8a2.6 2.6 0 0 1 2.6 2.6v14a2.6 2.6 0 0 1-2.6 2.6H4.6A2.6 2.6 0 0 1 2 22V8a2.6 2.6 0 0 1 2.6-2.6z',
          fill: { g: 'v', from: 'mainLite', to: 'mainMid' }, shadow: true },
        { d: 'M4.4 8.2h23.2v12.4H4.4z', fill: 'screenLite' },
        { d: 'M12.6 27h6.8M16 24.6V27', stroke: 'mainMid', w: 1.3 },
        { d: 'M6.6 11h10', stroke: 'mainLite', w: 1.4 },
        { d: 'M6.6 14.2h6.4', stroke: 'mainLite', w: 1.4 }
    ];

    P.trash = [
        /* 桶盖 */
        { d: 'M6 9h20a1.4 1.4 0 0 1 1.4 1.4v.6a1.4 1.4 0 0 1-1.4 1.4H6a1.4 1.4 0 0 1-1.4-1.4v-.6A1.4 1.4 0 0 1 6 9z',
          fill: { g: 'v', from: 'binLid1', to: 'binLid2' } },
        /* 提手 */
        { d: 'M13.4 9V6.8a1.6 1.6 0 0 1 1.6-1.6h2a1.6 1.6 0 0 1 1.6 1.6V9',
          stroke: 'binLid2', w: 1.6 },
        /* 桶身（上宽下窄） */
        { d: 'M7.4 12.6h17.2l-1.4 14.2a2.4 2.4 0 0 1-2.4 2.2H11.2a2.4 2.4 0 0 1-2.4-2.2z',
          fill: { g: 'v', from: 'binBody1', to: 'binBody2' } },
        /* 竖向筋条 */
        { d: 'M12.6 16v10.4M16 16v10.4M19.4 16v10.4',
          stroke: 'binRing', w: 1.2 },
        /* 桶身高光 */
        { d: 'M9.4 13.4l-1 13.2', stroke: 'binHi', w: 1 }
    ];

    P.trashEmpty = [
        { d: 'M9 9.4h14', stroke: 'muted', w: 1.3 },
        { d: 'M13.4 9.2V7.4a1.6 1.6 0 0 1 1.6-1.6h2.6a1.6 1.6 0 0 1 1.6 1.6v1.8',
          stroke: 'muted', w: 1.8 },
        { d: 'M10.4 9.6l1 15.2a2 2 0 0 0 2 1.8h5.6a2 2 0 0 0 2-1.8l1-15.2',
          fill: 'surfaceSoft', stroke: 'muted', w: 1.6 }
    ];

    P.camera = [
        /* 机身 */
        { d: 'M5.6 10.4h3.8l2.4-3.2h8.4l2.4 3.2h3.8a2.8 2.8 0 0 1 2.8 2.8v12.2a2.8 2.8 0 0 1-2.8 2.8H5.6a2.8 2.8 0 0 1-2.8-2.8V13.2a2.8 2.8 0 0 1 2.8-2.8z',
          fill: { g: 'v', from: 'camTop', to: 'camBottom' } },
        /* 镜头外圈 */
        { d: 'M16 23.6a6.4 6.4 0 1 0 0-12.8 6.4 6.4 0 0 0 0 12.8z',
          fill: 'camLens' },
        /* 镜片 */
        { d: 'M16 21.6a4.4 4.4 0 1 0 0-8.8 4.4 4.4 0 0 0 0 8.8z',
          fill: { g: 'r', from: 'camGlass', to: 'camGlass2' } },
        /* 反光点 */
        { d: 'M14.4 16.4a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6z', fill: 'camSparkle' },
        /* 闪光灯 */
        { d: 'M22.6 12.6h2.6l1 2.2h-3.6z', fill: 'camFlash' },
        /* 顶部凸起 */
        { d: 'M11.8 7.2h8.4', stroke: 'camTop2', w: 1.2 }
    ];

    P.microphone = [
        { d: 'M16 4.6a3.6 3.6 0 0 1 3.6 3.6v7.2a3.6 3.6 0 0 1-7.2 0V8.2A3.6 3.6 0 0 1 16 4.6z',
          fill: { g: 'v', from: 'mainLite', to: 'mainMid' }, shadow: true },
        { d: 'M8.4 14.6a7.6 7.6 0 0 0 15.2 0M16 22.6v4.8M12.4 27.4h7.2',
          stroke: 'mainMid', w: 1.3 }
    ];

    P.speaker = [
        { d: 'M6 12.6h4.4l6-4.8v16.4l-6-4.8H6a1.8 1.8 0 0 1-1.8-1.8v-3.2A1.8 1.8 0 0 1 6 12.6z',
          fill: { g: 'v', from: 'mainLite', to: 'mainMid' }, shadow: true },
        { d: 'M20.8 11.4a6.4 6.4 0 0 1 0 9.2M24.8 7.4a12 12 0 0 1 0 17.2',
          stroke: 'mainMid', w: 1.3 }
    ];

    P.usb = [
        { d: 'M16 27.4V8.2', stroke: 'mainMid', w: 1.5 },
        { d: 'M16 8.2l-3.2 3.2M16 8.2l3.2 3.2', stroke: 'mainMid', w: 1.3 },
        { d: 'M10.6 21l5.4-3.6 5.4 3.6', stroke: 'mainMid', w: 2 },
        { d: 'M13.8 27.4h4.4', stroke: 'mainMid', w: 1.4 }
    ];

    P.network = [
        /* 地球主体 */
        { d: 'M16 26.6a10.6 10.6 0 1 0 0-21.2 10.6 10.6 0 0 0 0 21.2z',
          fill: { g: 'r', from: 'globeTop', to: 'globeBottom' } },
        /* 纬线 */
        { d: 'M5.8 12.2h20.4M5.8 19h20.4M16 5.4a18 18 0 0 1 0 21.2a18 18 0 0 1 0-21.2z',
          stroke: 'globeLine', w: 1.1 },
        /* 经线（中） */
        { d: 'M16 5.4v21.2', stroke: 'globeLine', w: 1.1 },
        /* 连接线（右下角出网线） */
        { d: 'M23.4 24.2l5.4 3.8', stroke: 'globeWire', w: 1.8 },
        /* 接口端子 */
        { d: 'M28.4 27.6h2.2v2.6h-2.2z', fill: 'globePlug' }
    ];

    /* ---------------- 系统与界面 ---------------- */

    P.settings = [
        /* 齿轮外圈（8 齿） */
        { d: 'M13.6 3.4h4.8l.6 3.4a11 11 0 0 1 2.4 1.4l3.2-1.2 2.4 4.2-2.6 2.2a11 11 0 0 1 0 2.8l2.6 2.2-2.4 4.2-3.2-1.2a11 11 0 0 1-2.4 1.4l-.6 3.4h-4.8l-.6-3.4a11 11 0 0 1-2.4-1.4l-3.2 1.2-2.4-4.2 2.6-2.2a11 11 0 0 1 0-2.8L4.6 12.2l2.4-4.2 3.2 1.2a11 11 0 0 1 2.4-1.4z',
          fill: { g: 'v', from: 'gearTop', to: 'gearBottom' } },
        /* 内圈 */
        { d: 'M16 20.6a4.6 4.6 0 1 0 0-9.2 4.6 4.6 0 0 0 0 9.2z',
          fill: 'gearInner' },
        /* 中心孔 */
        { d: 'M16 18.6a2.6 2.6 0 1 0 0-5.2 2.6 2.6 0 0 0 0 5.2z',
          fill: { g: 'r', from: 'gearHole1', to: 'gearHole2' } }
    ];

    P.search = [
        { d: 'M14.2 23.8a9 9 0 1 0 0-18 9 9 0 0 0 0 18z',
          fill: 'whiteFaint', stroke: 'mainMid', w: 1.5 },
        { d: 'M20.8 20.8l6 6', stroke: 'mainMid', w: 1.6 }
    ];

    P.power = [
        { d: 'M16 4.6v11.2', stroke: 'mainMid', w: 1.6 },
        { d: 'M9.6 9.4a10 10 0 1 0 12.8 0', stroke: 'mainMid', w: 1.5 }
    ];

    P.user = [
        /* 身体（圆角梯形） */
        { d: 'M4.6 28.6c0-5.6 5-9.2 11.4-9.2s11.4 3.6 11.4 9.2z',
          fill: { g: 'v', from: 'usrBody1', to: 'usrBody2' } },
        /* 头部 */
        { d: 'M16 16.4a5.6 5.6 0 1 0 0-11.2 5.6 5.6 0 0 0 0 11.2z',
          fill: { g: 'v', from: 'usrHead1', to: 'usrHead2' } },
        /* 头部高光 */
        { d: 'M13.4 8.4a2.2 2.2 0 1 1 0 4.4 2.2 2.2 0 0 1 0-4.4z',
          fill: 'usrHi' }
    ];

    P.users = [
        { d: 'M12.6 14.6a4.6 4.6 0 1 0 0-9.2 4.6 4.6 0 0 0 0 9.2z',
          fill: { g: 'v', from: 'mainLite', to: 'mainMid' }, shadow: true },
        { d: 'M4.2 26a8.4 8.4 0 0 1 16.8 0', fill: { g: 'v2', from: 'mainMid', to: 'mainDark' } },
        { d: 'M21.4 5.8a4.4 4.4 0 0 1 0 8.4M23.2 17a7.6 7.6 0 0 1 4.6 7',
          stroke: 'mainMid', w: 1.3 }
    ];

    P.lock = [
        /* 锁梁 */
        { d: 'M10.4 14V10.2a5.6 5.6 0 0 1 11.2 0V14', stroke: 'lockShackle', w: 2.6 },
        /* 锁体 */
        { d: 'M8.4 13.6h15.2a2.6 2.6 0 0 1 2.6 2.6v10.4a2.6 2.6 0 0 1-2.6 2.6H8.4a2.6 2.6 0 0 1-2.6-2.6V16.2a2.6 2.6 0 0 1 2.6-2.6z',
          fill: { g: 'v', from: 'lockBody1', to: 'lockBody2' } },
        /* 钥匙孔（圆+下柄） */
        { d: 'M16 19.4a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4z', fill: 'lockHole' },
        { d: 'M16 23.6v3.4', stroke: 'lockHole', w: 2 },
        /* 锁体高光 */
        { d: 'M10 15.4h12', stroke: 'lockHi', w: 0.8 }
    ];

    P.unlock = [
        { d: 'M8.6 14h14.8a2.2 2.2 0 0 1 2.2 2.2v9.6a2.2 2.2 0 0 1-2.2 2.2H8.6a2.2 2.2 0 0 1-2.2-2.2v-9.6A2.2 2.2 0 0 1 8.6 14z',
          fill: { g: 'v', from: 'paperTop', to: 'paperBottom' }, shadow: true },
        { d: 'M11.2 13.8V10a4.8 4.8 0 0 1 9.4-1.4', stroke: 'mainMid', w: 1.5 },
        { d: 'M16 19.6v3.6', stroke: 'mainMid', w: 1.5 }
    ];

    P.shield = [
        { d: 'M16 3.4l10 4.2v8.6c0 6-4.2 10.6-10 12.4C10.2 26.8 6 22.2 6 16.2V7.6z',
          fill: { g: 'v', from: 'mainLite', to: 'mainMid' }, shadow: true },
        { d: 'M11.4 15.8l3.2 3.2 6.2-6.6', stroke: 'paperTop', w: 1.6 }
    ];

    P.palette = [
        { d: 'M16 3.4c-7 0-12.6 5.4-12.6 12.2 0 7 5.4 12.4 12 12.4 1.8 0 2.8-1.1 2.8-2.5 0-2-1.7-2.5-1.7-3.9 0-1.3 1-2.2 2.4-2.2h2.6c3.6 0 6.2-2.7 6.2-6.2 0-5.4-5.2-9.8-11.7-9.8z',
          fill: { g: 'v', from: 'paperTop', to: 'paperBottom' }, shadow: true },
        { d: 'M9.4 15.6a1.9 1.9 0 1 0 0-3.8 1.9 1.9 0 0 0 0 3.8z', fill: 'accentRed' },
        { d: 'M14.4 11.2a1.9 1.9 0 1 0 0-3.8 1.9 1.9 0 0 0 0 3.8z', fill: 'accentYellow' },
        { d: 'M20 11.8a1.9 1.9 0 1 0 0-3.8 1.9 1.9 0 0 0 0 3.8z', fill: 'accentGreen' },
        { d: 'M9.2 22a1.9 1.9 0 1 0 0-3.8 1.9 1.9 0 0 0 0 3.8z', fill: 'accentBlue' }
    ];

    P.clock = [
        /* 表框 */
        { d: 'M16 28.4a12.4 12.4 0 1 0 0-24.8 12.4 12.4 0 0 0 0 24.8z',
          fill: { g: 'v', from: 'clkRim1', to: 'clkRim2' } },
        /* 表盘 */
        { d: 'M16 26a10 10 0 1 0 0-20 10 10 0 0 0 0 20z',
          fill: 'clkFace' },
        /* 12/3/6/9 刻度 */
        { d: 'M16 6.8v2.4M25.2 16h-2.4M16 25.2v-2.4M6.8 16h2.4',
          stroke: 'clkTick', w: 1.6 },
        /* 时针（短粗） */
        { d: 'M16 16v-5', stroke: 'clkHand', w: 2.4 },
        /* 分针（长细） */
        { d: 'M16 16l4.4 2.6', stroke: 'clkHand', w: 1.8 },
        /* 中心轴 */
        { d: 'M16 17.4a1.4 1.4 0 1 0 0-2.8 1.4 1.4 0 0 0 0 2.8z', fill: 'clkHand' }
    ];

    P.calendar = [
        /* 日历主体 */
        { d: 'M6.4 7.4h19.2a2.6 2.6 0 0 1 2.6 2.6v17.2a2.6 2.6 0 0 1-2.6 2.6H6.4a2.6 2.6 0 0 1-2.6-2.6V10a2.6 2.6 0 0 1 2.6-2.6z',
          fill: 'calPaper' },
        /* 顶部彩色条 */
        { d: 'M3.8 10a2.6 2.6 0 0 1 2.6-2.6h19.2a2.6 2.6 0 0 1 2.6 2.6v5.2H3.8z',
          fill: { g: 'v', from: 'calHead1', to: 'calHead2' } },
        /* 两个挂环 */
        { d: 'M10.6 4.4v5.2M21.4 4.4v5.2', stroke: 'calRing', w: 2.2 },
        /* 日期格 3×2 */
        { d: 'M7.4 18.4h4v3.4h-4z', fill: 'calCell1' },
        { d: 'M14 18.4h4v3.4h-4z', fill: 'calCell2' },
        { d: 'M20.6 18.4h4v3.4h-4z', fill: 'calCell1' },
        { d: 'M7.4 24h4v3.4h-4z', fill: 'calCell2' },
        { d: 'M14 24h4v3.4h-4z', fill: 'calCell1' },
        { d: 'M20.6 24h4v3.4h-4z', fill: 'calCell3' }
    ];

    P.access = [
        { d: 'M16 8.2a2.6 2.6 0 1 0 0-5.2 2.6 2.6 0 0 0 0 5.2z',
          fill: 'mainMid' },
        { d: 'M6 11.6l10 2.4 10-2.4', stroke: 'mainMid', w: 1.5 },
        { d: 'M16 14v7M16 21l-4.6 6.6M16 21l4.6 6.6', stroke: 'mainMid', w: 1.5 }
    ];

    P.package = [
        { d: 'M16 2.8l11 5.8v13.6L16 28l-11-5.8V8.6z',
          fill: { g: 'v', from: 'mainLite', to: 'mainMid' }, shadow: true },
        { d: 'M5 8.6L16 14.4l11-5.8', stroke: 'mainHi', w: 1.6 },
        { d: 'M16 14.4V28', stroke: 'mainHi', w: 1.6 },
        { d: 'M10.6 5.8l11 5.8', stroke: 'mainHi', w: 1.4 }
    ];

    P.backup = [
        { d: 'M16 4.4v13.2M10.6 12l5.4 5.6L21.4 12', stroke: 'mainMid', w: 1.6 },
        { d: 'M6 19.6v5.2a2.2 2.2 0 0 0 2.2 2.2h15.6a2.2 2.2 0 0 0 2.2-2.2v-5.2',
          stroke: 'mainMid', w: 1.5 }
    ];

    P.restore = [
        { d: 'M5.6 16a10.4 10.4 0 1 0 3.2-7.6', stroke: 'mainMid', w: 1.5 },
        { d: 'M5 5.6v6h6', stroke: 'mainMid', w: 1.5 },
        { d: 'M11.4 16.4l3.2 3.2 6.2-6.6', stroke: 'okLite', w: 1.5 }
    ];

    P.registry = [
        { d: 'M6 6.4h20a2.6 2.6 0 0 1 2.6 2.6v16a2.6 2.6 0 0 1-2.6 2.6H6A2.6 2.6 0 0 1 3.4 25V9A2.6 2.6 0 0 1 6 6.4z',
          fill: { g: 'v', from: 'paperTop', to: 'paperBottom' }, shadow: true },
        { d: 'M3.4 6.4h7.2v21.2H3.4', fill: { g: 'v2', from: 'mainLite', to: 'mainMid' } },
        { d: 'M15.4 12.6h8M15.4 17h8M15.4 21.4h5.4', stroke: 'mainMid', w: 1.8 }
    ];

    P.policy = [
        { d: 'M8.6 4.4h14.8a2.2 2.2 0 0 1 2.2 2.2v19a2.2 2.2 0 0 1-2.2 2.2H8.6a2.2 2.2 0 0 1-2.2-2.2v-19a2.2 2.2 0 0 1 2.2-2.2z',
          fill: { g: 'v', from: 'paperTop', to: 'paperBottom' }, shadow: true },
        { d: 'M18.6 15l4 4 4-4', stroke: 'mainMid', w: 1.4 },
        { d: 'M11 11h8M11 16h7M11 21h5.4', stroke: 'mainMid', w: 1.8 }
    ];

    P.console = [
        { d: 'M4.6 6.4h22.8a2.6 2.6 0 0 1 2.6 2.6v18a2.6 2.6 0 0 1-2.6 2.6H4.6A2.6 2.6 0 0 1 2 27V9a2.6 2.6 0 0 1 2.6-2.6z',
          fill: { g: 'v', from: 'screenTop', to: 'screenBottom' }, shadow: true },
        { d: 'M8.4 13.4l4 4-4 4M15.4 21.4h8', stroke: 'okLite', w: 1.4 }
    ];

    P.process = [
        /* 柱 1 */
        { d: 'M5.4 27.4h5.6V15.4H5.4z',
          fill: { g: 'v', from: 'chartBar1a', to: 'chartBar1b' } },
        /* 柱 2（最高） */
        { d: 'M13.2 27.4h5.6V6.4h-5.6z',
          fill: { g: 'v', from: 'chartBar2a', to: 'chartBar2b' } },
        /* 柱 3 */
        { d: 'M21 27.4h5.6v-7.4H21z',
          fill: { g: 'v', from: 'chartBar3a', to: 'chartBar3b' } },
        /* 基线 */
        { d: 'M2.6 28.4h26.8', stroke: 'chartBase', w: 1.6 }
    ];

    P.service = [
        { d: 'M16 21a5 5 0 1 0 0-10 5 5 0 0 0 0 10z',
          fill: 'paperTop' },
        { d: 'M26.4 18.6l2.6 2-2.8 4.8-3.2-1.4a11 11 0 0 1-2.2 1.2l-.6 3.6h-5.6l-.6-3.6a11 11 0 0 1-2.2-1.2l-3.2 1.4L5.8 20.6l2.6-2a11 11 0 0 1 0-2.4l-2.6-2 2.8-4.8 3.2 1.4c.7-.5 1.4-.9 2.2-1.2l.6-3.6h5.6l.6 3.6c.8.3 1.5.7 2.2 1.2l3.2-1.4 2.8 4.8-2.6 2c.1.8.1 1.6 0 2.4z',
          fill: { g: 'v', from: 'mainLite', to: 'mainMid' }, shadow: true }
    ];

    P.storage = [
        { d: 'M6 9.4c0-2.6 4.5-4.8 10-4.8s10 2.2 10 4.8-4.5 4.8-10 4.8-10-2.2-10-4.8z',
          fill: { g: 'v', from: 'mainLite', to: 'mainMid' }, shadow: true },
        { d: 'M6 9.4v13.2c0 2.6 4.5 4.8 10 4.8s10-2.2 10-4.8V9.4',
          fill: { g: 'v2', from: 'mainMid', to: 'mainDark' } },
        { d: 'M26 16c0 2.6-4.5 4.8-10 4.8S6 18.6 6 16', stroke: 'mainHi', w: 1.5 }
    ];

    P.display = [
        { d: 'M4.6 6.4h22.8a2.6 2.6 0 0 1 2.6 2.6v14a2.6 2.6 0 0 1-2.6 2.6H4.6A2.6 2.6 0 0 1 2 23V9a2.6 2.6 0 0 1 2.6-2.6z',
          fill: { g: 'v', from: 'screenTop', to: 'screenBottom' }, shadow: true },
        { d: 'M16 25.6v4.6M11 30.2h10', stroke: 'mainMid', w: 1.3 },
        { d: 'M6.6 11.4h8v7.4h-8z', fill: 'mainMid' }
    ];

    P.monitor = [
        { d: 'M4.6 5.6h22.8a2.6 2.6 0 0 1 2.6 2.6v13.6a2.6 2.6 0 0 1-2.6 2.6H4.6A2.6 2.6 0 0 1 2 21.8V8.2a2.6 2.6 0 0 1 2.6-2.6z',
          fill: { g: 'v', from: 'metalTop', to: 'metalBottom' }, shadow: true },
        { d: 'M4.4 8.2h23.2v11.2H4.4z', fill: { g: 'v2', from: 'screenTop', to: 'screenBottom' } },
        { d: 'M12 24.4h8v3.2h-8z', fill: 'metalDark' }
    ];

    P.theme = [
        { d: 'M16 3.4c-7 0-12.6 5.4-12.6 12.2 0 7 5.4 12.4 12 12.4 1.8 0 2.8-1.1 2.8-2.5 0-2-1.7-2.5-1.7-3.9 0-1.3 1-2.2 2.4-2.2h2.6c3.6 0 6.2-2.7 6.2-6.2 0-5.4-5.2-9.8-11.7-9.8z',
          fill: { g: 'v', from: 'paperTop', to: 'paperBottom' }, shadow: true },
        { d: 'M10 15.6a2 2 0 1 0 0-4 2 2 0 0 0 0 4z', fill: 'mainLite' },
        { d: 'M16 10.6a2 2 0 1 0 0-4 2 2 0 0 0 0 4z', fill: 'mainMid' },
        { d: 'M22 15.6a2 2 0 1 0 0-4 2 2 0 0 0 0 4z', fill: 'mainDark' }
    ];

    P.info = [
        /* 圆 */
        { d: 'M16 28.4a12.4 12.4 0 1 0 0-24.8 12.4 12.4 0 0 0 0 24.8z',
          fill: { g: 'v', from: 'infTop', to: 'infBottom' } },
        /* i 的竖线 */
        { d: 'M16 14.4v8.4', stroke: 'paperTop', w: 2.6 },
        /* i 的点 */
        { d: 'M16 9.8a1.7 1.7 0 1 0 0-3.4 1.7 1.7 0 0 0 0 3.4z', fill: 'paperTop' }
    ];

    P.warning = [
        { d: 'M16 3.6l13.2 23.2H2.8z',
          fill: { g: 'v', from: 'warnLite', to: 'warnMid' }, shadow: true },
        { d: 'M16 12.4v6.8', stroke: 'paperTop', w: 1.6 },
        { d: 'M16 22.6a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6z', fill: 'paperTop' }
    ];

    P.error = [
        { d: 'M16 28.4a12.4 12.4 0 1 0 0-24.8 12.4 12.4 0 0 0 0 24.8z',
          fill: { g: 'v', from: 'dangerLite', to: 'dangerMid' }, shadow: true },
        { d: 'M11.4 11.4l9.2 9.2M20.6 11.4l-9.2 9.2', stroke: 'paperTop', w: 1.6 }
    ];

    P.success = [
        { d: 'M16 28.4a12.4 12.4 0 1 0 0-24.8 12.4 12.4 0 0 0 0 24.8z',
          fill: { g: 'v', from: 'okLite2', to: 'okMid' }, shadow: true },
        { d: 'M10.6 16.4l3.8 3.8 7.4-8', stroke: 'paperTop', w: 1.6 }
    ];

    P.help = [
        { d: 'M16 28.4a12.4 12.4 0 1 0 0-24.8 12.4 12.4 0 0 0 0 24.8z',
          fill: { g: 'v', from: 'mainLite', to: 'mainMid' }, shadow: true },
        { d: 'M12.4 12.6a3.8 3.8 0 0 1 7.2 1.4c0 2.6-3.6 3-3.6 5.6', stroke: 'paperTop', w: 1.5 },
        { d: 'M16 23.4a1.7 1.7 0 1 0 0-3.4 1.7 1.7 0 0 0 0 3.4z', fill: 'paperTop' }
    ];

    P.close = [{ d: 'M8 8l16 16M24 8L8 24', stroke: 'mainMid', w: 1.6 }];
    P.minimize = [{ d: 'M7 16h18', stroke: 'mainMid', w: 1.6 }];
    P.maximize = [{ d: 'M7 7h18v18H7z', stroke: 'mainMid', w: 1.3 }];
    P.restoreWin = [
        { d: 'M11 7h14v14', stroke: 'mainMid', w: 1.3 },
        { d: 'M7 11h14v14H7z', fill: 'surfaceSoft', stroke: 'mainMid', w: 1.3 }
    ];
    P.chevronDown = [{ d: 'M8.6 12.4L16 20l7.4-7.6', stroke: 'mainMid', w: 1.6 }];
    P.chevronUp = [{ d: 'M8.6 19.6L16 12l7.4 7.6', stroke: 'mainMid', w: 1.6 }];
    P.chevronRight = [{ d: 'M12.4 8.6L20 16l-7.6 7.4', stroke: 'mainMid', w: 1.6 }];
    P.chevronLeft = [{ d: 'M19.6 8.6L12 16l7.6 7.4', stroke: 'mainMid', w: 1.6 }];
    P.chevrons = [{ d: 'M10.6 11l5.4-5.4 5.4 5.4M10.6 21l5.4 5.4 5.4-5.4', stroke: 'mainMid', w: 1.5 }];
    P.check = [{ d: 'M6.4 16.8l6.4 6.4L25.6 9.6', stroke: 'okLite2', w: 3.2 }];
    P.arrowLeft = [{ d: 'M26 16H6M13 9l-7 7 7 7', stroke: 'mainMid', w: 1.6 }];
    P.arrowRight = [{ d: 'M6 16h20M19 9l7 7-7 7', stroke: 'mainMid', w: 1.6 }];
    P.arrowUp = [{ d: 'M16 26V6M9 13l7-7 7 7', stroke: 'mainMid', w: 1.6 }];
    P.arrowDown = [{ d: 'M16 6v20M9 19l7 7 7-7', stroke: 'mainMid', w: 1.6 }];
    P.star = [
        { d: 'M16 3.4l3.8 7.8 8.6 1.2-6.2 6 1.5 8.5L16 22.9l-7.7 4 1.5-8.5-6.2-6 8.6-1.2z',
          fill: { g: 'v', from: 'warnLite', to: 'warnMid' }, shadow: true }
    ];
    P.heart = [
        { d: 'M16 27.4S4.4 20 4.4 12.4A6.4 6.4 0 0 1 16 9.4a6.4 6.4 0 0 1 11.6 3c0 7.6-11.6 15-11.6 15z',
          fill: { g: 'v', from: 'dangerLite', to: 'dangerMid' }, shadow: true }
    ];
    P.edit = [
        { d: 'M6 26l5.6-1.4 12.8-12.8a2.6 2.6 0 0 0 0-3.6l-.6-.6a2.6 2.6 0 0 0-3.6 0L7.4 20.4z',
          fill: { g: 'v', from: 'paperTop', to: 'paperBottom' }, shadow: true },
        { d: 'M6 26l1.4-5.6', stroke: 'mainMid', w: 1.3 },
        { d: 'M19.4 9.4l3.2 3.2', stroke: 'mainMid', w: 2 }
    ];
    P.delete = [
        { d: 'M7 8.6h18', stroke: 'dangerMid', w: 1.4 },
        { d: 'M12.6 8.4V6.2a1.8 1.8 0 0 1 1.8-1.8h3.2a1.8 1.8 0 0 1 1.8 1.8v2.2',
          stroke: 'dangerMid', w: 2 },
        { d: 'M8.8 8.8l1.2 16.6a2.4 2.4 0 0 0 2.4 2.2h7.2a2.4 2.4 0 0 0 2.4-2.2l1.2-16.6',
          fill: { g: 'v', from: 'dangerLite', to: 'dangerMid' } },
        { d: 'M13.4 13.6v10M18.6 13.6v10', stroke: 'paperTop', w: 1.8 }
    ];
    P.refresh = [
        { d: 'M27 16a11 11 0 1 1-3.4-8', stroke: 'mainMid', w: 1.6 },
        { d: 'M27.6 6v6.4h-6.4', stroke: 'mainMid', w: 1.6 }
    ];
    P.save = [
        { d: 'M6.6 4.4h15l4.4 4.4v18.4a2.4 2.4 0 0 1-2.4 2.4H6.6a2.4 2.4 0 0 1-2.4-2.4V6.8a2.4 2.4 0 0 1 2.4-2.4z',
          fill: { g: 'v', from: 'metalTop', to: 'metalBottom' }, shadow: true },
        { d: 'M21.6 4.4v6.6h-11V4.4', fill: 'metalDark', stroke: 'mainHi', w: 1.2 },
        { d: 'M9.2 26.4v-7.6h13.6v7.6', fill: 'mainMid' }
    ];
    P.upload = [
        { d: 'M16 21.6V6.4M10.4 12l5.6-5.6 5.6 5.6', stroke: 'mainMid', w: 1.6 },
        { d: 'M6 20.6v4.8a2.2 2.2 0 0 0 2.2 2.2h15.6a2.2 2.2 0 0 0 2.2-2.2v-4.8',
          stroke: 'mainMid', w: 1.5 }
    ];
    P.download = [
        { d: 'M16 4.4v15.2M10.4 14l5.6 5.6 5.6-5.6', stroke: 'mainMid', w: 1.6 },
        { d: 'M6 20.6v4.8a2.2 2.2 0 0 0 2.2 2.2h15.6a2.2 2.2 0 0 0 2.2-2.2v-4.8',
          stroke: 'mainMid', w: 1.5 }
    ];
    P.plus = [{ d: 'M16 7v18M7 16h18', stroke: 'mainMid', w: 1.6 }];
    P.minus = [{ d: 'M7 16h18', stroke: 'mainMid', w: 1.6 }];
    P.menu = [{ d: 'M6 10h20M6 16h20M6 22h20', stroke: 'mainMid', w: 1.5 }];
    P.grid = [
        { d: 'M6 6h8v8H6z', fill: 'mainLite' },
        { d: 'M18 6h8v8h-8z', fill: 'mainMid' },
        { d: 'M6 18h8v8H6z', fill: 'mainMid' },
        { d: 'M18 18h8v8h-8z', fill: 'mainLite' }
    ];
    P.list = [
        { d: 'M12 9h14M12 16h14M12 23h14', stroke: 'mainMid', w: 1.4 },
        { d: 'M6.4 9h.02M6.4 16h.02M6.4 23h.02', stroke: 'mainMid', w: 3 }
    ];
    P.home = [
        { d: 'M3.6 15.4L16 5.4l12.4 10', stroke: 'mainMid', w: 1.5 },
        { d: 'M6.6 13.6v13a1.8 1.8 0 0 0 1.8 1.8h15.2a1.8 1.8 0 0 0 1.8-1.8v-13',
          fill: { g: 'v', from: 'mainLite', to: 'mainMid' } },
        { d: 'M12.6 28.4v-7.6h6.8v7.6', fill: 'paperTop' }
    ];
    P.back = [{ d: 'M25.6 16H6.4M13.4 9l-7 7 7 7', stroke: 'mainMid', w: 1.6 }];
    P.forward = [{ d: 'M6.4 16h19.2M18.6 9l7 7-7 7', stroke: 'mainMid', w: 1.6 }];
    P.wallpaper = [
        { d: 'M6 7.4h20a2.6 2.6 0 0 1 2.6 2.6v12a2.6 2.6 0 0 1-2.6 2.6H6A2.6 2.6 0 0 1 3.4 22V10A2.6 2.6 0 0 1 6 7.4z',
          fill: { g: 'v', from: 'paperTop', to: 'paperBottom' }, shadow: true },
        { d: 'M11.6 12.4a2.6 2.6 0 1 1-5.2 0 2.6 2.6 0 0 1 5.2 0z',
          fill: { g: 'r', from: 'sunLite', to: 'sunDark' } },
        { d: 'M4.4 21.4l7.6-7.6 5.4 5.4 3.8-3.6 6.4 6.2', stroke: 'mainMid', w: 1.1 }
    ];
    P.screensaver = [
        { d: 'M16 28.4a12.4 12.4 0 1 0 0-24.8 12.4 12.4 0 0 0 0 24.8z',
          fill: { g: 'r', from: 'mainLite', to: 'mainDeep' }, shadow: true },
        { d: 'M16 8.4l2.4 5.2 5.2 2.4-5.2 2.4-2.4 5.2-2.4-5.2-5.2-2.4 5.2-2.4z',
          fill: 'paperTop' }
    ];
    P.volume = [
        { d: 'M6 12.6h4.4l6-4.8v16.4l-6-4.8H6a1.8 1.8 0 0 1-1.8-1.8v-3.2A1.8 1.8 0 0 1 6 12.6z',
          fill: { g: 'v', from: 'mainLite', to: 'mainMid' }, shadow: true },
        { d: 'M20.8 11.4a6.4 6.4 0 0 1 0 9.2', stroke: 'mainMid', w: 1.3 }
    ];
    P.wifi = [
        { d: 'M3.2 11.6a18.4 18.4 0 0 1 25.6 0', stroke: 'mainMid', w: 1.5 },
        { d: 'M7.6 16.4a12 12 0 0 1 16.8 0', stroke: 'mainMid', w: 1.5 },
        { d: 'M12 21.2a5.8 5.8 0 0 1 8 0', stroke: 'mainMid', w: 1.5 },
        { d: 'M16 26.4a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6z', fill: 'mainMid' }
    ];
    P.battery = [
        { d: 'M4 11.4h20.6a2.6 2.6 0 0 1 2.6 2.6v5.6a2.6 2.6 0 0 1-2.6 2.6H4a2.6 2.6 0 0 1-2.6-2.6V14a2.6 2.6 0 0 1 2.6-2.6z',
          fill: 'whiteFaint', stroke: 'mainMid', w: 1.4 },
        { d: 'M28.4 15v4.2', stroke: 'mainMid', w: 1.5 },
        { d: 'M3.4 13.8h13.2v5.4H3.4z', fill: { g: 'v', from: 'okLite2', to: 'okMid' } }
    ];
    P.bug = [
        { d: 'M10.6 11a5.4 5.4 0 0 1 10.8 0', stroke: 'mainMid', w: 1.3 },
        { d: 'M9.6 11h12.8v9.8a6.4 6.4 0 0 1-12.8 0z',
          fill: { g: 'v', from: 'warnLite', to: 'warnMid' }, shadow: true },
        { d: 'M9.6 16h12.8M6 12.6l3.6 1.4M26 12.6l-3.6 1.4M6.4 21l3.2-1.4M25.6 21l-3.2-1.4M10.6 26.4l1.2-3M21.4 26.4l-1.2-3',
          stroke: 'mainMid', w: 1.8 }
    ];
    P.terminal = [
        /* 深色终端窗口 */
        { d: 'M4 6.4h24a2.8 2.8 0 0 1 2.8 2.8v15.6a2.8 2.8 0 0 1-2.8 2.8H4a2.8 2.8 0 0 1-2.8-2.8V9.2A2.8 2.8 0 0 1 4 6.4z',
          fill: { g: 'v', from: 'termTop', to: 'termBottom' } },
        /* 顶部标题栏 */
        { d: 'M1.2 9.2A2.8 2.8 0 0 1 4 6.4h24a2.8 2.8 0 0 1 2.8 2.8v2.4H1.2z',
          fill: 'termBar' },
        /* 三个窗口点 */
        { d: 'M4.6 8.6h1.4M8 8.6h1.4M11.4 8.6h1.4', stroke: 'termDot', w: 1.6 },
        /* 提示符 > */
        { d: 'M7.6 16.4l4 3.6-4 3.6', stroke: 'termGreen', w: 2.2 },
        /* 光标 _ */
        { d: 'M15.4 23.6h8.4', stroke: 'termGreen', w: 2.2 }
    ];
    P.editor = [
        /* 纸张 */
        { d: 'M7.4 3.6h10.2l7 7v17.4a2.6 2.6 0 0 1-2.6 2.6H7.4a2.6 2.6 0 0 1-2.6-2.6V6.2a2.6 2.6 0 0 1 2.6-2.6z',
          fill: { g: 'v', from: 'paperTop', to: 'paperBottom' } },
        { d: 'M17.6 3.6l7 7h-4.6a2.4 2.4 0 0 1-2.4-2.4z', fill: 'paperFold' },
        { d: 'M9.8 16h11.4M9.8 20h11.4M9.8 24h7', stroke: 'paperLine', w: 1.5 },
        /* 笔：斜放在纸张右下 */
        { d: 'M18.6 26.8l1.2-3.6 6.8-6.8 2.4 2.4-6.8 6.8z',
          fill: 'penBody' },
        { d: 'M19.8 23.2l2.4 2.4', stroke: 'penTip', w: 1 },
        { d: 'M26.6 16.4l2.4 2.4', stroke: 'penCap', w: 1.2 }
    ];
    P.explorer = [
        { d: 'M4 9.5a3 3 0 0 1 3-3h5.2a2 2 0 0 1 1.5.7l1.8 2.1H25a3 3 0 0 1 3 3v10.2a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3z',
          fill: { g: 'v', from: 'mainMid', to: 'mainDark' }, shadow: true },
        { d: 'M4 13.6h24v9.9a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3z',
          fill: { g: 'v2', from: 'mainLite', to: 'mainMid' } },
        { d: 'M4 13.6h24', stroke: 'mainHi', w: 1.2 }
    ];
    P.window = [
        { d: 'M5 6h22a2.4 2.4 0 0 1 2.4 2.4v15.2A2.4 2.4 0 0 1 27 26H5a2.4 2.4 0 0 1-2.4-2.4V8.4A2.4 2.4 0 0 1 5 6z',
          fill: { g: 'v', from: 'paperTop', to: 'paperBottom' }, shadow: true },
        { d: 'M2.6 11.4h26.8v4.2H2.6z', fill: { g: 'v2', from: 'mainLite', to: 'mainMid' } },
        { d: 'M6.4 8.8h.02M9.4 8.8h.02M12.4 8.8h.02', stroke: 'paperTop', w: 1.3 }
    ];
    P.app = [
        { d: 'M16 3.4l3.6 7.2 8 1.2-5.8 5.6 1.4 8-7.2-3.8-7.2 3.8 1.4-8L4.4 11.8l8-1.2z',
          fill: { g: 'v', from: 'mainLite', to: 'mainMid' }, shadow: true },
        { d: 'M10 27.4l2.6-1.4M22 27.4l-2.6-1.4M16 28.4v-2.4', stroke: 'mainMid', w: 2 }
    ];
    P.dot = [{ d: 'M16 20a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', fill: 'mainMid' }];

    /* ---------------- 控制面板类别 ---------------- */
    P.secSys = P.shield;
    P.secNet = P.network;
    P.secHw = P.speaker;
    P.secProg = P.package;
    P.secUser = P.user;
    P.secLook = P.palette;
    P.secTime = P.clock;
    P.secEase = P.access;

    /* =================================================================
     * 2. 调色板
     * ============================================================== */

    function palette() {
        var th = (G.ezn32 && G.ezn32.ui && G.ezn32.ui.res && G.ezn32.ui.res.theme)
            ? G.ezn32.ui.res.theme().value : {};
        var ac = th.accent || '#0078D4';
        return {
            mainLite:    shade(ac, 0.35),
            mainLite2:   shade(ac, 0.55),
            mainMid:     ac,
            mainDark:    shade(ac, -0.28),
            mainDeep:    shade(ac, -0.45),
            mainHi:      shade(ac, 0.62),
            /* Win11 式中间色（渐变跨度小，看起来更平） */
            dangerMid2:  '#e5484d',
            warnMid:     '#f0a020',
            okMid:       '#2ea043',
            whiteSoft:   'rgba(255,255,255,0.55)',
            whiteFaint:  'rgba(255,255,255,0.10)',
            /* Win11 文件夹色系：暖黄，明度差小 */
            folderBack:  '#F0A93C',
            folderFront: '#FFD45E',
            folderFront2:'#FFC53D',
            folderHi:    'rgba(255,255,255,0.45)',

            photoSky1: '#90CDF4',
            photoSky2: '#63B3ED',
            photoSun: '#F6E05E',
            photoHill1: '#48BB78',
            photoHill2: '#2F855A',
            vidDark1: '#2D3748',
            vidDark2: '#1A202C',
            vidPlay: '#FFFFFF',
            vidBar: 'rgba(255,255,255,0.25)',
            vidBarFill: '#4299E1',
            vidStand: '#4A5568',
            musStem: '#4A5568',
            musHead1: '#9F7AEA',
            musHead2: '#6B46C1',
            musHi: 'rgba(255,255,255,0.4)',
            codeDark1: '#2D3748',
            codeDark2: '#1A202C',
            codeAccent: '#68D391',
            codeSlash: '#F6AD55',
            drvTop: '#CBD5E0',
            drvBottom: '#A0AEC0',
            drvLine: '#8A96A4',
            drvLed: '#48BB78',
            drvDisc: '#E2E8F0',
            drvHub: '#A0AEC0',
            drvStripe: 'rgba(255,255,255,0.4)',
            binLid1: '#9AA5B1',
            binLid2: '#7B8794',
            binBody1: '#A0AEC0',
            binBody2: '#718096',
            binRing: '#5A6472',
            binHi: 'rgba(255,255,255,0.35)',
            camTop: '#4A5568',
            camBottom: '#2D3748',
            camLens: '#1A202C',
            camGlass: '#63B3ED',
            camGlass2: '#2B6CB0',
            camSparkle: 'rgba(255,255,255,0.55)',
            camFlash: '#F6E05E',
            camTop2: '#718096',
            globeTop: '#4299E1',
            globeBottom: '#2B6CB0',
            globeLine: 'rgba(255,255,255,0.45)',
            globeWire: '#A0AEC0',
            globePlug: '#718096',
            gearTop: '#A0AEC0',
            gearBottom: '#718096',
            gearInner: '#EDF2F7',
            gearHole1: '#CBD5E0',
            gearHole2: '#A0AEC0',
            usrBody1: '#63B3ED',
            usrBody2: '#3182CE',
            usrHead1: '#90CDF4',
            usrHead2: '#4299E1',
            usrHi: 'rgba(255,255,255,0.3)',
            lockShackle: '#A0AEC0',
            lockBody1: '#F6AD55',
            lockBody2: '#DD6B20',
            lockHole: '#7B341E',
            lockHi: 'rgba(255,255,255,0.3)',
            clkRim1: '#A0AEC0',
            clkRim2: '#718096',
            clkFace: '#FFFFFF',
            clkTick: '#4A5568',
            clkHand: '#2D3748',
            calPaper: '#FFFFFF',
            calHead1: '#F56565',
            calHead2: '#C53030',
            calRing: '#718096',
            calCell1: '#E2E8F0',
            calCell2: '#CBD5E0',
            calCell3: '#4299E1',
            chartBar1a: '#63B3ED',
            chartBar1b: '#3182CE',
            chartBar2a: '#68D391',
            chartBar2b: '#38A169',
            chartBar3a: '#F6AD55',
            chartBar3b: '#DD6B20',
            chartBase: '#718096',
            infTop: '#4299E1',
            infBottom: '#2B6CB0',
            termTop: '#1E2430',
            termBottom: '#0E1218',
            termBar: '#2A3240',
            termDot: '#5A6472',
            termGreen: '#4ADE80',
            penBody: '#3B82F6',
            penTip: '#1E40AF',
            penCap: '#1D4ED8',
            paperTop:    '#ffffff',
            paperBottom: '#dfe3e8',
            paperFold:   '#c3c9d0',
            paperLine:   '#B4BCC6',
            paperEdge:   'rgba(0,0,0,0.06)',
            metalTop:    '#e8ecf0',
            metalBottom: '#b9c0c8',
            metalDark:   '#8d949c',
            screenTop:   '#1f2a37',
            screenBottom:'#0d1319',
            screenLite:  '#243040',
            lens:        '#0b1622',
            line:        '#8a9199',
            muted:       th.textSecondary || '#9aa0a6',
            surfaceSoft: 'rgba(255,255,255,0.06)',
            okLite:      '#4ade80',
            okLite2:     '#34d058',
            okDark:      '#1a7f37',
            warnLite:    '#fbbf24',
            warnDark:    '#d97706',
            dangerLite:  '#f87171',
            dangerDark:  '#c1121f',
            dangerMid:   '#e5484d',
            pyLite:      '#7fc3e8',
            pyDark:      '#3776ab',
            pyLite2:     '#ffd86b',
            pyDark2:     '#ffc93c',
            sunLite:     '#ffd93d',
            sunDark:     '#f59e0b',
            accentRed:   '#ef4444',
            accentYellow:'#facc15',
            accentGreen: '#22c55e',
            accentBlue:  '#3b82f6'
        };
    }

    /** shade(hex, amt) - amt > 0 变亮，< 0 变暗 */
    function shade(hex, amt) {
        var h = String(hex || '#0078D4').replace('#', '');
        if (h.length === 3) { h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2]; }
        var r = parseInt(h.slice(0, 2), 16) || 0;
        var g = parseInt(h.slice(2, 4), 16) || 0;
        var b = parseInt(h.slice(4, 6), 16) || 0;
        function adj(v) {
            var n = amt >= 0 ? v + (255 - v) * amt : v * (1 + amt);
            return Math.max(0, Math.min(255, Math.round(n)));
        }
        return 'rgb(' + adj(r) + ',' + adj(g) + ',' + adj(b) + ')';
    }

    /** 把调色板里的颜色（可能是 rgb() 字符串）转成 rgba */
    function toRgba(color, alpha) {
        if (String(color).indexOf('rgb(') === 0) {
            return String(color).replace('rgb(', 'rgba(').replace(')', ',' + alpha + ')');
        }
        return color;
    }

    /* =================================================================
     * 3. 渲染
     * ============================================================== */

    function buildShapes(name, pal) {
        var defs = P[name];
        if (!defs) { return null; }
        var out = [];
        for (var i = 0; i < defs.length; i++) {
            var d = defs[i];
            var p2 = null;
            try { p2 = new Path2D(d.d); } catch (_) { return null; }
            out.push({
                path: p2,
                fill: d.fill,        /* 可能是字符串键 / 渐变对象 */
                stroke: d.stroke,
                width: d.w || 1.6,
                shadow: d.shadow === true
            });
        }
        return out;
    }

    /**
     * drawOn(ctx, name, size, pal, ox, oy)
     *   用 setTransform 一次性定位+缩放，不动其它 DC 状态。
     */
    function drawOn(ctx, name, size, pal, ox, oy) {
        var shapes = buildShapes(name, pal);
        if (!shapes) { return false; }
        var scale = size / VIEW;

        ctx.save();
        /* 不用 setTransform（会覆盖调用方已有的 translate），
         * 而是先平移到目标点再相对缩放，保留外层变换。 */
        ctx.translate(ox || 0, oy || 0);
        ctx.scale(scale, scale);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        shapes.forEach(function (s) {
            var fill = s.fill;
            /* 渐变填充 */
            if (fill && typeof fill === 'object' && fill.g) {
                var grad = null;
                try {
                    var c1 = pal[fill.from] || fill.from;
                    var c2 = pal[fill.to] || fill.to;
                    if (fill.g === 'v' || fill.g === 'v2') {
                        grad = ctx.createLinearGradient(0, 4, 0, 28);
                    } else {
                        grad = ctx.createRadialGradient(12, 10, 2, 16, 16, 16);
                    }
                    grad.addColorStop(0, c1);
                    grad.addColorStop(1, c2);
                } catch (_) { grad = null; }
                if (grad) { fill = grad; }
                else { fill = pal[fill.from] || fill.from; }
            } else if (typeof fill === 'string') {
                fill = pal[fill] || fill;
            }

            var stroke = s.stroke;
            if (typeof stroke === 'string') { stroke = pal[stroke] || stroke; }

            /* 柔和投影 */
            if (s.shadow) {
                /* Win11 风格：几乎不用外投影，只保留极淡的接触阴影 */
                ctx.save();
                ctx.shadowColor = 'rgba(0,0,0,0.10)';
                ctx.shadowBlur = 0.9;
                ctx.shadowOffsetY = 0.5;
                if (fill) { ctx.fillStyle = fill; ctx.fill(s.path); }
                ctx.restore();
            } else if (fill) {
                ctx.fillStyle = fill;
                ctx.fill(s.path);
            }

            if (stroke) {
                ctx.strokeStyle = stroke;
                ctx.lineWidth = s.width;
                ctx.stroke(s.path);
            }
        });

        ctx.restore();
        return true;
    }

    /* dataURL 缓存 */
    var cache = {};
    var cacheKeys = [];
    var CACHE_MAX = 400;

    function dataUrl(name, size, color) {
        var sz = Math.round(size || 24);
        var key = name + '|' + sz + '|' + (color || 'auto');
        if (cache[key]) { return cache[key]; }
        if (typeof G.document === 'undefined') { return ''; }
        var pal = palette();
        if (color) {
            pal.mainMid = color;
            pal.mainLite = shade(color, 0.35);
            pal.mainDark = shade(color, -0.28);
            pal.mainDeep = shade(color, -0.45);
            pal.mainHi = shade(color, 0.62);
        }
        var cv = G.document.createElement('canvas');
        var dpr = (G.devicePixelRatio && G.devicePixelRatio > 0) ? Math.min(2, G.devicePixelRatio) : 1;
        cv.width = Math.round(sz * dpr);
        cv.height = Math.round(sz * dpr);
        var ctx = null;
        try { ctx = cv.getContext('2d'); } catch (_) { return ''; }
        if (!ctx) { return ''; }
        if (!drawOn(ctx, name, sz * dpr, pal, 0, 0)) { return ''; }
        var url = '';
        try { url = cv.toDataURL('image/png'); } catch (_) { url = ''; }
        if (url) {
            cache[key] = url;
            cacheKeys.push(key);
            while (cacheKeys.length > CACHE_MAX) { delete cache[cacheKeys.shift()]; }
        }
        return url;
    }

    function draw(dc, name, x, y, size, color) {
        if (!dc || !dc.ctx) { return false; }
        var key = P[name] ? name : 'file';
        var pal = palette();
        if (color) {
            pal.mainMid = color;
            pal.mainLite = shade(color, 0.35);
            pal.mainDark = shade(color, -0.28);
            pal.mainDeep = shade(color, -0.45);
            pal.mainHi = shade(color, 0.62);
        }
        var o = dc.origin || { x: 0, y: 0 };
        return drawOn(dc.ctx, key, size, pal, o.x + x, o.y + y);
    }

    function has(name) { return !!P[name]; }
    function names() { return Object.keys(P); }

    var Icons = {
        version: '2.0.0',
        VIEW: VIEW,
        has: has,
        names: names,
        palette: palette,
        shade: shade,
        drawOn: drawOn,
        dataUrl: dataUrl,
        draw: draw,
        clearCache: function () { cache = {}; cacheKeys = []; }
    };

    if (!G.EznK.Ui) { G.EznK.Ui = {}; }
    G.EznK.Ui.Icons = Icons;
    if (G.ezn32 && G.ezn32.ui) { G.ezn32.ui.icons = Icons; }

    LOG.info('js/ui/icons.js v2 已加载 (' + Object.keys(P).length + ' 个 Fluent 图标)');

}(typeof globalThis !== 'undefined' ? globalThis : this));
