# 丢弃恢复副本后重复出现

状态：已修复，相关测试与构建验证通过。用户直接授权的缺陷修复，没有独立绑定任务；不提交或推送，不操作用户真实恢复副本。

## 原因与修复

原处理清除工作区和旧版恢复槽后，立即激活当前文档。激活产生新的 workspace 对象，900ms 自动保存把未编辑的默认启动文档再次写入恢复槽；下一次启动又显示恢复提示。

DocumentWorkspaceProvider 在启动时记录文档内容签名。自动恢复保存仅在文档内容/名称或文档集合改变时写入，启动初始化、缩放、工具栏等未改变内容的操作不会生成默认恢复副本。用户丢弃时递增持久化版本，防止旧异步写回；保留现有新旧恢复槽清理。用户在提示期间或丢弃后作出的真实编辑继续正常保存；撤销回启动状态时，仅清除当前 Provider 自己写入的恢复槽，避免恢复已撤销的旧编辑。

仍保留丢弃确认、稍后和关闭仅收起的业务语义，不修改窗口拖动或界面布局。

## 改动文件

- src/document/DocumentWorkspaceProvider.tsx：启动签名、未修改内容过滤、写入所有权和丢弃写回版本失效。
- src/document/DocumentTabs.test.tsx：丢弃/等待/视图变化/重新启动、丢弃前后真实编辑恢复、首次启动与撤销测试。两处原有断言按 initialEditorState.layers.length 计算，避免其他初始样例图层数量变化导致硬编码失败；未修改对应业务逻辑。
- src/document/RecoveryLifecycle.test.tsx：真实 AppShell 初始化、确认丢弃后新旧恢复槽均清理、重新挂载不再出现提示。

## 实际验证

- 新增丢弃跨启动测试先在修复前失败：恢复键本应为 null，实际已重写默认 500×625 文档；修复后通过。
- npx vitest run src/document/RecoveryLifecycle.test.tsx src/document/DocumentTabs.test.tsx src/document/RecoveryNotice.test.tsx src/document/recoveryStore.test.ts src/document/ProjectFileControl.test.tsx src/components/AppShell.test.tsx src/commands/ApplicationMenu.test.tsx --maxWorkers=4：7 文件、38 项通过，退出码 0。
- npm run build:desktop：通过，退出码 0；保留原有分包大小和混合动态导入警告。
- git diff --check、vibeplan check：通过。

剩余问题：本次缺陷无已知未解决项。验证使用隔离测试存储，不丢弃用户浏览器中真实文档；未声称全量测试通过。没有创建、验收云任务，也未提交或推送代码。

## 2026-11-22 补修

本地恢复目录仍有一份 500 × 625 的桌面恢复记录。回归测试复现了三个情况。恢复并保存后浏览器旧记录仍在，关闭最后一份恢复文档后自动生成的占位文档被再次记入恢复记录，桌面版关闭其中一份文档后仍保留它的磁盘清单。

已修正工作区恢复写入与清理逻辑。保存和关闭后按文档 ID 清理记录，桌面清理排在正在进行的写入之后，未编辑的占位文档不再生成恢复记录。真实恢复文件仍保留供用户选择。

- 实现改动涉及 DocumentWorkspaceProvider.tsx、documentWorkspace.ts、workspaceRecovery.ts 和 nativeRecovery.ts。
- 回归用例在修复前均失败，修复后通过。DocumentTabs.test.tsx 和 App.test.tsx 覆盖保存、关闭和桌面重启，documentWorkspace.test.ts 的图层数断言改为以初始数量为基准。
- 8 个文件中 41 项相关检查通过。扩展工具的模型下拉框用例在混合运行时失败，相关检查复跑排除了该项。git diff --check 和 vibeplan check 通过，云端同步未登录。本次没有绑定新的云任务。
- 桌面构建复跑在 EnhancementOptions.tsx 第 36 行的 reason 类型错误处停止。尚未使用用户实际的恢复文件执行桌面恢复或丢弃。

## 2026-12-16 直接丢弃

启动恢复弹窗点击「丢弃」后直接清理恢复副本，清理成功即关闭弹窗。「稍后」、右上角关闭和 Escape 收起弹窗并保留副本。

更新了 `RecoveryNotice.tsx` 和 `recoveryNotice.css`，并同步调整 `RecoveryNotice.test.tsx`、`RecoveryLifecycle.test.tsx`、`DocumentTabs.test.tsx` 的交互断言。18 项恢复相关测试、桌面前端构建和 `git diff --check` 通过。扩展运行中有两项后台生图用例未触发预期的 `fetch` 调用。
