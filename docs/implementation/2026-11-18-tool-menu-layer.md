# 左侧工具菜单被标尺遮挡

状态：已实现，验证通过，待用户验收。

原因：ToolFlyout 内联挂载在 z-index:8 的工具栏层叠上下文内；标尺 z-index:22，菜单自身的层级无法越过父级限制。

修改：
- src/components/ToolFlyout.tsx：通过 createPortal 挂载到 document.body，保留锚点定位与事件处理。
- src/styles/theme.css：工具菜单 z-index 设置为 60，高于标尺，低于主要模态对话框。
- src/components/ToolRail.test.tsx：验证 Portal 挂载，调整定位断言适配浮层。

验证：
- 修复前 Portal 回归断言失败；修复后 npx vitest run src/components/ToolRail.test.tsx --maxWorkers=4：12/12 通过。
- npm run build:desktop：通过；仍有打包体积和无效动态导入提示。
- git diff --check：通过。
- vibeplan check：通过；无绑定的本次云端任务，未修改任务验收状态。
- 浏览器确认菜单与垂直标尺实际重叠时，elementFromPoint 返回菜单内容；菜单层级 60，标尺层级 22。选择“移动”后菜单关闭，焦点回到触发按钮。
- 截图：docs/verification/2026-11-18-tool-menu-layer.png。

剩余问题：本次范围无已知问题。未提交或推送。
