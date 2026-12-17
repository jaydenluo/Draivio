# LI09 视口图块调度执行计划

任务54f8461b-ae65-47ce-8275-57e7655c742a，基线8455b704e305be877d363234162a4b3754dd262f；整批授权有效，不提交/推送，保留既有改动。

目标：100–600MP和100000×2000图保留真实逻辑尺寸，以有限可见图块适窗/缩放/定位；显示资源与像素权威分离。不只是提供脱离CanvasScene的scheduler工具类。

先测试逆变换视口覆盖、嵌套非均匀变换/旋转/DPR、奇数LOD、取消过期请求、低级回退与有限LRU。调度单帧去重/批量，交互区域→视口→一圈overscan，限在途与解码/纹理字节。level=floor(log2(1/设备像素缩放))并按阈值防抖，考虑父变换最大奇异值而非仅UI zoom。level0原始分辨率；只请求源图相交范围。旧视口完成不能覆盖新revision；缺块沿用已存在低清，不清空白屏。非活动文档停止预取，dispose释放显示lease。

接入CanvasScene/Viewport资源图层，普通source仍兼容；图块放在原图坐标及原图层变换下，预览不改变contentWidth/Height、命中几何和作品版本。复杂SVG滤镜仍可能创建大表面，必须按LI10能力门禁，不能用图块子image宣称已解决全场景内存。低于10%zoom不再整数截断/旧clamp，fit/hotkey/恢复统一浮点逻辑；现有画布中心/旋转约定不变。

扩大尺寸必须条件化为已支持资源/场景能力，检查格式、工作集和可保存性，不能只删16384/32MP限制。普通浏览器旧路径预算保留，未支持工具明确准备/unsupported，不全幅fallback。文件：src/assets/tileScheduler.ts、src/canvas/{CanvasViewport,CanvasScene}、src/document/documentGeometry.ts、zoom/fit/恢复入口及相关测试。

验收：c3eb1bad-8185-4d3f-b44c-c86fa06b42ee→真实大图fit/100%；cd16de36-9013-4ca7-af92-6d0b12764bb2→变换/DPR/回退/过期；af0dd403-2bb9-4ad0-885a-d48967e40793→小于10%缩放全入口；5db349a0-fdfe-483a-a562-48a929f9ced2→能力/预算拒绝无全RGBA分配。

验证：scheduler行为测试、实际CanvasScene引用与交互回归，真实WebView固定1920×1080/DPR1/2 workload的帧/资源数/内存；native真实tile像素与引用释放，npm build/build:desktop、vibeplan check。没实测WebView就not_run。推荐LI08/05后串行独立worker，无硬依赖；最多3次尝试，不改无关基线失败。
