# LI02：原生 libvips 隔离验证与交接契约

任务：e6735cf2-be32-4693-b3b4-6cb7276af7d0。范围为引擎 spike；未接入产品、未修改 LI01 文件、未提交 Git。开发机 macOS arm64、Homebrew libvips 8.18.7。**可证明本机引擎可行，不能证明发行包已可用；完整 LI02 验收仍有阻塞。**

## 可复现入口与证据

在仓库根目录执行，先用 LI01 的 `fixtures.py --full --budget-mib 512` 准备独立空目录。已使用的冻结语料在 `/tmp/draivio-large-images`；不重新生成或改写 LI01 清单。

```sh
sh scripts/large-images/engine-spike-build.sh
node --test scripts/large-images/engine-spike.test.mjs
node scripts/large-images/engine-spike-benchmark.mjs
python3 scripts/large-images/engine-spike-pixels.py
python3 scripts/large-images/engine-spike-boundaries.py
```

可用 `LI_ENGINE`、`LI_FIXTURES`、`LI_OUTPUT` 指定本机路径。C 源直接调用 `vips_thumbnail`、`vips_image_new_from_file`、`vips_extract_area`、`vips_tiffsave`、`vips_pngsave`，是真实 native FFI，不是调用 `vips` CLI 冒充 FFI。`engine-spike.mjs` 只是离线 Node supervisor；**生产 Rust supervisor、Tauri 命令、WebView 与打包不在此实现中**。构建脚本不下载或偷偷回退另一套解码器。

证据文件：

- `engine-spike-results.json`：逐任务 wall/native 时间、native peak RSS、输出字节数、期望/实际状态、24 个真实 tiled pyramidal BigTIFF 缓存及区域读取；最终 `completed=true` 才可用于验收。
- `engine-spike-pixels.json`：独立 Pillow 像素参考。大图区域由 LI01 确定性像素公式生成，避免 oracle 自己整图分配 600MP。JPEG 允许独立解码器最大通道差 4；非 JPEG 对照逐像素字节相等，不能将 JPEG 的容差称为原图编码逐字节无损。
- `engine-spike-tests.tap`：8 个真实测试，包含坏 PNG 预览拒绝、缺 native runtime、真实取消/超时与资源 URL 边界。
- `engine-spike-lifecycle.json`：600MP PNG 任务在 native operation 已开始且 `.partial` 已写入后被 SIGKILL；250ms deadline/取消约 260ms 返回，临时文件和每 job TMPDIR 均清理。杀死进程后无法取得 native 最终 getrusage，取消任务没有虚构 peak RSS。
- `engine-spike-boundaries.json`：float32 TIFF 精确无损缓存，PNG 导出/工作区域拒绝隐式降精度。
- `engine-spike-negative-gates.json`：真实缺运行库令 benchmark exit 1；失败 region 输入令 oracle exit 1。基础设施错误不能当作预期坏图拒绝，失败输出不能被 oracle 静默跳过。
- `engine-spike-jpeg-shrink.log`：baseline/progressive JPEG 均实际选择 JPEG loader、factor 2 pre-shrink 与 EXIF orientation 6；512 长边的原生 trace。
- `engine-spike-runtime.json`：真实 `otool -L`、已安装版本/配方许可证与未测发行项。

`metadata` 只读头信息，截断 PNG 可能仍有合法宽高；这是头信息成功，不等于整图有效。所有格式的 thumbnail 都指定 `fail_on=TRUNCATED`；invalid/empty/truncated 的解码必须失败。benchmark 对正常图所有操作强制 ready，对坏图 thumbnail 强制 failed 且 exit code 只能是 native 1/65；缺库、超时、signal 一律不能充当“正确拒绝”。原始 JSON 会记录头信息允许成功或失败的区别。

## 测量解释与选择

`wallMs` 含 Node spawn/进程启动；`nativeMs` 含 libvips 初始化及加载插件；两者都**不是首屏显示时间**。RSS 是单次 native 进程的 `getrusage(RUSAGE_SELF).ru_maxrss`，macOS 本机单位字节。64MiB 是 libvips cache 上限，绝非进程 RSS 硬上限。`inputBlocks/outputBlocks` 本机经常为 0，不能据此声称没有 IO 或精确读了多少字节。磁盘列为已提交编码缓存字节数，不是峰值临时磁盘；峰值磁盘 IO/字节采样尚未实现。

语料是 CC0 合成重复像素，压缩率很高；单次样本、文件系统冷热未隔离，同机其他进程存在。不能据此给任意照片/扫描件或冷启动承诺。缩略图与后续 cache 是两条独立操作，PNG 会再次扫描，未宣称只解码一次。TIFF/PNG cache 用 sequential 输入，一个 tiffsave 调用生成全部 pyramid levels；区域读取只测已完成 cache 的 level 0，不能为每块反复解码原 PNG/JPEG。

| 样图 | preview ms / RSS MiB | cache 256：ms / MiB / 文件 MiB | cache 512 | cache 1024 |
|---|---:|---:|---:|---:|
| baseline-icc-exif | 162 / 55.0 | 3422 / 42.2 / 6.77 | 2085 / 49.5 / 3.79 | 1156 / 66.9 / 2.13 |
| progressive | 199 / 77.7 | 3325 / 66.5 / 6.77 | 1998 / 72.7 / 3.79 | 1249 / 89.7 / 2.13 |
| 32mp-rgb | 191 / 80.9 | 846 / 57.3 / 1.20 | 744 / 71.7 / 0.75 | 734 / 98.6 / 0.51 |
| 200mb-gray | 311 / 69.5 | 1711 / 49.6 / 1.26 | 1664 / 60.6 / 1.22 | 1558 / 82.7 / 0.78 |
| 300mp-alpha | 2597 / 288.5 | 8807 / 172.2 / 13.41 | 8403 / 231.0 / 8.20 | 8218 / 351.5 / 5.62 |
| 600mp-rgb | 927 / 196.6 | 15158 / 135.4 / 22.05 | 13416 / 180.0 / 13.86 | 13187 / 271.1 / 9.35 |

最终 153 条记录：143 ready、5 个预期坏图解码/探测拒绝、5 次额外 source SHA 记录；24 个 pyramid cache 均 ready。缓存 level-0 区域读取 wall 中位数 84.6ms（含启动）。

100 次同进程 metadata 合计 nativeMs 54.742ms（含一次初始化），平均 0.547ms；10 次独立进程 metadata wall 中位数 73.7ms。

选择：继续使用**隔离 native worker + 512px lossless tiled pyramidal BigTIFF 工作缓存**作为 LI03 起点。256px 一般较低内存但更多图块/压缩开销；1024px 在本合成语料中更省磁盘，有的任务更快，但明显增加 RSS 和小区域读取放大。512px 是折衷起点，不是已经证明的全格式最优值。生产需支持缓存预算、磁盘不足/预检、可中断调度与基于 workload 的调整；首预览不得等待整份 cache 完成。

`metadata-loop` 直接在同一个 C 进程内连续执行 100 次 vips open/get-width/unref；另有 10 次真实独立进程 metadata。前者仍包含一次 libvips 初始化，不能把平均值叫纯 FFI 调用耗时；后者含每次初始化/插件与 spawn，不能把差值叫纯 IPC 时间。真实生产常驻 worker 的消息往返延迟尚未测量。

## 冻结的生产交接契约 v1

以下是 LI03 必须落实的 typed 边界。离线 spike 仅实现其表格中标明的子集；不得把设计字段当成已有产品能力。

1. **信任边界与身份**：Rust host 登记文件句柄/私有路径为不可预测 `assetId`，持有 `revision`、临时 import session、lease。WebView 提交 assetId/revision，永远不提交原生文件路径、libvips filename options 或输出路径。命令必须校验当前 revision/lease；旧 job 完成不得覆写新文档。哈希未完成前 cache 仅属于 import 私有命名空间，不能跨 import 复用。
2. **坐标与像素**：metadata 的 width/height 是未旋转原图。工作 cache 和精确 region 均为原图坐标，保留 orientation 单独描述；thumbnail 自动应用 EXIF，不能用其尺寸替代原图尺寸。orientation 6 的原始半开矩形 `(x,y,w,h)` 映射显示矩形 `(H-y-h,x,h,w)`。v1 的 region 坐标均是整数、半开边界，无隐式 clamping。alpha 为 straight/unassociated；ICC 用 profile asset/hash 描述，不能以 `icc: true` 代替 profile 身份。
3. **工作精度与显示分离**：工作像素描述必须包含 sampleType (`u8/u16le/f32le`)、channel order、stride、alpha 与 profile ID；typed region 返回二进制资源，不走全图 JSON/Base64。spike PNG region/export 仅支持 uchar/ushort，float32 仅精确 TIFF cache，其他类型明确失败；生产 float typed sink 未实现。显示 PNG 必须有独立 display-transform hash，禁止回流到工作区/导出。sRGB ICC fixture 只证明 profile 字节保留；非 sRGB、CMYK、intent、alpha 缩放色边与所有 8 个方向的像素参考仍未测。
4. **层级与 tile key**：level 0 原始分辨率，level L 为 `ceil(W/2^L),ceil(H/2^L)`。工作 key = `(assetId,revision,cacheVersion,level,tileX,tileY,sampleType,profileHash)`；显示 key 再加 recipeHash/displayTransformHash。512px 为初值，边缘 tile 返回真实宽高。缓存 TIFF 的页与 LOD 对应必须写显式 index 并验证，不得猜测源文件的 page 就是缩放级别；源多页与金字塔是不同语义。spike 已写真实多级 TIFF，**LOD page 读取、tile API 与多页拒绝策略尚未实现/测量**，region 实测仅 level 0。
5. **限额**：typed 参数在 host 和 native 两侧做 checked integer 运算。当前离线 supervisor 约束 thumbnail 长边≤4096、region≤4,194,304 像素、tileSize∈256/512/1024、deadline≤120秒。生产还需像素乘积/帧页数、ICC/EXIF 大小、输入字节、输出及 scratch 磁盘配额、并发与总 RSS/进程限制。C spike 的 `atoi`、只返回 ICC presence、缺页数/元数据预算是 prototype 限制，不能直接作为对不可信 IPC 开放的生产入口。

| host 操作 / 返回 | native spike 实现 | LI03 约束 |
|---|---|---|
| probe(assetId,revision) → metadata | JPEG/PNG/TIFF 真实头信息，bands/format/orientation/ICC presence | 增加精确深度、页数、profile/hash、loader 与预算；头信息成功不等于解码成功 |
| preview(assetId,revision,maxEdge,displayTransform) → jobId | vips_thumbnail、严格 truncated policy、PNG file | 结果带 raw dimensions/display dimensions；profile 转换只做一次；先生成预览再低优先级建 cache |
| prepareCache(assetId,revision,tileSize) → jobId | sequential → lossless deflate tiled pyramidal BigTIFF | 单个后台大图准备任务；不为视口每个 tile 重开源 JPEG/PNG；完整 cache 原子发布，首版不宣称增量 tile 可用 |
| readRegion(assetId,revision,level,rect,pixelDescriptor) → binary ref | level 0 原始坐标，uchar/ushort PNG lossless | 原始精确读取走 cache；typed float/多通道与 LOD page 未实现时显式 unsupported，不可降精度 |
| readTile(key) → binary ref + true size | 对完成缓存调用 readRegion 的基础能力已验证 | index+LOD+显示变换与过期结果校验待产品实现；未完成 cache 不暴露 |
| encodeOriginal(assetId,revision,encoding,targetToken) → jobId | source sequential → PNG staged file；small/8MP source-only 验证 | 生产 export target 只由 host 创建；禁止整幅 RGBA IPC；JPEG/TIFF export、600MP export、场景合成流式编码均 not_run |
| encodeComposedRows(pixelDescriptor,size,rowSource,targetToken) → jobId | **未实现** | 按单调 y 接收有界条带，检查无重复/缺行、stride/色彩；可阻塞背压；EOF/encoder finish/fsync+rename 后 ready；失败取消删除 staged target，不覆盖已存在用户文件 |
| cancel(jobId) / disposeLease | AbortController→真实 SIGKILL、等待 close、删除 partial/TMPDIR | 常驻 worker 可先协作取消，deadline 到强杀整个 child，重启后不复用旧 job；已发布不可变资产不被取消删除 |

### 消息与资源协议

离线 runner 可运行：`LI_ASSETS='{"a":"/private/host-approved/image.png"}' LI_OUTPUT=/private/session node scripts/large-images/engine-spike.mjs`，stdin/stdout 为 JSONL；out-of-band path map 只由 trusted host 配置。

```json
{"id":"preview-1","op":"thumbnail","assetId":"a","edge":1024,"timeoutMs":10000}
{"id":"preview-1","status":"running"}
{"id":"preview-1","status":"ready","path":"/private/session/preview-1.png","bytes":1234,"metrics":{"wallMs":123,"maxRssBytes":123456}}
{"id":"preview-1","op":"cancel"}
```

`running` 后仅一个 terminal：ready / failed / cancelled / timed_out / unavailable；校验失败为 rejected。native 子进程每 job 一次，scope 内的内部路径只能回传 trusted host，不能直接给前端。离线 API 的 job ID 唯一性/private output dir 为 caller 责任；JSONL 层只阻止在途重复，生产还必须永久禁止同 session 重用 job ID，保证已发布资源不可变。不要暴露 C positional argv 或 Node runner 给 WebView。

生产 `JobEvent` 需增加 `protocolVersion=1,jobId,assetId,revision,phase` 与结构化错误；没有实际完成量时只发 phase，不发假百分比。source changed、quota exceeded、unsupported precision、decode invalid、cancelled、timed out、runtime unavailable 必须区别。结果传 opaque resourceId，native path 留在 host；worker 启动版本/capability handshake、崩溃重启、窗口/文档销毁取消仍需实现。

canonical 私有 URI：`draivio-image://<session-token>/<opaque-resource-id>?revision=<revision>`。spike `resolveResource` 只匹配 session、已登记 resource ID 与 revision，拒绝凭空 path/额外参数；只有完成并被 host 发布到资源表中的产物才有 URI。单元测试**不是 Tauri scheme/WebView 运行证据**。生产由 Rust 注册异步 scheme handler 并提供最终 `resourceUrl`，前端不得自己拼跨平台 URL。Tauri/macOS/Windows/Linux 的 scheme origin 映射、CSP img-src/connect-src、fetch CORS、MIME、Content-Length、nosniff、取消与缓存策略必须实机验证；实际协议处理器还未实现，全部 not_run。响应只允许资源表中的文件，不接受 URI 中的本地路径；子资源读取期间持有 lease。

## 原件、精度与方向验证的实际范围

LI01 原始文件 SHA-256 在 oracle 全量流读后重新校验，全部保持不变。小 PNG 的 straight alpha/16bit 灰度与 TIFF 公式区域是精确像素对照。JPEG region 使用未经 EXIF transpose 的 Pillow crop，验证 raw coordinates；thumbnail 仅验证 ≤目标长边、orientation 6 为 portrait，以及 ICC profile 字节精确保留，**没有完整验证 orientation 6 thumbnail 每个输出像素的转向/缩放滤镜，更没有全部八方向**。float32 cache 与原浮点 TIFF 全像素字节完全相等；PNG region/export 明确拒绝，不把 8bit/16bit 图冒充 float 已支持。

## 分发、许可证与阻塞

`otool -L` 明确显示 worker 链接 `/opt/homebrew/opt/vips`、glib/gettext 等开发机绝对路径。**该二进制不独立于全局 vips，没有自包含发行包**。当前库实际 JPEG 链接 mozjpeg，不宣称使用 turbojpeg。VIPS_INFO 还显示 Homebrew 自动加载 heif/magick/poppler/openslide/jxl 插件；尽管 spike 仅接受 JPEG/PNG/TIFF loader，生产应构建最小解码集合并禁用这些非必需模块，不能照搬开发库的动态依赖面。

已记录配方声明：libvips/glib LGPL-2.1-or-later；mozjpeg IJG/Zlib/BSD-3-Clause；libpng libpng-2.0；libtiff libtiff；lcms MIT；gettext 配方混合 GPL-3.0-or-later 与 LGPL-2.1-or-later。配方级 license 不等同具体动态链接库的完整合规判断；需最小构建、实际分发文件 SBOM/NOTICE、许可证副本、LGPL 替换/修改与对应源代码义务评审。使用独立进程不会自动免除这些要求。

仍未运行：macOS clean-machine、自包含动态库重定位、codesign/notarization、Windows/Linux 构建与实际 WebView scheme。真实生产 FFI/Rust sidecar 集成、精确 typed binary/LOD region、背压 composited export、非 sRGB 转换与临时磁盘峰值也未验证。不能将这些 not_run 条目记成通过。

| acceptance item | 本次结果 |
|---|---|
| 30171898-729f-4f3c-b44e-2c6f8fec1194 | 有真实时间/RSS/提交缓存字节/取消证据；非首屏，临时峰值磁盘与全部颜色方向边界仍不完整 |
| c8a9d053-1ce6-43a6-a651-944d5e29bf97 | 真实 native worker 子集与 v1 生产契约；Tauri handler、LOD/float typed region/场景流式编码仍未实现 |
| 9c3d068c-f5c4-4a07-b4e8-800646a9dfea | **blocked**：开发库依赖全局 Homebrew；干净机和其他平台 not_run |
| 932d723c-ea85-436e-b6b0-b5f15d829b19 | 本机方案选择、权衡、实际依赖/许可证与阻塞已记录；完整分发合规清单待最小构建 |
