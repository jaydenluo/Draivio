# 自由变换参数移入顶部工具栏

状态：已实现并验证，待用户验收。

需求：移除遮挡画布的自由变换参数浮窗，将现有旋转、水平/垂直翻转、确认、取消直接放在顶部工具选项栏。

方案与实现：TransformToolbarProvider 提供局部 DOM 插槽；ToolOptionsBar 渲染插槽；TransformOverlay 将原有参数控件 Portal 到插槽，继续使用画布原有草稿、预览、确认与取消回调，不建立第二份变换状态。退出变换时移除控件。顶部沿用横向滚动适配窄窗口。裁剪参数窗口保留原行为。

变更文件：
- src/canvas/TransformToolbar.tsx
- src/canvas/TransformOverlay.tsx
- src/canvas/TransformOverlay.test.tsx
- src/components/ToolOptionsBar.tsx
- src/app/AppShell.tsx
- src/canvas/CanvasObjectTools.test.tsx
- src/styles/theme.css

验证：
- 新增集成断言先失败（顶部缺少旋转控件），修复后通过。
- npx vitest run src/canvas/TransformOverlay.test.tsx src/canvas/CanvasObjectTools.test.tsx src/canvas/TransformOverlay.nested.test.tsx --maxWorkers=4：3 文件，20 项通过，涵盖变换确认/取消、预览、撤销与控制点。
- npm run build:desktop：通过，存在原有体积/动态导入提示。
- 浏览器验证：参数位于工具选项栏内，无变换参数对话框；旋转 15°、水平翻转实时预览；取消后返回选择工具并移除参数控件。

## 变换框对齐图片边缘（2026-12-16）

已修复。自由变换框按图片像素范围、等比显示尺寸和图层偏移定位。图片越过画板后仍可拖动对应控制点。拖动与吸附按同一边界计算，确认后继续保存为现有图层变换。

改动涉及 `CanvasViewport.tsx`、`TransformOverlay.tsx`、`rasterTransformFrame.ts`、`transformGeometry.ts` 和 `snapTransform.ts`，回归覆盖在 `CanvasObjectTools.test.tsx` 与 `transformGeometry.test.ts`。58 项相关测试、桌面前端构建和 `git diff --check` 通过。Chromium 实测超出画板的 680 × 380 像素图片，验证边框位置、拖动、旋转、确认和撤销。另实测导入 2∶1 图片时边框贴合等比显示范围。原生桌面窗口交互待实测。
- 截图：docs/verification/2026-11-18-transform-toolbar.png。

剩余问题：本次范围无已知问题。未提交、推送或更改云端任务验收状态。
