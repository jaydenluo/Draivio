# LI02 图像引擎验证执行计划

任务e6735cf2-be32-4693-b3b4-6cb7276af7d0；用户已授权全部实施。Git基线8455b704e305be877d363234162a4b3754dd262f；共享无关改动保留。

目标：通过真实样图验证libvips缩小解码、顺序访问、原生图块、颜色/方向及取消/资源成本，并冻结生产worker/协议/缓存/编码契约。

步骤：先建立真实图像探测与输出对照测试；安装开发验证libvips，记录版本/loader与动态库。复用LI01样图，新增tiled/pyramidal TIFF，按256/512/1024 tile对比吞吐/磁盘/内存。分别测JPEG baseline/progressive shrink、PNG sequential、TIFF tiled/striped读取。探测方向、ICC、alpha与16位/浮点保留，源字节保持不变。独立进程验证真实取消/超时与临时文件清理；FFI仅在有实际实现及运行时才与进程对比，不拿CLI调用冒充FFI结果。测试Tauri资源协议最小边界/平台scheme并说明缺少真实WebView时的not_run。冻结可实现的缩小预览、顺序缓存、区域读取、任务事件和编码sink接口。

文件：scripts/large-images/engine-spike.*、src-tauri/image-worker/（隔离验证crate）、docs/verification/large-images/engine-spike.md及原始数据。与LI01串行实现，主控另行独立复核。

检查：真实fixture→预览/图块的metadata/SHA/像素对照、内存/磁盘/取消测试；新增代码对应Node/Rust测试；npm run build；vibeplan check。Windows/干净机/签名和实际WebView不可用时标注not_run与阻塞，不扩预算或用mock冒充。

验收对应：真实样图证明成本；明确worker/region/tile/流式输出契约与方案取舍；开发机依赖与生产分发分开验证；报告许可证及未完成平台证据。只有证据齐全才提交success，缺实机或关键路径时报告blocked/failed并继续独立任务。
