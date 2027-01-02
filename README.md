# Lsrl-Blog-Shadcn

[Murasame's Blog](https://blog.shirayukinoa.top/) 的源码。基于 **Astro 7 + React 19 Islands + Tailwind CSS v4 + shadcn/ui（Radix Nova）** 构建的静态技术博客。首页、归档、文章和独立页均在构建期编译为完整静态 HTML（含 Shiki 双主题代码高亮与语义化提示块）；搜索面板、侧栏折叠、主题扩散、双语切换及移动端液态玻璃底栏由轻量持久化 React Islands 与 Nano Stores 驱动，不需要认证或后端。

## 本地开发

使用 [Bun](https://bun.sh/)（`bun 1.3+`）。

```sh
git clone https://github.com/LeiSureLyYrsc/Lsrl-Blog-Shadcn.git
cd Lsrl-Blog-Shadcn
bun install --frozen-lockfile
bun run dev
```

`bun run dev` 启动 Astro 开发服务器并监听 `src/content/`。`bun run typecheck` 运行 `astro check` 校验 `.astro`、TypeScript 与 Content Layer Schema。`.astro/` 和 `dist/` 都是临时产物，请勿直接编辑或提交。

## 快速创建文章

```sh
# 不带参数：在 src/content/posts/ 下创建 example-YYYY-MM-DD.md
bun run new-post

# 标题可直接使用中文；--slug 可指定子目录和固定网址
bun run new-post "一次桌面环境升级记录" --slug linux/kde-upgrade --category Linux --tags "Linux,KDE"
bun run new-post --help
```

第二条命令会生成 `src/content/posts/linux/kde-upgrade.md`，对应 `/posts/linux/kde-upgrade/`。脚本按北京时间填写日期，生成摘要、分节、代码和提示块示例，已有文件和占用的路径不会覆盖。

**默认 `draft: true`，开发和生产构建都会跳过草稿。** 准备预览时改成 `draft: false`，保存后查看本地网站。草稿标记不等于保密：提交到公开仓库的 Markdown 仍然可见。

### 手写 Markdown

把 UTF-8 Markdown 放入 `src/content/posts/` 的任意子目录，例如 `LinuxDesktop/KDE-Hibernate.md` 对应 `/posts/linuxdesktop/kde-hibernate/`。发布后不要随意移动文件；需要调整目录时用 `slug: linuxdesktop/kde-hibernate` 锁定旧地址。

```md
---
title: 一次桌面环境升级记录
published: 2026-07-21
category: Linux
tags: [KDE, Linux 桌面]
draft: true
---

首段默认用作列表摘要。

## 环境与版本

正文，可插入 ![设置界面](/images/settings.png)。
```

- `title`、`published` 必填；`updated` 也采用 `YYYY-MM-DD`。可选 `description`、`image`、`lang`。草稿不进入构建、搜索索引、RSS 或站点地图。`public/` 资源始终公开，不要在其中存放私人文件。
- 本地图片放在 `public/` 下，引用以 `/` 开头，路径区分大小写。构建期检查图片存在性并自动注入宽高与 `aspect-ratio` 避免布局偏移。支持 GFM、构建期双主题 Shiki 代码块（含一键复制）、`> [!TIP]`、`:::IMPORTANT[标题]` 提示块与 `::github{repo="owner/repo"}`。默认过滤任意 HTML，仅白名单允许 `<img src alt width>`。
- 站名、简介、公开联系方式、备案和许可在 `src/config.ts`。可用 `PUBLIC_APP_NAME` / `PUBLIC_SITE_URL`（兼容 `VITE_*`）覆盖站名与正式域名。界面双语字典在 `src/i18n/`，文章原文不自动翻译。
- 关于、联系、友链、赞助页面内容在 `src/content/spec/`，友链分组和捐赠者分别在 `src/friends.json`、`src/donate.json`。

## 校验和发布

```sh
bun run build
bun run audit:ui
bun run check:site
bun run preview
```

`build` 包含 `astro check` 内容校验、类型检查、静态 HTML 生成、构建期代码高亮、`/search-index.json`、`/rss.xml`、`/sitemap-index.xml` 与 `/robots.txt`。`check:site` 读取 `dist/`，校验站内链接、图片、标题层级、锚点、代码块高亮与订阅条目。CI 会执行两项审计。

托管 `dist/`，启用目录索引和 `404.html`。Cloudflare Workers Static Assets 使用 `wrangler.jsonc`，服务名为 `lsrl-blog-shadcn`。如需本地模拟 Workers 环境，运行：

```sh
bun run cf:preview
```

GitHub Actions 部署工作流（`.github/workflows/deploy-cloudflare.yml`）使用 Bun 且默认仅支持手动触发，需先配置 `CLOUDFLARE_API_TOKEN` 和 `CLOUDFLARE_ACCOUNT_ID`。

## 导航与阅读体验

![手机首页、归档和上拉菜单](docs/mobile-navigation.png)

- 统一品牌徽标、顶栏高度与选中态强调（`--surface-selected`）；桌面端支持侧栏展开与图标轨折叠（`Ctrl/⌘ B`），并展示站点篇数/分类/字数统计。
- 手机底栏采用悬浮双胶囊：小于 390px 显示首页、归档、关于；390–767px 增加联系。长按或横向拖动唤起折射透镜切页，拖至菜单松手展开上拉菜单，下滑关闭；菜单内可展开分类、标签并切换语言。
- 归档页提供关键词过滤与可搜索分类/标签 `Combobox`（同步 URL 查询参数与平滑高度过渡）。
- `Ctrl/⌘ K` 打开右侧命令面板，按需加载正文搜索索引并支持命中片段预览及快捷操作（主题切换、语言切换、RSS）。
- 站内导航通过 Astro `<ClientRouter />` 与持久化壳层维持方向滑页、动态高度回缩、顶部加载进度、滚动位置恢复、中文标题锚点与双向圆形主题扩散过渡，完整尊重减弱动态效果偏好。

## 内容与许可

文章和配图迁移自 [Lsrl-Blog-Fuwari](https://github.com/LeiSureLyYrsc/Lsrl-Blog-Fuwari)，保留原始文章路径与署名。文章采用 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/)，代码的 MIT 许可不适用于文章、头像或其他第三方素材。
