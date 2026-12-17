# 文档标签与工具选项栏换位

状态：已实现，待用户查看。

## 需求与实现

按用户截图将画布上方的顺序改为：文档标签（32px）→ 工具选项栏（48px）→ 标尺和画布。交换实际 DOM 顺序，并同步两层 Grid 行高，画布可用高度保持一致。

变更文件：
- `src/app/AppShell.tsx`
- `src/styles/theme.css`
- `src/document/documentTabs.css`

## 验证

- `npx vitest run src/components/AppShell.test.tsx src/components/ResizableWorkspace.test.tsx src/document/DocumentTabs.test.tsx src/components/ToolOptionsBar.test.tsx src/components/EnhancementPanel.test.tsx`：5 个文件、25 项测试通过。
- `npm run build`：通过；保留已有分包体积及动态导入提示。
- `vibeplan check`：通过。
- 浏览器实测：标签 y=52–84，工具选项栏 y=84–132，主画布自 y=132 开始，无重叠。
- 截图：`docs/verification/2026-11-17-document-tabs-order.png`。

剩余问题：此次换位未发现问题；等待用户视觉验收。
