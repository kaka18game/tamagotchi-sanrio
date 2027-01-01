// GitHub Pages 静态版打包：bun pages/build-pages.mjs
//
// 与空间版共用同一份 client 源码、同一套玩法，区别只在打包时用插件替换
// 两个模块，让静态版不依赖任何服务端：
//   1. ./api            -> 存档读写浏览器 localStorage（每位朋友在自己手机
//                          存自己的档，刷新不丢；首次打开是孵蛋开局）
//   2. @hatch/space-sdk/client -> 普通 QueryClient + 安全区顶栏占位
// 产物输出到 pages/dist，资源全部相对路径，可直接托管在
// https://<user>.github.io/<repo>/ 子路径下。
import { rm, writeFile } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import tailwindPlugin from "bun-plugin-tailwind";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUTDIR = join(ROOT, "pages", "dist");

const apiStub = `
const KEY = "tamagotchi-sanrio-save-v1";
export const api = {
  async getState() {
    try { return { data: localStorage.getItem(KEY) }; }
    catch { return { data: null }; }
  },
  async saveState({ data }) {
    try { localStorage.setItem(KEY, data); } catch {}
    return { ok: true };
  },
};
`;

const sdkStub = `
import { QueryClient } from "@tanstack/react-query";
import React from "react";
export const spaceQueryClient = new QueryClient();
export function SafeAreaTopScrim({ backgroundColor } = {}) {
  return React.createElement("div", {
    "aria-hidden": true,
    style: {
      position: "fixed", top: 0, left: 0, right: 0,
      height: "env(safe-area-inset-top, 0px)",
      backgroundColor: backgroundColor ?? "transparent",
      zIndex: 50, pointerEvents: "none",
    },
  });
}
`;

const staticStubs = {
  name: "pages-static-stubs",
  setup(build) {
    build.onResolve({ filter: /^@hatch\/space-sdk(\/client)?$/ }, () => ({
      path: "sdk-stub", namespace: "pages-stub",
    }));
    build.onResolve({ filter: /^\.\/api$/ }, () => ({
      path: "api-stub", namespace: "pages-stub",
    }));
    build.onLoad({ filter: /.*/, namespace: "pages-stub" }, (args) => ({
      contents: args.path === "api-stub" ? apiStub : sdkStub,
      loader: "js",
    }));
  },
};

await rm(OUTDIR, { force: true, recursive: true });
const result = await Bun.build({
  entrypoints: [join(ROOT, "client", "index.html")],
  outdir: OUTDIR,
  minify: true,
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  naming: {
    asset: "assets/[name]-[hash].[ext]",
    chunk: "assets/[name]-[hash].[ext]",
    entry: "[name].[ext]",
  },
  plugins: [staticStubs, tailwindPlugin],
});
if (!result.success) {
  for (const log of result.logs) console.error(log);
  throw new Error("pages build failed");
}

// Bun 把导入的图片写到 assets/ 下，但 JS 里引用的是裸的 ./<name>-<hash>.png，
// 在子路径托管时会 404；统一补成 ./assets/...（相对路径，子路径可用）。
const assetFiles = result.outputs
  .filter((o) => o.kind === "asset")
  .map((o) => basename(o.path));
for (const output of result.outputs) {
  if (!/\.(js|css|html)$/.test(output.path)) continue;
  let text = await output.text();
  let changed = false;
  for (const name of assetFiles) {
    const bare = `./${name}`;
    if (text.includes(bare)) {
      text = text.split(bare).join(`./assets/${name}`);
      changed = true;
    }
  }
  if (output.path.endsWith("index.html")) {
    text = text
      .replace('<html lang="en">', '<html lang="zh-CN">')
      .replace(
        '<meta name="color-scheme" content="light dark" />',
        '<meta name="color-scheme" content="light" />\n' +
          '    <meta name="theme-color" content="#e4f6ec" />\n' +
          '    <meta name="description" content="在蛋形机器里孵化、喂养、装扮你的电子宠物" />',
      );
    changed = true;
  }
  if (changed) await Bun.write(output.path, text);
}

// GitHub Pages: 跳过 Jekyll 处理
await writeFile(join(OUTDIR, ".nojekyll"), "");

console.log(`pages build ok -> ${OUTDIR} (${result.outputs.length} outputs)`);
