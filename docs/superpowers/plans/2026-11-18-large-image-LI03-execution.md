# LI03 原生图片服务执行计划

任务：1c4c0a93-e0a5-46b0-a848-4c6e6159509f；Git 基线8455b704e305be877d363234162a4b3754dd262f。用户已授权整批实施，不提交/推送。共享工作区既有改动保留。

目标：在 Tauri 主进程外探测/解码图像，以小型元数据和受控二进制资源引用支持前端；建立真实取消、超时、崩溃和源变化处理。

实施前读取 LI02 的真实验证结果。实现顺序：先为协议解析/路径越权、资源租约、任务过期/取消与尺寸溢出建立失败测试；建立独立 Rust image-worker 的有界 stdin/stdout 消息与文件输出；服务端仅启动受信任 worker，可配置开发路径但生产路径只能是已打包资源，不允许任意命令。接入 rfd 选择的路径转化为会话令牌，HTML File 不伪造绝对路径。探测 JPEG/PNG/TIFF 元数据、页数/位深/方向/ICC 预算，未支持格式明确返回错误。

预览与流式复制/强哈希分开调度。临时命名空间每次导入独立，哈希完整前不得跨导入共享。源文件前后签名变化取消预览和导入，禁止发布旧版本。任务完成须原子发布文件；失败只清理本任务临时目录。取消排队任务并终止运行子进程，超时强制回收，不阻塞 Tauri UI。

注册异步 imageasset 协议：仅解析 session/asset/revision/resource 标识，不接收文件系统路径；请求资源必须持有会话 lease 且发布完成；限制并发、请求大小、坐标与缓存头。前端 client 明确 metadata/preview/work pixels，URL 不写入文档与 undo。验证 CSP 和 convertFileSrc 自定义 scheme 映射；平台 WebView 实测缺失必须 not_run，不能用单元测试冒充。

文件：src-tauri/image-worker/、src-tauri/src/image_assets.rs、image_protocol.rs、lib.rs、必要 Cargo 配置；src/assets/imageAssetTypes.ts、imageAssetClient.ts及测试。与其他 worker 串行写入。

验收映射：a2e96841-100a-480c-a5db-55f4d75f9318→真实三格式接入、小型IPC；fdc6b671-fb89-45bc-bbff-fd219cf4f31d→临时/持久身份与强哈希隔离；ae004180-1f5f-4d15-ad6f-daa616f27b72→取消/超时/崩溃/源变故障注入；b3f59176-3e21-41e3-8e15-af1007cb25bc→恶意URL/边界测试及真实平台图片加载。

验证：独立 worker cargo test、cargo test --manifest-path src-tauri/Cargo.toml、前端针对性 Vitest、npm run build、npm run build:desktop、vibeplan check；使用 LI01 真实样图运行 worker，保存实际结果。只有实际运行的检查才填写 passed。整体 npm test -- --run 留到集成阶段，相关回归按改动及时执行。

依赖：无云端硬依赖；推荐顺序 LI02 后。开发机 brew 库不算生产分发。Windows、签名、干净机器与特定 WebView 不可用时留下证据缺口，不扩大支持承诺。最多三次实现/修复尝试，失败记录具体问题后继续可独立推进的工作。
