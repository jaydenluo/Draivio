# LI01 大图样本、基线与消费者审计

本目录记录**现有行为的测量设施**，没有扩大应用支持上限，也没有实现原生大图解码/图块编辑。`baseline.json` 的 `not_run` 不能算性能通过。

## 复现

要求 Python3 + Pillow（本次11.3.0）、Node；可选 vips CLI。所有样图为本地合成 CC0，不含用户图片。大文件放在临时目录，不放进 Git。

```sh
python3 -m unittest discover -s scripts/large-images -p '*_test.py'
node --test scripts/large-images/baseline.test.mjs
python3 scripts/large-images/fixtures.py --output /tmp/draivio-large-images-new --full --budget-mib 512
node scripts/benchmark-large-images.mjs --manifest /tmp/draivio-large-images-new/manifest.json --runs 3 --output /tmp/large-image-baseline.json
node scripts/large-images/capabilities.mjs
```

`--output` 样图目录必须空，防止覆盖既有资产。非 full 模式使用 `--budget-mib 64`，仅产生像素参考/故障文件；full模式预检512MiB自由磁盘，流式PNG/TIFF逐行写入，JPEG仅8MP且不超过32MP设计上限。实际准备耗时见manifest；它没有混入基准时延。包含16个文件：8/32/100/300/600MP、50.04/100.08/200.08MB未压缩TIFF、65535×17长条、257×129奇数边界、透明RGBA、16位PNG、sRGB ICC/EXIF6 JPEG、baseline/progressive JPEG，以及伪PNG、截断PNG、缺内容JPEG。

`manifest.json` 为本次真实文件记录。SHA256/字节校验采用流式读取并拒绝相对路径逃逸、绝对路径和符号链接逃逸；每次基准都先校验。格式、尺寸由独立Pillow头读取观测，不以文件扩展名猜合法文件。ICC profile的创建时间可能导致跨运行JPEG校验和变化；因此以每次生成的manifest为权威，不承诺跨运行字节完全一致。像素公式/尺寸可复现。

## 本次观测和解释

`baseline.json` 保留每次命令的实际退出码、stderr/stdout、逐次操作时延和进程墙钟时延、操作系统/CPU/内存/Node/Python、每阶段统计。每个文件每阶段3次，全新Pillow进程；OS页缓存未清理且不可控，因此**没有冷缓存/真实应用暖缓存结论**。P50/P95为成功观测值的 nearest-rank，3次的P95实际上是最大值，仅作描述，不构成稳定验收。坏图拒绝的时延不混入正常成功时延。`peakRssBytes`来自各子进程实际ru_maxrss，包含Python/Pillow运行时，不是Tauri/WebView峰值。

inspect只读头；合法头并不代表完整文件可解码。故障图允许inspect成功或明确解码拒绝；decode必须出现明确Pillow解码拒绝，任意异常、超时、无效JSON、错误进程退出不能当作预期成功。超过32Mi像素的decode记录预算`not_run`，避免在基线阶段创建600MP全幅RGBA。T_firstPreview、T_fitQuality、100%视口、T_editReady、保存、恢复、导出全部`not_run`：本次没有真实应用/WebView绘制观测，不能用Pillow探测或URL返回代替。

## 工具与 source 消费者

`capabilities.json`包含与ToolId类型联合独立比对的完整45项工具注册结果及逐文件矩阵（含行号/文本、内容SHA、原件/工作像素/显示预览角色、LI04–LI17迁移归属、排除理由）。扫描生产src/**/*.ts(x)及src-tauri/src/**/*.rs，排除测试与声明，显式追踪无source关键字的恢复、项目工作区、几何预算和batchIO模块。`capability-assignments.json`逐文件维护归属，新增候选若未归类会失败。全文匹配会捕捉provider来源、支付二维码、selection几何source等，已经逐项标注排除或几何角色；扫描命中数量不能代表已支持大图的工具数。

这是一份静态迁移清单：源资源引用和几何路径可审计，工具的实际大图像素行为仍需后续任务逐项验证。CanvasViewport同时涉及多个工具，主归属LI12，跨任务调用应结合行级证据检查；矩阵不能替代运行时测试。当前限制分属documentGeometry、rasterTools、scheduler、export、项目和恢复存储，不可只提高某一个上限。

## 冻结首版范围及候选目标

首版新增大图编辑目标为桌面单页RGBA8：JPEG baseline/progressive、PNG RGB/RGBA及单页TIFF；16位PNG作为兼容样例保留原件，不代表首版超大图高精度完整编辑支持。多页/动画、RAW/CMYK/特殊ICC/高精度编辑不得静默降级。原件、无损工作像素、显示预览相互区分，预览不得成为编辑/导出权威。桌面与浏览器能力单独验收。

候选（均**未测**）：文件接入反馈P95≤100ms；baseline JPEG首次可见预览目标P50≤1s/P95≤2s（锁定设备/像素与文件组后验收）；有效缓存重开/固定100%视口P95≤300ms；无IO拖放帧P95≤33ms；局部笔刷首次反馈≤50ms；协作取消≤500ms。PNG、striped TIFF、progressive JPEG首次预览需要独立统计后定门槛，不能直接承诺200MB秒开。稳定验收至少5次无应用缓存和20次暖缓存；记录失败、样本量、内存/磁盘/缓存状态和独立准备时间。

## 剩余证据

- 本次vips不可用，真实tiled/pyramidal TIFF在manifest.optional明确not_run；安装后重新生成可补齐。BigTIFF/多压缩策略未覆盖。
- ICC仅sRGB且EXIF仅方向6，尚无DisplayP3/CMYK、EXIF1–8完整方向/实际色彩和方向对照。
- 未覆盖伪造尺寸/整数溢出/巨大ICC/多页异常/源文件变化/解码炸弹、1像素边缘、100000×2000长条、多文档/16标签压力、磁盘满、真实取消/进程退出与恢复。
- 受预算跳过的大图全解码以及全部应用绘制/编辑/保存恢复/导出阶段仍需LI02及LI04–LI19补齐；Windows、真实macOS WebView、干净机器分发没有实测证据。
- 无应用端新功能交付声明、无实际工时推算、无提交/推送。本次测试命令结果以执行记录及父任务报告为准。

## 修复审计：固定负载与未冻结边界

静态扫描增加PixelImage、PixelBuffer、RasterSurface、Uint8Array/Uint8ClampedArray、ArrayBuffer/arrayBuffer、Base64 btoa/atob、invoke和原生读写别名，并显式trace没有这些字面的processingWorker整图消息。每个工具新增`referencePixelPaths`和`currentBudget`，明确几何操作不独立分配像素、共享预算继承及局部修复更小的4,194,304像素预算；这些说明是当前路径的限制，不是已经通过大图兼容测试。别名/动态IPC仍需下游运行证据，词法扫描不证明不存在隐藏全幅分配。

后续测量必须把负载冻结在每次报告中：设备分组记录操作系统/架构、CPU、RAM、GPU/WebView版本、磁盘型号与存储位置、电源状态；桌面与浏览器分组。固定100%视口建议先选择1920×1080 CSS像素、DPR1与DPR2独立组；初始tile候选512×512，记录实际相交tile及overscan数量、总请求像素、层数、halo和缓存命中。DPR1未加overscan可见tile通常为12–20块，不能在不同相位/边缘/遮挡下假定恒定；正式比较需要固定图像坐标及实际tile ID集合，后续tile尺寸选型若改变，另建组而非混合统计。本次没有真正调度器/tile观测，因此这些组全部未测。

局部笔刷负载候选固定文档30000×20000（600MP）、单RGBA8层、原图坐标半径32px、100个点/秒、持续2秒的跨块轨迹；记录笔刷类型、采样层数、tile触达/事务数量、首次反馈和最终提交分别耗时。滤镜/复杂蒙版/多层组另列，不能将几何平移数字当成编辑性能。600MP平移缩放候选资源目标为**应用进程+WebView/GPU相关可归因进程+解码工作进程 combined peak RSS≤1GiB**；定义采样间隔与进程树/共享内存口径，磁盘缓存和GPU纹理用量另列，不能仅报告Pillow子进程RSS。当前此指标未测，也没有通过结论。

首版RGBA8新增大图能力的**最大边长/最大总像素及各格式接入范围尚未冻结**，须LI02真实解码、内存、取消和平台验证后校准；600MP是压力样本/候选目标而非已经承诺支持的上限。现有16384边/32Mi文档像素等预算仍是当前应用限制，不能通过文档提高。LI01要求的完整应用基线与最终范围证据仍未通过，文档补全不等于验收完成。

修复尝试3明确区分：background-eraser通过CanvasViewport→eraseBackground/rasterTools，继承16,777,216像素整图限制，**不适用**contentFill的4,194,304/16,384限制；cutout通过CanvasViewport→rasterizeSvgPixels→imaging/enhancement.removeBackground→imageToPng，主体识别服务是不同路径。probe先独立打开文件，打开/权限/文件不存在及带OS errno的IO错误记录resource_io_error，不算坏图正确拒绝；真实不存在文件和chmod000权限用例已执行，合法文件内容无法识别另作为decode_rejected测试。
