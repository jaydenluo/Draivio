# 超大图任务执行记录

## 授权和范围

用户已授权开始全部实现：总任务 b1ba8ecd-e929-4442-a6cb-70e1a11ab33d 及 LI01–LI19。按创建清单既定验收范围执行，不重复请求开始授权，不自动提交、推送、发布或付费调用。

技术依据为 `2026-11-18-large-image-loading.md`；任务 ID 和依赖为 `.vibe/task-creation-large-images-2026-11-18.json.receipt.json`。后续每项实现由独立 worker 执行，主控验证真实结果并维护云端计划、版本、进度和报告。共享工作区包含大量既有未提交修改，全部保留。

Git 基线：8455b704e305be877d363234162a4b3754dd262f。

## 执行次序

1. 恢复正确云端身份，读取最新 task:context/task:show 和验收项 ID。
2. 上传总任务执行计划；每个子项上传细化计划后按合法状态转换开始。
3. LI01：样图 manifest、打开流程基线及完整工具/source 消费清单。
4. LI02：真实 libvips 技术验证、工作进程/协议/图块契约和平台限制。
5. 按 LI03–LI17 推荐顺序实施资源、导入、存储、图块、场景、事务、工具与导出。弱顺序不伪造成云端硬依赖。
6. LI18 使用真实组件开展全链路检查；LI19 验证干净机器分发。未具备 Windows 实测环境时据实记录阻塞，不以交叉编译替代运行证据。

## 当前预检结果

- 项目绑定为 `https://vibeplan.szxinjin.cn/api`，但 CLI 当前钥匙串登录会话指向 `http://localhost:4000`；`task:context` 报 `Login server differs from the initialized project server.`，无法安全读取/写入本项目任务。
- 未检测到 Vibe Plan 环境变量覆盖；从 CLI 实现确认登录会话存于钥匙串，与 `.vibe/project.yaml` 独立。不改绑定、不改凭据、不把已有会话强行指定到另一个 origin。
- 已发起正式云端设备登录，等待用户批准；设备码不持久化到本文件。
- 正式云站点连通性 HEAD 返回 HTTP 200。服务可达不代表 CLI 身份已恢复。
- 已委派只读 worker 预检 LI01/LI02。worker 未写文件或云任务。
- 本机 libvips/vips CLI/pkg-config vips 尚未安装；Homebrew、sips、Pillow、Numpy 及已有 Node Canvas/Worker 测试设施可用。后续 libvips 安装/构建和分发需真实验证。
- 既有 `benchmark-raster.mjs` 只测已解码的 2048² compositor，不代表文件首屏或 WebView/GPU 打开性能。
- 导入仍有 Data URL 验证、ArrayBuffer 重读、ICC Base64 和 Image 尺寸读取。像素工具多处整幅 SVG 栅格化；文档、工具、导出分别有限制，不可简单删除常量。

## LI01 细化准备（尚未开始实现）

- 建立 `scripts/large-images/` 样图生成/探测模块，记录格式、实际尺寸/位深/方向/ICC、字节和 SHA-256；重型样图单进程、受预算生成。
- 新建 `scripts/benchmark-large-images.mjs`，分离 inspect/decode/preview/project/edit/export；只有真实测量的阶段才填写耗时，未建立 WebView 绘制观测时首屏记 not_run。
- 从工具注册表枚举并扫描生产 source 消费点，逐一归属 LI04–LI17。宽匹配候选文件数量不等于已完成审计。
- 小型参考图用于逐像素对照，大样图用于 IO/内存/交互；冷缓存分应用缓存和 OS 缓存。
- 将环境、命令、全部样本、失败、未执行原因保存在 `docs/verification/large-images/`，不上传用户原图。

## 检查和证据

当前仅执行只读状态/代码/依赖探测；未修改应用代码，未执行功能或性能测试，未启动或完成任何云端实现任务。身份恢复后继续最新上下文核对与计划上传，不用本地镜像代替当前任务版本。

适用检查：各项针对性 Vitest/Node/Rust 测试、`npm test -- --run`、`npm run build`、涉及桌面时 `npm run build:desktop`、涉及 Rust 时 `cargo test --manifest-path src-tauri/Cargo.toml`、`vibeplan check`，加真实 WebView/大图/平台证据。未执行或失败不可报告通过。

## 正式执行恢复

用户已完成正式云端登录；旧设备轮询过期，但最新 task:context/task:show 已能访问原项目。总任务v2/backlog、LI01 v1/backlog，均无待修复周期。原身份阻塞已解除，开始当前授权执行。

## 执行检查点：身份恢复后

此检查点取代上文“尚未启动”的历史状态。总任务已上传本执行计划并进入 in_progress（进度更新返回 v7）；LI01 已上传细化计划、合法 ready/start 后进入 in_progress（进度更新返回 v5）。LI02 细化计划已上传，v2/backlog，尚未派发实现。

LI01 独立 worker 已新增样图生成、探测与基准统计代码，当前进行真实语料生成及工具消费者清单。初步测试为 worker 自报，协调方尚未完成独立复核，因此不作为最终通过证据。首屏/适窗质量/编辑就绪没有真实 WebView 观察时明确 not_run。

已启动开发机 Homebrew libvips 安装（日志 `/tmp/draivio-vips-install.log`），仍在下载依赖；此动作不等于完成生产分发。协调方正在运行 `npm run build` 与 `vibeplan check`，结果待返回。保留所有既有工作区改动，未提交 Git。

协调方检查结果：`npm run build` 退出0（有现有打包分块警告），`vibeplan check` 退出0且身份为正式云端、无待上传事件；Node baseline测试3项通过；`python3 -m unittest discover -s scripts/large-images -p '*_test.py' -v` 真实执行1项通过。直接运行 fixtures_test.py 的旧命令没有测试入口，不计测试通过。

LI01 已生成16个真实样本，含600MP PNG与约200MB TIFF；初始报告208行、0失败、127未执行（大图Pillow解码受32MP预算限制，应用WebView阶段无观测）。初步矩阵45工具、128候选，但协调方发现词法扫描遗漏RasterSurface/PixelBuffer等关键消费者，已要求补全；不以候选数量宣称完整。

LI02 已按合法 ready/start 进入 in_progress v4，尚等待LI01串行实现收敛后派发。LI03 已读取最新上下文并上传细化计划（v2/backlog），未开始实现。

## 引擎验证检查点

LI01 已提交 blocked 部分报告，返回 v6/blocked；保存真实交付和缺失的应用测量/矩阵证据。独立只读review指出contentFill、precisionCodec、processingWorker等alias路径漏项以及每工具预算不足，修复尝试2/3执行中。协调方另行重跑真实基准144条、0失败、117 not_run，不将未执行阶段视为通过。

开发机Homebrew libvips首次安装下载连接重置、进程挂起；已终止本次下载进程并有限重试，最终实际验证 `vips --version` 为vips-8.18.7、`pkg-config --modversion vips` 为8.18.7，安装命令退出0。这不是生产分发证明。

LI02独立worker交付隔离C FFI测试程序及Node离线supervisor，未接入应用。协调方真实执行6项测试全部通过，含600MP PNG运行中取消/超时及清理。150条样例结果中，Apple M5/32GiB、OS缓存未控制、单次600MP PNG缩略图约1.10秒/原生进程RSS约239MB；512图块无损金字塔约13.34秒/RSS约191MB。只作原生验证观测，不宣称WebView首屏性能或稳定P95。独立review正在检查协议/精度边界。

LI04已读取当前上下文并上传细化计划，尚未开始；后续生产Rust supervisor必须补元数据预算/页数、严格数值解析、源变化与原子资源身份，不能直接把离线spike作为生产服务。

## 原生生产服务接入开始

用户再次要求重试libvips安装；已用实际命令重新确认Homebrew vips8.18.7_1、CLI/开发库8.18.7和动态链接路径，无需重复安装。LI01第三次修复独立review通过：缺文件/权限等IO错误不再当坏图正确拒绝，工具映射已修正；协调方独立Node6项/Python4项通过，174候选。仍提交blocked部分报告，保留WebView/完整corpus/首版尺寸校准缺口。

LI02最终严格截断PNG预览回归先失败后修复；独立review和协调方真实复测通过build、Node8项、71项像素/尺寸与源SHA、float32精度拒绝边界。最终153条含24个实际金字塔cache；最新单次600MP预览927ms，512cache约13.4秒/180MiB原生RSS。旧观测数据已被最终重跑替换，原始最终表位于engine-spike-results.json；没有稳定P95或UI显示结论。独立review通过partial/blocked证据，报告保留Homebrew依赖和实际WebView/平台/编码sink缺失。

LI03已合法ready/start到v4，生产服务独立worker开始实现。读取冻结v1契约，新增Tauri资源服务、独立native helper及typed前端client，维护令牌/版本/取消/源变更/有界元数据/协议边界。LI04和LI05详细计划已上传，尚未派发实现。除LI01/LI02离线代码外，目前不宣称产品已完成大图支持。

LI03当前独立验证native worker4项与Rust生产模块隔离harness8项通过；Tauri注册及TS client已新增，主crate/前端最终验证待完成。只读review发现并交给worker修复：源签名仅mtime/len可绕过、导入probe未纳入并发限制、终态jobs不释放额度、真实协议读取/中途崩溃测试不足。scratch仅per-file限制不等于总配额，release helper还需真正资源打包。TS dispose传输失败后的重试能力亦要求修复。所有这些是当前实现中的修复项，不宣称已解决。

协调方全量前端基线真实退出1：357文件中299通过/55失败/3跳过，1861测试中1744通过/111失败/6跳过，207.15秒。独立只读抽查将geometry默认选区、modelApi mock、poster旧入口三类定位到此前工作区变更；未解释全部111失败，也未改无关功能。详见docs/verification/large-images/integration-baseline.md。新增检查单独记录，最终集成仍需重新评估。

LI06/07/08上下文与细化计划已读取/上传，均未开始；LI09–LI17最新上下文已读取供后续串行实施使用。

LI03生命周期修复经独立review确认：Unix ctime/句柄metadata、全局native admission、终态清理、import generation/取消和TS幂等dispose均已落实。协调方实际独立host14、native6、TS8通过；新增预览width/height与coordinateSpace后native6/TS8再次通过。desktop构建及vibeplan check通过。主cargo最终检查先遇既有cloud_account本地HTTP测试flaky、继而新增测试marker只等1秒小于capabilities合法5秒启动造成同步失败；worker正在有界条件等待根因修复，未伪称主cargo通过。

后续推荐次序调整为LI05持久资源→LI04导入界面，再LI06/07保存恢复；云端均无硬依赖，LI04及LI05已合法ready/start v4但尚未派实现。调整目的是避免临时preview URL进入持久项目/undo；不改变任务范围/验收。

## 2026-11-19 继续执行检查点

以上“尚未派实现”被本检查点替代：LI05正在实现/独立审查。资源库采用256KiB固定缓冲、SHA256、SQLite FULL/WAL与原子文件发布；真实超过200MB TIFF流式复制/校验测试通过。前端稳定rasterRef与运行时预览URL分离，新增原件重开和document/undo/redo原子root更新，现有v3明确拒绝持久资源引用，避免保存后丢图。独立审查发现claimImport可能覆盖已有文档根，正在交回worker修复；本项未完成。

LI03已按blocked提交部分报告，保留硬RSS/总scratch预算、真实WebView、独立分发等缺口。LI05新增测试单独通过，不替代全量结果：worker最后串行cargo57项56通过、1项既有cloud_account返回502而预期402失败，之前另一轮55项通过。33项相关前端测试、桌面构建通过；documentWorkspace扩展回归2项既有初始图层数量期望失败。协调方仍需独立复测与只读审查。

最新云端核实：大图19子项中LI01–03 blocked，LI04/05 in_progress，其余14项backlog；没有大图子项完成。用户继续授权全部实施，无需再次确认开工。LI05收敛后继续LI04，再LI06/07；不以安装库或离线spike冒充产品秒开及完整编辑支持。

LI05两阶段独立审查现均通过，修复共五项实际问题（导入root覆盖、重复commit未加owner、CMYK绕过、外部样图强依赖、reopen-original稳定身份根泄漏）。协调方独立34项TS、26项host/1ignored、新增稳定根回归1项均通过；npm run build实际退出1（无关ComposerLayout.test.tsx:22 exact类型错误），完整cargo仍有cloud_account既有失败。已向云端提交blocked部分报告，真实WebView/完整保存恢复/平台/RSS缺口继续保留，未标完成。LI04独立worker已开始串行接入；LI15–19细化计划已上传，但LI18/19硬依赖未解除，不绕过启动。

LI04已实现单次浏览器读取、native picker/preview/original生产入口、小图完整原件兼容编辑、取消/迟到结果/confirmed cleanup及图片拖放。独立规格审查修复动态预览撑高窗口使标题越界，预留固定预览/状态槽并验证Portal/拖动/控件/边界；两阶段复审通过。协调方最终6文件31测试、desktop build、vibecheck退出0；普通build在外部测试类型修复后重新退出0。真实WebView/原生像素/200MB首帧未测，已blocked部分报告（v10），不标已完成。LI06已合法ready/start到v4，独立worker开始流式v4项目容器及UI联通，后续LI07恢复仍待实施。

LI06现已接入实际打开/保存/桌面拖放：16字节magic、受预算ZIP64 Stored资源、原生SHA/CRC验证、原子写入、原件metadata重新探测、16MiB以内旧资源迁移和浏览器明确拒绝。资源图层暂时独立只读预览，避免尚未适配的工具/AI/导出使用显示预览；这不是最终编辑交付。worker真实生成284,096,876字节容器（200,080,134字节原件+83,886,080字节差分及其他资源），往返和写入中途取消保留旧文件测试退出0；协调方独立复测正在运行。UI独立检查13通过/1既有恢复失败，exit1。当前LI06 v8/40%，尚未冻结和两阶段终评，LI07–19仍待后续串行实施。

以上LI06进行中记录由此替代：协调大文件1通过、真实alpha/ICC/Pillow1通过，native默认8通过2ignored、fullcargo67通过3ignored，build/desktop/vibecheck均exit0。独立规格修复ICC typed bytes与异步槽位race；独立质量修复dispose失败清理闭包丢失，模块pending确认dispose后才清root，跨unmount/下一open重试。两阶段scoped复审通过；协调最终cleanup及实际UI等4文件36通过，最终build0。已提交blocked部分报告（v12），未标完成：opaque diff UI无codec明确拒绝，rasterRef只读待LI10/11–17；GUI/Windows/>4GiB/断电/RSS未测。证据报告docs/superpowers/reports/2026-11-19-large-image-LI06-container-evidence.md。

LI07已合法ready/start，计划v6，独立worker串行实现桌面恢复日志、dirty和AI内容身份。将处理既有RecoveryLifecycle真实失败、避免localStorage像素和全图扫描，维护独立恢复roots并兼容LI06新租约/清理/slot保护。LI08–19仍待实施，LI18/19硬依赖不变。
