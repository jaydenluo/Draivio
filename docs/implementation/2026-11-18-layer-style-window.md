# Photoshop 式图层样式窗口

状态：本次实现与验证完成，等待用户体验验收。用户此次要求取代上一版内联参数布局；未提交、推送或修改云端任务验收状态。

## 实现

- 属性中的图层样式保留简洁列表，编辑按钮和效果名称打开独立窗口，不再在属性面板堆叠参数。
- 窗口左侧列出投影、颜色叠加、渐变叠加、内阴影、描边，可独立启停；右侧切换对应参数并保留重置功能。
- 预览草稿通过文档级 LayerStyleEditorProvider 管理，CanvasViewport 合成预览。草稿不进入项目序列化、恢复副本或撤销历史。
- 确定一次提交全部修改；无变化不写历史；取消、Escape、右上角关闭放弃草稿。目标切换、删除、锁定或文档失活时关闭并清理预览。
- 图层 fx 单击继续展开列表，双击打开同一编辑器，展开后的效果名称也可点击进入参数。
- 复用 AnchoredWindow、FloatingSurface 和公共拖动逻辑，Portal 到 document.body；初始位置跟随入口并限制屏幕范围，标题栏拖动，正文控件不触发窗口移动。
- 保留上一版右键复制、粘贴、清除样式功能。不增加新的效果算法。

## 本次相关文件

- src/layers/LayerStyleEditor.tsx（新增）：共享编辑会话、预览草稿、独立参数窗口。
- src/layers/LayerEffectsPanel.tsx、layerEffectsPanel.css：属性入口、简洁列表和窗口布局。
- src/layers/LayerRow.tsx：fx 双击和效果名称入口。
- src/layers/PropertiesPanel.tsx：传递目标图层 ID。
- src/state/editor.tsx：每个文档接入编辑器 Provider，失活文档禁用窗口。
- src/canvas/CanvasViewport.tsx：仅画布应用临时样式预览。
- src/layers/LayerEffectsPanel.test.tsx：窗口、取消/确定、预览、撤销、拖动和边界测试。

## 验证证据

- 首次新测试按预期失败：原界面不存在编辑图层样式按钮及窗口。
- `npx vitest run src/layers/LayerEffectsPanel.test.tsx src/layers/LayerStyles.integration.test.tsx src/layers/LayersPanel.compact.test.tsx src/layers/LayersPanel.hierarchy.test.tsx src/layers/LayersPanel.clipping.test.tsx src/render/layerEffects.test.ts src/render/layerEffects.integration.test.tsx src/render/layerEffects.pixels.test.tsx src/canvas/CanvasViewport.test.tsx src/layers/PropertiesPanel.curves.test.tsx src/components/Inspector.test.tsx --maxWorkers=4 --testTimeout=20000`：退出 0，11 文件、43 项测试通过。
- `npm run build:desktop`：退出 0，保留原有大包与静态/动态导入警告。
- `git diff --check`：退出 0。
- `vibeplan check`：退出 0；项目规则存在版本差异，CLI 未登录且无待上传事件；未刷新规则。
- 独立测试 origin `http://127.0.0.1:5197/` 实际验证：颜色叠加实时改变画布；关闭预览恢复原画；标题拖动产生 translate -90px -80px；取消后重新打开没有保留草稿；描边宽度 6 确定后，双击 fx 再次打开保留该参数；右上角关闭成功。
- 截图：docs/verification/2026-11-18-layer-style-window.png。临时服务器已停止，未操作用户原有 localhost 编辑文档。

剩余问题：本次范围内未发现；未运行全仓库测试和原生桌面打包安装测试。
