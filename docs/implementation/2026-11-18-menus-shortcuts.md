# 传统菜单、快捷操作与快捷键

状态：本次功能已实现，相关回归已通过；全量测试仍有失败，未作全量通过声明。用户已选择传统菜单 + 快捷操作，要求快捷键可设置，默认与 Photoshop 对应。没有绑定独立 Vibe Plan 任务。

方案：保留编辑器既有暗色样式，顶部改为文件、编辑、图像、图层、选择、视图、工具。名称和保存状态留在文档标签，移除顶部重复名称输入。快捷操作保留新建、打开、保存、撤销、重做、导出。菜单通过 Portal 放到 body，并支持键盘导航。快捷键设置复用可拖动 FloatingSurface、独立 Portal、右上角关闭。

统一快捷键目录涵盖应用已有文件命令、编辑命令、工具选择、视图与窗口入口；缺少 Photoshop 对应快捷键的命令默认不分配。使用 Mod 表示当前平台主修饰键。自定义键位本地保存、检查重复、支持清除与恢复默认。保留文本输入原生编辑与临时 Space/Escape 手势。

关键兼容：Ctrl/Cmd+D 改为取消选择，复制图层为 Ctrl/Cmd+J，图层分组为 Ctrl/Cmd+G。普通重复工具键不轮换，Shift+键在相同字母工具之间轮换。菜单、按钮、快捷键共享动作。

验证计划：快捷键匹配、持久化和冲突；文件菜单动作；工具切换和输入保护；菜单键盘导航；设置标题拖动和关闭；相关组件回归、构建、diff/vibeplan check。记录实际结果与剩余问题后交付，不自动提交。


## 实施结果

- 顶部传统菜单和快捷操作已接入原有业务功能；顶部不再显示重复作品名称，双击文档标签可重命名。
- 编辑 → 键盘快捷键支持搜索、录入、冲突提示、清除、恢复默认和显式保存到本机。菜单、工具菜单和快捷按钮提示随设置更新。
- 已有对应功能采用 Photoshop 默认键位；不伪造尚未实现的 Photoshop 功能。Ctrl/Cmd+D 取消选择、J 复制图层、G 编组；Shift 加工具键轮换同族工具。
- 设置窗口复用 FloatingSurface，通过 Portal 挂载；测试和浏览器均验证标题实际拖动与右上角关闭。菜单支持方向键、Home/End、Escape 和焦点恢复。
- 独立代码审查发现自定义文件快捷键可能抢占文本框 Ctrl/Cmd+A、Z；已先用集成测试复现，再修复。文本编辑时只允许文件命令原有默认组合，自定义组合不抢占原生文本行为。

## 改动文件

功能：`src/commands/{shortcuts,editorCommands,useCommandHandler,ApplicationMenu,ShortcutSettings}`、`src/components/{TopBar,ToolFlyout,topBar.css}`、`src/document/{ProjectFileControl,DocumentWorkspaceProvider,DocumentTabs,DocumentSizeControl,documentTabs.css}`、`src/raw/RawControls.tsx`、`src/tools/useToolShortcuts.ts`、`src/layers/LayersPanel.tsx`。

相关测试：`src/commands/{shortcuts,ApplicationMenu}.test.*`、`src/components/{TopBarWindows,CreativeTools,ToolRail}.test.tsx`、`src/tools/useToolShortcuts.test.tsx`、`src/layers/LayersPanel.hierarchy.test.tsx`、`src/ai/capabilities/releaseGates.test.tsx`、`src/creation/{AIComposer.doubleExposure,AIComposer.recipeBatch,OutputFormat}.test.tsx`、`src/document/DocumentTabs.test.tsx`、`src/canvas/CanvasTextTransform.test.tsx`。保留其他已存在改动。

## 实际验证（2026-11-18）

- 最终相关回归：17 个文件、72 项测试通过，退出码 0。命令：`npx vitest run src/commands/shortcuts.test.ts src/commands/ApplicationMenu.test.tsx src/tools/useToolShortcuts.test.tsx src/components/TopBarWindows.test.tsx src/components/CreativeTools.test.tsx src/layers/LayersPanel.hierarchy.test.tsx src/ai/capabilities/releaseGates.test.tsx src/creation/AIComposer.doubleExposure.test.tsx src/creation/AIComposer.recipeBatch.test.tsx src/document/DocumentTabs.test.tsx src/document/ProjectFileControl.test.tsx src/canvas/SelectionLifecycle.test.tsx src/components/ButtonAudit.test.tsx src/components/ToolRail.test.tsx src/canvas/CanvasRotation.test.tsx src/canvas/CanvasTextTransform.test.tsx src/creation/OutputFormat.test.tsx --maxWorkers=4`。
- 全量重跑：`npx vitest run --maxWorkers=4`，退出码 1；313 个文件通过、14 个失败、3 个跳过，1663 项通过、45 项失败、6 项跳过。相较初次默认并行运行，超时不再出现，本次菜单相关失败已修复。此全量结果在最后文本输入保护修复之前取得，修复后的相关回归见上一条。
- 剩余失败涉及 CanvasPixelTools、documentGeometry、documentHistory、SmartFilters、AIComposer.color、ImageGeneration、Inspector、maskedEdit/provider、colorInstructions、PortraitRecipeWorkspace、ProductRecipeWorkspace、poster.export、poster.integration，以及 ModelManagerDialog.accessibility；包括选区 fixture、旧 AI 入口断言和缺失 supportsLocalModels mock。未为使全量变绿而修改这些范围外逻辑，也未宣称这些失败均为已验证的历史问题。
- 桌面构建：`npm run build:desktop` 通过（TypeScript + Vite）；保留既有打包体积与动态导入警告。
- `git diff --check`、`vibeplan check` 通过；没有独立绑定任务，未创建/验收云任务，未提交或推送代码。
- 浏览器验证截图：`docs/verification/2026-11-18-application-menus.png`；在独立验证标签查看菜单布局、焦点和设置窗口拖动，未保存改键到用户浏览器。

剩余事项：范围外全量失败需要各自排查；本地开发界面可直接验收本次菜单与快捷键功能。

## 快捷操作统一文字（2026-11-18）

用户反馈顶部快捷操作混用文字和箭头。已将 TopBar.tsx 的撤销/重做箭头替换为文字，统一显示「新建、打开、保存、撤销、重做、导出」，沿用已有按钮样式、禁用状态、快捷键提示和动作。相关 ApplicationMenu 回归 6 项通过；git diff --check、vibeplan check 通过。纯按钮文案调整，未重跑完整构建，无已知剩余问题。

## 画布右键菜单与剪贴板（2026-12-16）

已实现。画布菜单根据选区状态显示操作，加入选中指针下的图层、复制图层、自由变换、颜色填充和画布视图。有选区时可把当前图层在选区内的像素复制到系统剪贴板，也可在文档内复制到新图层。粘贴图片按原始像素尺寸放在画布中央，粘贴文字生成可继续编辑的文字图层。画布右键粘贴文字使用右击位置，键盘粘贴文字使用画布上方的默认位置。每次粘贴可单独撤销。参考 [Adobe Photoshop 复制粘贴选区](https://helpx.adobe.com/photoshop/desktop/make-selections/refine-modify-selections/copy-and-paste-selections.html)。

改动涉及 `src/canvas/{CanvasViewport,CanvasSelectionMenu,canvasClipboard,canvasSelectionMenu.css}`、`src/layers/LayerMenu.tsx`、`src/state/editor.tsx`、`src-tauri/src/{editor_clipboard,lib}.rs` 及 Cargo 依赖，回归在 `src/canvas/CanvasSelectionMenu.test.tsx`。

- 六个相关测试文件共 59 项通过。覆盖菜单焦点、文本与 PNG 粘贴、两种桌面快捷键映射、撤销以及异步结果过期。
- 在 Chromium 实测快捷键粘贴文本和 PNG、菜单复制选区、菜单粘贴 120 × 80 图片、撤销，以及 820 × 630 窗口下用键盘打开子菜单。通过桌面前端构建、macOS `cargo check --locked` 和 `git diff --check`。
- 扩展回归的两个失败分别是 `CanvasAsyncSafety` 预期空交集点击触发栅格输出，以及 `CanvasTextTransform` 从快捷操作栏查找可访问的撤销按钮。桌面窗口中的原生剪贴板联调待验证。

画布粘贴现统一在图层列表顶部新建并选中独立图层。`CanvasViewport.tsx` 和 `editor.tsx` 为粘贴文字指定顶层位置，使其与图片的插入位置一致，并保留已有剪贴蒙版链。`CanvasSelectionMenu.test.tsx` 覆盖锁定剪贴链、连续右键粘贴和单步撤销。76 项相关测试、桌面前端构建和 `vibeplan check` 通过。Chromium 使用真实文本与 PNG 数据触发粘贴，验证了顶层图层顺序、原始图片尺寸及逐次撤销。原生桌面剪贴板本轮通过模拟测试验证。

## 删除选区内容

已实现。有效选区下，Delete、Backspace 和画布右键菜单的「删除选区内容」共享同一操作。操作在当前普通像素图层中清除选中像素的透明度覆盖，保留图层、选区和源图像尺寸，并支持一次撤销。当前图层锁定、不可见或待栅格化时给出对应提示。选区工具下尚未创建选区时提示先建立选区。

改动涉及 `CanvasViewport.tsx`、`CanvasSelectionMenu.tsx`、`selectionPixelMove.ts`、`editorCommands.ts`、`useToolShortcuts.ts`、`editor.tsx`、`layerHierarchy.ts` 和 `CanvasSelectionMenu.test.tsx`。69 项相关测试、桌面前端构建和 `git diff --check` 通过。Chromium 实测键盘和菜单两条路径，核对了透明的选区像素、保留的外围像素、图层尺寸和撤销。

## 拖动选区与内容

已实现。在普通选区工具的「新建」模式或移动工具中，从选区内部拖动会带动当前像素图层中选中的内容和选框，从轮廓拖动只移动选框，八个控制点用于调整大小。轮廓命中覆盖弧线和组合选区的独立区域。魔棒与主体选择保留按点击取样的行为，生成的选区可用移动工具拖动。参照 Photoshop 对选区边框和选中像素的两种操作，Draivio 使用拖动起点切换。 [Adobe Photoshop 帮助](https://helpx.adobe.com/photoshop/desktop/make-selections/refine-modify-selections/move-selection-or-selection-border.html)

改动涉及 `CanvasViewport.tsx`、`SelectionOverlay.tsx`、`selectionGeometry.ts`、`theme.css` 及选区、变换与像素移动回归。88 项相关测试、桌面前端构建和 `git diff --check` 通过。Chromium 实测边框拖动后原像素未变、内部拖动后选中像素与选框同步移动，以及撤销只回退最近一次操作。

### 连续移动浮动选区

第一次移动把选中像素与图层底图分开。选区保持有效时，再次拖动使用同一块像素和累计位移，移开后露出前一个位置原有的底图。Delete 仅删除浮动的像素，移动与删除均可单步撤销。取消或更换选区后，后续编辑使用当前合成像素。项目保存和导出写入当前合成结果。

改动涉及 `CanvasViewport.tsx`、`CanvasScene.tsx`、`selectionPixelMove.ts`、`editor.tsx` 和 `CanvasLiveMovement.test.tsx`。83 项相关回归、桌面前端构建、`vibeplan check` 和 `git diff --check` 通过。Chromium 以不透明彩色像素验证两次连续移动、底图恢复、图层数、撤销及删除。Tauri 原生窗口待实测。

## 矩形选区填充灰边与拖动性能（2026-12-16）

已实现。零羽化、轴对齐的矩形选区直接绘制为硬边实色矩形，避免蒙版采样在边缘留下半透明过渡。显式选区内点击油漆桶直接填充选区，省去整幅画布取样与相近色搜索。填充保留选区羽化、油漆桶不透明度与单步撤销。矩形和椭圆选框使用直接描边，拖动和调整大小时保留简单几何，并复用静态画布渲染结果。

改动涉及 `src/canvas/{CanvasViewport,CanvasScene,SelectionOverlay,bucketFill,selectionGeometry}`、`src/styles/theme.css`、`src/components/ToolOptionsBar.tsx`、`src/tools/toolHelp.ts` 和 `src/canvas/{PaintInteraction,CanvasAsyncSafety,SelectionOverlay,SelectionLifecycle}.test.tsx`。

- Chromium 和 WebKit 中分别验证快捷键与油漆桶填白、撤销、8 px 羽化及拖动控制点实时调整选框。对输出到文档像素坐标的填充图形逐像素检查，两种浏览器中均只有完全透明像素和不透明纯白像素。
- 桌面前端构建、`git diff --check` 和 `vibeplan check` 通过。扩展回归 146 项通过，另有一项已有文本旋转测试对当前等价的 SVG 变换写法报错。
- 实测覆盖浏览器。Tauri 原生窗口和大图帧率待验证。

## 拖选时标尺与画板泛蓝

从画板外向内拖选时，浏览器原生选区可能覆盖标尺刻度、画板标签和画板内容。`CanvasViewport.tsx` 在画布接管拖动时取消指针默认行为，`theme.css` 将禁选范围限定在画布显示层，并保留画布文字编辑框的原生选择。

Chromium 和 WebKit 均复现了原生选区，修复后逐项验证跨画板边界拖选、画板内框选、标尺拉出参考线及鼠标选择正在编辑的文字。83 项相关测试、桌面前端构建、`vibeplan check` 和 `git diff --check` 通过。Tauri 原生窗口尚未实测。

## 直接输入画布缩放比例

右下角的比例显示改为带背景的紧凑数字框，复用 `NumericScrubber`。输入后按 Enter 或离开输入框应用，按 Escape 放弃本次输入。支持小数，超出范围时限制在 0.1%–400%。加减按钮、快捷键和适应画布都会更新显示。

改动涉及 `CanvasViewport.tsx`、`viewportFit.ts`、`editor.tsx`、`NumericScrubber.tsx`、`theme.css` 及对应测试。37 项回归、桌面前端构建、`vibeplan check` 和 `git diff --check` 通过。Chromium 和 WebKit 在 820 px 窗口验证显示、实际画布尺寸、提交、取消和适应画布。

## 恢复副本与选区拖动

桌面恢复使用项目资源去重，跳过临时浮动选区像素，保留磁盘原件引用，并将单份恢复清单上限调整为 64 MiB。浏览器将恢复副本存入 IndexedDB，并可读取旧版 localStorage 副本。写入失败会记录具体原因，桌面端继续处理其他文档。

选区像素分离在 Worker 执行，浮动块仅保留有效像素范围。支持 OffscreenCanvas 的环境异步编码 PNG。连续拖动复用分离后的像素，松手时合成同一图层，保留底图和撤销能力。涉及 `DocumentWorkspaceProvider.tsx`、`workspaceRecovery.ts`、`projectFormat.ts`、`workspace_recovery.rs`、`CanvasViewport.tsx`、`CanvasScene.tsx`、`selectionPixelMove*.ts`、`rasterTools.ts` 和恢复回归测试。

60 项前端专项测试、2 项 Rust 恢复测试、桌面前端构建和 `vibeplan check` 通过。Chromium 重新载入并恢复 6,193,817 字节 PNG，逐像素验证连续拖动、底图恢复、撤销与删除。扩展回归另有三项失败，涉及选区复制和两条后台生成流程。Tauri 窗口异常退出后的恢复和大图帧率尚未实测。

## 浮动选区吸附回原位

拖近选区首次移动前的位置时，按 6 个屏幕像素的距离吸附，并以现有辅助线提示。拖动中按住 Alt 或关闭「吸附」即可自由放置。回到原位时直接恢复原始图像和选区的坐标，保留透明度并支持撤销。

改动涉及 `CanvasViewport.tsx`、`CanvasScene.tsx`、`selectionPixelMove.ts`、`snapping.ts` 及相关测试。Chromium 实测从略有偏移的位置松手，核对辅助线、选区外框、图层数和原始 PNG。桌面前端构建、`vibeplan check` 和 `git diff --check` 通过。

## 文字工具栏与字体菜单

新建文字和所选文字的工具栏都显示左对齐、居中、右对齐按钮。所选文字修改字体、字号和对齐时立即更新画布。点文字的变换框采用画布 SVG 的实际文字尺寸，段落文字沿用文本框尺寸。字体菜单复用 `DropdownField`，默认在按钮下方展开，底部空间不足时可以在上方展开。下拉位置要求已加入 `AGENTS.md`。

改动涉及 `ToolOptionsBar`、`ObjectProperties`、`TextAlignmentControls`、`DropdownField`、`TextObject` 和 `CanvasViewport`。87 项专项测试、桌面前端构建及 `vibeplan check` 通过。Chromium 和 WebKit 验证了文字边框随字号和对齐更新，以及菜单上下展开、右边缘位置、键盘导航与关闭。

## 全局下拉菜单定位

已实现。原生选择框的 83 个入口改用 `SelectField` 和 `DropdownField`。共享的 `dropdownPosition` 根据触发控件和视口计算方向、间距与列表最大高度。主菜单、画布视图、工具组、图层、智能滤镜、结果操作、颜色选择器、账户入口和 AI 参数窗口均接入此定位。侧开的工具组与二级菜单在横向空间不足时切换为上下展开。

39 个专项测试文件共 283 项通过，桌面前端构建、`vibeplan check` 和 `git diff --check` 通过。Chromium 和 WebKit 在 1160 × 760 和 830 × 440 下验证菜单边界、触发按钮实际可点击、键盘导航及选项提交，并验证侧栏 AI 参数与导出弹窗内的菜单。较早的全量测试仍有画布、文档和 AI 工作流等失败及超时。macOS 与 Windows 的打包应用仍待实机验证。
