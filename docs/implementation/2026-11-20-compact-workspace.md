# 桌面窗口紧凑布局

实现与浏览器交互验证完成。

- 标题栏保持 52 像素单行，1100 像素及以下将新建、打开、撤销、重做交由现有菜单与画布快捷按钮。900 像素及以下使用单一「菜单」入口。保留 macOS 原生窗口按钮留白与 Windows 自定义按钮。
- 右栏宽度随窗口限制，宽窗口可用分隔线调整。900 像素及以下默认收起，点击右边的图层、属性、AI 结果可临时打开。打开面板时画布宽度不变，浮动 AI 输入框为覆盖面板让位。
- 矮窗口左侧只显示工具图标，工具列表可滚动，滚动条隐藏。狭窄画布把选择和移动的操作说明收进工具帮助。
- AI 输入框按自身可用宽度切换模式与参数下拉。模型选择、尺寸和数量沿用现有弹层，短窗口的长提示词在输入框内滚动。桌面最小窗口尺寸为 800 × 600。

## 改动文件

- `src/app/AppShell.tsx`、`src/components/Inspector.tsx`、`src/components/TopBar.tsx`、`src/components/topBar.css`、`src/commands/ApplicationMenu.tsx`、`src/document/ProjectFileControl.tsx`
- `src/styles/theme.css`、`src/document/documentTabs.css`、`src/components/ToolOptionsBar.tsx`、`src/creation/AIComposer.tsx`、`src/creation/composerScope.css`、`src/creation/useComposerDrag.ts`
- `src-tauri/tauri.conf.json`、`src-tauri/tauri.macos.conf.json`、`src/components/ResizableWorkspace.test.tsx`、`src/commands/ApplicationMenu.test.tsx`

## 验证

- 64 项相关测试通过。`npm run build:desktop`、`cargo check --manifest-path src-tauri/Cargo.toml`、`vibeplan check`、`git diff --check` 通过。
- 浏览器测量 1440 × 900、1020 × 680、900 × 600 和 800 × 600。实测菜单分类、属性与结果覆盖面板、关闭和焦点返回、分隔线拖动、模式和生成参数、长文滚动。
- 工具参数栏有四项既有颜色控件测试失败，去掉本次紧凑布局的提示文案类名后复现。桌面安装包的窗口与 WebView 交互未单独实测。

## 标题栏拖动与 macOS 按钮对齐

- 已实现。标题栏在桌面运行时使用 Tauri 的子元素拖动区域，品牌区域和菜单之间的空白可拖动窗口，交互控件按原有方式响应。macOS 原生窗口按钮下移 6 个逻辑像素。改动文件为 `src/components/TopBar.tsx` 和 `src-tauri/tauri.macos.conf.json`。
- 4 个相关测试文件的 20 项测试通过。桌面前端构建、Rust 本地构建、`vibeplan check` 和 `git diff --check` 通过。
- 在 macOS 开发窗口实测，拖动品牌区和标题栏空白均移动原生窗口，单击「文件」能打开菜单且窗口位置不变。三个系统按钮的中心距窗口上缘 26 个逻辑像素，「文件」菜单中心为 25.5 个逻辑像素。Windows 窗口拖动未实测。

## macOS 窗口顶部亮边

- 已修复。在 `src-tauri/tauri.macos.conf.json` 中将原生窗口外观设为深色，使系统边框与深色标题栏搭配。
- 用原生对照窗口复现浅色外观的顶部亮线，在独立 Draivio 开发窗口中确认修复后只剩淡色的深色系统轮廓，「文件」菜单可打开。4 个相关测试文件的 20 项测试通过，Rust 本地构建通过。

## macOS 触控板双指缩放

- 已实现。画布接收 WebKit 的捏合事件，以手势开始时的画布缩放为基准更新比例。页面级事件继续阻止默认缩放。改动文件为 `src/canvas/CanvasViewport.tsx` 和 `src/canvas/CanvasViewport.test.tsx`。
- 5 个相关测试文件共 31 项测试通过，桌面前端构建通过。向 macOS WKWebView 注入手势事件，验证画布可放大至起始比例的 1.5 倍、缩小至 0.75 倍，且页面缩放比例为 1。实体触控板及 Windows 桌面端尚待实测。

## 画布点击时收起数码小智（2026-12-16）

已实现。按下画板或外围画布时，浮动的数码小智收起。停靠在侧边栏时保持展开。自动收起保留草稿和已提交的编辑计划。

改动涉及 `CanvasViewport.tsx`、`AIComposer.tsx`、`ComposerLayout.test.tsx` 和 `AIComposer.editPlan.test.tsx`。51 项相关测试、桌面前端构建和 `git diff --check` 通过。在 Chromium 实测画板与左右留白、草稿恢复及侧边栏展开状态。
