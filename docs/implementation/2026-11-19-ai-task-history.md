# AI 上方任务记录实现

状态：实现与验证完成，待用户查看。用户已明确批准设计并要求实现。基线 8455b70，保留此前未提交修改，未提交推送；没有指定云任务 ID。

## 行为

- AI 面板上方显示按时间排列的任务卡片，记录发送时提示词、参考图片、时间、进度、成功缩略图和错误。下方输入和发送区独立，不随记录滚动。
- 支持收起记录、最小化、悬浮/侧栏切换；新任务自动展开并滚动到最新位置。阅读旧记录时，进度更新不强制抢占滚动位置。
- 新任务不会覆盖旧任务。旧任务重试绑定原请求闭包，只补失败项；未知结果保留显式二次确认，不自动重试。既有来源、账号、文档上下文检查保留。
- 错误直接显示在对应任务中，详情可展开；通知缩短，避免重复堆叠。准备请求阶段的失败同样保留。
- 缩略图关联原 AI 结果，可打开右侧结果集合；复用提示词仅恢复输入和模式，不自动提交。
- 智能操作计划、预览和错误移至上方记录区；历史状态与失败保留，原有确认/采用步骤不变。
- 修正浮动记录展开造成画布自动缩小的问题：适应画布只为输入区留空间，历史记录不参与占位计算。

## 文件

新增 src/creation/ComposerHistory.tsx、composerHistory.css；修改 src/creation/ImageGeneration.tsx、AIComposer.tsx；修改 src/canvas/CanvasViewport.tsx、viewportFit.ts。相关测试：ImageGeneration.test.tsx、ComposerLayout.test.tsx、AIComposer.conversation.test.tsx、viewportFit.test.ts。

设计和计划：docs/superpowers/specs/2026-11-19-ai-task-history-design.md、docs/superpowers/plans/2026-11-19-ai-task-history.md。

## 验证

新增集成测试先因缺少“AI 任务记录”区域而失败，再通过；验证两次任务、冻结提示词、部分成功、错误内联、旧任务重试只调用未完成项、折叠/最小化保留输入与记录。新增智能操作失败存留/文档隔离测试。viewportFit 新测试先失败（展开前后缩放不一致），修复后通过。

命令：`npx vitest run src/creation/ImageGeneration.test.tsx src/creation/ComposerLayout.test.tsx src/creation/AIComposer.conversation.test.tsx src/creation/AIComposer.editPlan.test.tsx src/creation/AIComposer.remote.test.tsx src/creation/AIComposerModes.test.tsx src/creation/ComposerScope.test.tsx src/creation/AIComposer.preview.test.tsx src/creation/ComposerPopover.test.tsx src/canvas/viewportFit.test.ts`：10 文件、59 项测试通过（exit 0）。最后测试类型修正后单独复跑 ComposerLayout.test.tsx。

`npm run build:desktop`：exit 0，包含 TypeScript 检查及桌面前端打包；保留既有大包和无效动态导入警告。

`git diff --check`、`vibeplan check` 通过。Vibe Plan 提示本地规则与模板不同，本次未覆盖规则。

浏览器使用临时测试入口挂载真实 AppShell 和生成 Provider，通过本地模拟服务返回一次失败与后续成功，验证部分成功卡片、两条独立记录、错误、缩略图、记录独立滚动、展开收起保持缩放、侧栏切换保留记录。只使用本地测试来源，没有调用真实收费模型。临时测试入口已删除，5202/5203 测试服务已停止。

截图：../verification/2026-11-19-ai-task-history.png（本地模拟接口测试数据）。

旧布局“图层 heading”、智能操作“必须新增第三层”两处断言，在临时还原本轮 AIComposer 变更后仍失败，已校正为当前产品的图层标签按钮与在原有两层上调整。未用测试修改掩盖本轮回归。

## 限制

记录为当前应用会话内的按文档历史；重启后失败记录不恢复。成功图片仍通过原有项目 AI 结果保存。未运行全项目测试或原生安装包构建。等待用户日常操作验收。
