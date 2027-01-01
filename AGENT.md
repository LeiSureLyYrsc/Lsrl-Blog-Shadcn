# Lsrl-Blog-Shadcn 开发约定

仓库：[LeiSureLyYrsc/Lsrl-Blog-Shadcn](https://github.com/LeiSureLyYrsc/Lsrl-Blog-Shadcn)。本项目是静态技术博客，不依赖登录或服务端 API。

- 使用 Node.js 24 与 pnpm。`pnpm dev` 监听本地 Markdown；交付前运行 `pnpm build`、`pnpm run audit:ui`、`pnpm run check:site`。不自动部署。
- `src/config.ts` 集中维护站点配置。保留历史文章路径、分页、归档查询参数与中文标题锚点。不得将 `src/generated`、`.ssg`、`dist` 当作源文件编辑。
- 内容源为 `src/content/`。新增界面文案同步写入 `src/i18n/zh-CN.ts` 和 `src/i18n/en-US.ts`，用 `useI18n()` 获取。文章与作者原文不作界面翻译。
- 使用现有 `src/components/ui` 中的 radix-nova 组件、Lucide 图标和 Neutral 语义令牌。保留 `app-` 自定义类名前缀及流式根字号，排版用 `gap-*`、等边用 `size-*`，条件类用 `cn()`。不要堆砌卡片、彩色标签或装饰性动画。
- 搜索和移动菜单用带标题的 Sheet，CommandItem 放在 CommandGroup 内，头像带 AvatarFallback。按钮图标用 data-icon，保留键盘焦点。加载、真实空状态与失败重试分开处理。
- 全站明暗切换走 `runThemeTransition`，尊重减弱动态设置。服务端与客户端首帧保持一致，浏览器 API 仅用于客户端。检查多种屏宽下长标题、代码滚动、链接与图片尺寸。
- 构建产物每个页面有单独 HTML，新增路由需同时维护预渲染、站点地图和静态检查。不要恢复强制登录、模板仓库入口或 SPA 首页回退。

## 新增文章与构建

- 用 `pnpm new-post` 创建示例，或 `pnpm new-post "标题" --slug linux/my-note --category Linux --tags "KDE,Linux"` 创建指定路径的草稿。命令不覆盖文件，不自动发布、提交或推送。
- 文章源是 `src/content/posts/`，独立页在 `src/content/spec/`。`draft: true` 不进入构建，但公开仓库中的文件可见，禁止提交凭据、个人草稿及测试产物。
- `scripts/content.mjs` 生成索引、正文、图片尺寸与订阅；`src/entry-server.tsx` 和 `scripts/prerender.mjs` 负责静态渲染。禁止为展示临时示例而覆盖已有文章。
- 保持存量 slug 与历史同日排序，使用 `YYYY-MM-DD` 日期。正文图片放在 `public/`，核对大小写及隐私。跨文锚点、标题 ID、目录和回退位置须一致。

## 必须保留的原模板交互

- 博客替换控制台业务，不替换组件交互。`MobileBottomNav`、`TopLoadingBar`、`SidebarProvider` 必须常驻，`SmoothPageHeight` 内只对页面内容按路由设置 key。文章、菜单、搜索、分页和分类都走站内路由，不用整页重载代替过渡。保留 HTML 链接和预渲染，外链、下载、RSS、站点地图和修饰键点击交给浏览器。
- 保留底栏 390px 分档、768px 桌面断点、长按与拖拽透镜、菜单弹回、上拉菜单滑动关闭、折叠子级、桌面图标轨、快捷键、滚动和顶部加载反馈。回退复位和标题锚点优先于回顶。
- 验收时实际拖动底栏到另一个标签及菜单，验证按方向入场、选中胶囊和高度回缩；检查长文返回、主题切换与减少动画偏好。

- **移动端扁平化悬浮底栏与上拉菜单手势（`MobileBottomNav`）**：采用轻量扁平磨砂胶囊（`h-14 min-h-[56px]`，`p-1`，无厚重高光立体阴影），文字保持 `whitespace-nowrap` 单行不挤压、不换行，左侧主胶囊与右侧常驻「菜单」按钮等高对齐；支持长按（`180ms` 或横向滑动 `≥10px`）唤起 `app-glass-lens` 折射透镜拖拽切换页面，拖至「菜单」松手时透镜弹性回弹并展开复用桌面侧边栏原语（含可展开子级）的 `side="bottom"` 上拉菜单；上拉菜单支持垂直拖拽手势——向下拉超过阈值或快速下滑可顺滑收起消失（通过 `dismissedByDrag` 附加 `data-closed:animate-none!` 避免关闭动画闪烁），向上拉受渐近阻尼限制最多微抬 `32px` 并在松手后弹性回弹归位（`after:top-full` 底裙遮挡底部缝隙），滚动列表区仅在顶/底边界时接管拖拽以免干扰原生滚动；底栏导航项与溢出策略在 `src/config.ts` 的 `navItems` 和 `APP_CONFIG.mobileNav` 中配置。
- **移动端底栏透镜与胶囊尺寸偏移**：在元素存在缩放动画时，`MobileBottomNav` 应基于 `offsetLeft` / `offsetWidth` 测量静止态胶囊位置与宽度，避免用受 `transform` 影响的 `getBoundingClientRect()` 造成回弹后拉伸或像素偏移。
- **页面高度动态回缩失效**：`SmoothPageHeight`（`src/components/layout/SmoothPageHeight.tsx`）的内层包裹节点**严禁**添加 `flex-1`，否则会随外层 `min-height` 一起拉伸而无法测量真实变矮后的内容高度；`SmoothHeightBox` 在水平宽度变化时必须跳过高度动画并立即释放 `height: auto`，避免窗口缩放抖动或裁切焦点环/阴影。
- 吸顶栏和目录要错开，移动端底栏与 Toast 预留安全区。`Ctrl/⌘ K` 搜索和跳转，`Ctrl/⌘ B` 切换侧栏。`SmoothPageHeight` 避免重复测量打断回顶并允许用户滚动接管。

## 主题与动效

- **统一入口**：主题切换统一调用 `runThemeTransition`（`src/lib/view-transition.ts`），并传入解析后的目标亮/暗布尔值 `nextIsDark` 与触发按钮中心坐标 `origin`。
- **跳过无效过渡**：若目标最终明暗与当前 `document.documentElement.classList.contains('dark')` 相同（如亮色系统下 `light ↔ system`），跳过 View Transition 直接更新状态。
- **同步写入消除竞态**：在 `document.startViewTransition` 回调内先同步切换 `html` 的 `light`/`dark` 类与 `colorScheme`，再执行 `flushSync(applyTheme)`，避免 `next-themes` 异步 `useEffect` 导致新快照仍抓到旧主题。
- **WAAPI 双向圆形扩散/回缩**：过渡期间暂停子节点 CSS `transition` 与 `animation`，关闭默认 `mix-blend-mode: plus-lighter`；在 `transition.ready` 后由 WAAPI 驱动 `520ms cubic-bezier(0.4, 0, 0.2, 1)` 动画——切换暗色时由点击处扩散 `::view-transition-new(root)`，切换亮色时由边缘向点击处收拢 `::view-transition-old(root)`。快速连点时先调用 `skipTransition()` 取消旧过渡并校验序列号防止状态串扰。
- **标准无前缀选择器与动画释放**：禁用默认淡入淡出与控制层叠顺序时，必须使用标准无前缀选择器 `::view-transition-old(root)` / `::view-transition-new(root)` 配合 `:root` 自定义属性 `--vt-old-z` / `--vt-new-z` 传递层级；禁止写 `html.class::view-transition-old(root)` 复合选择器。WAAPI 对 `::view-transition-old(root)` / `::view-transition-new(root)` 使用 `fill: 'both'` 时，必须在 `transition.finished` 收尾与新过渡打断前调用 `animation.cancel()` 释放动画实例，否则残留的 `clip-path: circle(0px)` 或 `circle(maxR)` 会在下一次反向切换时裁切快照（导致整屏黑底）。
- **Tailwind v4 `translate-*` 过渡失效**：Tailwind CSS v4 将 `translate-*` / `scale-*` / `rotate-*` 编译为独立 CSS 属性（`translate` / `scale` / `rotate`）而非 `transform`，因此给这些工具类配 `transition-[transform,opacity]` 不会触发位移动画；必须改用 `transition-[translate,opacity]` 或直接通过 `@keyframes`（`transform: translate3d(...)`）驱动。
- **毛玻璃在生产构建中失效（LightningCSS）**：自定义 CSS 中禁止把标准 `backdrop-filter` 写在 `-webkit-backdrop-filter` 前面（会被 LightningCSS 移除）；推荐直接把 Tailwind 的 `backdrop-blur-*` 工具类写在元素上，或保证 `-webkit-backdrop-filter` 在前。
- **抽屉被压窄、关闭跳变或滚动异常**：右侧 `SheetContent` 使用 `size="md" | "lg" | "xl"`，不要添加 `sm:max-w-sm/md/lg`；动态切换 `size` 的受控抽屉需将 `open` 与 `size` 拆成两个独立状态（关闭时不要把 `size` 置空回退到 `lg`），避免收起动画期间宽度突跳；滚动内容区使用 `min-h-0 flex-1 overflow-y-auto`。
- **主题按钮菜单收起过快**：`ThemeToggle` 通过 `hovered || focused` 双状态控制，聚焦或点击切换后菜单保持常驻，直至焦点离开组件、点击外部或按下 `Escape`。
- **减弱动效调试**：在 DevTools → Rendering 中切换 `Emulate CSS media feature prefers-reduced-motion: reduce`，确认入场动画、按压缩放、滑页与主题扩散动画均能安全降级。

## 组件与排版

- **头像超椭圆套圆形问题**：`src/components/ui/avatar.tsx` 的 `after:` 边框伪元素、`AvatarImage` 与 `AvatarFallback` 必须使用 `rounded-[inherit]` 而非硬编码 `rounded-full`；这样业务端传 `<Avatar className="size-8 rounded-lg">` 时外框与内底才会严格同圆角，不会出现方圆叠加。
- **自定义 Toast 与标准 Toast 宽度不一致**：`toast.custom()` 渲染的节点（如 `TaskProgressToastCard`）带 `data-styled="false"`，不会自动吃 Sonner 的默认宽度；必须在 `src/index.css` 保持 `[data-sonner-toaster] [data-sonner-toast] { width: var(--width); }`，且自定义卡片根节点使用 `w-full`（移动端 `100%`），严禁写死 `w-[340px]`。
- **开关内联加载态**：`Switch` 支持 `loading` 属性，旋转图标直接渲染在滑块圆点（`Thumb`）内，避免外部插入 Spinner 挤压表格列宽。
- **严禁** `space-x-*` / `space-y-*`，统一使用 `flex` + `gap-*` 或 `grid gap-*`。
- 等宽高元素使用 `size-*`；单行省略使用 `truncate`；条件类名使用 `cn()`。
- **严禁**原生色板类名（如 `bg-blue-*`、`text-emerald-*`、`text-red-*`）及手写 `dark:bg-*` / `dark:text-*`。基础灰阶与主色严格遵循官方 `shadcn/ui` `neutral` OKLCH 变量；醒目提醒与状态统一使用语义令牌：`destructive`、`success`、`warning`、`info` 与 `chart-1..5`（配合 `Badge` / `Alert` 的语义 variant）；顶部加载条 `--loading-bar` 使用反色极简方案（`var(--foreground)`：浅色黑条、暗色白条）并在到达 `100%` 后短暂停留再淡出。
- **突出/选中元素必须有清晰背景色强调**：
  - `Toggle` / `ToggleGroup` 激活态使用 `bg-primary text-primary-foreground`（不要用对比度不足的浅灰 `bg-muted`）。
  - `Combobox` / `CommandItem` 悬停/键盘高亮使用 `bg-accent`，**已选中项**使用语义令牌 `--surface-selected`（`bg-surface-selected text-surface-selected-foreground`）+ 主色勾号；筛选用途的 `Combobox` 在非默认筛选值时传入 `active` 属性高亮触发器底色与边框。
  - `TabsTrigger` 激活态在亮色下使用 `bg-background` + 描边、在暗色下使用 `bg-surface-selected`；`DropdownMenu` / `Select` 选中项与 `LanguageToggle` / `ThemeToggle` 当前项统一使用 `bg-surface-selected`。
  - 侧边栏一级/子级当前项统一使用 `--sidebar-active`。
- **标签文本固定最大宽度与防挤压**：`Badge` 内置 `min-w-0 max-w-40`；纯文本标签自动通过内层 `<span className="min-w-0 truncate">` 截断并填充 `title` 悬浮显示全文；若需自定义复合内容（如带关闭按钮的 `TagListInput`），必须显式给文本包裹 `<span className="min-w-0 truncate">` 并给图标/关闭按钮添加 `shrink-0`。
- 所有可点击控件默认保持 `cursor: pointer`（禁用态 `cursor: not-allowed`）与轻按缩放（`scale: 0.98`）；自定义 `ui` 条目（如 `CommandItem`、`DropdownMenuItem`、`SelectItem`）保持 `cursor-pointer`。
- 表单结构使用 `FieldGroup` + `Field` + `FieldLabel` + `FieldDescription`；校验错误态在 `Field` 设 `data-invalid`，在控件设 `aria-invalid`。
- 内嵌按钮或图标的输入框使用 `InputGroup` + `InputGroupInput` / `InputGroupTextarea` + `InputGroupAddon` + `InputGroupButton`。
- **选择器**：业务代码禁止使用 `<Select>` / `<SelectTrigger>`，统一使用 `@/components/ui/combobox`。
- **弹层**：表单、命令面板（`⌘K`）与详情视图统一使用右侧滑出的 `<Sheet>`（`flex flex-col` + 滚动内容区 + 固定底部 `<SheetFooter className="border-t pt-3">`），禁止在业务代码中新增 `<Dialog>`；破坏性操作的二次确认使用 `<AlertDialog>`。
- 必填分组：`DropdownMenuItem` 在 `DropdownMenuGroup` 内，`CommandItem` 在 `CommandGroup` 内，`TabsTrigger` 在 `TabsList` 内，`Avatar` 必含 `AvatarFallback`，`Sheet` / `AlertDialog` 必含 `*Title`。
- `Button` 内图标必须添加 `data-icon="inline-start"` 或 `data-icon="inline-end"` 且不写 `size-*` / `w-* h-*`；加载态使用 `<Spinner data-icon="inline-start" />` + `disabled`。
- **第三方品牌图标**：`lucide-react@1.96+` 不再提供 GitHub、Google 等品牌图标，统一使用内联 `<svg aria-hidden="true">`；置于 `Button` 内时同样添加 `data-icon="inline-start"` 由 `Button` 接管尺寸。
- `src/index.css` 保留 `html` 的 `font-size: clamp(13.5px, 0.74rem + 0.28vw, 18px)`（随分辨率平滑缩放全部 `rem` 尺寸与排版，不要使用 `transform: scale()`）、`scrollbar-gutter: stable`、`overflow-y: auto`、`scrollbar-width: thin`、`scrollbar-color`；不要对 `scrollbar-color` 添加 CSS transition。
- 保留常用组件、表单、加载遮罩、任务进度 Toast 和 shadcn/ui 定制原语；不要为清理脚本而删除交互能力。
