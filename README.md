# 拓麻歌子电子宠物（Sanrio 联名风）

一个手机竖屏的拓麻歌子式电子宠物小游戏：在蛋形机器里孵化、喂养、装扮宠物，
经历男性 / 女性两条进化线与三丽鸥成年形态，包含商店、背包、换装、乐园小游戏、
邀请朋友互动、图鉴、背景音乐与动作音效。游戏存档（宠物、金币、背包、图鉴、日记）
保存在服务端数据库里，刷新不丢。

本项目最初是 Muse 里的一个 TypeScript Space（空间），源码按原结构打包。

## 技术栈

- React 19 + TypeScript + Tailwind CSS 4（客户端，`client/`）
- 服务端 actions + Drizzle ORM + SQLite（`server/`、`drizzle/`）
- Bun 作为包管理器与构建工具
- 音乐 / 音效为 WebAudio 原创合成（`client/src/audio.ts`），无外部音频文件

## 目录结构

```
tamagotchi-sanrio/
├── client/
│   ├── index.html          # 页面入口
│   ├── build.mjs           # 客户端打包脚本
│   ├── tsconfig.json
│   └── src/
│       ├── App.tsx         # 游戏主界面与全部玩法
│       ├── api.ts          # 类型安全的服务端 action 客户端
│       ├── audio.ts        # 背景音乐与音效（WebAudio 合成）
│       ├── sprites.ts      # 角色 / 物品图片索引
│       ├── theme.css       # 主题与动画
│       ├── main.tsx
│       ├── globals.d.ts
│       └── assets/sprites/ # 角色、食物、装扮、家具等图片素材（110 张 PNG）
├── server/
│   ├── tsconfig.json
│   └── src/
│       ├── actions.ts      # 存档读写 actions（getState / saveState）
│       └── schema.ts       # 数据库表结构（game_state）
├── pages/
│   └── build-pages.mjs     # GitHub Pages 静态版打包脚本
├── drizzle/                # 数据库迁移 SQL
├── icon.webp               # 空间图标
├── package.json
├── space.json              # Muse 空间元数据
└── tsconfig.base.json
```

## 本地运行

需要 [Bun](https://bun.sh/)（`package.json` 里声明了 `bun@1.3.10`）。

```bash
bun install
bun run typecheck   # 客户端 + 服务端类型检查
bun run build       # 构建服务端 actions 与客户端页面
```

注意：本项目依赖 `@hatch/space-sdk`，这是 Muse 空间的运行时 SDK，
`package.json` 里指向的是 Muse 环境内的本地路径，在 Muse 之外无法直接安装。
服务端 actions（`server/src/actions.ts`）也运行在 Muse 运行时提供的
数据库上下文（`ctx.db`）里。因此这份源码在 Muse 空间里可直接构建运行；
若要在普通环境独立运行，需要自行替换该 SDK：客户端 `api.ts` 改为请求自己的后端，
服务端用任意 Node/Bun + SQLite 服务实现 `getState` / `saveState` 两个接口，
并按 `drizzle/` 里的迁移建表。游戏本体逻辑都在 `client/src/App.tsx`，不依赖存档内容。

本包不包含任何游戏存档数据（无数据库文件），首次运行是全新开局。

## GitHub Pages 静态版（朋友链接）

```bash
bun pages/build-pages.mjs   # 产物输出到 pages/dist
```

静态版与空间版共用同一份 `client/` 源码、同一套玩法，打包时用插件把存档
接口替换为浏览器 localStorage（键 `tamagotchi-sanrio-save-v1`），每位玩家
在自己手机浏览器里存自己的档，刷新不丢，首次打开是孵蛋开局；资源全部
相对路径，可直接托管在 GitHub Pages 的子路径下。把 `pages/dist` 的内容
（`index.html`、`.nojekyll`、`assets/`）发布到 `gh-pages` 分支即可。

## 素材与版权说明

- 角色与物品图片为三丽鸥（Sanrio）与拓麻歌子（Tamagotchi）官方素材，
  来源于 Tamagotchi Wiki 的公开立绘及个人提供的图鉴图片裁切处理。
- 这些素材的版权归 Sanrio、Bandai 等权利方所有，**仅供个人学习与自用**，
  不得商用、不得公开再分发。
- 仅供个人与朋友间分享游玩，不要把素材单独传播或用于商业用途。
- 代码部分为个人项目代码，同样仅供个人学习使用。
