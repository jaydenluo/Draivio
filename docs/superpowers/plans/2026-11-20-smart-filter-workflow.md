# 智能滤镜交互优化

实施和专项验证已完成。Git 基线为 `8455b70`，本次是 F18 验收后的界面调整。

- [x] 在 `SmartFilters.test.tsx` 覆盖真实图层入口、主画布预览、按住对比、提交和撤销、属性定位和组作用范围。
- [x] `LayersPanel` 和 `SmartFilters` 用现有菜单显示分组添加和单条操作，支持眼睛、拖动、摘要、默认折叠。`PropertiesPanel` 仅展示定位入口。
- [x] 文档内只开放一个滤镜编辑会话。`SmartFilterEditor` 复用 `AnchoredWindow` 和 `NumericScrubber`，提交沿用现有版本与锁定检查。`CanvasViewport` 渲染临时效果，保留独立的已应用 SVG 供现有导出和像素工具使用。
- [x] 在组作用范围编辑选区快照和矩形蒙版，继续复用滤镜链模型。更新使用指南，运行专项测试、构建和 Vibe Plan 检查。

相关改动位于 `src/layers/` 的 SmartFilterEditor、SmartFilters、smartFilterControls、LayersPanel、PropertiesPanel、LayerMenu、样式及专项测试。`src/state/editor.tsx` 接入每个文档的临时会话，`src/canvas/CanvasViewport.tsx`、`src/canvas/CanvasScene.tsx` 和 `src/styles/theme.css` 接入画布显示。使用步骤见 `docs/user-guide/smart-filters.md`。

专项回归 16 个文件、92 项通过，构建与 `vibeplan check` 均退出 0。扩展回归 226 项通过，段落文字导出、文字属性面板、AI 生成加载状态和选择模型窗口的四个失败均在移除本次改动的隔离副本中复现。

浏览器实测菜单分组、主画布预览、应用后展开列表和整组作用范围入口。拖动到屏幕边缘时窗口保持在可视范围，操作滑杆时窗口位置不变，右上角关闭可丢弃草稿。截图见 `docs/verification/2026-11-20-smart-filter-preview.png`。原生桌面窗口未单独运行。
