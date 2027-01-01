# Lsrl-Blog-Shadcn

[Murasame's Blog](https://blog.shirayukinoa.top/) 的源码。React 19 + Vite + Tailwind CSS v4 + shadcn/ui（Radix Nova）的静态技术博客。首页、归档、文章和独立页构建为完整 HTML；搜索、代码高亮、目录跟随及主题切换在浏览器中运行，不需要认证或后端。

## 本地开发

使用 Node.js 24 与 pnpm 11.17。

```sh
git clone https://github.com/LeiSureLyYrsc/Lsrl-Blog-Shadcn.git
cd Lsrl-Blog-Shadcn
pnpm install --frozen-lockfile
pnpm dev
```

`pnpm dev` 生成索引并监听 Markdown，更改内容后刷新页面。`pnpm typecheck` 会先重新生成内容类型所需的 JSON。`src/generated/`、`.ssg/` 和 `dist/` 都是临时产物，请勿直接编辑或提交。

## 快速创建文章

```sh
# 不带参数：在 src/content/posts/ 下创建 example-YYYY-MM-DD.md
pnpm new-post

# 标题可直接使用中文；--slug 可指定子目录和固定网址
pnpm new-post "一次桌面环境升级记录" --slug linux/kde-upgrade --category Linux --tags "Linux,KDE"
pnpm new-post --help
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

- `title`、`published` 必填；`updated` 也采用 YYYY-MM-DD。可选 `description`、`image`、`lang`。草稿不进入索引、浏览器包、RSS 或站点地图，准备发布时移除 `draft: true`。`public/` 资源始终公开，不要在其中存放私人文件。
- 本地图片放在 `public/` 下，引用以 `/` 开头，路径区分大小写。构建检查图片并预留显示空间。支持 GFM、带语言的代码围栏、`> [!TIP]`、`:::IMPORTANT[标题]` 提示块与 `::github{repo="owner/repo"}`。不执行任意 HTML。
- 站名、简介、公开联系方式、备案和许可在 `src/config.ts`。可用 `.env.example` 中的变量覆盖站名与正式域名，站点按域名根目录部署。界面双语字典在 `src/i18n/`，文章不自动翻译。
- 关于、联系、友链、赞助页面内容在 `src/content/spec/`，友链分组和捐赠者分别在 `src/friends.json`、`src/donate.json`。如使用此主题创建其他博客，请先替换头像、站标、联系方式、备案与 `public/post/` 中的三个收款码。

## 校验和发布

```sh
pnpm build
pnpm run audit:ui
pnpm run check:site
pnpm preview
```

`build` 包含内容校验、类型检查、浏览器打包、服务端预渲染、RSS 和站点地图生成。`check:site` 读取 `dist/`，检查站内链接、图片、标题、锚点和订阅条目。CI 会执行两项审计。

托管 `dist/`，启用目录索引和 `404.html`。Cloudflare Workers Static Assets 使用 `wrangler.jsonc`，服务名为 `lsrl-blog-shadcn`。如需本地模拟，构建后运行 `pnpm dlx wrangler dev`。GitHub Actions 部署仅支持手动触发，需要先设置 `CLOUDFLARE_API_TOKEN` 和 `CLOUDFLARE_ACCOUNT_ID`。

## 导航与阅读体验

![手机首页、归档和上拉菜单](docs/mobile-navigation.png)

- 手机底栏采用悬浮双胶囊：小于 390px 显示首页、归档、关于；390–767px 增加联系。长按或横向拖动可切页，拖到菜单松手打开上拉菜单，下滑关闭。菜单内可展开分类、标签、切换语言。
- 桌面首页与归档可使用左上角按钮或 `Ctrl/⌘ B` 切换图标轨，折叠后仍能查找分类和标签。吸顶栏在阅读长文时常驻；`Ctrl/⌘ K` 打开命令面板，可按名称跳转页面或搜索文章全文。
- 站内导航常驻底栏与页面外壳，保留滑页、淡入、动态高度回缩、顶部进度、按压反馈及明暗主题扩散。文章锚点、回退滚动和减少动态效果偏好优先。

## 内容与许可

文章和配图迁移自 [Lsrl-Blog-Fuwari](https://github.com/LeiSureLyYrsc/Lsrl-Blog-Fuwari)，保留原始文章路径与署名。文章采用 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/)，代码的 MIT 许可不适用于文章、头像或其他第三方素材。
