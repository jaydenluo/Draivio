# 图层样式交互整理

状态：实现与验证完成，等待用户体验验收。无绑定的具体 Vibe Plan 任务，不修改云端任务验收状态；未提交或推送。

## 行为

- 属性的外观区使用“图层样式”标题与＋菜单，直接添加投影、颜色叠加、渐变叠加、内阴影、描边；已有类型不可重复添加。
- 每项样式独立启停、展开/折叠、删除，新添加项自动展开；保留原有参数和重置功能，切换图层重置局部展开状态。
- 图层行出现 fx，展开显示该层样式及启用复选框。
- 图层右键菜单提供复制、粘贴、清除样式；剪贴板在当前应用会话中共享，粘贴使用深拷贝。锁定目标禁止修改，操作沿用原有撤销与序列化。
- 本次样式菜单面向单个目标图层，多选时禁用；未增加效果算法。

## 相关文件

- src/layers/LayerEffectsPanel.tsx、LayerEffectControls.tsx、layerEffectsPanel.css
- src/layers/PropertiesPanel.tsx、LayerMenu.tsx、layerStyleClipboard.ts
- src/layers/LayersPanel.tsx、LayerRow.tsx、layers-panel.css
- src/layers/LayerEffectsPanel.test.tsx、LayerStyles.integration.test.tsx
- src/render/layerEffects.integration.test.tsx：将已过期的 mask 图层 ID 改为实际初始目标 ID，恢复复制及继承锁定的有效验证。

## 验证

- `npx vitest run src/layers/LayerEffectsPanel.test.tsx src/layers/LayerStyles.integration.test.tsx src/layers/LayersPanel.compact.test.tsx src/layers/LayersPanel.hierarchy.test.tsx src/layers/LayersPanel.clipping.test.tsx src/render/layerEffects.test.ts src/render/layerEffects.integration.test.tsx src/render/layerEffects.pixels.test.tsx --maxWorkers=4 --testTimeout=20000`：退出 0，8 个文件、22 项测试通过。覆盖参数、独立折叠、启停、删除、重置、重复添加、fx、复制/粘贴/清除、撤销、锁定、渲染、序列化。
- `npm run build:desktop`：退出 0。保留现有大包及静态/动态导入提示。
- `git diff --check`：退出 0。
- `vibeplan check`：退出 0；CLI 提示项目规则版本差异及未登录，没有待上传事件。本次未刷新项目规则。
- 浏览器独立 origin `http://127.0.0.1:5197/`：实际添加投影、编辑距离、折叠、新增描边、重置、fx 展开、复制至原图、仅清除目标样式均已验证；临时验证服务器已停止。

截图：docs/verification/2026-11-18-layer-styles.png、docs/verification/2026-11-18-layer-style-menu.png。

剩余问题：本次范围内未发现；未运行全仓库测试。
