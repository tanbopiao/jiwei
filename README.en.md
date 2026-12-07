# jiwei (积微)

[中文](README.md) | English

Pixel particle effects engine for AI agents — generate and compose particle animations through MCP tools. Independently rewritten; inspired by patch-gg/pixelfx.

[![中文MCP工具目录](https://tanbopiao.github.io/tanbopiao/badge/mcp-mulu.svg)](https://tanbopiao.github.io/tanbopiao/) [![Chinese MCP Directory](https://tanbopiao.github.io/tanbopiao/badge/mcp-mulu-en.svg)](https://tanbopiao.github.io/tanbopiao/en.html)
[![Listed on mcpservers.org](https://mcpservers.org/badge.svg)](https://mcpservers.org/servers/tanbopiao/jiwei)

[![jiwei MCP server](https://glama.ai/mcp/servers/tanbopiao/jiwei/badges/score.svg)](https://glama.ai/mcp/servers/tanbopiao/jiwei)
[![jiwei PickAPlugin](https://pickaplugin.com/badge/jiwei.svg)](https://pickaplugin.com/p/jiwei)


> **"Accumulate the small to achieve quickly; attend to the minute to become great."** — Xunzi, *Da Lue*

A pixel particle effects engine: tiny particles accumulate into a full picture, just as small effects gather into a library. Single file, zero dependencies, pure browser JS, embeddable in any web page as an IIFE.

## Origin of the Name

"积微" (jiwei, "accumulating the small") comes from *Xunzi, Da Lue*: "积微者速成，尽小者大" — those who accumulate small gains achieve quickly, and attending to the minute makes things great. The accumulation of tiny particles builds a grand picture, just as individual small effects come together into a library — mirroring the "small beats big" philosophy of a lightweight re-creation.

## Usage

```html
<script src="jiwei.js"></script>
<script>
  // Create the engine in one line (scale = pixel magnification)
  var eng = new Jiwei.Engine('campfire', { canvas: myCanvas, scale: 3, seed: 7 });

  // Call every frame from your game loop
  function frame() { eng.tick(1 / 30); requestAnimationFrame(frame); }
  frame();

  // Swap palette / mirror / reseed
  eng.setPalette(['#fff', '#f80', '#400']);
  eng.setMirror(true);
  eng.setSeed(42);
</script>
```

Available effects: `campfire` / `explosion` / `lightning` / `frost-nova` / `heal-aura` / `portal` / `butterfly` / `rain` / `coin-collect` / `chimney` / `fireflies` / `glitch`.

Open `demo.html` to preview all effects in a grid, with global pause, mirroring, hue shifting and seed reroll.

## MCP stdio Service

`jiwei-mcp.mjs` provides a zero-dependency MCP server (JSON-RPC 2.0 over stdio, Node 18+) so any MCP client can drive it headlessly:

```bash
node jiwei-mcp.mjs
```

| Tool | Description |
|---|---|
| `list_effects` | List metadata for all 12 effects |
| `describe_effect(id)` | Inspect a single effect in detail |
| `simulate_frames(id, frames, seed, mirror, hue_shift)` | Run frames headlessly against a canvas stub; returns particle counts and timing stats |
| `hue_shift(hex, deg)` | Rotate the hue of a single color |

Scope: suited to headless verification, metadata queries and recoloring schemes; real pixel rendering still requires the browser-side `jiwei.js`.

## Trade-offs vs. Upstream

| | pixelfx (upstream) | jiwei (this project) |
|---|---|---|
| Size | 27MB full distribution (incl. image assets) | Single file, ~30KB |
| Effects | 244 | 12 in the first batch |
| Dependencies | Zero runtime dependencies (esbuild at build time) | Zero dependencies (including build time) |
| Performance orchestration | Full rig/act action system (wind-up / hit / recovery) | None; each effect loops independently |
| Sprite sheet export | Supported | None |
| Claude skill | Bundled skill generator | None |

**Honest boundaries**: jiwei does not include the upstream acting/orchestration layer, sprite sheet export, or character skeletal system; effects are standalone looping particle animations and do not support the upstream "twelve-move combo" chained performances. Hue shifting is a whole-image hue rotation, not the upstream per-palette fine-tuning.

## Acknowledgements

- Inspiration: [patch-gg/pixelfx](https://github.com/patch-gg/pixelfx) (MIT) — 244 pixel effects and the "code as clay" craft method;
- Method origin: [Hugo Duprez](https://x.com/HugoDuprez)'s [Sprite Fusion open-source pixel VFX](https://www.spritefusion.com/pixel-art-vfx) (MIT).

This project is an **independent rewrite with no code lineage**: no upstream code was copied; only its feature shapes and parameterization ideas were referenced, with all code written from scratch.

## License

MIT License. See [LICENSE](LICENSE).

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
**Ecosystem**: This work is part of the [Yuanshu tool shelf](https://github.com/tanbopiao) (21 MCP tools, auto-aggregated).
Siblings: [tanze](https://github.com/tanbopiao/tanze) (deep research) · [pialuo](https://github.com/tanbopiao/pialuo) (web extraction) · [wengu](https://github.com/tanbopiao/wengu) (cross-session memory) · [constraint-runtime](https://github.com/tanbopiao/constraint-runtime) (constraint governance) · [agent-eval-engine](https://github.com/tanbopiao/agent-eval-engine) (verifiable evaluation) · [All works](https://github.com/tanbopiao)
<!-- ECOSYSTEM:END -->

<!-- PORTAL:START (auto portal links, do not remove) -->

---

<p align="center">
  🌐 <a href="https://www.huodouai.com">火斗云智 AIOS · 官网</a> ｜
  🧩 <a href="https://www.modelscope.cn/profile/zongyuanroot">魔搭 · ModelScope</a> ｜
  🧭 <a href="https://github.com/tanbopiao#从这里开始--start-here">更多作品 · 门面导航</a>
</p>

<p align="center"><sub>Portal links auto-appended · 只增不覆盖 · Powered by YUANSHU</sub></p>
<!-- PORTAL:END -->
