# LI07 恢复日志与内容版本执行计划

任务b5354dc0-f0a7-43b4-a2e9-b537da44f855，基线8455b704e305be877d363234162a4b3754dd262f。整批授权有效，保留既有改动，不提交/推送。

目标：大图dirty/AI内容身份只依赖内容版本和资源revision，恢复将小型manifest与持久资源日志存磁盘，不在localStorage保存大图。不是只新增未接入工作区的存储类。

步骤：先为缓存ready不dirty、原始像素提交使AI过期、崩溃重启真实恢复、明确丢弃引用保护建立失败测试。审计documentSignature、contentRevision和projectFingerprint的调用，保持作品修改与视口/预览/cache runtime状态分离；内容版本覆盖像素、层参数、蒙版、文本、ICC等所有实际影响作品的字段，不仅替换为随便递增计数。小图旧项目可迁移，dirty不能在未真实保存成功时归零。保存时捕获版本，保存中新的修改保持dirty。

原生恢复根目录使用原子manifest/checkpoint+顺序事务日志，提交资源/差分持久化后再发布恢复版本；中断事务不暴露。多文档各有root和资源引用，恢复索引小型标识可放localStorage，内容与像素不可放。启动清理无owner未提交临时项，验证恢复资源SHA/版本和必要字段；损坏提供明确保留/重试状态，不静默删除。

恢复窗口关闭仅收起，保留磁盘副本；明确丢弃只移除该恢复root，再由LI05引用GC判断资源是否可删，不能删除仍被项目、undo、redo、其他文档或事务引用的资源。新窗口复用Portal/FloatingSurface规范，不添加重复拖动逻辑。Web浏览器保留受限旧恢复路径，超能力明确提示，不把desktop磁盘能力伪装成通用。

相关文件：src/document/documentWorkspace.ts、DocumentWorkspaceProvider.tsx、workspaceRecovery.ts、recoveryStore.ts、RecoveryNotice.tsx；src/ai/context/editorContext.ts、src/state/editor.tsx；src-tauri/src/workspace_recovery.rs及LI05资源引用API。

验收：774e7462-6ebc-4ead-9a6f-b16c387dd141→不扫描像素/Base64的dirty与缓存升级；fdb4a508-3fbe-4dd2-82df-8a418b84aa28→重启恢复完整已提交编辑且localStorage无像素；93f8ec73-2b7f-41c2-b96f-fe7621e1f74b→关闭/明确丢弃引用语义；b4b8fd4d-33f5-4e6d-a930-6d044d44a023→真实修改使AI过期且cache事件不误杀。

检查：新Rust真实磁盘日志/故障测试，existing RecoveryLifecycle/RecoveryNotice/documentHistory/editorContext/project测试，npm run build/build:desktop、cargo test、vibeplan check；完整集成测试单独记录。真实崩溃恢复和大图资源留存尚未跑则not_run。推荐LI05/06后串行worker，不绕硬依赖。最多三次实现/修复，保留当前全量测试既有失败证据，不顺带改不相关UI。

## LI06 期间预检与后续接入信息

当前 documentSignature 调用 projectFingerprint→serializableDocument→clone/JSON，AI contentRevision 也序列化完整 layers/source 并逐字符扫描；需要分别保留项目保存身份与 AI 内容身份，不能直接共用忽略所有 UI 字段的随意计数。审计必须覆盖 ICC、像素精度、蒙版、智能对象及自有 AI 回执过滤，不让缓存 ready 触发修改。

实施前已有 RecoveryLifecycle.test.tsx 失败：明确丢弃恢复记录后，startup/view 更新会重建 localStorage 工作区记录。LI06 协调复测仍失败，应在本项修复并保留其真实 RED 证据（/tmp/draivio-li06-ui-before.log、/tmp/draivio-li06-coordinator-ui-checkpoint.log）。当前 startupSignatures/ownsRecovery 是原有脏基线，不是 LI06 改动。

LI06 增加受控 v4 容器及 native project owner，DocumentWorkspaceProvider 已管理打开资源 owner、每文档预览 lease 与 close/unmount 释放。恢复不得直接将 runtime URL 或这些临时 owner 写入日志，应重建独立 recovery root 并在恢复时取得新 lease。现有 encodeWorkspace 仍调用旧 encodeProject，持久 rasterRef 会明确拒绝，不能将此当作桌面恢复已实现。opaque workingDiffs 在 UI 暂明确拒绝，等 LI11 差分 codec 完成后再接恢复。

## 实施开始与基线

已合法 ready/start/plan 至 v6，独立 worker 串行实施；云端分析进度 v7/5%。协调方基线命令 `npx vitest run src/document/documentWorkspace.test.ts src/document/RecoveryLifecycle.test.tsx src/document/RecoveryNotice.test.tsx src/document/recoveryStore.test.ts src/ai/context/editorContext.test.ts`：5 文件 18 通过/3 失败，exit1，日志 `/tmp/draivio-li07-coordinator-baseline.log`。失败包括本项应修的 discard 恢复问题，以及此前 LI05 已记录的 documentWorkspace 两项默认层数 expected4/got3；不顺带修改后者。实现选择复用已校验资源库，通过 native manifest journal + 独立 recovery roots 持久化，不重复打包巨幅 ZIP，不将字节放 localStorage。具体身份/日志/恢复行为须先 RED 再实现、再独立审查。
