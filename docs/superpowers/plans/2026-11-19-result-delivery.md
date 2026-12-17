# 生成图片的画布交付

用户已授权：按已讨论方案实现画布大图预览、候选切换、按操作采用、继续修改当前结果、简洁作品库及本地保存。基线 8455b704e305be877d363234162a4b3754dd262f，保留工作区其他修改，不提交、推送或部署。

设计：预览是主画布内的页面区域，不是弹窗；不写图层、尺寸或撤销历史。缩略图和任务记录共用一个预览入口。左右键切换同批候选，Esc 返回作品，预览独立缩放/平移。生成候选默认以实际图片尺寸打开新文档；蒙版/扩图沿用现有受上下文保护的可撤销采用；普通编辑固定生成时的目标；抠图新增层，超分打开新文档。继续修改直接设置 ComposerDraft 参考图和 upload 目标并聚焦空输入，不自动请求。历史结果无法对新作品使用旧的局部修改，只允许打开新文档或作为图片参考。

自动展示：只对当前活动文档、已结束的生成批次，在等待期间没有继续编辑/输入/切工具/切文档时打开一次；否则显示画布内“图片已就绪”入口。已加载历史结果不会自动弹出。右侧收到图片不再强制切换面板。

本地保存：浏览器 IndexedDB 存元数据与图片；桌面 app_data_dir 下作品库保存原文件与无凭据元数据。独立于采用与项目保存，重启可从作品库找回。不因保存失败丢弃已生成图片；显示失败及重试。提供保存原图、复制图片（按实际剪贴板支持提示）、桌面打开所在目录。网络链接不作为本地原图，保存必须有已下载图像数据。

任务：
- [x] 回归用例先失败：预览不改作品、同批切换/键盘、采用新文档原尺寸、编辑源目标与撤销、继续修改绑定图片、后台完成不抢焦点、存储失败、作品库重开。
- [x] 新增 ResultDeliveryProvider / ResultStage，接入 CanvasViewport、ComposerHistory、ResultsPanel；保持多文档隔离。
- [x] 本地作品库、保存/复制/定位功能和 Tauri 存储命令；简化右侧卡片并保留比较能力。
- [x] 跑相关 Vitest、前端构建、Rust 测试，浏览器用本地模拟结果检查，无收费生成。
- [x] 记录实际改动、通过项与剩余限制。

状态：实施与验证完成，等待用户体验验收；不代表任何云任务已验收。

## 实际实现与改动

- 新增 `src/creation/ResultDelivery.tsx`、`ResultStage.tsx`、`resultStage.css`，提供每文档隔离、同批候选预览、就绪入口、独立缩放平移、采用检查及继续修改。
- 新增 `resultArchive.ts`、`resultImage.ts`、`resultDocument.ts`，实现原图校验、实际尺寸新文档、独立本地库与导出/复制。
- 新增 `src-tauri/src/result_library.rs`，并注册于 `lib.rs`；原图及白名单元数据保存到应用数据目录，文件名使用 ID 哈希以兼容 Windows。
- 接入 `state/editor.tsx`、`DocumentWorkspaceProvider.tsx`、`ComposerDraft.tsx`、`CanvasViewport.tsx`、`ComposerHistory.tsx`、`ResultsPanel.tsx/.css`；右侧保留当前作品/本地作品库、收藏筛选和最多四图对比。
- 调整 `ImageGeneration.tsx` 保留已下载但上下文过期的候选，同时禁止过期结果覆盖原作品；`editorContext.ts` 修复同批采用判断，`projectFormat.ts` 修复重新打开后的上下文计算时序，`batchIO.ts` 支持原尺寸校验预算。
- `TopBar.tsx`、`useToolShortcuts.ts`、`CanvasViewport.tsx` 在预览中跳过底层编辑快捷键。
- 新增 ResultDelivery/resultArchive/resultImage 测试；同步 ResultsPanel、ImageGeneration、ComposerLayout、maskedEdit/provider、recoveryUI、RestorationPanel.contract、DocumentTabs 等受影响测试。增加 fake-indexeddb 开发依赖；README 补充使用说明。
- 以上仅列本轮相关路径；工作区既有其他修改均保留，未提交、推送或部署。

## 跨文档存储语义

本地作品库始终保留首次来源文档；「已采用」表示曾采用，只增不减，文档内采用/撤销仍保持原有语义。收藏只有实际用户变更才覆盖库记录，旧文档副本不能重置全局收藏。收藏保存失败时保留待提交意图，重试成功后清除。同 ID 不允许替换为不同原图。

## 独立审查及修复

只读审查发现并修复以下问题，均补回归并先确认失败：

1. 预览时上下键仍移动底层选区、Enter 可能提交变换：画布键盘监听在预览存在时跳过。
2. 多任务就绪入口将不同批次混在一起：入口只打开首个结果所属批次，其余仍保留待查看。
3. 不同文档副本覆盖作品库来源、收藏与采用状态：浏览器事务与 Rust 加锁保存合并全局元数据。
4. 收藏保存失败后重试丢失覆盖意图：保存待提交收藏意图，成功时按对象引用清理，避免旧队列清除新变更。

审查代理复查确认上述路径关闭，未发现同范围新增问题；其只读结论不替代实际测试。

## 浏览器验收证据

使用正式 localhost 页面及本地模拟图，未调用收费生图：

- 同批候选切换、大图预览、独立缩放平移、菜单未被画布裁剪。
- 继续修改携带实际图片，目标为 upload，清空并聚焦提示词，不自动发送请求。
- 刷新后能从本地作品库恢复；打开为新文档为真实 1080×720。
- 保存下载文件为 PNG、43631 字节，解析头部确认 1080×720。
- 截图：`docs/verification/2026-11-19-result-delivery.png`。
- 保存原图：`docs/verification/2026-11-19-result-original.png`。

## 验证与剩余限制

最终命令和结果汇总记录在 `docs/verification/2026-11-19-result-delivery-results.json`。15 个相关 Vitest 文件、108 项测试全部通过；TypeScript/Vite 构建退出码为 0；Rust 本地作品库 3 项测试通过。

- 没有调用真实收费生图；接口收图、局部编辑和旧结果保护由相关回归覆盖。
- 原生保存/目录窗口未在 macOS 与 Windows 逐平台实测；Rust 存储测试不等于原生 UI 验收。
- Web 作品库会随站点数据清理而删除；单张原图本地保存上限为 64MB。
- 前端构建原有大包与无效动态导入警告仍存在，不阻止构建。
