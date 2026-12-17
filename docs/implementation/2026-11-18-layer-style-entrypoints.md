# 图层样式快捷入口

2026-11-18，已实现，等待用户体验验收。没有具体绑定的 Vibe Plan 任务，未提交/推送，保留现有无关修改。

## 行为

- 图层右键增加「混合选项…」和「图层样式」子菜单，后者可定位投影、颜色叠加、渐变叠加、内阴影、描边。打开对应效果页，不自动启用未开启的效果；可勾选后预览。
- 双击图层行空白或名称按钮空白区域打开样式；双击名称文字继续重命名。缩略图、蒙版、锁、删除、fx 保留原交互。
- 有选区时在选区菜单附加「图层样式…」；无选区时画布右键显示当前图层及样式入口。样式作用于当前图层全部可见内容，打开不改变选区或文档样式。
- 复用现有样式窗口及锁定/CMYK/高精度能力判断；禁止编辑时菜单入口禁用。
- 公共 LayerMenu 支持嵌套菜单、悬停/点击/右箭头展开、上下键导航、Escape/左箭头返回及外部关闭；子菜单按屏幕边界向左避让。

## 修改文件

src/layers/LayerMenu.tsx、LayerRow.tsx、LayersPanel.tsx、layers-panel.css、LayerMenu.test.tsx、LayerStyles.integration.test.tsx；src/canvas/CanvasSelectionMenu.tsx、CanvasViewport.tsx、CanvasSelectionMenu.test.tsx；计划与本记录、验证截图。

## 验证

`npx vitest run src/layers/LayerMenu.test.tsx src/layers/LayerStyles.integration.test.tsx src/layers/LayersPanel.compact.test.tsx src/layers/LayersPanel.hierarchy.test.tsx src/layers/LayersPanel.clipping.test.tsx src/canvas/CanvasSelectionMenu.test.tsx src/layers/LayerEffectsPanel.test.tsx src/canvas/CanvasViewport.test.tsx --maxWorkers=4 --testTimeout=20000`：8 文件，45 项通过，退出码 0。

测试先观察到缺失右键入口/空白双击失败，再实现通过。包含目标图层正确、选区保留、锁定禁用、重命名兼容、子菜单关闭与边界检查。

`npm run build:desktop`：TypeScript 和 desktop 模式前端构建通过，退出码 0；保留包大小/混合导入提示。未运行原生安装包构建。

`git diff --check`、`vibeplan check`：通过，退出码 0；Vibe Plan 未登录且规则模板存在差异，未变更规则。

独立 origin http://127.0.0.1:5198/ 实测：右键原图 -> 样式子菜单向左展开 -> 描边设置且目标为原图；海报图层空白双击 -> 图层样式；无选区画布右键 -> 当前图层样式。截图：docs/verification/2026-11-18-layer-style-entrypoints.png。

剩余问题：本次入口范围内无已知阻塞；效果能力边界沿用上一轮图层样式记录。
