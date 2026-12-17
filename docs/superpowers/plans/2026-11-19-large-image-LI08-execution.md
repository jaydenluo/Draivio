# LI08 无损图块与磁盘预算执行计划

任务6ee8d29c-fda1-4df5-8570-9f9c115cae25，基线8455b704e305be877d363234162a4b3754dd262f。整批授权有效，保留既有改动，不提交/推送。

目标：从真实原件按有限工作集生成和读取无损工作图块/LOD，完整缓存原子发布，显示缓存与工作像素分离。复用LI02实测512px tiled pyramidal BigTIFF起点，不把建议尺寸当全格式最优。

步骤：先写真实奇数边界/各级尺寸/像素对照、LOD索引、缓存取消与损坏重建、空间不足引用保护测试。对JPEG/PNG/striped TIFF每导入只建立一个顺序缓存任务，多级由单次tiffsave流水线生成，不能每块重新全解码原图。tiled/pyramidal TIFF先探测原生块/页布局和颜色精度，若原件符合已验证能力直接读取已有块；普通源页数与金字塔LOD明确区分，未支持多页明确拒绝。

索引显式记录每级真实width/height、IFD/subIFD、tileSize、sampleType、bands、alpha、ICC哈希；level L采用ceil(W/2^L)，测试实际libvips pyramid缩小的奇数边尺寸，必要时规范化而非猜测。图块key包含asset/revision/cacheVersion/LOD/坐标/工作配方，显示另加display transform。精确区域与编辑走level0无损像素；禁止有损显示图回流。大图首版RGBA8，u16/f32不通过默认PNG转换伪装支持。

缓存先写独立staging与索引，全部写完同步并原子发布；完整cache未ready不向前端暴露半成品，预览仍可显示。取消/worker崩溃清理本任务临时项，重启可根据原件重建；持久原件和工作差分不由cache LRU删除。读持lease，边界溢出严格checked，限制tile响应字节/并发/内存、磁盘scratch和提交缓存空间；不足时保留原件并结构化失败，不盲目扩大预算。

相关文件：src-tauri/src/image_tiles.rs、native worker tile/region/LOD支持、image_assets/image_protocol；src/assets/tileTypes.ts/tileClient.ts。实际native helper使用源句柄避免filename option注入，协议仍返回opaque资源。后续LI09调度和LI11事务使用此typed接口。

验收：4ce52dd1-c6bd-4942-9b19-af02e3e5b2d7→原生块读取/普通格式一次顺序准备；76549f8e-4e1c-4b60-825a-2fd46f226a24→奇数边与各级像素/预览非权威；f9fa395b-6376-4a16-904e-ed8df8288b65→原子发布/取消/重启；62704458-94f6-4673-85ac-6b25aa32e63a→空间不足/LRU引用保护与真实高水位。

检查：真实fixture→cache→每级/边缘tile独立Pillow/原生像素参考、读取数/准备次数计数、故障注入；Rust/Node/TS针对测试、cargo test、npm build/build:desktop、vibeplan check。600MP真实资源高水位和IO数据保留，单进程RSS不可冒充全应用峰值；不能只检查输出非空。推荐LI03/05后串行worker，无云端硬依赖，最多三次尝试，未测平台/功能明确not_run。
