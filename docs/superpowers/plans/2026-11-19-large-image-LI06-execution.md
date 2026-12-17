# LI06 v4 二进制项目执行计划

任务19a79239-d46c-46d8-bd27-80eb39dd2473，基线8455b704e305be877d363234162a4b3754dd262f。整批授权有效，原有改动保留，不提交/推送。

目标：桌面以原生流式二进制容器保存原件、ICC、编辑差分与小型manifest，重新打开不依赖外部原图；兼容v1–v3并升级另存。不是单独创建未接入UI的ZIP工具。

设计：v4以可辨认magic/schema manifest和ZIP64条目组织；metadata/document不包含资源字节或运行时URL。以SHA256映射必需原件/ICC/工作差分，仅允许host已登记asset/revision。可重建显示缓存可省略，未落盘编辑差分不能省略。持久root/lease与LI05契约一致，保存期间持有所有输入引用并核对文档内容版本；异步保存旧版本不能将新状态标记clean。

步骤：先写真实文件roundtrip、旧项目迁移、恶意条目/重复ID/CRC与SHA损坏/中断失败测试。原生保存使用受控目标token、固定缓冲流式复制与hash、同目录临时文件，完成ZIP central directory并flush/fsync后原子替换；失败保留旧项目。打开先限额读取manifest及目录，不把整个项目读成UTF8/String或全量ZIP byte array；检查条目数量/总解压字节/单条大小/压缩比、路径规范化、symlink/重复名、缺失与多余资源身份，再逐项流式导入私有资源库。大型必需资源不通过JS/base64/数值数组IPC。

前端projectContainer与ProjectFileControl/Storage真正联通v4打开保存；v3 encode/decode仍走兼容路径，旧文件原路径不静默覆写升级。浏览器若没有受预算二进制读写实现，明确返回unsupported，而不是下载v4假成功或丢资源。旧small source可受限转换成资源，不能对200MB原件重复Base64。新资源图层校验不使用旧source必填假设；v4可识别并明确区分未支持schema。

相关文件：src-tauri/src/project_container.rs/project_files.rs/lib.rs/Cargo；src/document/projectContainer.ts、projectStorage.ts、projectFormat.ts、projectValidation.ts、ProjectFileControl.tsx、documentWorkspace.ts必要接口；LI05资源持久化API。UI窗口沿用公共拖动Portal规范。

验收映射：6f6ab093-1210-438a-a851-c996a36cc9fd→约200MB原件及差分/超过256MiB容器真实流式roundtrip；d970f51c-7bb0-48fe-a702-ddac8c7d869c→v1–v3打开升级另存原件保留；e3bd3438-8df3-4ffd-92a5-1fb8ef381935→写盘失败/损坏/穿越/解压超额拒绝；827c1683-ad1e-42bb-bfd7-c463711bb06b→独立原件SHA、尺寸/ICC/alpha/图层参数/编辑结果对照。

检查：新增Rust真实文件容器测试、前端旧版与v4控制器回归、cargo test --manifest-path src-tauri/Cargo.toml、npm run build/build:desktop、vibeplan check，集成时npm test -- --run。大资源样例采用已生成fixture，记录真实命令/退出码与峰值口径；未执行WebView/平台检查如实not_run。推荐LI05后串行worker，无云端硬依赖；最多三次实现/修复，剩余缺口blocked报告，不放宽验收或删除旧预算。

## 2026-11-19 原生实现检查点

已合法ready/start到v4，独立worker串行实现。采用zip9.6.0 Stored、ZIP64条目与16字节DRAIVIO4 magic；manifest/central directory各8MiB预检、4096条目、单blob16GiB/总64GiB，目录先限额再交ZipArchive解析。SaveRequest只有metadata/document/references/workingDiffs，原件描述由已登记store派生，工作差分持read lease。Opened返回小型manifest和独立ownerId，不返回巨幅字节。

先建立真实RED2项（流式跨资源库往返/取消保留旧文件）再GREEN；新增遗漏diff曾真实RED，现与路径穿越、缺失/额外blob、SHA/CRC、symlink及目录预算测试共5项协调方独立通过（exit0，/tmp/draivio-li06-coordinator-native-security.log）。实际UI接口、metadata与原件一致性、大于256MiB真实容器、像素/ICC/alpha、中途取消测试仍实现中，不据此宣称任务完成。

协调方已记录保存/打开/恢复前端基线9通过/1失败：RecoveryLifecycle丢弃后startup/view重新创建localStorage副本，发生于本项修改前，LI07处理；不是容器新增失败也不免除回归。旧项目路径升级必须另存，浏览器无有界v4实现明确unsupported。

## 2026-11-19 UI 接入检查点

原生项目按钮、受控 token 打开与操作系统文件拖放已接入 v4；前端打开先建立独立预览 lease 和 document root，关闭释放该 owner，多个打开副本不共用运行时权限。旧资源迁移限制总共 16 MiB，巨幅原件仅通过持久引用。桌面旧项目升级另存必须新文件名，浏览器仅检查前 16 字节即明确拒绝 v4。保存捕获文档签名，异步完成不将后续编辑误标 clean。

资源图层在 LI10–17 编辑/导出适配前采用明确只读预览分支，不挂载 AppShell、AI 或导出工具；保留项目保存/另存与标签页。此为中间保护，不能视作“已有编辑功能适配完成”。native/前端文档尺寸仍为既有 16384 限制，后续统一尺寸策略，不宣称 600MP 文档可完整编辑。

协调方独立运行 projectContainer、projectStorage、ProjectFileControl、RecoveryLifecycle、RecoveryNotice 共 5 文件：13 通过、1 失败，退出码 1（/tmp/draivio-li06-coordinator-ui-checkpoint.log），失败与实施前同一恢复生命周期问题。startupSignatures/ownsRecovery 是 worker 收到任务前已有脏基线，未在 LI06 顺带修复。大于 256MiB、ICC/alpha、同内容不同角色、中途取消与打开卸载竞态仍在补充实际验证。云端进度 v7/40%，尚未冻结或终评。

## 独立验证与规格修复检查点

协调方真实重跑大文件往返与写入中途取消：1通过、exit0、104.84秒debug，284096876字节容器（200080134字节原件+83886080字节差分及其他）。另跑alpha/ICC/WebP真实worker及Pillow独立解码像素/ICC哈希1通过、exit0。冻结前端6文件32项通过；native容器8通过2显式ignored；完整cargo67通过3ignored、exit0；build/build:desktop/vibecheck均exit0。这些不是秒开/P95/RSS/真实WebView证据。已有恢复生命周期1失败仍保留。

独立规格审查发现两项实际回归，已交worker先RED再修：v4只恢复主ICC、未恢复proofSettings和CMYK ICC为Uint8Array，导致软打样subarray类型错误；打开等待native root期间第16个槽被新建文档占满，reducer拒绝open但临时owner仍标adopted，须预留容量或可靠回滚并验证deferred root场景。两项未复审通过前不进入质量终评。

显式保留：native opaque工作差分可存储往返但尚无UI编解码/渲染契约，打开此类容器明确unsupported并释放owner；资源图层项目仅只读预览。后续LI10/11–17完成渲染/事务适配后再解除保护，不能认为LI06已满足全部编辑结果验收。浏览器v4、Windows、>4GiB容器和真实断电未验证。

规格两项已修复，协调与独立复审3文件30通过：共享profile字节恢复、同步openingSlots预留及await后容量检查均确认。质量审查进一步独立复现dispose传输失败后，关闭/unmount先删除owner且吞异常，导致后续container/document roots无法重试清理。已交worker先RED再修：跨组件pending cleanup，确认dispose后才释放根，失败保留引用并在后续打开重试；不通过提前丢root使仍活动任务遭GC。
