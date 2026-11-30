#!/usr/bin/env node
/**
 * jiwei-mcp.mjs — 积微（jiwei）MCP stdio 服务
 *
 * 零依赖 MCP（JSON-RPC 2.0 over stdio），照道统算子谱模式：
 *   initialize → tools/list → tools/call
 *
 * 工具：
 *   list_effects()                          列出全部特效 meta
 *   describe_effect(id)                     查看单个特效详情
 *   simulate_frames(id, frames, seed, mirror, hue_shift)
 *                                           无头跑帧，返回粒子数/耗时统计
 *   hue_shift(hex, deg)                     单独做色相旋转换色
 *
 * 本文件不落任何密钥。
 */

import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const Jiwei = require('./jiwei.js');

/* ---------------- 画布桩（Node 无 DOM，吸收全部绘制调用） ---------------- */

function makeCanvasStub() {
  const el = { width: 128, height: 128 };
  el.getContext = () => makeCtxStub(el);
  return el;
}

function makeCtxStub(canvasEl) {
  const target = { canvas: canvasEl, globalAlpha: 1 };
  return new Proxy(target, {
    get(t, p) {
      if (p in t) return t[p];
      return function noop() {};
    },
    set(t, p, v) { t[p] = v; return true; },
  });
}

if (typeof globalThis.document === 'undefined') {
  globalThis.document = { createElement: () => makeCanvasStub() };
}

/* ---------------- 业务实现 ---------------- */

function shiftedPalette(meta, hueShiftDeg) {
  const pal = meta.palette || ['#ffffff'];
  if (!hueShiftDeg) return pal.slice();
  return pal.map((c) => Jiwei.hueShift(c, hueShiftDeg));
}

function listEffects() {
  return {
    version: Jiwei.version,
    count: Jiwei.list().length,
    effects: Jiwei.list().map((m) => ({
      id: m.id, name: m.name, desc: m.desc,
      size: m.size, origin: m.origin, duration: m.duration, loop: m.loop,
    })),
  };
}

function describeEffect(id) {
  const reg = Jiwei.get(id);
  if (!reg) {
    return { found: false, error: `未知特效 id: ${id}`, available: Jiwei.list().map((m) => m.id) };
  }
  return { found: true, meta: reg.meta };
}

function simulateFrames(args) {
  const id = args.id;
  const frames = Math.min(Math.max(Number(args.frames ?? 120), 1), 1440);
  const seed = args.seed ?? 7;
  const mirror = !!args.mirror;
  const hueShiftDeg = args.hue_shift ?? 0;

  const reg = Jiwei.get(id);
  if (!reg) {
    return { ok: false, error: `未知特效 id: ${id}`, available: Jiwei.list().map((m) => m.id) };
  }

  const engine = new Jiwei.Engine(id, {
    seed, mirror,
    palette: shiftedPalette(reg.meta, hueShiftDeg),
    canvas: makeCanvasStub(),
  });

  const dt = 1 / 30;
  let maxParticles = 0, sumParticles = 0;
  const t0 = process.hrtime.bigint();

  const countParticles = () => {
    const p = engine.state && engine.state.pool;
    return p && p.list ? p.list.length : 0;
  };

  for (let f = 0; f < frames; f++) {
    engine.step(dt);
    engine.render();
    const n = countParticles();
    sumParticles += n;
    if (n > maxParticles) maxParticles = n;
  }

  const elapsedMs = Number(process.hrtime.bigint() - t0) / 1e6;

  return {
    ok: true,
    id,
    frames,
    seed,
    mirror,
    hue_shift: hueShiftDeg,
    elapsed_ms: Math.round(elapsedMs * 100) / 100,
    avg_ms_per_frame: Math.round((elapsedMs / frames) * 1000) / 1000,
    particles: {
      final: countParticles(),
      max: maxParticles,
      avg: Math.round((sumParticles / frames) * 100) / 100,
    },
  };
}

/* ---------------- MCP 协议层 ---------------- */

const TOOLS = [
  {
    name: 'list_effects',
    description: '列出积微引擎全部像素特效的元信息（id、名称、描述、尺寸、时长、循环）',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'describe_effect',
    description: '查看单个积微特效的完整元信息',
    inputSchema: {
      type: 'object',
      properties: { id: { type: 'string', description: '特效 id，如 campfire' } },
      required: ['id'],
    },
  },
  {
    name: 'simulate_frames',
    description: '无头模拟指定特效若干帧（画布桩吸收绘制），返回粒子数与耗时统计；用于验证特效在无浏览器环境下可运行',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: '特效 id' },
        frames: { type: 'number', description: '帧数，1-1440，默认 120' },
        seed: { type: 'number', description: '随机种子，默认 7' },
        mirror: { type: 'boolean', description: '是否镜像，默认 false' },
        hue_shift: { type: 'number', description: '整体色相旋转角度（度），默认 0' },
      },
      required: ['id'],
    },
  },
  {
    name: 'hue_shift',
    description: '对单个十六进制颜色做色相旋转，返回换色后的颜色',
    inputSchema: {
      type: 'object',
      properties: {
        hex: { type: 'string', description: '颜色，如 #ff8800' },
        deg: { type: 'number', description: '旋转角度，可为负' },
      },
      required: ['hex', 'deg'],
    },
  },
];

function dispatchTool(name, args) {
  switch (name) {
    case 'list_effects': return listEffects();
    case 'describe_effect': return describeEffect(args.id);
    case 'simulate_frames': return simulateFrames(args || {});
    case 'hue_shift': return { hex: Jiwei.hueShift(args.hex, args.deg) };
    default: throw new Error(`未知工具: ${name}`);
  }
}

function handle(msg) {
  const { id, method, params } = msg;

  if (method === 'initialize') {
    return {
      jsonrpc: '2.0', id,
      result: {
        protocolVersion: '2024-11-05',
        capabilities: { tools: {} },
        serverInfo: { name: 'jiwei-mcp', version: Jiwei.version },
      },
    };
  }
  if (method === 'ping') {
    return { jsonrpc: '2.0', id, result: {} };
  }
  if (method === 'tools/list') {
    return { jsonrpc: '2.0', id, result: { tools: TOOLS } };
  }
  if (method === 'tools/call') {
    try {
      const data = dispatchTool(params.name, params.arguments || {});
      const isError = data && data.ok === false;
      return {
        jsonrpc: '2.0', id,
        result: {
          content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
          isError,
        },
      };
    } catch (err) {
      return {
        jsonrpc: '2.0', id,
        result: {
          content: [{ type: 'text', text: `工具执行失败: ${err && err.message}` }],
          isError: true,
        },
      };
    }
  }
  // 通知（notifications/initialized 等）无需回执
  if (id === undefined || id === null) return null;
  return { jsonrpc: '2.0', id, error: { code: -32601, message: `方法不存在: ${method}` } };
}

/* ---------------- stdio 主循环（按行分帧） ---------------- */

let buf = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => {
  buf += chunk;
  let idx;
  while ((idx = buf.indexOf('\n')) >= 0) {
    const line = buf.slice(0, idx).trim();
    buf = buf.slice(idx + 1);
    if (!line) continue;
    let msg;
    try { msg = JSON.parse(line); } catch { continue; }
    const resp = handle(msg);
    if (resp) process.stdout.write(JSON.stringify(resp) + '\n');
  }
});
process.stdin.on('end', () => process.exit(0));
process.stdout.on('error', (err) => { if (err && err.code === 'EPIPE') process.exit(0); throw err; });
