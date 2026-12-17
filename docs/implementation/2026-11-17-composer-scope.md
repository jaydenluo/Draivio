# AI 操作区提示收纳

状态：已实现并验证，待用户查看。

## 调整

- 移除输入框下方常驻的作用范围、空提示行为和模型能力说明。
- 在“修改”旁以“选区 / 全图”显示当前范围，点击后查看完整说明。
- 范围说明中提供模型选择入口，沿用现有弹层的关闭、Escape 和焦点恢复行为。
- 发送条件保持校验；不可发送的原因仅在悬停或键盘聚焦发送区域时显示，同时提供屏幕阅读器描述。
- 最小化时保留发送提示，不增加额外常驻文字。

## 相关文件

- `src/creation/AIComposer.tsx`
- `src/creation/composerScope.css`
- `src/creation/ComposerScope.test.tsx`
- `src/creation/ImageGeneration.test.tsx`

## 验证

- `npx vitest run src/creation/ComposerScope.test.tsx src/creation/ImageGeneration.test.tsx src/creation/ComposerPopover.test.tsx src/creation/ComposerLayout.test.tsx`：4 个文件、21 项测试通过，退出码 0。
- `npm run build`：通过，退出码 0；保留现有产物体积和动态导入警告。
- `git diff --check`：通过。
- `vibeplan check`：通过。
- 在现有 localhost:5173 预览验证常驻说明已移除、范围入口和弹层可正常打开/关闭；未重启开发服务。
- 截图：`docs/verification/2026-11-17-composer-scope.png`。

## 剩余事项

本次未调用付费模型或提交生成请求；实际生成能力不在本次界面调整范围。未绑定独立 Vibe Plan 任务，无任务状态变更。
