# 超大图片功能 Vibe Plan 任务创建预览

状态：已于2026-11-18按用户确认创建云端任务：1个总任务、19个子任务。创建命令退出码0、verified=true，CLI已回读核验父子关系和12条硬依赖；完整技术方案已上传总任务，状态保持backlog。全部云端ID与创建核验记录见 `2026-11-18-large-image-vibeplan-created.md`。下文保留原创建预览及当时的登录状态记录。

## 创建范围与组织

一个总目标 LI，下设19个独立交付子项，共20条记录。此预览包含全部创建字段；原始JSON可直接供create-plan校验。
技术来源：`docs/superpowers/plans/2026-11-18-large-image-loading.md`。
项目：Draivio（c3263908-e8c1-47ed-ad80-f822e5a73a8f）。
全部type=feature、status=backlog、priority=P2；截止日为空，未指定负责人；验收模式继承项目，不做覆盖。
子项估算合计58个AI辅助整数日，非原方案人日统计的机械转换、非工时、非交付承诺。多日项包含跨模块实现与真实测试。父项estimate=58为串行汇总跨度占位，不额外增加工作量；由于未排期，不宣称任何日期已被预留。
项目本地指令要求无排期不设dueDate，优先于通用Skill主动排期默认。

## 任务树与估算

| 编号 | 标题 | 估算（日） | 硬前置 |
|---|---|---:|---|
| LI | 超大图片快速打开、可靠编辑与原尺寸交付 | 58（汇总） | 无 |
| LI01 | 大图样本、性能基线与现有工具能力清单 | 2 | 无 |
| LI02 | 原生图像引擎、资源协议与跨平台技术验证 | 3 | 无 |
| LI03 | 原生图片资源服务与可取消工作进程 | 3 | 无 |
| LI04 | 图片导入提速与浏览器兼容 | 2 | 无 |
| LI05 | 持久原件资源库、引用与安全回收 | 3 | 无 |
| LI06 | v4二进制项目容器与旧项目迁移 | 4 | 无 |
| LI07 | 大图恢复日志、脏标记和内容版本 | 2 | 无 |
| LI08 | 无损图块缓存、多级图像与磁盘预算 | 3 | 无 |
| LI09 | 视口图块调度、大图缩放与文档能力校验 | 3 | 无 |
| LI10 | 区域场景合成与图层、蒙版、文字矢量兼容 | 4 | 无 |
| LI11 | 区域像素访问、图块事务与撤销重做 | 3 | 无 |
| LI12 | 吸管、画笔、橡皮、仿制和涂抹区域适配 | 3 | 无 |
| LI13 | 选区、魔棒、填充和裁剪的跨块适配 | 3 | 无 |
| LI14 | 调整、滤镜、图层样式和全局统计分块适配 | 4 | 无 |
| LI15 | 合并、智能对象、软打样与源消费者兼容 | 4 | 无 |
| LI16 | AI、OCR、修复和超分的区域资源接入 | 3 | 无 |
| LI17 | 原尺寸分块导出与原生流式编码 | 4 | 无 |
| LI18 | 全流程性能、资源压力与故障回归验收 | 3 | LI04、LI06、LI07、LI09、LI10、LI12、LI13、LI14、LI15、LI16、LI17 |
| LI19 | 干净机器打包、平台分发与发布能力说明 | 2 | LI18 |

推荐顺序采用方案P0→P5；任务编号用于说明顺序，不表示全链硬依赖。默认一个本地执行队列，未假定额外并行人力。

## 硬依赖逐条理由

- LI04 → LI18：需要实际快速导入入口；本项为真实集成/平台验收，没有这一产物无法开展该范围的有效验收。
- LI06 → LI18：需要实际v4保存/重开；本项为真实集成/平台验收，没有这一产物无法开展该范围的有效验收。
- LI07 → LI18：需要实际恢复与版本管理；本项为真实集成/平台验收，没有这一产物无法开展该范围的有效验收。
- LI09 → LI18：需要实际大图视口；本项为真实集成/平台验收，没有这一产物无法开展该范围的有效验收。
- LI10 → LI18：需要实际区域场景合成；本项为真实集成/平台验收，没有这一产物无法开展该范围的有效验收。
- LI12 → LI18：需要实际局部工具适配；本项为真实集成/平台验收，没有这一产物无法开展该范围的有效验收。
- LI13 → LI18：需要实际跨块选区/填充；本项为真实集成/平台验收，没有这一产物无法开展该范围的有效验收。
- LI14 → LI18：需要实际滤镜与统计；本项为真实集成/平台验收，没有这一产物无法开展该范围的有效验收。
- LI15 → LI18：需要实际高级源消费者；本项为真实集成/平台验收，没有这一产物无法开展该范围的有效验收。
- LI16 → LI18：需要实际AI区域接入；本项为真实集成/平台验收，没有这一产物无法开展该范围的有效验收。
- LI17 → LI18：需要实际原尺寸导出；本项为真实集成/平台验收，没有这一产物无法开展该范围的有效验收。
- LI18 → LI19：需要当前实现通过全链路验证的报告和构建版本；本项为真实集成/平台验收，没有这一产物无法开展该范围的有效验收。

其余子项可以先依据接口契约与固定夹具开发，集成时仍需真实组件；Mock通过不能代表端到端通过。
父项不依赖自己的子项，子项不依赖父项；最终父项完成仍需实际集成证据和授权验收。

## 全部任务详情

### LI 超大图片快速打开、可靠编辑与原尺寸交付

字段：feature / backlog / P2 / 估算58日 / dueDate=null / 父项：无（待在线核对） / 硬依赖：无 / 验收模式：继承项目。

总体目标：按已确认技术方案，实现桌面端大图快速首屏、按需高清浏览、现有RGBA8编辑工具适配及可靠保存恢复/原尺寸导出。主线为原生资源服务+libvips+图块+二进制v4项目。首版聚焦JPEG/PNG/TIFF单页静态图，WebP及色彩/高精度/RAW保留现有能力并明确新增大图边界，不以预览代替真实像素；格式限制据实反馈。
来源：docs/superpowers/plans/2026-11-18-large-image-loading.md
组织：19个独立可验收子项；优先顺序LI01–LI19，只有全流程验收/最终平台验收有硬前置。没有合适云端父项的判断尚待登录核实，若发现同范围未完成任务，先展示复用映射，不重复创建。
估算：子项合计58个AI辅助整数日，是初始可编辑预测；父项estimate=58为未排期串行跨度占位/汇总，不额外计工。无用户排期，不设截止日或负责人，不冒充当前已预留执行队列。子项估算含代码理解、实现、真实测试和合理修复；多日项涉及跨进程、跨块像素语义或平台验证。

共同约束：原件/无损工作像素/显示预览分离，不静默降采样编辑或导出；预算与取消贯穿生命周期。新增/修改窗口复用FloatingSurface或AnchoredWindow，Portal挂载、标题可拖动且右上角关闭；复选框复用Checkbox，工具参数栏按公共样式隐藏滚动条。实施前读取最新任务上下文、上传详细计划并捕获Git基线；保留现有无关改动，不自动提交/推送。报告真实changedFiles、测试命令/退出码/逐条证据及剩余问题，不虚报性能、工时或完成。

验收标准：

1. 大图真实样例可快速预览和100%查看，保留原图/ICC/方向/alpha，首屏与完整编辑就绪分开计量。
2. 19项子任务按各自范围完成，所有现有工具/source消费者有真实适配或明确批准的格式/尺寸边界，不能仅保留入口充当支持。
3. 打开—编辑—撤销—保存—崩溃恢复—原尺寸导出全链路通过真实文件测试，未保存修改不被缓存淘汰。
4. 性能按格式/像素分组，内存/磁盘/取消和故障记录可复核，未达门槛项不隐去。
5. 干净机器平台分发验证、项目检查和人工集成验收完成；子任务完成不自动视为父项验收通过。

### LI01 大图样本、性能基线与现有工具能力清单

字段：feature / backlog / P2 / 估算2日 / dueDate=null / 父项：LI / 硬依赖：无 / 验收模式：继承项目。

目标与范围：建立可复现的现有行为和性能基线，冻结首版 JPEG/PNG/TIFF 单页静态图范围及全部现有工具迁移清单。

实施步骤：
1. 制作或合法收集 8/32/100/300/600MP 样图，覆盖约50–200MB、长条、透明、ICC、EXIF方向、baseline/progressive JPEG、tiled/striped TIFF与异常文件。
2. 记录真实文件大小、尺寸、位深、编码方式、SHA-256及样图来源，分离样图准备时间与应用打开时间。
3. 采集现有首屏、适窗、100%视口、编辑就绪、保存/恢复/导出限制；区分应用缓存和OS缓存。
4. 从工具注册及所有source消费者生成能力矩阵，列明参考像素路径、当前预算及后续任务归属。

相关文件（新增路径为建议，实施前核对）：
- scripts/benchmark-large-images.mjs（新增）
- docs/verification/large-images/（新增）
- src/tools/toolRegistry.ts
- src/canvas/documentIO.ts
- src/document/documentGeometry.ts

依赖与顺序：无硬依赖。推荐按总计划顺序实施；可依据本文契约/固定夹具先开发，不将推荐顺序写成开始阻塞。

测试：先建立针对行为/像素/生命周期的失败用例，按验收标准实现并复测；相关测试通过后执行npm test -- --run、npm run build、vibeplan check；涉及Rust时执行cargo test --manifest-path src-tauri/Cargo.toml，桌面入口/分发变化时补npm run build:desktop和真实桌面测试。未执行/跳过不记为通过。

估算理由：2个AI辅助整数日，含理解、实现、测试和修复；范围相对聚焦，但仍需行为/平台验证；无排期和实际工时含义。
风险与边界：600MP样图生成与存储成本较高；生成可复现小型像素参考图与真实大图分别用途，不上传用户原图。
详细方案：docs/superpowers/plans/2026-11-18-large-image-loading.md

共同约束：原件/无损工作像素/显示预览分离，不静默降采样编辑或导出；预算与取消贯穿生命周期。新增/修改窗口复用FloatingSurface或AnchoredWindow，Portal挂载、标题可拖动且右上角关闭；复选框复用Checkbox，工具参数栏按公共样式隐藏滚动条。实施前读取最新任务上下文、上传详细计划并捕获Git基线；保留现有无关改动，不自动提交/推送。报告真实changedFiles、测试命令/退出码/逐条证据及剩余问题，不虚报性能、工时或完成。

验收标准：

1. 样图manifest可校验，既有正常样图和故障样图均有来源与格式记录。
2. 基线保留逐次数据及环境、P50/P95/最大值、失败和未测原因，不以URL返回代表完成绘制。
3. 形成无遗漏的工具/source消费者矩阵，区分原件、工作像素和显示预览。
4. 冻结可测的首版范围和候选性能指标，未达到的现状明确记录，不虚报通过。

### LI02 原生图像引擎、资源协议与跨平台技术验证

字段：feature / backlog / P2 / 估算3日 / dueDate=null / 父项：LI / 硬依赖：无 / 验收模式：继承项目。

目标与范围：验证libvips、独立工作进程、Tauri异步图片协议和图块缓存格式，产出可实施接口与分发结论。

实施步骤：
1. 比较JPEG缩小解码、PNG顺序缩小、TIFF图块直读和顺序转缓存；测256/512/1024图块及目录/无损TIFF开销。
2. 验证ICC、EXIF、alpha、16位/浮点原件保持，比较FFI和独立进程的时延、内存及取消。
3. 定义命令、事件、资源标识、二进制数据协议和编码sink契约；验证SVG滤镜/蒙版是否生成巨幅中间表面。
4. 在干净打包环境验证动态库、最小解码器集合、许可证清单、macOS/Windows构建可行性。

相关文件（新增路径为建议，实施前核对）：
- src-tauri/image-worker/（验证原型）
- src-tauri/tauri.conf.json
- src-tauri/Cargo.toml
- docs/verification/large-images/engine-spike.md（新增）

依赖与顺序：无硬依赖。推荐按总计划顺序实施；可依据本文契约/固定夹具先开发，不将推荐顺序写成开始阻塞。

测试：先建立针对行为/像素/生命周期的失败用例，按验收标准实现并复测；相关测试通过后执行npm test -- --run、npm run build、vibeplan check；涉及Rust时执行cargo test --manifest-path src-tauri/Cargo.toml，桌面入口/分发变化时补npm run build:desktop和真实桌面测试。未执行/跳过不记为通过。

估算理由：3个AI辅助整数日，含理解、实现、测试和修复；跨模块状态与像素/资源生命周期验证需要多轮对照。
风险与边界：平台实机/CI属于外部条件；未具备Windows实测证据不得声称Windows可发布。
详细方案：docs/superpowers/plans/2026-11-18-large-image-loading.md

共同约束：原件/无损工作像素/显示预览分离，不静默降采样编辑或导出；预算与取消贯穿生命周期。新增/修改窗口复用FloatingSurface或AnchoredWindow，Portal挂载、标题可拖动且右上角关闭；复选框复用Checkbox，工具参数栏按公共样式隐藏滚动条。实施前读取最新任务上下文、上传详细计划并捕获Git基线；保留现有无关改动，不自动提交/推送。报告真实changedFiles、测试命令/退出码/逐条证据及剩余问题，不虚报性能、工时或完成。

验收标准：

1. 真实样图证明确认首屏策略、首次顺序解码成本、内存/磁盘开销与取消行为。
2. 明确工作进程、tile/region契约、缓存格式、流式导出路径和平台scheme映射；不能仅引用文档判定可行。
3. 打包产物不依赖开发机全局安装的libvips，其他未测平台列为外部验证项。
4. 输出包含采用/放弃理由、许可证依赖清单及阻塞，失败不通过扩大预算掩盖。

### LI03 原生图片资源服务与可取消工作进程

字段：feature / backlog / P2 / 估算3日 / dueDate=null / 父项：LI / 硬依赖：无 / 验收模式：继承项目。

目标与范围：建立生产级图片接入、元数据探测、后台预览和任务生命周期，原图不经Base64/大JSON传输。

实施步骤：
1. 实现原生选择/拖放令牌接入、文件头/尺寸/页数/ICC/方向探测及整数溢出和元数据预算。
2. 实现独立工作进程的任务提交、真实进度、错误、超时、协作取消和强制终止。
3. 预览优先，流式持久导入和完整哈希不阻塞首帧；源文件变化取消旧任务。
4. 实现受控资源协议与session lease，URL不接受任意路径，限制请求坐标、尺寸和在途任务。

相关文件（新增路径为建议，实施前核对）：
- src-tauri/src/image_assets.rs（新增）
- src-tauri/image-worker/（新增）
- src-tauri/src/image_protocol.rs（新增）
- src/assets/imageAssetTypes.ts（新增）
- src/assets/imageAssetClient.ts（新增）
- src-tauri/src/lib.rs

依赖与顺序：无硬依赖。推荐按总计划顺序实施；可依据本文契约/固定夹具先开发，不将推荐顺序写成开始阻塞。

测试：先建立针对行为/像素/生命周期的失败用例，按验收标准实现并复测；相关测试通过后执行npm test -- --run、npm run build、vibeplan check；涉及Rust时执行cargo test --manifest-path src-tauri/Cargo.toml，桌面入口/分发变化时补npm run build:desktop和真实桌面测试。未执行/跳过不记为通过。

估算理由：3个AI辅助整数日，含理解、实现、测试和修复；跨模块状态与像素/资源生命周期验证需要多轮对照。
风险与边界：推荐顺序LI02后实施；可先依据本批契约开发测试，不将技术调研审批作为自动硬阻塞。
详细方案：docs/superpowers/plans/2026-11-18-large-image-loading.md

共同约束：原件/无损工作像素/显示预览分离，不静默降采样编辑或导出；预算与取消贯穿生命周期。新增/修改窗口复用FloatingSurface或AnchoredWindow，Portal挂载、标题可拖动且右上角关闭；复选框复用Checkbox，工具参数栏按公共样式隐藏滚动条。实施前读取最新任务上下文、上传详细计划并捕获Git基线；保留现有无关改动，不自动提交/推送。报告真实changedFiles、测试命令/退出码/逐条证据及剩余问题，不虚报性能、工时或完成。

验收标准：

1. 普通JPEG/PNG/TIFF从原生接入返回metadata和资源引用，IPC无完整原图字符串/数值数组。
2. 临时导入与持久原件身份分离，强哈希完成前不跨导入复用不可靠缓存。
3. 取消、超时、工作进程崩溃和源文件变更不会写入旧结果或损坏已提交资源。
4. 协议拒绝路径越权和越界请求，实际平台CSP/CORS及图像加载通过集成验证。

### LI04 图片导入提速与浏览器兼容

字段：feature / backlog / P2 / 估算2日 / dueDate=null / 父项：LI / 硬依赖：无 / 验收模式：继承项目。

目标与范围：接入快速预览和原生资源服务，消除当前重复读取，保持普通尺寸编辑及色彩行为。

实施步骤：
1. 桌面使用native picker/拖放接入，浏览器File路径单次读取并管理Blob生命周期。
2. 元数据与预览尺寸分离；首帧后持续显示真实准备阶段与可取消状态。
3. 按documentId/contentRevision/layerId/importId验证导入提交，源替换或切换文档使旧结果失效。
4. 保留现有尺寸预算，回归ICC指定/保留、透明、撤销、普通项目保存和窗口交互。

相关文件（新增路径为建议，实施前核对）：
- src/components/ImageImportControl.tsx
- src/canvas/documentIO.ts
- src/color/iccInput.ts
- src/assets/imageAssetResolver.ts（新增）
- src/components/ImageImportControl.test.tsx

依赖与顺序：无硬依赖。推荐按总计划顺序实施；可依据本文契约/固定夹具先开发，不将推荐顺序写成开始阻塞。

测试：先建立针对行为/像素/生命周期的失败用例，按验收标准实现并复测；相关测试通过后执行npm test -- --run、npm run build、vibeplan check；涉及Rust时执行cargo test --manifest-path src-tauri/Cargo.toml，桌面入口/分发变化时补npm run build:desktop和真实桌面测试。未执行/跳过不记为通过。

估算理由：2个AI辅助整数日，含理解、实现、测试和修复；范围相对聚焦，但仍需行为/平台验证；无排期和实际工时含义。
风险与边界：LI03为推荐集成先后；通过约定client接口可先写导入行为与兼容测试，不设硬依赖。
详细方案：docs/superpowers/plans/2026-11-18-large-image-loading.md

共同约束：原件/无损工作像素/显示预览分离，不静默降采样编辑或导出；预算与取消贯穿生命周期。新增/修改窗口复用FloatingSurface或AnchoredWindow，Portal挂载、标题可拖动且右上角关闭；复选框复用Checkbox，工具参数栏按公共样式隐藏滚动条。实施前读取最新任务上下文、上传详细计划并捕获Git基线；保留现有无关改动，不自动提交/推送。报告真实changedFiles、测试命令/退出码/逐条证据及剩余问题，不虚报性能、工时或完成。

验收标准：

1. 桌面生产导入不再先Data URL加载又完整重读ArrayBuffer；浏览器路径也无重复读取。
2. 原件分辨率、方向、ICC和alpha不因快速预览改变，普通工具结果与基线兼容。
3. 取消/关闭/文档切换无过期写入、泄漏Blob或遗留任务。
4. 未完成持久导入或超过旧编辑预算时如实反馈，不声称完整大图编辑已支持。

### LI05 持久原件资源库、引用与安全回收

字段：feature / backlog / P2 / 估算3日 / dueDate=null / 父项：LI / 硬依赖：无 / 验收模式：继承项目。

目标与范围：将图片资源从文档字符串中分离，建立内容寻址原件、不可变版本、引用租约及回收机制。

实施步骤：
1. 流式复制原始字节并计算SHA-256，原子发布原件和索引，保持ICC与位深。
2. 图层新增rasterRef并双轨兼容legacy source，统一resolver，预览URL不进入持久状态。
3. 引用覆盖文档、智能对象、undo/redo、恢复及后台事务；临时缓存与不可丢弃数据分离。
4. 故障注入验证复制中断、校验失败、源删除和引用归零后的受控回收。

相关文件（新增路径为建议，实施前核对）：
- src-tauri/src/asset_store.rs（新增）
- src/assets/assetRegistry.ts（新增）
- src/assets/imageAssetResolver.ts（新增）
- src/state/editor.tsx
- src/document/projectValidation.ts

依赖与顺序：无硬依赖。推荐按总计划顺序实施；可依据本文契约/固定夹具先开发，不将推荐顺序写成开始阻塞。

测试：先建立针对行为/像素/生命周期的失败用例，按验收标准实现并复测；相关测试通过后执行npm test -- --run、npm run build、vibeplan check；涉及Rust时执行cargo test --manifest-path src-tauri/Cargo.toml，桌面入口/分发变化时补npm run build:desktop和真实桌面测试。未执行/跳过不记为通过。

估算理由：3个AI辅助整数日，含理解、实现、测试和修复；跨模块状态与像素/资源生命周期验证需要多轮对照。
风险与边界：遵守总方案预算、格式能力和旧功能兼容边界；新发现超出范围的需求先记录，不顺带扩展。
详细方案：docs/superpowers/plans/2026-11-18-large-image-loading.md

共同约束：原件/无损工作像素/显示预览分离，不静默降采样编辑或导出；预算与取消贯穿生命周期。新增/修改窗口复用FloatingSurface或AnchoredWindow，Portal挂载、标题可拖动且右上角关闭；复选框复用Checkbox，工具参数栏按公共样式隐藏滚动条。实施前读取最新任务上下文、上传详细计划并捕获Git基线；保留现有无关改动，不自动提交/推送。报告真实changedFiles、测试命令/退出码/逐条证据及剩余问题，不虚报性能、工时或完成。

验收标准：

1. 源文件删除/改名后已持久导入的项目仍可读取完整原件，校验和一致。
2. 预览升级不改变作品版本；运行时URL不作为原始像素身份。
3. 普通LRU不能删除未保存修改、undo/redo或恢复所需原件/差分。
4. 流式IO峰值受预算限制，复制中断不发布半文件且下次启动可安全清理临时项。

### LI06 v4二进制项目容器与旧项目迁移

字段：feature / backlog / P2 / 估算4日 / dueDate=null / 父项：LI / 硬依赖：无 / 验收模式：继承项目。

目标与范围：新增流式二进制项目格式，离线保存原件、编辑差分、ICC和文档manifest，兼容v1–v3。

实施步骤：
1. 设计magic/schema v4、ZIP64资源条目与校验，明确可再生缓存和必需编辑数据。
2. 新增native二进制打开/保存命令，禁止完整项目UTF-8字符串和Base64 IPC。
3. 同目录临时写入、flush/sync、原子替换，失败保留原项目；旧版迁移另存。
4. 验证大于256MiB容器、恶意条目/路径、损坏/缺失资源，浏览器未支持v4时明确拒绝。

相关文件（新增路径为建议，实施前核对）：
- src/document/projectContainer.ts（新增）
- src-tauri/src/project_container.rs（新增）
- src/document/projectFormat.ts
- src/document/projectStorage.ts
- src-tauri/src/project_files.rs
- src/document/projectValidation.ts

依赖与顺序：无硬依赖。推荐按总计划顺序实施；可依据本文契约/固定夹具先开发，不将推荐顺序写成开始阻塞。

测试：先建立针对行为/像素/生命周期的失败用例，按验收标准实现并复测；相关测试通过后执行npm test -- --run、npm run build、vibeplan check；涉及Rust时执行cargo test --manifest-path src-tauri/Cargo.toml，桌面入口/分发变化时补npm run build:desktop和真实桌面测试。未执行/跳过不记为通过。

估算理由：4个AI辅助整数日，含理解、实现、测试和修复；跨模块状态与像素/资源生命周期验证需要多轮对照。
风险与边界：遵守总方案预算、格式能力和旧功能兼容边界；新发现超出范围的需求先记录，不顺带扩展。
详细方案：docs/superpowers/plans/2026-11-18-large-image-loading.md

共同约束：原件/无损工作像素/显示预览分离，不静默降采样编辑或导出；预算与取消贯穿生命周期。新增/修改窗口复用FloatingSurface或AnchoredWindow，Portal挂载、标题可拖动且右上角关闭；复选框复用Checkbox，工具参数栏按公共样式隐藏滚动条。实施前读取最新任务上下文、上传详细计划并捕获Git基线；保留现有无关改动，不自动提交/推送。报告真实changedFiles、测试命令/退出码/逐条证据及剩余问题，不虚报性能、工时或完成。

验收标准：

1. 200MB级原件及编辑差分可流式保存和重新打开，不依赖原文件路径、全量JSON或旧256MiB字符串限制。
2. v1–v3既有项目可打开并升级另存，原文件保留；v4不会伪装为旧版JSON。
3. 断电/写盘失败模拟不损坏旧项目，缺失/篡改资源、路径穿越和解压超额均明确拒绝。
4. 独立校验重新打开的原件、尺寸、ICC、alpha、图层参数及编辑结果。

### LI07 大图恢复日志、脏标记和内容版本

字段：feature / backlog / P2 / 估算2日 / dueDate=null / 父项：LI / 硬依赖：无 / 验收模式：继承项目。

目标与范围：恢复与dirty检测脱离全量图片JSON/localStorage，保留文档和AI异步一致性。

实施步骤：
1. 使用轻量内容事务版本或规范化manifest哈希，资源版本进入作品身份而预览URL不进入。
2. 桌面工作区恢复改为应用数据目录日志+持久资源引用，原子提交恢复记录。
3. 迁移legacy恢复副本，保留关闭仅收起/恢复副本不丢的业务语义。
4. 回归AI过期上下文、多文档、undo回到启动状态和恢复引用回收。

相关文件（新增路径为建议，实施前核对）：
- src/document/documentWorkspace.ts
- src/document/DocumentWorkspaceProvider.tsx
- src/document/workspaceRecovery.ts
- src/document/recoveryStore.ts
- src/ai/context/editorContext.ts
- src/document/RecoveryLifecycle.test.tsx

依赖与顺序：无硬依赖。推荐按总计划顺序实施；可依据本文契约/固定夹具先开发，不将推荐顺序写成开始阻塞。

测试：先建立针对行为/像素/生命周期的失败用例，按验收标准实现并复测；相关测试通过后执行npm test -- --run、npm run build、vibeplan check；涉及Rust时执行cargo test --manifest-path src-tauri/Cargo.toml，桌面入口/分发变化时补npm run build:desktop和真实桌面测试。未执行/跳过不记为通过。

估算理由：2个AI辅助整数日，含理解、实现、测试和修复；范围相对聚焦，但仍需行为/平台验证；无排期和实际工时含义。
风险与边界：遵守总方案预算、格式能力和旧功能兼容边界；新发现超出范围的需求先记录，不顺带扩展。
详细方案：docs/superpowers/plans/2026-11-18-large-image-loading.md

共同约束：原件/无损工作像素/显示预览分离，不静默降采样编辑或导出；预算与取消贯穿生命周期。新增/修改窗口复用FloatingSurface或AnchoredWindow，Portal挂载、标题可拖动且右上角关闭；复选框复用Checkbox，工具参数栏按公共样式隐藏滚动条。实施前读取最新任务上下文、上传详细计划并捕获Git基线；保留现有无关改动，不自动提交/推送。报告真实changedFiles、测试命令/退出码/逐条证据及剩余问题，不虚报性能、工时或完成。

验收标准：

1. 大图dirty检查不扫描完整Base64或像素，缓存完成/预览切换不使文档变脏。
2. 应用退出/崩溃后恢复原件和已提交修改，localStorage不存大图数据。
3. 关闭恢复窗口保留副本，明确丢弃只删除对应恢复引用，不误删仍被项目/撤销引用的资源。
4. 真实内容变化使旧AI结果失效，缓存变化不会误使其失效。

### LI08 无损图块缓存、多级图像与磁盘预算

字段：feature / backlog / P2 / 估算3日 / dueDate=null / 父项：LI / 硬依赖：无 / 验收模式：继承项目。

目标与范围：实现TIFF按块读取和普通图片单次顺序转图块，建立可恢复、可淘汰的金字塔缓存。

实施步骤：
1. level0为原尺寸，逐级减半，处理奇数尺寸/边缘块；缓存键包含资产版本和显示/运算参数。
2. JPEG/PNG/striped TIFF维持单次顺序解码上下文，避免每个图块和每级完整重解码。
3. 原始工作图块与编辑差分无损，显示缓存独立；临时写入校验后原子发布ready索引。
4. 实现引用保护、5GiB起测配额、空间预检、暂停/续建/取消与并发内存账本。

相关文件（新增路径为建议，实施前核对）：
- src-tauri/src/image_tiles.rs（新增）
- src-tauri/src/asset_store.rs
- src/assets/tileCache.ts（新增）
- src-tauri/image-worker/

依赖与顺序：无硬依赖。推荐按总计划顺序实施；可依据本文契约/固定夹具先开发，不将推荐顺序写成开始阻塞。

测试：先建立针对行为/像素/生命周期的失败用例，按验收标准实现并复测；相关测试通过后执行npm test -- --run、npm run build、vibeplan check；涉及Rust时执行cargo test --manifest-path src-tauri/Cargo.toml，桌面入口/分发变化时补npm run build:desktop和真实桌面测试。未执行/跳过不记为通过。

估算理由：3个AI辅助整数日，含理解、实现、测试和修复；跨模块状态与像素/资源生命周期验证需要多轮对照。
风险与边界：遵守总方案预算、格式能力和旧功能兼容边界；新发现超出范围的需求先记录，不顺带扩展。
详细方案：docs/superpowers/plans/2026-11-18-large-image-loading.md

共同约束：原件/无损工作像素/显示预览分离，不静默降采样编辑或导出；预算与取消贯穿生命周期。新增/修改窗口复用FloatingSurface或AnchoredWindow，Portal挂载、标题可拖动且右上角关闭；复选框复用Checkbox，工具参数栏按公共样式隐藏滚动条。实施前读取最新任务上下文、上传详细计划并捕获Git基线；保留现有无关改动，不自动提交/推送。报告真实changedFiles、测试命令/退出码/逐条证据及剩余问题，不虚报性能、工时或完成。

验收标准：

1. tiled/pyramidal TIFF直接读取所需块；普通格式不对每个请求重新完整解码。
2. 边缘块、各级尺寸和图块像素与原图参考一致，显示有损缓存不能作为编辑输入。
3. 读取端看不到半写块；取消/重启可安全重建缓存。
4. 磁盘不足、LRU淘汰不丢原件/未保存差分/恢复数据；记录IO与内存高水位。

### LI09 视口图块调度、大图缩放与文档能力校验

字段：feature / backlog / P2 / 估算3日 / dueDate=null / 父项：LI / 硬依赖：无 / 验收模式：继承项目。

目标与范围：大图按可见区域和清晰度加载，解决最小10%缩放及旧尺寸检查，并保留运算预算。

实施步骤：
1. 实现DPR/父变换/旋转下的选级、视口逆映射、去重、取消及有限预取。
2. 缺高清块时保留已有低级别覆盖；非活动文档降低优先级，限流共享内存。
3. 拆分结构尺寸、格式限制和操作工作集预算；所有乘法检查溢出，不全局删限制。
4. 修复fit、缩放快捷键、百分比展示和恢复中的10%夹断，处理长条图。

相关文件（新增路径为建议，实施前核对）：
- src/assets/tileScheduler.ts（新增）
- src/canvas/TiledRasterLayer.tsx（新增）
- src/canvas/CanvasViewport.tsx
- src/canvas/viewportFit.ts
- src/document/documentGeometry.ts
- src/document/workspaceRecovery.ts

依赖与顺序：无硬依赖。推荐按总计划顺序实施；可依据本文契约/固定夹具先开发，不将推荐顺序写成开始阻塞。

测试：先建立针对行为/像素/生命周期的失败用例，按验收标准实现并复测；相关测试通过后执行npm test -- --run、npm run build、vibeplan check；涉及Rust时执行cargo test --manifest-path src-tauri/Cargo.toml，桌面入口/分发变化时补npm run build:desktop和真实桌面测试。未执行/跳过不记为通过。

估算理由：3个AI辅助整数日，含理解、实现、测试和修复；跨模块状态与像素/资源生命周期验证需要多轮对照。
风险与边界：遵守总方案预算、格式能力和旧功能兼容边界；新发现超出范围的需求先记录，不顺带扩展。
详细方案：docs/superpowers/plans/2026-11-18-large-image-loading.md

共同约束：原件/无损工作像素/显示预览分离，不静默降采样编辑或导出；预算与取消贯穿生命周期。新增/修改窗口复用FloatingSurface或AnchoredWindow，Portal挂载、标题可拖动且右上角关闭；复选框复用Checkbox，工具参数栏按公共样式隐藏滚动条。实施前读取最新任务上下文、上传详细计划并捕获Git基线；保留现有无关改动，不自动提交/推送。报告真实changedFiles、测试命令/退出码/逐条证据及剩余问题，不虚报性能、工时或完成。

验收标准：

1. 100–600MP及100000×2000样图可适窗、100%定位、缩放/平移，原图逻辑尺寸保持。
2. 嵌套变换、非均匀缩放、旋转及DPR选块正确，缺块无白屏闪烁和过期覆盖。
3. 缩小到10%以下时fit、快捷键、保存恢复一致，不被旧UI取整误导。
4. 超出格式/结构/工作集边界明确拒绝，不尝试整幅RGBA分配。

### LI10 区域场景合成与图层、蒙版、文字矢量兼容

字段：feature / backlog / P2 / 估算4日 / dueDate=null / 父项：LI / 硬依赖：无 / 验收模式：继承项目。

目标与范围：为现有场景建立按输出区域合成的路径，避免SVG效果回退成巨幅中间表面。

实施步骤：
1. 按场景树解析输出区域，复用现有合成公式，保留图层顺序、父变换、组隔离、透明度、剪贴和蒙版。
2. 简单场景可在原SVG图层内显示图块，复杂合成子树输出有限区域结果，交互几何不重复绘制。
3. 文字/矢量以局部viewBox和有限Canvas栅格化，只装入该区域所需图片块。
4. 验证显存/显示资源释放、上下文丢失和SVG滤镜中间表面，禁止无预算整图回退。

相关文件（新增路径为建议，实施前核对）：
- src/render/tiledScene.ts（新增）
- src/canvas/CanvasScene.tsx
- src/engine/raster/composite.ts
- src/canvas/layerWorldMatrix.ts
- src/canvas/MaskOverlay.tsx
- src/canvas/TextObject.tsx

依赖与顺序：无硬依赖。推荐按总计划顺序实施；可依据本文契约/固定夹具先开发，不将推荐顺序写成开始阻塞。

测试：先建立针对行为/像素/生命周期的失败用例，按验收标准实现并复测；相关测试通过后执行npm test -- --run、npm run build、vibeplan check；涉及Rust时执行cargo test --manifest-path src-tauri/Cargo.toml，桌面入口/分发变化时补npm run build:desktop和真实桌面测试。未执行/跳过不记为通过。

估算理由：4个AI辅助整数日，含理解、实现、测试和修复；跨模块状态与像素/资源生命周期验证需要多轮对照。
风险与边界：遵守总方案预算、格式能力和旧功能兼容边界；新发现超出范围的需求先记录，不顺带扩展。
详细方案：docs/superpowers/plans/2026-11-18-large-image-loading.md

共同约束：原件/无损工作像素/显示预览分离，不静默降采样编辑或导出；预算与取消贯穿生命周期。新增/修改窗口复用FloatingSurface或AnchoredWindow，Portal挂载、标题可拖动且右上角关闭；复选框复用Checkbox，工具参数栏按公共样式隐藏滚动条。实施前读取最新任务上下文、上传详细计划并捕获Git基线；保留现有无关改动，不自动提交/推送。报告真实changedFiles、测试命令/退出码/逐条证据及剩余问题，不虚报性能、工时或完成。

验收标准：

1. 分块场景与可整图参考的图层、组、混合/剪贴/蒙版结果一致或有明确局部抗锯齿容差。
2. 文字、渐变、路径、形状和透明边界跨块连续，不重复显示或改变顺序。
3. 复杂效果不创建全图Canvas/纹理或无预算SVG表面，真实WebView内存测量支持结论。
4. 切文档和图形上下文丢失可释放/重建有限显示资源，交互命中坐标准确。

### LI11 区域像素访问、图块事务与撤销重做

字段：feature / backlog / P2 / 估算3日 / dueDate=null / 父项：LI / 硬依赖：无 / 验收模式：继承项目。

目标与范围：提供编辑统一RasterAccess、不可变图块版本和原子事务，替代大图整幅复制。

实施步骤：
1. 定义readRegion的全局原点/位深/颜色/alpha/halo契约及受限二进制传输。
2. 实现只读原件、工作块、无损差分和不可变版本，状态快照只引用资源。
3. 一次操作完整提交或全部丢弃；绑定document/content/layer/asset/operation版本。
4. 撤销重做切版本，引用保护涵盖redo与恢复；优化Worker缓冲所有权，不detach历史数据。

相关文件（新增路径为建议，实施前核对）：
- src/engine/raster/RasterAccess.ts（新增）
- src/engine/raster/TiledRasterSurface.ts（新增）
- src/engine/raster/tileTransactions.ts（新增）
- src/state/editor.tsx
- src/ai/imaging/processingScheduler.ts

依赖与顺序：无硬依赖。推荐按总计划顺序实施；可依据本文契约/固定夹具先开发，不将推荐顺序写成开始阻塞。

测试：先建立针对行为/像素/生命周期的失败用例，按验收标准实现并复测；相关测试通过后执行npm test -- --run、npm run build、vibeplan check；涉及Rust时执行cargo test --manifest-path src-tauri/Cargo.toml，桌面入口/分发变化时补npm run build:desktop和真实桌面测试。未执行/跳过不记为通过。

估算理由：3个AI辅助整数日，含理解、实现、测试和修复；跨模块状态与像素/资源生命周期验证需要多轮对照。
风险与边界：遵守总方案预算、格式能力和旧功能兼容边界；新发现超出范围的需求先记录，不顺带扩展。
详细方案：docs/superpowers/plans/2026-11-18-large-image-loading.md

共同约束：原件/无损工作像素/显示预览分离，不静默降采样编辑或导出；预算与取消贯穿生命周期。新增/修改窗口复用FloatingSurface或AnchoredWindow，Portal挂载、标题可拖动且右上角关闭；复选框复用Checkbox，工具参数栏按公共样式隐藏滚动条。实施前读取最新任务上下文、上传详细计划并捕获Git基线；保留现有无关改动，不自动提交/推送。报告真实changedFiles、测试命令/退出码/逐条证据及剩余问题，不虚报性能、工时或完成。

验收标准：

1. 跨块读取和提交结果与整图参考一致，不以预览作为真实像素。
2. 多块编辑取消/失败零部分提交，文档切换/撤销后的旧任务无法写回。
3. undo/redo精确恢复像素和参数，不为局部修改克隆全幅像素。
4. 缓冲与磁盘差分在所有引用释放前不回收，压力测试无持续增长的无主资源。

### LI12 吸管、画笔、橡皮、仿制和涂抹区域适配

字段：feature / backlog / P2 / 估算3日 / dueDate=null / 父项：LI / 硬依赖：无 / 验收模式：继承项目。

目标与范围：迁移局部像素工具，保持全局坐标、压力、采样与连续笔迹语义。

实施步骤：
1. 吸管按既有取样语义读取真实像素/小区域合成，而非屏幕预览。
2. 笔迹按全局包围盒取相交块；画笔、橡皮、蒙版和渐变使用相同压力/alpha算法。
3. 仿制读取目标与源区域；涂抹跨块携带连续状态，不重置轨迹。
4. 单笔事务绑定选区/目标版本，测试跨多个块、边缘和中途取消。

相关文件（新增路径为建议，实施前核对）：
- src/canvas/rasterTools.ts
- src/canvas/rasterBrush.ts
- src/canvas/BrushEngine.ts
- src/canvas/BrushScene.tsx
- src/retouch/
- src/engine/raster/RasterAccess.ts

依赖与顺序：无硬依赖。推荐按总计划顺序实施；可依据本文契约/固定夹具先开发，不将推荐顺序写成开始阻塞。

测试：先建立针对行为/像素/生命周期的失败用例，按验收标准实现并复测；相关测试通过后执行npm test -- --run、npm run build、vibeplan check；涉及Rust时执行cargo test --manifest-path src-tauri/Cargo.toml，桌面入口/分发变化时补npm run build:desktop和真实桌面测试。未执行/跳过不记为通过。

估算理由：3个AI辅助整数日，含理解、实现、测试和修复；跨模块状态与像素/资源生命周期验证需要多轮对照。
风险与边界：遵守总方案预算、格式能力和旧功能兼容边界；新发现超出范围的需求先记录，不顺带扩展。
详细方案：docs/superpowers/plans/2026-11-18-large-image-loading.md

共同约束：原件/无损工作像素/显示预览分离，不静默降采样编辑或导出；预算与取消贯穿生命周期。新增/修改窗口复用FloatingSurface或AnchoredWindow，Portal挂载、标题可拖动且右上角关闭；复选框复用Checkbox，工具参数栏按公共样式隐藏滚动条。实施前读取最新任务上下文、上传详细计划并捕获Git基线；保留现有无关改动，不自动提交/推送。报告真实changedFiles、测试命令/退出码/逐条证据及剩余问题，不虚报性能、工时或完成。

验收标准：

1. 吸管在不同缩放级别遵守相同真实像素取样规则。
2. 跨块笔迹/压力/渐变/透明/选区结果与旧整图参考一致，无块缝。
3. 仿制对齐/源区域及涂抹连续性正确，不以每块独立笔迹处理。
4. 整笔撤销重做、取消和过期保护通过，局部操作工作集受预算控制。

### LI13 选区、魔棒、填充和裁剪的跨块适配

字段：feature / backlog / P2 / 估算3日 / dueDate=null / 父项：LI / 硬依赖：无 / 验收模式：继承项目。

目标与范围：几何选区保持原图坐标，像素连通算法跨块执行并可取消。

实施步骤：
1. 矩形/椭圆/路径、逆选/布尔/羽化按区域产生单通道mask块。
2. 魔棒/油漆桶采用跨块frontier队列，visited和结果可落盘，不能块内截断。
3. 裁剪和文档尺寸操作区分几何变更与真实重采样，保持既有可撤销语义。
4. 测试连通区域跨块/角落/透明、旋转选择和大范围取消。

相关文件（新增路径为建议，实施前核对）：
- src/canvas/selectionRaster.ts
- src/canvas/selectionGeometry.ts
- src/canvas/rasterTools.ts
- src/document/documentGeometry.ts
- src/canvas/SelectionOverlay.tsx

依赖与顺序：无硬依赖。推荐按总计划顺序实施；可依据本文契约/固定夹具先开发，不将推荐顺序写成开始阻塞。

测试：先建立针对行为/像素/生命周期的失败用例，按验收标准实现并复测；相关测试通过后执行npm test -- --run、npm run build、vibeplan check；涉及Rust时执行cargo test --manifest-path src-tauri/Cargo.toml，桌面入口/分发变化时补npm run build:desktop和真实桌面测试。未执行/跳过不记为通过。

估算理由：3个AI辅助整数日，含理解、实现、测试和修复；跨模块状态与像素/资源生命周期验证需要多轮对照。
风险与边界：遵守总方案预算、格式能力和旧功能兼容边界；新发现超出范围的需求先记录，不顺带扩展。
详细方案：docs/superpowers/plans/2026-11-18-large-image-loading.md

共同约束：原件/无损工作像素/显示预览分离，不静默降采样编辑或导出；预算与取消贯穿生命周期。新增/修改窗口复用FloatingSurface或AnchoredWindow，Portal挂载、标题可拖动且右上角关闭；复选框复用Checkbox，工具参数栏按公共样式隐藏滚动条。实施前读取最新任务上下文、上传详细计划并捕获Git基线；保留现有无关改动，不自动提交/推送。报告真实changedFiles、测试命令/退出码/逐条证据及剩余问题，不虚报性能、工时或完成。

验收标准：

1. 跨块连通选择和填充与小图参考完全一致，不漏连通或误越界。
2. 羽化/逆选/布尔和非整块边缘mask结果一致，全局坐标与旋转正确。
3. 裁剪/尺寸修改后像素、图层和选区可撤销恢复，输出尺寸准确。
4. 大区域扫描可取消、工作集受预算控制，失败不留下半选区或半填充。

### LI14 调整、滤镜、图层样式和全局统计分块适配

字段：feature / backlog / P2 / 估算4日 / dueDate=null / 父项：LI / 硬依赖：无 / 验收模式：继承项目。

目标与范围：迁移现有像素调整与滤镜，保证halo、全局坐标、随机种子及统计正确。

实施步骤：
1. 逐像素曲线/色阶/HSL/曝光等调用现有算法，显示预览与正式处理分开。
2. 滤镜链反向传播真实采样支持范围，halo计算后只提交中心区；大半径采用多遍/条带。
3. 运动/径向/透视/网格按全局坐标逆映射输入，固定随机种子不按块重置。
4. 直方图/自动调整第一遍全局统计、第二遍应用，适配阴影发光等样式边界。

相关文件（新增路径为建议，实施前核对）：
- src/render/tiledFilterPipeline.ts（新增）
- src/render/filterPipeline.ts
- src/render/layerEffects.ts
- src/filters/
- src/imaging/layerAdjustments.ts
- src/layers/PropertiesPanel.tsx

依赖与顺序：无硬依赖。推荐按总计划顺序实施；可依据本文契约/固定夹具先开发，不将推荐顺序写成开始阻塞。

测试：先建立针对行为/像素/生命周期的失败用例，按验收标准实现并复测；相关测试通过后执行npm test -- --run、npm run build、vibeplan check；涉及Rust时执行cargo test --manifest-path src-tauri/Cargo.toml，桌面入口/分发变化时补npm run build:desktop和真实桌面测试。未执行/跳过不记为通过。

估算理由：4个AI辅助整数日，含理解、实现、测试和修复；跨模块状态与像素/资源生命周期验证需要多轮对照。
风险与边界：遵守总方案预算、格式能力和旧功能兼容边界；新发现超出范围的需求先记录，不顺带扩展。
详细方案：docs/superpowers/plans/2026-11-18-large-image-loading.md

共同约束：原件/无损工作像素/显示预览分离，不静默降采样编辑或导出；预算与取消贯穿生命周期。新增/修改窗口复用FloatingSurface或AnchoredWindow，Portal挂载、标题可拖动且右上角关闭；复选框复用Checkbox，工具参数栏按公共样式隐藏滚动条。实施前读取最新任务上下文、上传详细计划并捕获Git基线；保留现有无关改动，不自动提交/推送。报告真实changedFiles、测试命令/退出码/逐条证据及剩余问题，不虚报性能、工时或完成。

验收标准：

1. 每项已注册调整/滤镜有整图与分块像素对照，不能只验证入口存在。
2. 跨块模糊、锐化、降噪、阴影/发光无接缝；滤镜链halo覆盖充分且不越预算。
3. 径向中心、噪声种子、形变采样与全局统计不因图块划分改变。
4. 预览/应用/取消/撤销与保存恢复一致，ICC转换不重复且不丢alpha。

### LI15 合并、智能对象、软打样与源消费者兼容

字段：feature / backlog / P2 / 估算4日 / dueDate=null / 父项：LI / 硬依赖：无 / 验收模式：继承项目。

目标与范围：闭合图层合并、智能对象、批处理、缩略图和色彩/高精度源消费者，防止旁路整图回退。

实施步骤：
1. 审计LI01清单中source读取，统一resolver和区域渲染；普通图片legacy路径仍可用。
2. 合并/栅格化输出不可变图块资源，智能对象源编辑/链接实例按源版本更新。
3. 适配批处理、缩略图、软打样等消费者并保留现有ICC/CMYK/高精度语义。
4. rgba16/rgba32f/RAW超大图未纳入首版扩展时保留现有能力并明确新增边界，不降8位冒充支持；需要扩大范围时单独确认。

相关文件（新增路径为建议，实施前核对）：
- src/document/smartObjects.ts
- src/document/segmentedMerge.tsx
- src/document/groupTransforms.tsx
- src/render/precisionAsset.ts
- src/render/precisionScene.ts
- src/color/softProof.ts
- src/batch/
- src/layers/

依赖与顺序：无硬依赖。推荐按总计划顺序实施；可依据本文契约/固定夹具先开发，不将推荐顺序写成开始阻塞。

测试：先建立针对行为/像素/生命周期的失败用例，按验收标准实现并复测；相关测试通过后执行npm test -- --run、npm run build、vibeplan check；涉及Rust时执行cargo test --manifest-path src-tauri/Cargo.toml，桌面入口/分发变化时补npm run build:desktop和真实桌面测试。未执行/跳过不记为通过。

估算理由：4个AI辅助整数日，含理解、实现、测试和修复；跨模块状态与像素/资源生命周期验证需要多轮对照。
风险与边界：遵守总方案预算、格式能力和旧功能兼容边界；新发现超出范围的需求先记录，不顺带扩展。
详细方案：docs/superpowers/plans/2026-11-18-large-image-loading.md

共同约束：原件/无损工作像素/显示预览分离，不静默降采样编辑或导出；预算与取消贯穿生命周期。新增/修改窗口复用FloatingSurface或AnchoredWindow，Portal挂载、标题可拖动且右上角关闭；复选框复用Checkbox，工具参数栏按公共样式隐藏滚动条。实施前读取最新任务上下文、上传详细计划并捕获Git基线；保留现有无关改动，不自动提交/推送。报告真实changedFiles、测试命令/退出码/逐条证据及剩余问题，不虚报性能、工时或完成。

验收标准：

1. 工具/source消费者清单逐项有实际验证，不能通过遗留Data URL旁路再解码巨幅原图。
2. 合并/栅格化像素与参考一致，原图层撤销恢复且不复制整幅PNG字符串。
3. 智能对象、链接实例、批处理及缩略图保留资产身份与版本，不出现过期覆盖。
4. 普通范围内软打样/CMYK/高精度/RAW回归通过；超大图位深/格式能力明确，原件不被静默降采样。

### LI16 AI、OCR、修复和超分的区域资源接入

字段：feature / backlog / P2 / 估算3日 / dueDate=null / 父项：LI / 硬依赖：无 / 验收模式：继承项目。

目标与范围：将现有AI及视觉流程接到区域像素和稳定资产版本，保留服务尺寸限制和候选结果语义。

实施步骤：
1. 按服务契约导出选区或局部参考图，原图坐标与请求像素坐标可逆对应。
2. 扩图/修复/超分保持重叠、mask、候选和取消语义，采纳结果生成无损新版本。
3. 绑定documentId/contentRevision/layerId/assetRevision，请求期间变化拒绝旧结果提交。
4. 对固定响应执行离线契约测试；真实付费/外部模型调用另行获得相应授权与证据。

相关文件（新增路径为建议，实施前核对）：
- src/ai/context/editorContext.ts
- src/ai/maskedEdit/
- src/ai/outpaint/
- src/ai/tools/restorationTools.ts
- src/ai/vision/
- src/ai/imaging/tiledInference.ts

依赖与顺序：无硬依赖。推荐按总计划顺序实施；可依据本文契约/固定夹具先开发，不将推荐顺序写成开始阻塞。

测试：先建立针对行为/像素/生命周期的失败用例，按验收标准实现并复测；相关测试通过后执行npm test -- --run、npm run build、vibeplan check；涉及Rust时执行cargo test --manifest-path src-tauri/Cargo.toml，桌面入口/分发变化时补npm run build:desktop和真实桌面测试。未执行/跳过不记为通过。

估算理由：3个AI辅助整数日，含理解、实现、测试和修复；跨模块状态与像素/资源生命周期验证需要多轮对照。
风险与边界：遵守总方案预算、格式能力和旧功能兼容边界；新发现超出范围的需求先记录，不顺带扩展。
详细方案：docs/superpowers/plans/2026-11-18-large-image-loading.md

共同约束：原件/无损工作像素/显示预览分离，不静默降采样编辑或导出；预算与取消贯穿生命周期。新增/修改窗口复用FloatingSurface或AnchoredWindow，Portal挂载、标题可拖动且右上角关闭；复选框复用Checkbox，工具参数栏按公共样式隐藏滚动条。实施前读取最新任务上下文、上传详细计划并捕获Git基线；保留现有无关改动，不自动提交/推送。报告真实changedFiles、测试命令/退出码/逐条证据及剩余问题，不虚报性能、工时或完成。

验收标准：

1. 区域请求输入像素/方向/ICC符合服务契约，回贴位置和尺寸精确，不把显示缩略图当原图。
2. 大图本地支持与模型服务限额分开反馈，超限不静默缩小整个作品。
3. 候选预览/采纳/撤销/保存恢复和局部失败重试通过真实契约响应测试。
4. 异步过期/取消不得污染文档，无外部付费调用证据时不宣称模型质量已验证。

### LI17 原尺寸分块导出与原生流式编码

字段：feature / backlog / P2 / 估算4日 / dueDate=null / 父项：LI / 硬依赖：无 / 验收模式：继承项目。

目标与范围：按固定场景快照分块/条带合成，原生编码输出，解除对整幅浏览器Canvas的依赖。

实施步骤：
1. 按目标输出区域解析对象与输入块，合成有限区域并顺序传给原生编码器。
2. 验证PNG/JPEG scanline路径，必要时用受控临时tiled TIFF承接中间结果并核算磁盘。
3. WebP按实际编码器预算与尺寸限制明确能力，不假定可流式；普通TIFF新UI入口不默认为本批范围。
4. 固定内容版本导出，临时目标原子替换，支持取消/磁盘不足；ICC、alpha、EXIF及格式限制明确。

相关文件（新增路径为建议，实施前核对）：
- src/render/tiledExport.ts（新增）
- src-tauri/src/image_export.rs（新增）
- src/render/exportImage.ts
- src/render/serializeExport.ts
- src/render/ExportDialog.tsx

依赖与顺序：无硬依赖。推荐按总计划顺序实施；可依据本文契约/固定夹具先开发，不将推荐顺序写成开始阻塞。

测试：先建立针对行为/像素/生命周期的失败用例，按验收标准实现并复测；相关测试通过后执行npm test -- --run、npm run build、vibeplan check；涉及Rust时执行cargo test --manifest-path src-tauri/Cargo.toml，桌面入口/分发变化时补npm run build:desktop和真实桌面测试。未执行/跳过不记为通过。

估算理由：4个AI辅助整数日，含理解、实现、测试和修复；跨模块状态与像素/资源生命周期验证需要多轮对照。
风险与边界：遵守总方案预算、格式能力和旧功能兼容边界；新发现超出范围的需求先记录，不顺带扩展。
详细方案：docs/superpowers/plans/2026-11-18-large-image-loading.md

共同约束：原件/无损工作像素/显示预览分离，不静默降采样编辑或导出；预算与取消贯穿生命周期。新增/修改窗口复用FloatingSurface或AnchoredWindow，Portal挂载、标题可拖动且右上角关闭；复选框复用Checkbox，工具参数栏按公共样式隐藏滚动条。实施前读取最新任务上下文、上传详细计划并捕获Git基线；保留现有无关改动，不自动提交/推送。报告真实changedFiles、测试命令/退出码/逐条证据及剩余问题，不虚报性能、工时或完成。

验收标准：

1. 支持范围内大图原尺寸导出无需完整Canvas/纹理或整幅Base64，峰值内存/磁盘按预算记录。
2. 独立解码器校验输出尺寸、位深/ICC、alpha、图层/文字/效果关键像素，不仅检查文件非空。
3. 导出期间修改不会混用作品版本，取消/写盘失败保留原目标和文档。
4. PNG/JPEG/WebP逐项公布真实格式和内存限制；未完成路径不能计为全面适配完成。

### LI18 全流程性能、资源压力与故障回归验收

字段：feature / backlog / P2 / 估算3日 / dueDate=null / 父项：LI / 硬依赖：LI04、LI06、LI07、LI09、LI10、LI12、LI13、LI14、LI15、LI16、LI17 / 验收模式：继承项目。

目标与范围：验证打开—编辑—撤销—保存—恢复—导出全链路，形成可人工验收的证据报告。

实施步骤：
1. 运行LI01冻结样本/工具矩阵，至少保留5次无应用缓存和20次暖运行，区分OS缓存并报告样本量。
2. 测试16标签、反复开关/取消、缓存淘汰、工作进程退出、源变化、磁盘满与恢复。
3. 统计WebView/Tauri/工作进程RSS、像素账本、显示资源估算、临时磁盘高水位。
4. 运行项目全量检查并对每条标准提交证据；未达性能或功能项记录剩余问题，不能以模拟结果交付。

相关文件（新增路径为建议，实施前核对）：
- scripts/benchmark-large-images.mjs
- docs/verification/large-images/
- src/assets/*.test.ts（新增）
- src/render/tiled*.test.ts（新增）
- src/document/projectContainer.test.ts（新增）

依赖与顺序：硬前置（本项消费真实交付物，缺少则无法开展有效验收）：
- LI04：实际快速导入入口
- LI06：实际v4保存/重开
- LI07：实际恢复与版本管理
- LI09：实际大图视口
- LI10：实际区域场景合成
- LI12：实际局部工具适配
- LI13：实际跨块选区/填充
- LI14：实际滤镜与统计
- LI15：实际高级源消费者
- LI16：实际AI区域接入
- LI17：实际原尺寸导出

测试：先建立针对行为/像素/生命周期的失败用例，按验收标准实现并复测；相关测试通过后执行npm test -- --run、npm run build、vibeplan check；涉及Rust时执行cargo test --manifest-path src-tauri/Cargo.toml，桌面入口/分发变化时补npm run build:desktop和真实桌面测试。未执行/跳过不记为通过。

估算理由：3个AI辅助整数日，含理解、实现、测试和修复；跨模块状态与像素/资源生命周期验证需要多轮对照。
风险与边界：本项范围就是集成验收，缺少上述真实交付物时不能开工并获得有效全链路证据；mock仅用于其他任务开发测试，不替代本项。
详细方案：docs/superpowers/plans/2026-11-18-large-image-loading.md

共同约束：原件/无损工作像素/显示预览分离，不静默降采样编辑或导出；预算与取消贯穿生命周期。新增/修改窗口复用FloatingSurface或AnchoredWindow，Portal挂载、标题可拖动且右上角关闭；复选框复用Checkbox，工具参数栏按公共样式隐藏滚动条。实施前读取最新任务上下文、上传详细计划并捕获Git基线；保留现有无关改动，不自动提交/推送。报告真实changedFiles、测试命令/退出码/逐条证据及剩余问题，不虚报性能、工时或完成。

验收标准：

1. 基准报告含环境/逐次原始数据、首帧/适窗/100%/editReady/准备/导出阶段、P50/P95/失败。
2. 候选目标经LI01/LI02校准后逐项判定；JPEG与PNG/TIFF分组，不将所有200MB图片宣称秒开。
3. 全生命周期无半事务/过期写入/不可恢复丢失或无主资源持续增长，故障测试可复现。
4. npm test -- --run、npm run build、npm run build:desktop、cargo test --manifest-path src-tauri/Cargo.toml、vibeplan check有真实结果；跳过/失败不算通过。

### LI19 干净机器打包、平台分发与发布能力说明

字段：feature / backlog / P2 / 估算2日 / dueDate=null / 父项：LI / 硬依赖：LI18 / 验收模式：继承项目。

目标与范围：在macOS/Windows验证图像引擎和二进制项目分发，提交发布准备材料，不自动发布。

实施步骤：
1. 锁定最小编解码依赖、目标架构和动态库，整理许可证/签名/加载路径。
2. 使用无全局libvips的干净机器测试打开、图块、编辑、保存、恢复及导出。
3. 与LI18证据比对平台差异，输出格式/尺寸/位深/浏览器能力和已知限制。
4. 提供回退开关与故障定位信息；仅制作本地/CI构建，不自动推送、部署或正式发布。

相关文件（新增路径为建议，实施前核对）：
- src-tauri/tauri.conf.json
- src-tauri/Cargo.toml
- src-tauri/image-worker/
- 项目现有平台构建工作流
- docs/verification/large-images/release-readiness.md（新增）

依赖与顺序：硬前置（本项消费真实交付物，缺少则无法开展有效验收）：
- LI18：当前实现通过全链路验证的报告和构建版本

测试：先建立针对行为/像素/生命周期的失败用例，按验收标准实现并复测；相关测试通过后执行npm test -- --run、npm run build、vibeplan check；涉及Rust时执行cargo test --manifest-path src-tauri/Cargo.toml，桌面入口/分发变化时补npm run build:desktop和真实桌面测试。未执行/跳过不记为通过。

估算理由：2个AI辅助整数日，含理解、实现、测试和修复；范围相对聚焦，但仍需行为/平台验证；无排期和实际工时含义。
风险与边界：最终平台验收必须绑定LI18验证过的实现及结果；可以提前准备构建脚本，但不以此代替本项最终交付。
详细方案：docs/superpowers/plans/2026-11-18-large-image-loading.md

共同约束：原件/无损工作像素/显示预览分离，不静默降采样编辑或导出；预算与取消贯穿生命周期。新增/修改窗口复用FloatingSurface或AnchoredWindow，Portal挂载、标题可拖动且右上角关闭；复选框复用Checkbox，工具参数栏按公共样式隐藏滚动条。实施前读取最新任务上下文、上传详细计划并捕获Git基线；保留现有无关改动，不自动提交/推送。报告真实changedFiles、测试命令/退出码/逐条证据及剩余问题，不虚报性能、工时或完成。

验收标准：

1. macOS/Windows目标平台有实际安装包与干净机测试记录，缺少某平台实机证据时明确未完成。
2. 应用不依赖开发机全局库，签名/动态库查找和许可证清单可核对。
3. 发布能力说明与真实通过矩阵一致，未适配WebP/高精度/RAW等边界不被隐去。
4. 只交付发布准备和人工验收材料；未得到额外授权不自动发布/提交/推送。

## 创建与维护步骤

1. 用户确认本批完整范围；本次确认只创建任务，不授权启动、自动验收、提交或发布。
2. 恢复CLI登录，运行task:list，对候选父项及相关任务运行task:context，核对同范围未完成项。
3. 如存在合适父项/重复项，展示复用映射和创建数量调整；不把本批静默附加到in_review/done/cancelled任务。
4. 运行 `vibeplan task:create-plan --file .vibe/task-creation-large-images-2026-11-18.json` 预览并校验。
5. 范围确认且去重完成后，同一文件加 `--approve` 创建；保存CLI receipt，部分失败先核对receipt和云端状态，不盲目重建。
6. 返回完整key→云端ID映射、父子/依赖核对结果与项目链接；实施前再上传逐项详细计划。

## 本次记录

仅新增创建JSON与本预览，不修改应用代码或原有任务。已运行 `vibeplan task:create-plan --file .vibe/task-creation-large-images-2026-11-18.json`，退出码0，返回mode=preview，未添加--approve、未创建云端记录；另以Python校验20项字段、19个子项、58日汇总、12条依赖、引用完整和无环，检查通过。业务测试/性能仍为未执行。`vibeplan task:list`返回未登录/登录过期，云端去重未完成；登录失败不代表无同范围任务，不据此擅自判定新总目标一定需要创建。
