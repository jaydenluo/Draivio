# AI Composer 三模式改造

> 2026-11-17 后续截图要求已覆盖下述旧版“自动识别 / 更多 / 隐藏参数”设计。当前三模式统一图片输入布局，始终保留添加图片按钮，支持粘贴和附件预览，详见 `2026-11-17-composer-image-input.md`。以下记录保留当时实现历史，不作为当前界面验收标准。

## 改动

- 将 AI 操作区顶部入口改为“生成图片 / 修改图片 / 智能操作”三个模式。
- 生成图片和修改图片继续显示图片模型、比例/分辨率、数量和编辑强度等参数。
- 智能操作根据自然语言、当前选区、选中图层和图层名称自动推断文生图、图片编辑或图层计划，不再显示“作用对象”和“规划方式”选择框。
- 智能操作默认只显示“自动识别”和“更多”，不显示图片生成参数、供应商计费或积分提示；更多设置只提供参考图入口。
- 本地规则无法判断时显示简短澄清，必要时才请求配置好的文本推理模型；参考图仍只在模型规划时发送。
- 增加角落对齐（左上、右上、左下、右下）以及“放大/缩小 N%”的本地规划解析。
- 统一 Enter 发送、Shift+Enter 换行，并保留计划预览、确认执行、编辑预览、采用、取消和撤销链路。
- 增加模式切换、智能操作控制和高级区域的紧凑样式，保持画布底部与右侧停靠布局可用。
- 自动路由执行时仅在模式确实变化时写入模式状态，避免重复生成撤销快照；取消生成不会留下空的文档历史记录。

## 改动文件

- `src/creation/AIComposer.tsx`
- `src/ai/planning/intentRouter.ts`
- `src/ai/planning/planner.ts`
- `src/document/alignment.ts`
- `src/creation/composerScope.css`
- `src/creation/AIComposerModes.test.tsx`
- Composer 相关回归测试中的模式文案和键盘行为断言

## 验证

- `npx vitest run src/ai/planning src/ai/tools/editorTools.test.ts src/ai/execution/preview.test.ts src/document/alignment.test.ts --testTimeout=20000 --reporter=dot`：7 个测试文件、73 项通过。
- Composer、意图路由和相关回归测试：17 个测试文件、118 项通过。
- `npx vitest run src/creation --testTimeout=20000 --reporter=dot`：33 个测试文件、156 项通过。
- `npm run build`：通过。
- `git diff --check`：通过。
- `vibeplan check`：通过。

## 限制

- 本次没有调用真实付费生图或模型推理服务，联网、供应商计费和实际模型能力仍以用户配置的服务来源为准。
