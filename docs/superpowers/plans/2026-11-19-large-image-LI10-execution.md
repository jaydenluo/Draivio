# LI10 区域场景合成执行计划

任务dbebc0e2-cb8a-4bd8-af64-ca9c766e7107，基线8455b704e305be877d363234162a4b3754dd262f；整批授权有效，保留既有改动，不提交/推送。

目标：以小型输出区域正确合成真实场景子树，保留图层/组/剪贴/蒙版/文字/路径/形状与混合顺序，避免大SVG滤镜分配全图表面；同时服务显示、编辑采样与导出。

先建小图整图vs区域输出像素失败对照，覆盖所有blend/组透明/剪贴/masks与变换、跨块文字渐变/半透明边缘。解析scene order与父变换为区域RenderPlan，输出区域逆映射到各leaf；rasterRef通过LI08原始像素/独立display转换解析，source小图旧路径仍可受预算使用。矢量/文字以有限视口SVG片段或已有算法在局部surface绘制，坐标保留全局以稳定渐变/图案/AA。effects/filter所需halo由LI14契约提供，不能按最终块边界裁剪依赖。

输出只占受限tile/halo大小；需要复杂效果时整段子树进入区域合成，不再原SVG重复显示。screen显示可重采样，工作/export使用原始分辨率和ICC明确转换；二者不能混用。对未迁移效果/结构明确unsupported，不偷偷回退整文档SVG。保留交互overlay/命中几何于原坐标，图像上下文丢失/切文档取消并释放中间buffer/URL，可按revision重建。

文件：src/render/regionScene.ts、src/engine/raster/composite.ts/regionRasterizer、src/canvas/CanvasScene.tsx、layerCoordinates/layerHierarchy和必要字体矢量区域路径。验收1cddb8bc-50af-4500-a707-14b933a95f16→整图对照；d110c1b4-1e7f-4496-92ed-f54852df5598→文字矢量跨块；261f6250-8b70-4b82-9eda-c074e1051c9d→真实内存无全图中间表面；eb4fafbf-fbd4-4869-a334-e72b01042fa3→contextlost/切文档/命中。

检查：真实CPU像素对照（exact或每用例声明AA容差，不统一放宽），生产CanvasScene集成，worker取消/预算、真实WebView/GPU内存/交互，npm build/build:desktop、vibeplan check及相关Rust。未测平台明确not_run，不能仅入口存在算完成。推荐LI08/09后串行独立worker，3次尝试，不改无关基线。
