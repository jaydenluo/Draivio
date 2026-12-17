# 智能滤镜入口与扩展

实现完成，等待界面体验反馈。

- 图层行右侧在 `fx` 左边显示滤镜图标。选中的可编辑图层可从图标添加首个滤镜，已有滤镜时用同一个图标展开或收起列表。
- 菜单新增黑白、复古棕色、反相、色调分离、二值化、浮雕。六种滤镜沿用 8 位 CPU 渲染，预览和导出共用像素处理。色调分离支持色阶数，二值化支持阈值。

## 改动文件

- `src/layers/LayerRow.tsx`、`LayersPanel.tsx`、`SmartFilters.tsx`、`smartFilterControls.ts`、`layers-panel.css`
- `src/filters/tone.ts`、`src/render/filterPipeline.ts`
- `src/layers/SmartFilters.test.tsx`、`src/render/filterPipeline.test.ts`、`src/render/materializeSmartFilters.test.tsx`
- `docs/user-guide/smart-filters.md`

## 验证

- 滤镜、图层、画布和项目格式相关测试通过，共 14 个文件、101 项，覆盖新滤镜像素、透明度、导出、项目重开及撤销重做。
- `npm run build`、`vibeplan check` 和 `git diff --check` 均通过。
- 浏览器实测从图层行添加黑白滤镜，调整强度后看到画布效果，展开与收起列表，并确认图标紧邻 `fx` 左侧。
- 本轮验证范围为浏览器和前端构建，桌面安装包实机验证待做。

## 展开列表对齐

布局调整已实现。`src/layers/LayerRow.tsx`、`SmartFilters.tsx`、`layers-panel.css`、`smart-filters.css` 共用图层缩略图的起始位置。混合选项列表的复选框、智能滤镜标题、列表引导线及作用范围从同一条线开始。

重新载入浏览器后实测 320px、256px 面板以及组内图层，左缘偏差均为 0px。图层、混合选项和智能滤镜相关的 23 项测试、`npm run build`、`vibeplan check` 和 `git diff --check` 通过。本次未单独验证桌面安装包。

## 作用范围下拉

已实现。`src/layers/SmartFilters.tsx` 和 `smart-filters.css` 将当前范围移到标题行「＋」左侧，复用图层菜单和局部范围窗口。切回全图层时保留矩形参数并支持撤销。更新了 `SmartFilters.test.tsx` 和智能滤镜使用说明。

浏览器实测了键盘打开菜单、应用矩形与切回全图层。29 项相关测试、`npm run build`、`vibeplan check` 和 `git diff --check` 通过。验证范围为浏览器与前端构建。

## 滤镜生效与计算反馈检查

已实现修复。菜单中 15 种滤镜用实际图片和形状像素验证全层与椭圆选区两条路径，选区外像素保持一致。

- `src/layers/SmartFilterEditor.tsx`、`smartFilterControls.ts`、`SmartFilters.tsx`、`smart-filters.css` 提供可预览的起始参数，在首个滤镜草稿中显示并可切换已有选区，明确提示无效果参数。现有滤镜参数由项目保留。
- `src/canvas/CanvasViewport.tsx` 和 `CanvasScene.tsx` 在画布顶部显示计算状态。预览可以显示后替换画面，失败时保留原内容并显示原因。隐藏图层跳过计算，资源到达后重新生成预览。
- `src/render/filterPipeline.ts`、`exportImage.ts` 和 `materializeSmartFilters.ts` 跳过无效果的降噪步骤，预览和导出共用桌面图片内联与滤镜处理。无效 SVG 会显式报错。
- 更新 `SmartFilters.test.tsx`、`CanvasScene.commonFilters.test.tsx`、`CanvasScene.serialization.test.tsx`、`materializeSmartFilters.test.tsx` 和用户指南。

浏览器实测选区高斯模糊的计算提示、效果应用和独立形状图层反相。扩展回归共 179 项，178 项通过，既有的文字旋转变换断言失败，与本次修改前的基线相同。前端构建、`vibeplan check`、`git diff --check` 和 Rust 图片资源租约专项测试通过。macOS Tauri 开发版能启动，自动化工具连接桌面窗口超时，桌面端导入到导出的端到端点击验证仍待完成。智能滤镜仍受 8 位和每层约 1600 万像素的 CPU 处理限制。

## 常用滤镜扩展

已实现方框模糊、中间值、查找边缘、柔光发光和双色调。五种效果通过现有智能滤镜链计算，支持图层与选区预览、撤销、项目保存和导出。中间值半径上限为 4 像素，双色调可各自选阴影色和高光色。

- `src/filters/neighborhood.ts`、`tone.ts` 和 `src/render/filterPipeline.ts` 接入像素处理及参数校验。
- `src/layers/smartFilterControls.ts`、`SmartFilterEditor.tsx`、`smart-filters.css` 接入菜单、参数和颜色输入。
- `src/render/filterPipeline.test.ts`、`src/layers/SmartFilters.test.tsx` 和 `src/state/smartFilters.test.tsx` 验证像素、参数编辑、项目重开和撤销。现有菜单像素矩阵覆盖全部 20 种滤镜及选区外像素。

96 项相关测试、`npm run build`、`vibeplan check` 和 `git diff --check` 通过。浏览器验证了五种入口与双色调预览、拖动、应用和关闭。验证覆盖浏览器与前端构建，桌面安装包未单独验证。
