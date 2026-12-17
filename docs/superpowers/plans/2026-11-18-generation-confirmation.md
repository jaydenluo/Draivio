> 需求更新：用户要求取消生成确认，点击即生成。下方“原设计”仅保留历史，现以本文末尾的直接生成方案为准。

# 图片生成确认弹窗

状态：ready_for_review（待用户验收）。用户授权将浏览器 JS confirm 改成应用内弹窗，并增加持久化“下次不再提示”。无本轮 Vibe task ID，本地维护；不提交或推送。

设计：保留生成计划来源、模型、图片/请求数量、并发、费用与上传说明。使用 FloatingSurface + body Portal，标题左、关闭按钮右，支持拖动及屏幕边界。勾选后点击继续才保存全局本地偏好；取消、关闭、Escape 不保存。普通生成与手动重试复用此窗口。未知结果重试现有二次入口确认保留。

- [x] 用测试覆盖取消不发送、确认仅发送一次、不再提示持久化、取消不保存、标题拖动和正文不拖动。
- [x] 实现复用窗口和异步确认；阻止等待期间重复提交，切文档/取消/卸载时结束待确认请求，确认后再次检查上下文。
- [x] 适配现有生成和蒙版回归测试，运行相关测试、构建、Vibe 检查与浏览器验证。
- [x] 记录变更文件、实际验证结果与剩余问题，交用户验收。

风险：异步弹窗期间编辑文档不能提交过期上下文；不可因反复点击产生多个请求；偏好保存失败不能阻断当前生成；不改变真实计费、报价及取消隔离行为。


## 交付记录

- 新增 GenerationConfirmation.tsx / generationConfirmation.css：FloatingSurface、body Portal、焦点管理、标题拖动、右上角关闭、Escape 取消，Checkbox 记忆偏好。
- ImageGeneration.tsx 的初始生成和重试改为等待异步应用内确认；等待时禁止重复提交，取消/切换文档/卸载中止待确认，确认后再次校验文档上下文。
- 仅在勾选并确认生成时将偏好保存在本机 localStorage；取消、关闭、Escape 不保存。重启后仍记住选择。
- 新增 GenerationConfirmation.test.tsx，适配 ImageGeneration.test.tsx、ai/maskedEdit/provider.test.tsx、OutputFormat.test.tsx、creation/Inspector.test.tsx。既有测试适配当前默认双图层、异步错误提示与已移除的范围标签，不变更对应业务。
- 红测：空实现时5项中4项失败（缺少弹窗），实现后通过。
- 最终7个相关测试文件42项全部通过，退出0；npm run build、vibeplan check、git diff --check 均退出0。
- 浏览器：真实打开 tokenfls 来源确认窗口，Portal 位于 body；标题拖动 translate 为40px 20px；勾选后取消再打开仍未选中；右上角关闭正常。未点击真实付费生成；生成发送、持久化及重试使用测试中的模拟服务验证。
- 截图：docs/verification/2026-11-18-generation-confirmation.png。
- 未执行原生macOS/Windows打包；保留既有构建警告，无新增未解决问题。当前Vibe Plan未登录、无本轮任务ID，仅维护本地证据；不提交或推送。

## 最新方案：点击直接生成

状态：ready_for_review（待用户验收）。删除上一轮新增的确认窗口、复选框和偏好逻辑。初次生成、手动失败补齐直接执行；云端仍需自动报价，报价失败不发送生成；既有未知结果重试入口的二次按钮保持原流程。保留准备期间防重入、过期上下文检查和取消隔离。

计划：先修改直接生成回归测试并验证红测；移除确认窗口接入和无用文件，适配蒙版与界面测试；运行相关测试/构建/Vibe检查，记录结果。使用模拟服务验证，不点击用户真实付费生成。


### 直接生成交付结果

- 删除 GenerationConfirmation.tsx、generationConfirmation.css、GenerationConfirmation.test.tsx；ImageGeneration.tsx 移除异步确认接入和偏好读取，重试准备函数改名 prepareRetry。
- 点击生成直接进入预览准备/请求执行；云端自动报价后直接生成，手动失败补齐自动重新报价后执行。保留准备阶段防重复点击、上下文校验、切文档及取消隔离。
- 更新 ImageGeneration.test.tsx 验证无偏好记录时直接生成且无需原生确认、连续新任务、准备时重复点击只提交一次、云端重试报价与报价失败阻断。蒙版测试改为验证直接编辑与失败不写入，移除界面测试中的跳过确认偏好设置。
- 红测：新直接生成测试在旧代码下失败（等待确认，结果为0）；移除后相关6个测试文件37项全部通过，退出0。
- npm run build、vibeplan check、git diff --check 均退出0。未执行原生打包或真实付费生成，沿用既有构建警告；无新增未解决问题。
- 当前证据：docs/verification/2026-11-18-direct-generation-results.json。此前确认弹窗截图和证据仅为历史，不代表当前行为。
