# Lsrl-Blog-Shadcn 开发约定

仓库：[LeiSureLyYrsc/Lsrl-Blog-Shadcn](https://github.com/LeiSureLyYrsc/Lsrl-Blog-Shadcn)。本项目是基于 **Astro 7 + React 19 Islands + Tailwind CSS v4 + shadcn/ui（Radix Nova）** 的静态技术博客，不依赖登录或服务端 API，使用 **Bun** 执行全部脚本。

- 使用 **Bun**（`bun 1.3+`）与 Astro 7（`output: 'static'`）。`bun run dev` 启动本地开发服务并热同步 Markdown；交付前运行 `bun run build`、`bun run audit:ui`、`bun run check:site`。不自动部署。
- `shadcn-ui-template/` 仅作为本地参考仓库，已在 `.gitignore` 中忽略，**严禁**提交到 Git。
- `src/config.ts` 集中维护站点配置；`src/lib/blog-urls.ts` 提供客户端安全的纯 URL 辅助函数；`src/lib/posts.ts` 提供构建期文章查询、统计、分类标签与搜索索引构建。保留历史文章路径、分页、归档查询参数与中文标题锚点。不得将 `.astro/`、`dist/` 当作源文件编辑。
- 内容源为 `src/content/`，集合 Schema 与 slug 规则定义在 `src/content.config.ts`（Content Layer `glob` loader）。构建期 Markdown 与 Shiki 双主题高亮管道定义在 `src/lib/markdown-plugins.mjs` 和 `astro.config.mjs`。
- 新增界面文案同步写入 `src/i18n/zh-CN.ts` 和 `src/i18n/en-US.ts`，React Islands 用 `useI18n()`（基于 `nanostores` `$locale`）获取；静态 `.astro` 界面文案标注 `data-i18n` 属性以支持无刷新切换。文章与作者原文不作界面翻译。
- 使用现有 `src/components/ui` 中的 radix-nova 组件、Lucide 图标和 Neutral 语义令牌。保留 `app-` 自定义类名前缀及流式根字号（正文排版统一使用 `rem` 单位，避免硬编码 `px` 字号），排版用 `gap-*`、等边用 `size-*`，条件类用 `cn()`。不要堆砌卡片、彩色标签或装饰性动画。
- 搜索和移动菜单用带标题的 Sheet，CommandItem 放在 CommandGroup 内，DropdownMenuItem 放在 DropdownMenuGroup 内，头像带 AvatarFallback（静态外链头像提供首字兜底）。按钮图标用 `data-icon`，保留键盘焦点。加载、真实空状态与失败重试分开处理。
- 全站明暗切换走 `runThemeTransition`（保持 `<html>` 无 `transition:animate` 指令以保留原生 `view-transition-name: root`，同时在 `src/index.css` 禁用 `root` 默认淡入淡出，避免 Astro `<ClientRouter />` 干扰双向圆形 `clip-path` 动画），尊重减弱动态设置。服务端与客户端首帧保持一致（`<head>` 内联脚本同步写入主题、语言与侧栏 cookie，React Islands 统一通过 `useHydrated()` 在水合后读取持久化 Store）。检查多种屏宽下长标题、代码滚动、链接与图片尺寸。
- Cloudflare Workers Static Assets 配置在 `wrangler.jsonc`，缓存头在 `public/_headers`（含 `/_astro/*` 一年 `immutable` 缓存）。

## 新增文章与构建

- 用 `bun run new-post` 创建示例，或 `bun run new-post "标题" --slug linux/my-note --category Linux --tags "KDE,Linux"` 创建指定路径的草稿。命令不覆盖文件，不自动发布、提交或推送。
- 文章源是 `src/content/posts/`，独立页在 `src/content/spec/`。`draft: true` 不进入构建，但公开仓库中的文件可见，禁止提交凭据、个人草稿及测试产物。
- 保持存量 slug 与历史同日排序（`archiveOrder`），使用 `YYYY-MM-DD` 日期。正文图片放在 `public/`，核对大小写及隐私。构建期自动校验本地图片存在性并注入 `width`/`height`/`aspect-ratio`。跨文锚点、标题 ID（`github-slugger` + H1→H2 降级）、目录和回退位置须一致。
- 支持 GFM、`> [!NOTE|TIP|IMPORTANT|WARNING|CAUTION]`、`:::IMPORTANT[标题]` 提示块、`::github{repo="owner/repo"}` 仓库卡片与三连收款码图网格；任意原始 HTML 标签默认过滤，仅白名单允许 `<img src alt width>`。

## 必须保留的交互约定

- **持久化壳层与无刷新路由**：`TopLoadingBar`、`SiteHeader`、`MobileBottomNav`、`ToasterViewport` 使用 `transition:persist` 常驻，跨岛状态通过 `src/stores/app.ts`（Nano Stores）共享，`src/lib/router-bridge.ts` 监听 Astro `<ClientRouter />` 生命周期事件，维护方向滑页、`SmoothPageHeight` 高度动态回缩、滚动位置恢复、标题锚点优先、代码块一键复制、目录滚动高亮与返回顶部按钮。
- **移动端悬浮底栏（`MobileBottomNav`）**：保留 390px 分档（紧凑 3 项 / 宽屏 4 项）、768px 桌面断点、长按（180ms 或横滑 ≥10px）`app-glass-lens` 折射透镜拖拽、菜单弹性回弹、上拉菜单下拉关闭（`dismissedByDrag` + `after:top-full` 底裙）、`offsetLeft`/`offsetWidth` 静止态胶囊测量。
- **页面高度动态回缩**：`BaseLayout.astro` 中的 `[data-smooth-page-inner]` 节点及 `SmoothPageHeight.tsx` 内层包裹节点**严禁**添加 `flex-1`；宽度变化时跳过高度动画并释放 `min-height`。
- **快捷键**：`Ctrl/⌘ K` 打开搜索与快捷操作命令面板（按需懒加载 `/search-index.json`）；`Ctrl/⌘ B` 切换桌面侧栏图标轨（同步 `sidebar_state` cookie 与 `html[data-sidebar]`）。
- **Tailwind v4 `translate-*` 过渡**：对 `translate-*` 工具类必须使用 `transition-[translate,opacity]` 而非 `transition-[transform,opacity]`。
- **毛玻璃与抽屉**：确保 `-webkit-backdrop-filter` 在标准 `backdrop-filter` 之前（或直接使用 Tailwind `backdrop-blur-*`）。右侧 `SheetContent` 使用 `size="md" | "lg" | "xl"`。
- **严禁违反 `audit:ui` 规则**：禁止 `space-x-*`/`space-y-*`、原生色板类名、手写 `dark:bg-*`/`dark:text-*`、业务代码 `<Dialog>` 与 `<SelectTrigger>`。
