# 积微 jiwei

[中文](README.md) | English

> 保存网络锚点：[github.com/tanbopiao](https://github.com/tanbopiao)（网络枢纽）· [huodouai.com](https://huodouai.com)（维护者站点）· 对齐收编网络装修标准
Pixel particle effects engine for AI agents — generate and compose particle animations through MCP tools. Independently rewritten; inspired by patch-gg/pixelfx.

[![中文MCP工具目录](https://tanbopiao.github.io/tanbopiao/badge/mcp-mulu.svg)](https://tanbopiao.github.io/tanbopiao/) [![Chinese MCP Directory](https://tanbopiao.github.io/tanbopiao/badge/mcp-mulu-en.svg)](https://tanbopiao.github.io/tanbopiao/en.html)
[![Listed on mcpservers.org](https://mcpservers.org/badge.svg)](https://mcpservers.org/servers/tanbopiao/jiwei)

[![jiwei MCP server](https://glama.ai/mcp/servers/tanbopiao/jiwei/badges/score.svg)](https://glama.ai/mcp/servers/tanbopiao/jiwei)
[![jiwei PickAPlugin](https://pickaplugin.com/badge/jiwei.svg)](https://pickaplugin.com/p/jiwei)


> **积微者速成，尽小者大** ——《荀子·大略》

像素粒子特效引擎：粒子积微成著，小特效聚成库。单文件、零依赖、纯浏览器 JS，IIFE 直接嵌入网页。

## 名字出处

「积微」取自《荀子·大略》：「积微者速成，尽小者大。」微小粒子的积累成就宏大画面，正如一个个小特效聚成一座库——与轻量化复刻「以小博大」的哲学同构。

## 用法

```html
<script src="jiwei.js"></script>
<script>
  // 一行创建引擎（scale 为像素放大倍数）
  var eng = new Jiwei.Engine('campfire', { canvas: myCanvas, scale: 3, seed: 7 });

  // 游戏主循环里每帧调用
  function frame() { eng.tick(1 / 30); requestAnimationFrame(frame); }
  frame();

  // 换色板 / 镜像 / 换种子
  eng.setPalette(['#fff', '#f80', '#400']);
  eng.setMirror(true);
  eng.setSeed(42);
</script>
```

可用特效：`campfire` 篝火 / `explosion` 爆炸 / `lightning` 闪电 / `frost-nova` 冰霜新星 / `heal-aura` 治疗光环 / `portal` 传送门 / `butterfly` 蝴蝶 / `rain` 下雨 / `coin-collect` 金币收集 / `chimney` 烟囱 / `fireflies` 萤火虫 / `glitch` 屏幕故障。

打开 `demo.html` 即可网格预览全部特效，支持全局暂停、镜像、色相换色、重掷种子。

## MCP stdio 服务

`jiwei-mcp.mjs` 提供零依赖 MCP 服务（JSON-RPC 2.0 over stdio，Node 18+），供任何 MCP 客户端无头调用：

```bash
node jiwei-mcp.mjs
```

| 工具 | 说明 |
|---|---|
| `list_effects` | 列出全部 12 个特效的元信息 |
| `describe_effect(id)` | 查看单个特效详情 |
| `simulate_frames(id, frames, seed, mirror, hue_shift)` | 画布桩无头跑帧，返回粒子数与耗时统计 |
| `hue_shift(hex, deg)` | 对单个颜色做色相旋转 |

适用边界：适合无头验证、元信息查询与换色方案；真实像素渲染仍需浏览器端 `jiwei.js`。

## 与上游的取舍对比

| | pixelfx（上游） | jiwei（本项目） |
|---|---|---|
| 体积 | 完整形态 27MB（含图片资源） | 单文件约 30KB |
| 特效数 | 244 | 首批 12 |
| 依赖 | 零运行时依赖（构建期 esbuild） | 零依赖（含构建期） |
| 表演编排 | rig/act 完整动作系统（前摇/命中/恢复） | 无，单特效独立循环 |
| 精灵图导出 | 支持 sprite sheet 导出 | 无 |
| Claude 技能 | 附带生成技能 | 无 |

**如实边界**：jiwei 不含上游的动作编排层（acting）、精灵图导出与角色骨骼系统；特效为独立循环粒子动画，不支持上游的「十二连招」链式演出。色相换色为整体色相旋转，非上游的逐色板精调。

## 致谢

- 灵感来源 [patch-gg/pixelfx](https://github.com/patch-gg/pixelfx)（MIT）——244 个像素特效与「代码即黏土」的创作方法；
- 方法源头 [Hugo Duprez](https://x.com/HugoDuprez) 的 [Sprite Fusion 开源像素 VFX](https://www.spritefusion.com/pixel-art-vfx)（MIT）。

本项目为**独立重写、无代码血缘**：未复制上游任何代码，仅参考其功能形态与参数化思路，全部代码从零编写。

## 许可证

MIT License，见 [LICENSE](LICENSE)。

## MCP Client Configuration

Published on npm as `@zongyuanroot/jiwei`. For MCP clients (Cline, Cherry Studio, Cursor, etc.):

```json
{
  "mcpServers": {
    "jiwei": {
      "command": "npx",
      "args": ["-y", "@zongyuanroot/jiwei"]
    }
  }
}
```

<!-- ECOSYSTEM:START -->
---
**生态导航**：本作品属于 [火斗云智AIOS工具货架](https://github.com/tanbopiao)（21 件 MCP，自动聚合）。
同门：[tanze](https://github.com/tanbopiao/tanze)（深研） · [pialuo](https://github.com/tanbopiao/pialuo)（网页提取） · [wengu](https://github.com/tanbopiao/wengu)（跨会话记忆） · [constraint-runtime](https://github.com/tanbopiao/constraint-runtime)（约束治理） · [agent-eval-engine](https://github.com/tanbopiao/agent-eval-engine)（可验证评测） · [全部作品](https://github.com/tanbopiao)
<!-- ECOSYSTEM:END -->

<!-- PORTAL:START (auto portal links, do not remove) -->

---

<p align="center">
  🌐 <a href="https://www.huodouai.com">火斗云智AIOS · 官网</a> ｜
  🧩 <a href="https://www.modelscope.cn/profile/zongyuanroot">魔搭 · ModelScope</a> ｜
  🧭 <a href="https://github.com/tanbopiao#从这里开始--start-here">更多作品 · 门面导航</a>
</p>

<p align="center"><sub>Portal links auto-appended · 只增不覆盖 · Powered by 火斗云智AIOS</sub></p>
<!-- PORTAL:END -->


## Contact / 联系

- Email: [195162494@qq.com](mailto:195162494@qq.com)
- Website / 官网: [huodouai.com](https://www.huodouai.com)


## FAQ

**What is jiwei?**
积微 jiwei (jiwei) — Pixel particle effects engine for AI agents — generate and compose particle animations through MCP tools. Independently . It is an original work of the tanbopiao preservation network, aligned with the network's curation standard and actively maintained.

**Who maintains this repository?**
The [tanbopiao preservation network](https://github.com/tanbopiao) — maintainer site: [huodouai.com](https://huodouai.com).

**Is this part of a larger network?**
Yes. It belongs to the [tanbopiao preservation network](https://github.com/tanbopiao), whose curation standard this repository follows; see [huodouai.com](https://huodouai.com) for the maintainer site.
