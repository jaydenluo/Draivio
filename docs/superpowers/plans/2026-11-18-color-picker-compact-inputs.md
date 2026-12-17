# 颜色选择器输入框紧凑化

需求：HEX、RGB 输入框高度与项目紧凑控件保持一致。

原因：通用 input 的多重 :not 选择器优先级高于颜色框局部样式，导致局部 25px 被覆盖成 34px，聚焦阴影也被覆盖。

设计：局部选择器优先级覆盖通用输入样式，统一 20px 高、4px 圆角、5px 横向内边距、1px 聚焦边框；行距压缩至 6px。仅修改颜色选择器输入，不更改颜色计算、色板或其他输入框。

涉及文件：`src/styles/theme.css`。

任务：
- [x] 浏览器确认 HEX、R、G、B 实际高度均为 34px。
- [x] 修正局部样式。
- [x] 浏览器检查高度、焦点及输入行为，执行相关测试和构建。

状态：本地样式修复已验证，待用户查看。

验证：
- 浏览器实测 HEX/R/G/B 均由 34px 变为 20px，左右内边距 5px；HEX 聚焦无外发光阴影，文字编辑正常。
- `npm test -- --run src/components/ColorPicker.test.tsx src/components/ToolOptionsBar.test.tsx`：2 文件、10 项测试通过，退出码 0。
- `vibeplan check` 与相关文件 `git diff --check`：退出码 0。
- `npm run build`：退出码 1，被本轮未修改的 `src/canvas/GradientBrush.test.tsx` 类型错误阻塞：第 12 行两处 set-tool-option 不属于 action 联合类型，第 45 行 restored.document.brushStrokes 可能为 undefined。未改动该并行任务文件。

剩余问题：颜色输入框本次范围无；全项目构建需等待渐变画笔测试类型错误修正。未执行云任务操作。
