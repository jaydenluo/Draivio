# 自动理解试用实施计划

已授权：保留「生成图片 / 修改图片 / 智能操作」三个手动按钮，试用自动语义理解，可随时关闭。
基线 8455b70。保留已有改动，不提交推送；无绑定到本项需求的云任务 ID，维护此本地计划。

## 实现

- [x] 文本模型解析操作、目标和范围；校验类型、图层 ID、范围与选区有效性。
- [x] 试用开关（默认关闭）、文本模型选择、理解结果和范围预览、确认执行。
- [x] 模糊/混合任务显示追问，不部分执行；生成新图不受当前选区误导。
- [x] 点击原手动按钮退出试用；原图像生成和智能操作计划/预览/采用流程保留。
- [x] 停止、编辑输入、文档/图层/选区变更、上传或替换图片、模型配置变更使旧理解失效。
- [x] 指定多个图层时一次选中全部目标，确认后交由原蒙版编辑流程处理。
- [x] 关闭试用时不计算画布内容指纹，避免增加日常编辑负担。
- [x] 模拟接口测试、TypeScript、桌面构建与项目检查；独立代码审查已发现并修复两项范围问题，独立复核已通过。

## 本次涉及文件

- `src/ai/planning/semanticIntent.ts` / `.test.ts`：模型理解请求、严格响应校验。
- `src/creation/AutoIntentTrial.tsx` / `.test.tsx`：试用开关、模型选择、结果/追问、取消及失效绑定。
- `src/creation/AIComposer.tsx`：自动理解与原有执行器连接，保留手动入口。
- `src/creation/composerScope.css`：紧凑的行内样式，无新增弹窗。

## 验证（2026-11-19）

- RED：入口未挂载时 9 项集成测试失败；隐式范围与矛盾响应校验新增测试先失败，再实现。
- GREEN：13 个测试文件 83 项通过，包含自动理解、原三模式、远端规划、计划预览/采用、原生智能编辑、生图及修改范围。
- 命令：`npx vitest run src/creation/AutoIntentTrial.test.tsx src/ai/planning/semanticIntent.test.ts src/ai/planning/intentRouter.test.ts src/creation/AIComposerModes.test.tsx src/creation/AIComposer.remote.test.tsx src/creation/AIComposer.editPlan.test.tsx src/creation/AIComposer.conversation.test.tsx src/creation/AIComposer.preview.test.tsx src/creation/AIComposer.recipeBatch.test.tsx src/creation/AIComposer.doubleExposure.test.tsx src/creation/ImageGeneration.test.tsx src/creation/ImageEditTargetControl.test.tsx src/creation/imageEditTarget.test.ts --maxWorkers=1`，退出码 0。
- `npm run build:desktop` 退出码 0（已有分包体积/混合导入提示）。
- `vibeplan check` 退出码 0。
- `git diff --check` 退出码 0。
- 初次并发回归中像素渲染预览的两项测试超时，串行重跑 9 项预览测试通过。
- 原 `AIComposer.color.test.tsx` 的高光预览测试失败；独立串行重跑仍失败，临时 mock 掉整个新增试用组件后同样失败，未将其算作通过。对照测试文件已删除。此既有问题未在本次需求中修改。

## 试用边界和待验证项

- 所有意图接口测试使用模拟回复，未调用真实付费模型；这些证据验证流程/约束，不代表真实语义准确率。
- 理解阶段只发送用户文字、图层基本信息、选中状态和是否有上传图片，不发送图片像素；尚未实现图片视觉分析和完整多轮指代。
- 模糊“它/上一个”等指代要求追问，不自行猜测；混合跨类型任务要求拆分。
- 试用文本模型由用户从已有自定义服务模型中选择，不新增能力配置；所选模型实际必须支持对话接口。图片生成仍使用下方图像模型。
- 对象操作仍受原计划执行器支持范围限制，确认理解不等于自动采用计划。
- 试用状态为当前面板临时状态，重新挂载/切换文档后回到默认手动入口；未保存到项目文件。

## 独立审查修复

- 修复多目标本地快捷规划只操作第一层：自动路径仅单目标且本地计划无警告/追问、覆盖确认目标时使用快捷结果；多目标全部进入远端规划，避免不同操作的目标并集掩盖漏操作。
- 远端计划也验证目标覆盖；遗漏已确认对象时阻止执行，避免只完成部分目标。
- 在 auto 范围归一化之前拒绝矛盾的非 object + targetIds，不能将明确返回的对象静默替换成当前选区。
- 新增四项回归测试先失败、修复后通过；最终 83 项相关测试和桌面构建均通过。

最终状态：可供试用，独立审查确认发现的问题均已修复，审查者独立复跑新增 23 项测试通过。等待真实模型体验反馈；不将模拟响应测试等同于模型语义准确率验收。
