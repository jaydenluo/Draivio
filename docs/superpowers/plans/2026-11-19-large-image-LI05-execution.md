# LI05 持久原件资源库执行计划

任务96916ad0-7726-4289-83d5-34f6cf91ad38；基线8455b704e305be877d363234162a4b3754dd262f。整批授权继续有效，保留既有改动、不提交/推送。

目标：原件以流式复制与SHA256进入应用私有资源库，删除外部源文件后仍能恢复；区分持久原件、工作差分、可重建预览。

步骤：先写真实临时文件/中断导入/哈希/引用回收失败用例。复用LI03服务，不同importId持有独立临时目录；复制采用固定块缓冲、同步文件后原子发布manifest与内容寻址原件，校验源变更。不能在哈希完成前以文件名/mtime跨导入合并。启动仅清理无活跃owner的未提交临时项，不能删除已提交内容。

新增ImageAsset/RasterReference及资源resolver，原件dimensions/pixelFormat/orientation/profile身份与展示URL分离。前端仅持小型描述符，预览升级不改contentRevision/dirty/undo。旧source读取兼容，迁移不把显示缓存误当原始像素。文档、undo/redo、恢复、未保存事务使用显式引用/租约；磁盘cache LRU仅能逐出可重建显示缓存，无权删除仍引用的原件/工作差分。GC区分持久root与进程临时lease，崩溃恢复后重建root，不能仅用进程内计数删历史。

相关文件：src-tauri/src/image_assets.rs及resource store模块、src/assets/imageAssetTypes.ts/imageAssetClient.ts/imageAssetStore.ts、src/canvas/documentTypes.ts、src/state/editor.tsx必要资源引用边界；避免把本项扩成v4/恢复全链路实现，LI06/07使用稳定契约。

验收映射：057da87d-e733-45f2-942d-99ca28c3cd9e→删除外部源仍读取且SHA一致；826b805e-3620-4f4b-b570-8a784df574fe→URL/预览升级不改变作品版本；90dec004-4fc5-4f2a-b8cf-784eb6ca5fd5→LRU与undo/redo/恢复/未保存root保护；ee747e08-9390-489b-a58c-7d289b85b4bd→有界流式复制/中断/下次启动清理。

检查：Rust真实文件存储测试（中断/源变更/损坏/重新打开）、前端资源版本与lease测试、npm run build及build:desktop、cargo test --manifest-path src-tauri/Cargo.toml、vibeplan check；集成大图内存/恢复证据后补，未执行不得算通过。推荐LI03后串行独立worker实施，无云端硬依赖。工作目录/空间不满足时真实报错，不静默放大预算。

## 2026-11-19 执行与修复记录

首次实现已交付固定缓冲流式原件、独立display资源、持久root、live read lease和前端runtime resolver。规格审查四项修复已通过独立复审：claimImport必须union既有owner；相同revision重复提交必须加新owner；RGB资源导入遵守CMYK guard；外部200MB样图测试显式可选，常规用例自生成有界夹具。LI03同源host harness新增store模块和rusqlite依赖以保持原入口可运行。

协调方实际独立执行相关TS34项通过，host harness26项通过/1项显式ignored；最新npm run build退出1，ComposerLayout.test.tsx:22既有并行改动的exact参数类型错误。worker完整cargo57通过/1失败/1ignored，失败为既有cloud_account502/402；真实200MB显式测试1通过（28.97秒debug正确性验证，不是首屏/RSS指标）。规格通过后质量审查又发现reopen后original任务用runtime ID建立import根、claim却按stable ID释放，正在第三次实现/修复中统一稳定ID并补GC回归，不跳过审查。

剩余边界：关闭文档保守保留根，LI06/07补明确保存/恢复生命周期；runtime URL不写入作品但实际WebView未测；v4暂未实现，legacy v3显式拒绝rasterRef；Windows目录fsync、进程强杀、总RSS尚无证据。完整任务不能宣称完成；不修改验收或把未运行项算通过。

质量最后修复已完成：original任务使用stable reference.asset_id建立import根。新增真实reopen→original→claim→释放文档/undo/redo→dispose→GC→restart回归先RED后GREEN；协调方独立执行该测试1通过退出0，worker最后image_*32通过/1显式可选ignored退出0。等待质量独立复审结论后转LI04，保留以上完整验收缺口。

质量独立复审最终通过，并自行运行该稳定根回归1项通过。已提交blocked部分报告（v9），保留未完成验收；LI04已开始串行接入。随后观察到其他工作已修正ComposerLayout测试类型错误，协调方npm run build重新执行退出0；历史失败不删除，最新通过也不替代完整Rust与实机缺口。
