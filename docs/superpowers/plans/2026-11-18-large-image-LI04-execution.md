# LI04 图片导入提速执行计划

任务 cc4adfa3-6f6b-4ffd-83b6-653ae694437c；基线8455b704e305be877d363234162a4b3754dd262f。用户已授权全部实施，保留既有改动，不提交/推送。此计划不改变既定验收范围。

目标：桌面使用原生资源服务接入，浏览器只读一次文件；保持原件尺寸、ICC、方向、alpha和现有小图工具行为。先快显预览不意味着允许预览用于编辑。

步骤：先补当前重复读取与文档切换/取消的行为测试；移除 readImageFile 的完整Data URL验证前置步骤；一次读取准备ICC，解析格式而非只信任MIME，尺寸探测失败拒绝提交。原生选择走LI03 metadata/preview/持久导入状态，拿不到原生路径的HTML File使用明确兼容路径。临时Blob URL由统一lease管理，不能直接写进v3持久项目/undo；在LI05/LI06资源持久化前保留旧小图source或明确禁用尚不可靠的路径，不制造保存后丢图。

ICC保留/指定策略须原有语义一致，不把显示转换输出当原始通道；EXIF旋转只应用一次。原生资源层contentWidth/Height取原图方向规范化尺寸，不能取预览尺寸。处理预览失败、持久复制失败、源变更、取消、关闭、组件卸载和文档/内容版本变更，释放对应任务和URL，绝不写入旧文档。旧尺寸预算保留，超预算时明确编辑准备状态；只有LI05–LI17实际接入后才扩大编辑支持。

相关文件：src/components/ImageImportControl.tsx及测试、src/canvas/documentIO.ts、src/color/iccInput.ts、src/assets/imageAssetClient.ts；修改弹窗遵循已有SettingsDialog拖动/Portal和标题栏规范，不另造拖动。

验收映射：c69e4b6e-6712-4368-897a-680a4042b395→文件读取/解码次数与桌面真实调用；917931a9-67ce-43f8-a224-e131e8b831a3→尺寸/方向/ICC/alpha像素对照及小图回归；8cef0cf0-a502-4d3a-8e6c-b7daaf79ecfe→真实取消/文档切换/lease回收；5158af74-f2f6-4d17-a121-090444bac522→未持久化/超预算用户状态与失败行为。

检查：针对ImageImportControl、documentIO、iccInput的Vitest；npm run build、npm run build:desktop、vibeplan check；真实桌面导入测量记录单独留证。未具备WebView或原生服务时记录not_run，不用mock宣称生产接入已通过。LI03是推荐先后顺序，云端无硬依赖。独立worker串行实现，最多三次实现/修复，主控独立检查和review。

## 2026-11-19 实施决策

LI05资源契约已通过两阶段独立审查，带持久rasterRef但v3保存尚明确拒绝；因此本项不提前把reference图层开放给尚未改造的像素工具。真实桌面入口调用native picker→metadata/preview→original持久作业。兼容提交只对PNG/JPEG原始编码不超过16MiB且旧32Mi像素/16384尺寸预算内生效：以256KiB受校验Range读取完整原件，复用原有ICC与legacy source，保存/工具继续使用完整像素。16MiB是暂时兼容路径预算，不是libvips容量上限。TIFF/高精度/超预算保留快速预览和真实未就绪反馈，禁用编辑提交，LI06–17完成后再扩展，不把缩略图当作品。

HTML File不猜原生路径；浏览器和图片拖放共用单次ArrayBuffer读取/真实签名识别/一次尺寸解码。AppShell既有.draivio拖放保留。原生preview仅在导入对话框显示，不发布无owner的全局缓存；关闭/取消/过期先清理native job/lease，再明确释放本次import transaction根，失败可重试且不删除其他文档根。验收必须补真实WebView，不用mock等同GUI观测。

## 实现结果与审查

8文件实现已冻结，native清理具备确认dispose再释放root、3次有界重试与跨组件卸载的待清理记录。规格审查发现预览晚到撑高已拖动窗口，使标题越界；已预留240px预览和96px可聚焦状态滚动区，新增Portal/触控笔标题拖动/正文与close不误拖/边界/resize/迟到预览位置保持/关闭无undo回归。规格复审及独立质量审查通过，无剩余当前实现缺陷。

协调方最终运行6文件31测试通过（包含真实ICC管线7测试，文件为src/color/iccPipeline.test.ts，iccInput.test不存在），desktop构建退出0、vibe check退出0；worker最终普通和desktop构建退出0。早期独立run曾27通过2失败：测试重复复用同asset对象与cleanup幂等WeakSet冲突，已改为与真实IPC一致的structuredClone，真正取消断言保留，最终复测通过。

缺口：真实WebView/native picker、EXIF/ICC/alpha像素逐项对照、200MB首帧及内存和真实关闭资源行为未执行。大图完整编辑仍明确未就绪，按blocked提交部分结果，不自动标完成。下一项LI06流式二进制项目容器，LI07恢复生命周期，后续图块编辑接入不绕过当前预算。
