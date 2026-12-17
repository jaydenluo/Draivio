# AI 执行按钮停止任务

状态：实现与验证完成，待用户验收。无指定云任务 ID，未修改云任务状态；未提交推送。

用户要求：执行中显示停止图标，点击取消当前任务。

变更：AIComposer 的执行按钮在生成、准备、报价、模型规划、智能执行时显示方形停止图标，保持可点击，aria-label 为“停止当前任务”；停止后恢复发送箭头。悬浮、侧栏、最小化使用同一个控件。复用既有生成取消与智能操作 AbortController。取消准备阶段立即释放执行状态，通过 epoch 隔离迟到上下文与报价；重试准备阶段也加入 epoch 校验，防止停止后继续付费提交。

文件：src/creation/AIComposer.tsx、ImageGeneration.tsx、composerScope.css；测试 ImageGeneration.test.tsx、AIComposer.remote.test.tsx、AIComposer.preview.test.tsx。

验证：新增三项测试先失败于缺少停止按钮，然后实现通过；另增云报价取消验证。生成与模型规划/智能执行测试验证取消不接受迟到结果、不写入画布。旧重复点击测试改用 Enter 验证阻止重复提交，原按钮现在按需求承担取消语义。

`npx vitest run src/creation/ImageGeneration.test.tsx src/creation/AIComposer.remote.test.tsx src/creation/AIComposer.editPlan.test.tsx src/creation/ComposerLayout.test.tsx src/creation/AIComposerModes.test.tsx`：42 项通过，exit 0。

`npx vitest run src/creation/AIComposer.preview.test.tsx --testTimeout=15000`：9 项通过，exit 0。并发构建时该文件像素测试曾超出默认 5 秒，独立运行增加超时后通过。

`npm run build:desktop`：通过，包含 TypeScript 检查和桌面前端构建，保留既有分包警告。`git diff --check`、`vibeplan check` 通过。未调用真实收费模型进行本轮验证。

限制：停止会取消本地等待和结果写入；已提交到供应商的请求仍可能计费，保留原有任务提示，不承诺撤销供应商计费。未运行全项目测试或原生安装包构建。
