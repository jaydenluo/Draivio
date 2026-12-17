# 聊天图片工具与参数继承

已授权按前轮建议实现：复用生成/参考图/蒙版工具；本次明确文字覆盖 > 聊天框设置 > 服务默认。不修改界面长期配置，发送时固定快照；不支持的明确参数不能静默忽略；局部修图保持画布尺寸。保留手动模式。
基线8455b70，工作区含旧改动，仅增量修改，不提交推送，无指定云任务ID。

- [x] 定义可验证的语义参数覆盖与合并器，测试先失败。
- [x] 意图请求携带无密钥的图片默认值与可选模型；确认面板显示最终参数；参数/图片服务配置变化使旧理解失效。
- [x] 图片工具执行接收独立参数快照，复用现有批次/取消/保存；记录请求与实际参数的区别。
- [x] 测试、构建、独立审查、更新实施证据。

约束：数量1–8；模型只能选择已有启用来源中的配置项，不猜测；比例未指定像素时选用应用现有预设并显示。无法满足则报错，不切换模型或偷改尺寸。完整实际输出尺寸依原图解析。


## 执行结果（2026-11-20）

状态：实现与本地验证完成，待用户体验验收。无绑定云任务；未提交、推送或创建 PR。

- 自动理解提供图片默认值和已配置模型列表；语义返回经过严格字段、数值、尺寸校验，确认后映射到现有生成/参考图/蒙版工具。
- 单次覆盖不写回聊天框。数量、模型、尺寸、质量、强度固定在任务闭包，排队和重试沿用提交参数。接口凭据按现有机制读取，不写入结果记录。图片能力变更阻止旧任务继续提交。
- 明确参数不支持时阻止请求；自动尺寸与明确比例冲突时提示；局部修改保持原画布。上传图的生图预检走参考图路线。
- 结果附加白名单参数元数据：聊天框快照、本次解析参数、明确覆盖、实际发送标量。浏览器 IndexedDB 与桌面作品库均保存这些字段；原请求、密钥与上下文不进入作品库元数据。桌面旧记录保持可读。
- 图片详情区分请求与原图实际尺寸；未发送尺寸标记由服务决定；旧记录显示请求参数未记录。
- 独立代码审查指出自动尺寸/明确比例冲突，以及强度取整丢失精度，均已修复并补回归。确认时重新核对服务配置，旧理解不会执行。

涉及文件：src/creation/chatImageParameters.ts、chatImageParameters.test.ts、generationMetadata.ts、AutoIntentTrial.tsx、AutoIntentTrial.test.tsx、AIComposer.tsx、ImageGeneration.tsx、ImageGeneration.test.tsx、resultArchive.ts、resultArchive.test.ts、ResultStage.tsx；src/ai/planning/semanticIntent.ts、semanticIntent.test.ts；src/state/editor.tsx；src-tauri/src/result_library.rs。

验证：
- `npx vitest run src/creation/AutoIntentTrial.test.tsx src/ai/planning/semanticIntent.test.ts src/creation/chatImageParameters.test.ts src/creation/ImageGeneration.test.tsx src/creation/resultArchive.test.ts src/creation/ResultDelivery.test.tsx src/creation/AIComposerModes.test.tsx src/creation/AIComposer.remote.test.tsx src/creation/AIComposer.preview.test.tsx`：9文件、106测试通过，退出0。覆盖工具请求体、参数继承、单次覆盖、排队/重试快照、配置失效、详情展示与作品库存储。一次回归有已有像素预览测试5秒超时，完整同命令重跑通过。
- `cargo test --lib result_library -- --nocapture`（src-tauri）：12测试通过，退出0，包括新元数据保存、旧格式兼容与未知字段拒绝。
- `npm run build:desktop`：通过，退出0；存在已有分包体积和混合静态/动态导入提示。
- `npx tsc -b`：通过，退出0。
- `vibeplan check`：通过，退出0。
- `git diff --check`：通过。

限制与剩余验收：本轮网络均为模拟接口，未调用真实付费服务；真实模型对自然语言参数的识别效果仍待体验，保留理解确认和原三个手动模式。历史图片不会补造缺失参数；提供方若未遵守请求尺寸，仍以原图尺寸为准展示。

## 修图故障修复（2026-11-20，本地验证完成，待体验验收）

用户报告12:05手动修图“太阳换月亮”，gpt-image-2.5-flare，两次任务均显示泛化的“请求结果未知”。已只读查看运行页面：画布500×625、当前选区、Auto尺寸；控制台无可用历史错误。不重发已有未知付费请求。

已证实代码问题：参数协商抛普通Error、结果合成抛普通Error时均被ImageBatch归类unknown且丢失原因；局部修图把任意像素裁片交给固定输出尺寸模型，但回填只接受裁片/原画布精确尺寸。预期无法处理1024输出到500×625的修图。实际历史失败阶段尚无原始诊断，不能断言已知远端是否受理。

修复步骤：先补真实PNG/模型预设回归；将固定端点尺寸与原画布尺寸通过显式等比适配和坐标映射衔接，保留选区外原像素；区分未发送的参数错误、返回后本地处理失败和网络未知，保存已返回的原图以免丢失；相关测试/构建/检查后更新证据。


修复结果：
- 新增endpointMapping：将原裁片等比置入模型支持的端点画框，透明蒙版/白色蒙版都保护补白区域；返回后按记录的frame反向映射，再用原画布蒙版严格合成，选区外像素保持不变，保留原图与替换图用于采用/撤销。
- API尺寸与最终500×625画布尺寸分离。Auto端点选取既有能力内的规格；配置不发送尺寸时不再校验聊天框未发送的历史尺寸。模型不遵守端点比例时拒绝错误回填。
- 明确的本地参数失败保留实际原因并标明未发送；已返回但合成失败归为已知处理失败，保存完整原图为独立候选（不会当成已完成的局部修改覆盖画布）。网络/超时继续保持未知，不自动重试。
- 远端URL已解码的结果在映射前物化成PNG，映射失败也保留；结果恢复说明在浏览器与桌面作品库保存并在图片详情显示。
- 独立审查提出未发送尺寸被误校验、URL恢复原图被遗漏两个问题，均新增失败回归、修复并由审查确认解决。

变更文件：src/ai/maskedEdit/endpointMapping.ts、endpointMapping.test.ts、workflow.ts、workflow.test.ts、provider.test.tsx；src/creation/ImageGeneration.tsx、ImageGeneration.test.tsx、imageBatch.ts、imageBatch.test.ts、chatImageParameters.ts、ResultStage.tsx、resultArchive.ts、resultArchive.test.ts；src-tauri/src/result_library.rs；本计划。

验证证据（全部退出0）：
- `npx vitest run src/creation/imageBatch.test.ts src/ai/maskedEdit/endpointMapping.test.ts src/ai/maskedEdit/workflow.test.ts src/ai/maskedEdit/provider.test.tsx src/creation/ImageGeneration.test.tsx src/creation/chatImageParameters.test.ts src/creation/resultArchive.test.ts src/creation/AutoIntentTrial.test.tsx src/creation/ResultDelivery.test.tsx src/ai/compositing/maskedResult.test.ts src/creation/imageEdits.test.ts`：11文件124测试通过；含真实PNG、真实SVG渲染/像素合成与模拟供应商响应。
- `cargo test --lib result_library -- --nocapture`（src-tauri）：12通过，包含恢复说明保存与旧记录兼容。
- `npm run build:desktop`：通过（含TypeScript），现有分包体积/静态动态混合导入提示。
- `vibeplan check`：通过。
- `git diff --check`：通过。

剩余验证：历史2次任务没有保存原始异常/返回图，无法证明当时确切失败阶段或追回未保存内容；不自动重发未知付费任务。本轮未真实调用付费接口，仍需用户用新任务体验实际供应商契约与修图内容质量。没有提交、推送或修改云任务状态。
