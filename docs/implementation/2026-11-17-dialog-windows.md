# 统一弹窗窗口行为

状态：已实现、验证，待用户查看。

用户要求：所有弹窗可拖动，左侧标题、右侧关闭按钮，并固化到 AGENTS.md。

## 实施计划

1. 复用现有 FloatingSurface、DialogTitlebar、useDraggableDialog，保留已有可拖动窗口。
2. 补齐恢复编辑、CMYK、高精度资源、RAW、校样、更新窗口和 AI 其他参数弹层。
3. 保留恢复副本收起、处理取消等业务行为；更新安装过程不允许关闭。
4. 回归验证标题拖动、关闭、正文输入不误拖动、屏幕边界及参数弹层拖动。
5. 运行相关测试、构建、Vibe Plan 检查，浏览器验证恢复窗口和参数弹层。

本次用户请求未绑定独立 Vibe Plan 任务，不变更其他任务的状态。

## 实现结果

- 恢复编辑：接入共享拖动 hook 与标题栏，关闭继续收起而非丢弃；保留原有确认丢弃和焦点恢复行为。
- CMYK、高精度资源、RAW：补齐拖动，沿用取消处理与关闭逻辑。
- 校样：改用共享 FloatingSurface，补齐标题栏、关闭和窗口外观。
- 更新：补齐拖动与右上角关闭；下载和安装完成等待重启期间禁用关闭，不中断不可取消的安装。
- AI 数量/强度参数：增加标准标题栏及右上角关闭，复用 ComposerPopover 的拖动能力。
- 为导出样式窗口增加高度约束和正文滚动，避免长窗口标题被挤出屏幕。
- 审查其余 dialog 入口，已有窗口沿用 FloatingSurface、SettingsDialog 或 useDraggableDialog；未新增重复拖动实现。

## 修改文件

- `AGENTS.md`
- `src/document/RecoveryNotice.tsx`、`src/document/recoveryNotice.css`
- `src/color/CmykDialog.tsx`、`src/color/SoftProofDialog.tsx`
- `src/render/PrecisionDialog.tsx`、`src/render/exportDialog.css`
- `src/raw/RawControls.tsx`
- `src/update/UpdateManager.tsx`、`src/update/update.css`
- `src/creation/AIComposer.tsx`
- `src/ui/DialogWindows.test.tsx`、`src/creation/ComposerPopover.test.tsx`、`src/update/UpdateManager.test.tsx`
- `docs/verification/2026-11-17-draggable-dialogs.png`

## 验证证据

- 新增测试先运行：7 项失败，分别复现窗口缺少拖动/标题栏；恢复窗口进一步确认失败原因为位置未变化。
- `npx vitest run src/color/CmykDialog.test.tsx src/raw/RawControls.test.tsx src/render/PrecisionDialog.test.tsx src/render/ExportDialog.test.tsx src/components/CreativeTools.test.tsx src/creation/ComposerScope.test.tsx src/creation/ComposerPopover.test.tsx src/ui/DialogWindows.test.tsx src/ui/useDraggableDialog.test.tsx src/document/RecoveryNotice.test.tsx src/update/UpdateManager.test.tsx`：11 个文件、50 项测试通过，退出码 0。
- `npm run build`：通过，退出码 0；现有 bundle 体积及动态导入警告保留。
- `git diff --check`：通过。
- `vibeplan check`：通过；CLI 当前未登录，无待上传事件。
- 浏览器真实拖动：恢复窗口从 `(1062,68)` 移至 `(717,192)`；参数窗口通过标题栏移动，右上角关闭后退出弹层，恢复提示收成可重新打开的入口。

## 剩余事项

无已知的本次范围内阻塞。未执行真实更新安装、付费生成、RAW 解码或 CMYK 转换；这些操作的业务回归由相关测试覆盖，本次人工验证聚焦窗口行为。未提交或推送代码。
