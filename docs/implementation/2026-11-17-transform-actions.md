# 图片变换操作栏修复

状态：本地实现、回归及界面验证完成，待用户查看。当前用户截图直接授权，无独立 Vibe Plan 任务。

## 原因与目标

普通选择/移动手势复用 transform 临时预览，导致仅在鼠标按住期间显示旋转、翻转、确认、取消控件；松手自动提交移动后控件消失。这些控件不属于普通移动流程。

- 普通选择/移动：仅实时内容和边框预览，松手完成，不显示自由变换操作栏或可拖动缩放控制点。
- 选择/移动工具的顶部选项增加“自由变换”入口。自由变换期间操作栏持续存在，鼠标松开不提交，确认或取消才结束。
- 变换操作窗口遵守项目规范：Portal、可拖动、左标题、右上关闭（取消），紧凑布局，不随画布缩放放大。
- 确认一次记录一次撤销；取消不改文档。结束后可以重新进入变换。

## 实施与验证计划

- [x] 添加失败回归：普通移动不显示操作栏、自由变换松手保留、旋转/翻转确认/取消、重新进入。
- [x] 修复交互边界与入口，复用现有浮动窗口。
- [x] 变换、画布移动、工具选项相关测试与构建。
- [x] 记录变更文件、实际验证和剩余限制。

## 变更文件

- `src/canvas/CanvasViewport.tsx`：普通移动仅显示边框；结束自由变换返回选择工具，允许重新进入；窗口事件不触发画布绘制。
- `src/canvas/TransformOverlay.tsx`：区分只读预览与可交互变换；复用 AnchoredWindow，提供旋转、翻转与确认/取消。
- `src/components/ToolOptionsBar.tsx`：选择/移动工具增加自由变换入口。
- `src/styles/theme.css`：窗口参数与操作按钮分行、紧凑数字输入、翻转选中状态。
- `src/canvas/CanvasObjectTools.test.tsx`、`src/canvas/TransformOverlay.test.tsx`：交互与窗口回归。

## 验证证据

- 修复前：CanvasObjectTools 3 项新增回归失败，分别复现普通选择/移动误显示操作栏及缺少独立入口。
- `npx vitest run src/canvas/CanvasObjectTools.test.tsx src/canvas/TransformOverlay.test.tsx src/canvas/TransformOverlay.pointer.test.tsx src/canvas/TransformOverlay.nested.test.tsx src/canvas/CanvasLiveMovement.test.tsx src/canvas/CanvasViewport.test.tsx src/canvas/CanvasRotation.test.tsx src/components/ToolOptionsBar.test.tsx src/components/ToolRail.test.tsx src/ui/useDraggableDialog.test.tsx --reporter=json --outputFile=/tmp/draivio-transform-test.json`：52 项通过。
- 构建发现新增测试误用了 Playwright 的 `exact` 选项；移除不属于 Testing Library 的选项后，重新执行两个修改测试文件，18 项通过。
- `npm run build`：通过，保留既有包体积与动态导入提示。
- `git diff --check`、`vibeplan check`：通过。CLI 未登录，无云端任务状态变更。
- 浏览器验证：拖动缩放控制点后窗口保留、输入旋转 15°、水平翻转实体实时预览、拖动窗口标题、取消回到原图。
- 截图：`docs/verification/2026-11-17-transform-actions.png`。

剩余事项：等待用户体验反馈；本轮不扩展多图层自由变换。没有提交或推送。
