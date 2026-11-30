/*!
 * 积微 jiwei —— 像素粒子特效引擎
 * 铭文：积微者速成，尽小者大 ——《荀子·大略》
 * 独立重写、无代码血缘；灵感致谢 patch-gg/pixelfx 与 Hugo Duprez 的 Sprite Fusion 开源像素 VFX。
 * 零依赖，IIFE 直接嵌入网页。MIT License。
 */
var Jiwei = (function () {
  'use strict';

  /* ================= 确定性随机数（mulberry32 变体，可播种） ================= */
  function Rng(seed) {
    this.s = (seed >>> 0) || 1;
  }
  Rng.prototype.next = function () {
    var t = (this.s += 0x6d2b79f5) | 0;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  Rng.prototype.range = function (a, b) { return a + this.next() * (b - a); };
  Rng.prototype.int = function (a, b) { return Math.floor(this.range(a, b + 1)); };
  Rng.prototype.pick = function (arr) { return arr[Math.floor(this.next() * arr.length)]; };
  Rng.prototype.chance = function (p) { return this.next() < p; };

  /* ================= 颜色工具 ================= */
  function hexRgb(hex) {
    var n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgbStr(c, a) {
    return a === undefined ? 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')'
      : 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')';
  }
  function mix(a, b, t) {
    return [Math.round(a[0] + (b[0] - a[0]) * t),
            Math.round(a[1] + (b[1] - a[1]) * t),
            Math.round(a[2] + (b[2] - a[2]) * t)];
  }
  /* 色阶：传入色数组，返回 t∈[0,1] 的取色函数（白热→暗烬） */
  function ramp(cols) {
    var rgb = cols.map(hexRgb);
    return function (t) {
      t = Math.min(1, Math.max(0, t));
      var i = Math.min(rgb.length - 2, Math.floor(t * (rgb.length - 1)));
      return mix(rgb[i], rgb[i + 1], t * (rgb.length - 1) - i);
    };
  }
  /* 色相旋转，用于演示页换色 */
  function hueShift(hex, deg) {
    var c = hexRgb(hex), r = c[0] / 255, g = c[1] / 255, b = c[2] / 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    var h = 0, s = mx ? d / mx : 0, v = mx;
    if (d) {
      if (mx === r) h = ((g - b) / d) % 6;
      else if (mx === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60;
    }
    h = (h + deg + 360) % 360;
    s = Math.min(1, s * 1.0); v = Math.min(1, v);
    var cc = v * s, x = cc * (1 - Math.abs(((h / 60) % 2) - 1)), m = v - cc, out;
    if (h < 60) out = [cc, x, 0]; else if (h < 120) out = [x, cc, 0];
    else if (h < 180) out = [0, cc, x]; else if (h < 240) out = [0, x, cc];
    else if (h < 300) out = [x, 0, cc]; else out = [cc, 0, x];
    return '#' + out.map(function (v2) {
      var n = Math.round((v2 + m) * 255).toString(16);
      return n.length < 2 ? '0' + n : n;
    }).join('');
  }

  /* ================= 画笔：像素级绘制 ================= */
  function Painter(ctx, w, h) {
    this.ctx = ctx; this.w = w; this.h = h;
    this.mirror = false;           // 水平镜像（绕原点）
    this.ox = w / 2; this.oy = h;  // 原点（默认底面中心）
    if (ctx) ctx.imageSmoothingEnabled = false;
  }
  Painter.prototype.px = function (x, y, color, size) {
    size = size || 1;
    if (this.mirror) x = 2 * this.ox - x;
    var s = Math.max(1, size);
    this.ctx.fillStyle = color;
    this.ctx.fillRect(Math.round(x - s / 2), Math.round(y - s / 2), s, s);
  };
  Painter.prototype.line = function (x1, y1, x2, y2, color, width) {
    if (this.mirror) { x1 = 2 * this.ox - x1; x2 = 2 * this.ox - x2; }
    var c = this.ctx;
    c.strokeStyle = color; c.lineWidth = width || 1;
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
  };
  Painter.prototype.circle = function (x, y, r, color, fill) {
    if (this.mirror) x = 2 * this.ox - x;
    var c = this.ctx;
    c.fillStyle = c.strokeStyle = color;
    c.beginPath(); c.arc(x, y, r, 0, 6.2832);
    fill ? c.fill() : c.stroke();
  };
  Painter.prototype.rect = function (x, y, w2, h2, color) {
    if (this.mirror) x = 2 * this.ox - x - w2;
    this.ctx.fillStyle = color;
    this.ctx.fillRect(Math.round(x), Math.round(y), Math.round(w2), Math.round(h2));
  };

  /* ================= 粒子系统 =================
   * 六类粒子：SPARK 火花 / SMOKE 烟 / DEBRIS 碎片 / GLOW 光晕 / STAR 星点 / FLAKE 絮片
   * 支持重力、地面反弹、色阶渐变。 */
  var K = { SPARK: 0, SMOKE: 1, DEBRIS: 2, GLOW: 3, STAR: 4, FLAKE: 5 };
  var GRAVITY = 260; // 像素/秒²（低分辨率坐标）

  function Pool() { this.list = []; }
  Pool.prototype.spawn = function (kind, x, y, vx, vy, life, rampFn, size, opts) {
    this.list.push({
      k: kind, x: x, y: y, vx: vx, vy: vy,
      life: life, age: 0, r: rampFn, s: size || 1,
      bounce: opts && opts.bounce || 0, wind: opts && opts.wind || 0,
      grow: opts && opts.grow || 0, spin: opts && opts.spin || 0, a: opts && opts.a || 0
    });
  };
  Pool.prototype.update = function (dt, groundY) {
    var L = this.list;
    for (var i = L.length - 1; i >= 0; i--) {
      var p = L[i];
      p.age += dt;
      if (p.age >= p.life) { L.splice(i, 1); continue; }
      p.vy += (p.k === K.SMOKE || p.k === K.GLOW ? -GRAVITY * 0.06 : GRAVITY) * dt;
      p.vx += p.wind * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.grow) p.s += p.grow * dt;
      if (p.a) p.a += p.spin * dt;
      if (groundY !== undefined && p.y > groundY && p.vy > 0) {
        if (p.bounce > 0 && p.k !== K.SMOKE) { // 地面反弹
          p.y = groundY; p.vy = -p.vy * p.bounce; p.vx *= 0.7;
          if (Math.abs(p.vy) < 8) p.bounce = 0;
        } else { p.y = groundY; p.vy = 0; p.vx *= 0.9; }
      }
    }
  };
  Pool.prototype.draw = function (pt, groundY) {
    for (var i = 0; i < this.list.length; i++) {
      var p = this.list[i], t = p.age / p.life;
      var col = rgbStr(p.r(t));
      var alpha = p.k === K.SMOKE ? (1 - t) * 0.55 : (1 - t * t);
      if (alpha < 0.04) continue;
      pt.ctx.globalAlpha = alpha;
      if (p.k === K.GLOW) { // 光晕：同心方环模拟柔光
        pt.px(p.x, p.y, col, p.s * 3);
        pt.px(p.x, p.y, col, p.s);
      } else if (p.k === K.STAR) { // 星点：十字闪
        pt.px(p.x, p.y, col, p.s);
        if (t < 0.5) { pt.px(p.x - p.s, p.y, col, 1); pt.px(p.x + p.s, p.y, col, 1); }
      } else if (p.k === K.FLAKE) { // 絮片：摆动下落
        pt.px(p.x + Math.sin(p.a + p.age * 3) * 2, p.y, col, p.s);
      } else {
        pt.px(p.x, p.y, col, p.s);
      }
      pt.ctx.globalAlpha = 1;
    }
  };

  /* ================= 特效注册表 ================= */
  var REGISTRY = {};
  function define(meta, init, update, draw) {
    meta.palette = meta.palette || ['#ffffff'];
    REGISTRY[meta.id] = { meta: meta, init: init, update: update, draw: draw };
  }

  /* ================= 引擎 ================= */
  function Engine(effectId, opts) {
    opts = opts || {};
    var def = REGISTRY[effectId];
    if (!def) throw new Error('未知特效: ' + effectId);
    this.def = def;
    this.meta = def.meta;
    this.seed = opts.seed !== undefined ? opts.seed : 7;
    this.palette = (opts.palette || def.meta.palette).slice();
    this.mirror = !!opts.mirror;
    this.scale = opts.scale || 3;
    this.speed = opts.speed || 1;
    this.canvas = opts.canvas || document.createElement('canvas');
    this.t = 0;
    this.paused = false;
    this._build();
  }
  Engine.prototype._build = function () {
    var m = this.meta;
    this.canvas.width = m.size[0] * this.scale;
    this.canvas.height = m.size[1] * this.scale;
    this.ctx = this.canvas.getContext('2d');
    this.ctx.imageSmoothingEnabled = false;
    this.pt = new Painter(this.ctx, m.size[0], m.size[1]);
    this.pt.ox = m.origin ? m.origin[0] : m.size[0] / 2;
    this.pt.oy = m.origin ? m.origin[1] : m.size[1];
    this.pt.mirror = this.mirror;
    this.state = {
      rng: new Rng(this.seed), pool: new Pool(),
      W: m.size[0], H: m.size[1],
      ox: this.pt.ox, oy: this.pt.oy,
      t: 0, pal: this.palette,
      ramp: ramp(this.palette), // 主色阶
      store: {}                 // 特效私有状态
    };
    if (this.def.init) this.def.init(this.state);
  };
  Engine.prototype.setPalette = function (pal) { this.palette = pal.slice(); this._build(); };
  Engine.prototype.setMirror = function (m) { this.mirror = !!m; this.pt.mirror = this.mirror; };
  Engine.prototype.setSeed = function (s) { this.seed = s; this._build(); };
  Engine.prototype.step = function (dt) {
    if (this.paused) return;
    dt = (dt || 1 / 30) * this.speed;
    var m = this.meta, st = this.state;
    st.t += dt;
    if (m.loop) st.t = st.t % m.duration;
    else if (st.t > m.duration) st.t = m.duration;
    this.def.update(st, dt);
    this.def.draw(st, this.pt);
  };
  Engine.prototype.render = function () {
    var c = this.ctx, sc = this.scale;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, this.canvas.width, this.canvas.height);
    c.scale(sc, sc);
    this.def.draw(this.state, this.pt);
    c.restore();
  };
  Engine.prototype.tick = function (dt) { this.step(dt); this.render(); };

  /* 背景填充（多数特效用深底衬色） */
  function backdrop(st, pt, color) {
    pt.rect(0, 0, st.W, st.H, color || '#101018');
  }
  function groundLine(st, pt, color) {
    pt.line(0, st.oy, st.W, st.oy, color || '#2a2a3a', 1);
  }

  /* ============================================================
   *  十二个首批特效
   * ============================================================ */

  /* 1. 篝火：交叉柴薪 + 舔动的火舌 + 飘火星 + 上卷烟 */
  define({
    id: 'campfire', name: '篝火', desc: '交叉柴薪上跃动的火焰，火星噼啪、青烟袅袅',
    size: [64, 64], origin: [32, 52], duration: 3, loop: true,
    palette: ['#4a1712', '#c9281f', '#ff8a2a', '#ffc23d', '#fff3a6', '#3b2216', '#8a5a34', '#5b5566']
  }, null,
  function (st, dt) {
    var R = st.rng, P = st.pool, hot = st.ramp;
    var smoke = ramp(['#5b5566', '#433d48', '#2b2630']);
    // 火舌粒子：底部连续生成，向上收窄
    for (var i = 0; i < 3; i++) {
      var fx = st.ox + R.range(-7, 7), h = R.range(10, 22);
      P.spawn(K.GLOW, fx, st.oy - R.range(0, 4), R.range(-4, 4), -R.range(18, 34),
        R.range(0.5, 0.9), hot, R.range(1.5, 3), { wind: Math.sin(st.t * 5) * 6 });
    }
    if (R.chance(0.25)) // 火星
      P.spawn(K.SPARK, st.ox + R.range(-6, 6), st.oy - 12, R.range(-14, 14), -R.range(30, 60),
        R.range(0.4, 0.8), hot, 1, { bounce: 0.3 });
    if (R.chance(0.12)) // 烟
      P.spawn(K.SMOKE, st.ox + R.range(-4, 4), st.oy - 24, R.range(-3, 3), -R.range(10, 18),
        R.range(1.2, 2), smoke, R.range(2, 4), { grow: 3, wind: 4 });
    P.update(dt, st.oy);
  },
  function (st, pt) {
    backdrop(st, pt, '#0d0b10'); groundLine(st, pt, '#24130f');
    // 柴薪：交叉两根
    pt.line(st.ox - 10, st.oy - 1, st.ox + 10, st.oy - 8, st.pal[6], 3);
    pt.line(st.ox + 10, st.oy - 1, st.ox - 10, st.oy - 8, st.pal[5], 3);
    // 炭床微光
    pt.px(st.ox, st.oy - 2, st.pal[2], 6);
    st.pool.draw(pt, st.oy);
  });

  /* 2. 爆炸：白闪 → 火球 → 径向火花与碎片 → 余烟 */
  define({
    id: 'explosion', name: '爆炸', desc: '白闪炸裂，火花碎片四溅，余烟翻卷',
    size: [64, 64], origin: [32, 44], duration: 1.2, loop: true,
    palette: ['#ffffff', '#fff3a6', '#ff8a2a', '#f2561d', '#8a1f17', '#5b5566']
  }, null,
  function (st, dt) {
    var R = st.rng, P = st.pool, hot = st.ramp;
    var smoke = ramp(['#6b6270', '#433d48', '#2b2630']);
    var t = st.t;
    if (t < 0.05) { // 起爆瞬间：径向爆发
      for (var i = 0; i < 26; i++) {
        var a = R.range(0, 6.2832), sp = R.range(30, 90);
        P.spawn(R.chance(0.6) ? K.SPARK : K.DEBRIS, st.ox, st.oy - 6,
          Math.cos(a) * sp, Math.sin(a) * sp - 20, R.range(0.3, 0.7), hot,
          R.chance(0.3) ? 2 : 1, { bounce: 0.4 });
      }
    }
    if (t > 0.3 && R.chance(0.3)) // 余烟
      P.spawn(K.SMOKE, st.ox + R.range(-8, 8), st.oy - 10 + R.range(-6, 2), R.range(-4, 4), -R.range(6, 14),
        R.range(0.6, 1), smoke, R.range(2, 5), { grow: 4 });
    P.update(dt, st.oy);
  },
  function (st, pt) {
    backdrop(st, pt, '#0d0b10'); groundLine(st, pt, '#2a2a3a');
    var t = st.t, hot = st.ramp;
    if (t < 0.12) { // 中心白闪
      var r = 2 + t * 90;
      pt.circle(st.ox, st.oy - 6, Math.min(r, 16), rgbStr(hot(0.1)), true);
    }
    if (t < 0.35) { // 火球收缩
      var r2 = 10 * (1 - t / 0.35);
      pt.circle(st.ox, st.oy - 6, r2, rgbStr(hot(0.35)), true);
    }
    st.pool.draw(pt, st.oy);
  });

  /* 3. 闪电：折线主干 + 分叉 + 命中火花 + 残影 */
  define({
    id: 'lightning', name: '闪电', desc: '天空劈落锯齿电光，命中处迸溅火花',
    size: [64, 64], origin: [32, 56], duration: 0.9, loop: true,
    palette: ['#ffffff', '#c9e8ff', '#7ab8ff', '#3a6fd8', '#1a2a5a']
  },
  function (st) { st.store.bolt = null; },
  function (st, dt) {
    var R = st.rng, P = st.pool, c = st.ramp;
    var t = st.t;
    if (t < 0.08 && !st.store.bolt) { // 生成锯齿主干
      var pts = [], x = st.ox + R.range(-6, 6), y = 0;
      while (y < st.oy - 4) { pts.push([x, y]); y += R.range(5, 9); x += R.range(-7, 7); }
      pts.push([st.ox, st.oy - 2]);
      st.store.bolt = pts;
      for (var i = 0; i < 14; i++) // 命中火花
        P.spawn(K.SPARK, st.ox, st.oy - 2, R.range(-50, 50), -R.range(10, 70),
          R.range(0.2, 0.5), c, 1, { bounce: 0.35 });
    }
    if (t > 0.3) st.store.bolt = null;
    P.update(dt, st.oy);
  },
  function (st, pt) {
    backdrop(st, pt, '#0a0a14');
    var t = st.t, bolt = st.store.bolt, c = st.ramp;
    if (bolt && t < 0.3) {
      var alpha = 1 - t / 0.3;
      pt.ctx.globalAlpha = alpha;
      for (var i = 0; i < bolt.length - 1; i++) {
        pt.line(bolt[i][0], bolt[i][1], bolt[i + 1][0], bolt[i + 1][1], rgbStr(c(0.2)), 2);
        // 随机分叉
        if (i % 3 === 1) pt.line(bolt[i][0], bolt[i][1], bolt[i][0] + (i % 2 ? 6 : -6), bolt[i][1] + 5, rgbStr(c(0.5)), 1);
      }
      pt.ctx.globalAlpha = 1;
    }
    st.pool.draw(pt, st.oy);
  });

  /* 4. 冰霜新星：冰环扩散 + 冰晶棱片 + 地面结霜 */
  define({
    id: 'frost-nova', name: '冰霜新星', desc: '寒气成环炸开，冰晶棱片四散，地面结霜',
    size: [64, 64], origin: [32, 48], duration: 1.4, loop: true,
    palette: ['#ffffff', '#d8f4ff', '#8fd0f0', '#4a90c8', '#2a4a78']
  }, null,
  function (st, dt) {
    var R = st.rng, P = st.pool, c = st.ramp;
    if (st.t < 0.1) {
      for (var i = 0; i < 20; i++) {
        var a = R.range(0, 6.2832), sp = R.range(24, 60);
        P.spawn(K.DEBRIS, st.ox, st.oy - 4, Math.cos(a) * sp, Math.sin(a) * sp * 0.5 - 10,
          R.range(0.4, 0.8), c, R.chance(0.4) ? 2 : 1, { bounce: 0.25, spin: R.range(-6, 6) });
      }
    }
    P.update(dt, st.oy);
  },
  function (st, pt) {
    backdrop(st, pt, '#0c1018'); groundLine(st, pt, '#3a4a5a');
    var t = st.t, c = st.ramp;
    if (t < 0.9) { // 扩散冰环
      var r = t * 26;
      pt.ctx.globalAlpha = 1 - t / 0.9;
      pt.circle(st.ox, st.oy - 4, r, rgbStr(c(0.4)), false);
      pt.circle(st.ox, st.oy - 4, r * 0.7, rgbStr(c(0.2)), false);
      pt.ctx.globalAlpha = 1;
    }
    if (t < 1.2) { // 地面霜痕
      pt.ctx.globalAlpha = Math.max(0, 1 - t / 1.2) * 0.7;
      for (var i = -3; i <= 3; i++) pt.px(st.ox + i * 5, st.oy - 1, rgbStr(c(0.1)), 3);
      pt.ctx.globalAlpha = 1;
    }
    st.pool.draw(pt, st.oy);
  });

  /* 5. 治疗光环：翠金光柱 + 环绕十字星 + 上升光点 */
  define({
    id: 'heal-aura', name: '治疗光环', desc: '翠金光尘冉冉上升，十字星环绕周身',
    size: [64, 64], origin: [32, 54], duration: 2.5, loop: true,
    palette: ['#ffffff', '#eaffd8', '#a8e890', '#58c878', '#2a8860']
  }, null,
  function (st, dt) {
    var R = st.rng, P = st.pool, c = st.ramp;
    if (R.chance(0.5)) // 上升光尘
      P.spawn(K.GLOW, st.ox + R.range(-10, 10), st.oy - R.range(0, 6), R.range(-2, 2), -R.range(12, 26),
        R.range(0.8, 1.6), c, R.range(1, 2));
    if (R.chance(0.2)) // 环绕十字星
      P.spawn(K.STAR, st.ox + R.range(-14, 14), st.oy - R.range(4, 20), 0, -R.range(4, 10),
        R.range(0.4, 0.8), c, R.range(1, 2));
    P.update(dt, st.oy);
  },
  function (st, pt) {
    backdrop(st, pt, '#0a120e');
    var t = st.t, c = st.ramp;
    // 底部光环（呼吸脉动）
    var r = 12 + Math.sin(t * 3) * 2;
    pt.ctx.globalAlpha = 0.5 + Math.sin(t * 3) * 0.2;
    pt.circle(st.ox, st.oy - 2, r, rgbStr(c(0.5)), false);
    pt.circle(st.ox, st.oy - 2, r * 0.6, rgbStr(c(0.3)), false);
    pt.ctx.globalAlpha = 1;
    st.pool.draw(pt, st.oy);
  });

  /* 6. 传送门：紫焰漩涡绕心旋转，内芯明灭，偶有逃逸火花 */
  define({
    id: 'portal', name: '传送门', desc: '紫焰漩涡徐徐旋转，内芯明灭不定',
    size: [64, 64], origin: [32, 32], duration: 3, loop: true,
    palette: ['#ffffff', '#e8c8ff', '#b070f0', '#7030c0', '#301860']
  }, null,
  function (st, dt) {
    var R = st.rng, P = st.pool, c = st.ramp;
    for (var i = 0; i < 2; i++) { // 漩涡粒子：绕心螺旋
      var a = R.range(0, 6.2832), r = R.range(6, 15);
      P.spawn(K.GLOW, st.ox + Math.cos(a) * r, st.oy + Math.sin(a) * r * 0.5,
        -Math.sin(a) * 20, Math.cos(a) * 10, R.range(0.4, 0.9), c, R.range(1, 2.5));
    }
    if (R.chance(0.05)) // 逃逸火花
      P.spawn(K.SPARK, st.ox + R.range(-10, 10), st.oy + R.range(-6, 6),
        R.range(-30, 30), R.range(-30, 10), R.range(0.3, 0.6), c, 1);
    P.update(dt, undefined);
  },
  function (st, pt) {
    backdrop(st, pt, '#0a0812');
    var t = st.t, c = st.ramp;
    // 内芯明灭
    var pulse = 0.5 + Math.sin(t * 4) * 0.3;
    pt.ctx.globalAlpha = pulse;
    pt.circle(st.ox, st.oy, 5, rgbStr(c(0.1)), true);
    pt.ctx.globalAlpha = 1;
    // 外圈椭圆轨道
    pt.ctx.globalAlpha = 0.4;
    pt.circle(st.ox, st.oy, 15, rgbStr(c(0.7)), false);
    pt.ctx.globalAlpha = 1;
    st.pool.draw(pt, undefined);
  });

  /* 7. 蝴蝶：程序化振翅 + 正弦游走 + 鳞粉洒落 */
  define({
    id: 'butterfly', name: '蝴蝶', desc: '振翅翩跹，游走花间，鳞粉轻洒',
    size: [64, 64], origin: [32, 32], duration: 6, loop: true,
    palette: ['#ffffff', '#ffe8a8', '#ffb04a', '#e07830', '#8a4020']
  }, null,
  function (st, dt) {
    var R = st.rng, P = st.pool, c = st.ramp;
    if (R.chance(0.08)) // 鳞粉
      P.spawn(K.FLAKE, st.ox + R.range(-6, 6), st.oy + R.range(-4, 4), R.range(-4, 4), R.range(2, 8),
        R.range(0.8, 1.5), c, 1, { spin: R.range(-3, 3) });
    P.update(dt, undefined);
  },
  function (st, pt) {
    backdrop(st, pt, '#101408');
    var t = st.t, c = st.ramp;
    // 游走轨迹：双正弦
    var bx = st.ox + Math.sin(t * 0.9) * 16 + Math.sin(t * 0.37) * 6;
    var by = st.oy + Math.sin(t * 1.3 + 1) * 8;
    var flap = Math.abs(Math.sin(t * 8)); // 振翅相位
    var wing = 2 + flap * 6;
    // 左右翅（两段色块近似）
    pt.rect(bx - wing, by - 3, wing, 5, rgbStr(c(0.5)));
    pt.rect(bx + 1, by - 3, wing, 5, rgbStr(c(0.4)));
    pt.rect(bx - wing * 0.6, by + 1, wing * 0.6, 3, rgbStr(c(0.7)));
    pt.rect(bx + 1, by + 1, wing * 0.6, 3, rgbStr(c(0.6)));
    // 身体与触角
    pt.px(bx, by, rgbStr(c(0.9)), 2);
    pt.line(bx, by - 2, bx - 2, by - 4, rgbStr(c(0.9)), 1);
    pt.line(bx, by - 2, bx + 2, by - 4, rgbStr(c(0.9)), 1);
    st.pool.draw(pt, undefined);
  });

  /* 8. 下雨：雨丝斜落 + 地面溅花 + 水光微澜 */
  define({
    id: 'rain', name: '下雨', desc: '斜雨如织，落地溅起细小花',
    size: [64, 64], origin: [32, 54], duration: 2, loop: true,
    palette: ['#d8e8ff', '#9ab8e0', '#5a78a8', '#3a5078', '#22304a']
  }, null,
  function (st, dt) {
    var R = st.rng, P = st.pool, c = st.ramp;
    for (var i = 0; i < 4; i++) // 雨丝
      P.spawn(K.SPARK, R.range(-4, st.W + 4), R.range(-6, -1), R.range(-8, -4), R.range(90, 130),
        R.range(0.5, 0.7), c, 1);
    P.update(dt, st.oy);
  },
  function (st, pt) {
    backdrop(st, pt, '#0c1018');
    var t = st.t, c = st.ramp;
    // 地面水光
    pt.ctx.globalAlpha = 0.3 + Math.sin(t * 6) * 0.1;
    pt.line(0, st.oy, st.W, st.oy, rgbStr(c(0.4)), 1);
    pt.ctx.globalAlpha = 1;
    st.pool.draw(pt, st.oy);
  });

  /* 9. 金币收集：金币上浮旋转 + 星光迸发 + 光尾 */
  define({
    id: 'coin-collect', name: '金币收集', desc: '金币翻身上浮，星光迸裂四散',
    size: [64, 64], origin: [32, 40], duration: 1, loop: true,
    palette: ['#ffffff', '#fff3a6', '#ffd24a', '#e8a020', '#a86818']
  },
  function (st) { st.store.burst = false; },
  function (st, dt) {
    var R = st.rng, P = st.pool, c = st.ramp;
    if (st.t < 0.05 && !st.store.burst) { // 迸发星点
      st.store.burst = true;
      for (var i = 0; i < 12; i++) {
        var a = R.range(0, 6.2832), sp = R.range(20, 55);
        P.spawn(K.STAR, st.ox, st.oy - 8, Math.cos(a) * sp, Math.sin(a) * sp - 20,
          R.range(0.3, 0.6), c, R.chance(0.4) ? 2 : 1);
      }
    }
    P.update(dt, undefined);
  },
  function (st, pt) {
    backdrop(st, pt, '#12100a');
    var t = st.t, c = st.ramp;
    var cy = st.oy - 8 - t * 22;         // 上浮
    var w = Math.abs(Math.cos(t * 10)) * 5 + 1; // 翻转宽度
    var alpha = 1 - Math.max(0, t - 0.5) * 2;
    if (alpha > 0) {
      pt.ctx.globalAlpha = alpha;
      pt.circle(st.ox, cy, w / 2 + 1, rgbStr(c(0.4)), true);   // 币身
      pt.circle(st.ox, cy, w / 2 + 1, rgbStr(c(0.1)), false);  // 描边
      if (w > 3) pt.px(st.ox, cy, rgbStr(c(0.1)), 1);          // 高光
      pt.ctx.globalAlpha = 1;
    }
    st.pool.draw(pt, undefined);
  });

  /* 10. 烟囱：砖砌烟囱 + 烟团膨胀随风漂移 */
  define({
    id: 'chimney', name: '烟囱', desc: '砖砌烟囱青烟缕缕，随风舒卷',
    size: [64, 64], origin: [32, 56], duration: 4, loop: true,
    palette: ['#8a8a94', '#6b6270', '#4a4350', '#2b2630', '#8a4a30', '#5a3020']
  }, null,
  function (st, dt) {
    var R = st.rng, P = st.pool;
    var smoke = ramp(['#9a9aa4', '#6b6270', '#3a3440']);
    if (R.chance(0.35))
      P.spawn(K.SMOKE, st.ox + R.range(-2, 2), st.oy - 26, R.range(-2, 2), -R.range(8, 14),
        R.range(1.5, 2.5), smoke, R.range(2, 3), { grow: 2.5, wind: 6 });
    P.update(dt, undefined);
  },
  function (st, pt) {
    backdrop(st, pt, '#101018'); groundLine(st, pt, '#2a2a3a');
    // 砖砌烟囱（砖缝纹理）
    for (var row = 0; row < 5; row++) {
      var y = st.oy - 4 - row * 5;
      pt.rect(st.ox - 6, y - 4, 12, 5, st.pal[5]);
      pt.line(st.ox - 6, y - 4, st.ox + 6, y - 4, '#3a2018', 1);
      pt.line(st.ox - 6 + (row % 2 ? 3 : 7), y - 4, st.ox - 6 + (row % 2 ? 3 : 7), y, '#3a2018', 1);
    }
    pt.rect(st.ox - 8, st.oy - 29, 16, 3, st.pal[4]); // �囱口沿
    st.pool.draw(pt, undefined);
  });

  /* 11. 萤火虫：暗夜游萤，明灭呼吸 */
  define({
    id: 'fireflies', name: '萤火虫', desc: '暗夜流萤，明灭如呼吸',
    size: [64, 64], origin: [32, 32], duration: 5, loop: true,
    palette: ['#ffffe0', '#e8ffa0', '#a8e850', '#5a9828', '#2a5018']
  }, null,
  function (st, dt) {
    var R = st.rng, P = st.pool, c = st.ramp;
    if (P.list.length < 10) // 维持虫群规模
      P.spawn(K.GLOW, R.range(6, st.W - 6), R.range(6, st.H - 6),
        R.range(-6, 6), R.range(-6, 6), R.range(2, 4), c, 1, { wind: R.range(-3, 3) });
    P.update(dt, undefined);
  },
  function (st, pt) {
    backdrop(st, pt, '#060a06');
    // 远处树影
    pt.rect(0, st.H - 10, st.W, 10, '#0c1408');
    st.pool.draw(pt, undefined);
  });

  /* 12. 屏幕故障：横向错位 + RGB 撕裂 + 噪声块 + 扫描线 */
  define({
    id: 'glitch', name: '屏幕故障', desc: '信号错乱，色带撕裂，噪声闪烁',
    size: [64, 64], origin: [32, 32], duration: 1.2, loop: true,
    palette: ['#ffffff', '#ff4060', '#40c8ff', '#a8ff40', '#202028']
  }, null,
  function (st, dt) { st.pool.update(dt, undefined); },
  function (st, pt) {
    var t = st.t, R = st.rng;
    backdrop(st, pt, '#14141c');
    // 底图文字块（被撕裂的对象）
    var baseY = 26;
    pt.rect(14, baseY, 36, 10, '#e8e8f0');
    pt.rect(18, baseY + 3, 28, 4, '#202028');
    // 横向错位切片
    var slices = 3 + Math.floor(R.next() * 3);
    for (var i = 0; i < slices; i++) {
      var sy = R.int(8, 52), h = R.int(2, 5), off = R.int(-8, 8);
      if (R.chance(0.6)) pt.rect(14 + off, sy, 36, h, R.chance(0.5) ? st.pal[1] : st.pal[2]);
      else pt.rect(14 + off, sy, 36, h, '#e8e8f0');
    }
    // RGB 撕裂边
    if (R.chance(0.7)) {
      pt.line(10, baseY + 2, 54, baseY + 2, st.pal[1], 1);
      pt.line(10, baseY + 4, 54, baseY + 4, st.pal[2], 1);
    }
    // 噪声块
    for (var n = 0; n < 6; n++)
      if (R.chance(0.5)) pt.rect(R.int(0, 58), R.int(0, 58), R.int(1, 4), R.int(1, 2), R.pick([st.pal[1], st.pal[2], st.pal[3]]));
    // 扫描线
    pt.ctx.globalAlpha = 0.15;
    for (var y2 = 0; y2 < st.H; y2 += 3) pt.line(0, y2, st.W, y2, '#000000', 1);
    pt.ctx.globalAlpha = 1;
  });

  /* ================= 导出 ================= */
  return {
    Engine: Engine, Rng: Rng, ramp: ramp, hueShift: hueShift,
    Painter: Painter, Pool: Pool, K: K,
    list: function () { return Object.keys(REGISTRY).map(function (id) { return REGISTRY[id].meta; }); },
    get: function (id) { return REGISTRY[id]; },
    version: '0.1.0'
  };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = Jiwei;
