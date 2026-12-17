# 图层样式完善验证记录

日期：2026-11-18。基线：8455b70。授权范围为分析建议前两阶段；未提交或推送。没有绑定具体 Vibe Plan 任务。

## 已实现

- 修复投影压暗源图、叠加错误增加半透明边缘 alpha；画布、导出与栅格化继续共用 LayerEffectsFilter。
- 增加混合模式（外投影除外）、阴影扩展/全局光、渐变描边；渐变支持色标增删/拖动/键盘、线性/径向、反向、缩放、偏移及几何内容对齐。新增字段可选，兼容原 version 1 项目。
- 参数使用同步数值/滑杆、单位及角度盘；复用独立 Portal ColorPicker。
- 独立草稿、取消不写文档、确定一次撤销；固定编辑目标，共享锁定/CMYK/高精度能力判断；并发修改拒绝覆盖、保留草稿并支持载入当前样式。
- 当前效果完整重置、恢复打开值、清除全部；标题关闭/Escape 对脏草稿确认。
- 真实图层棋盘局部预览、按住对比无样式内容、拖动预览调整投影；可拖动/调整尺寸/记忆位置的窗口。后台指针编辑被遮罩阻止，支持画布平移缩放。

## 本次主要文件

数据/渲染：src/render/layerEffects.ts、LayerEffectsFilter.tsx、layerEffectBounds.ts、src/canvas/CanvasScene.tsx。

交互：src/layers/LayerStyleEditor.tsx、LayerStyleWindow.tsx、LayerStylePreview.tsx、LayerEffectControls.tsx、StyleGradientEditor.tsx、StyleParameter.tsx、layerStyleCapability.ts、LayerEffectsPanel.tsx、LayerRow.tsx、LayersPanel.tsx、layerEffectsPanel.css。

共享接入：src/state/editor.tsx、src/ui/AnchoredWindow.tsx、anchoredWindow.css、src/components/ColorPicker.tsx。

计划：docs/superpowers/plans/2026-11-18-layer-style-refinement.md。另有下述测试文件与截图。

## 自动验证

1. `npx vitest run src/layers/LayerEffectsPanel.test.tsx src/layers/LayerStyleControls.test.tsx src/layers/layerStyleCapability.test.ts src/render/layerEffects.test.ts src/render/layerEffects.pixels.test.tsx src/render/layerEffects.integration.test.tsx src/render/layerEffectBounds.test.ts src/components/ColorPicker.test.tsx --maxWorkers=4 --testTimeout=20000`：8 文件、36 项通过，退出码 0。
2. `npx vitest run src/layers/LayerStyles.integration.test.tsx src/layers/LayersPanel.compact.test.tsx src/layers/LayersPanel.hierarchy.test.tsx src/layers/LayersPanel.clipping.test.tsx src/layers/PropertiesPanel.curves.test.tsx src/canvas/CanvasViewport.test.tsx src/components/Inspector.test.tsx src/ui/DialogWindows.test.tsx src/tools/useToolShortcuts.test.tsx src/document/projectFormat.test.ts --maxWorkers=4 --testTimeout=20000`：10 文件、66 项通过，退出码 0。
3. `npm run build:desktop`：通过，退出码 0；仍有包大小及静态/动态混合导入提示。此为 TypeScript + desktop 模式前端构建，未运行原生安装包构建。
4. `git diff --check`：通过，退出码 0。
5. `vibeplan check`：通过，退出码 0；CLI 提示规则模板有差异、未登录，未修改现有规则或云任务。

测试先观察到真实投影/alpha 回归及扩展参数重置失败，再修复后通过。Resvg 像素为预乘 alpha，像素断言按此解释。

## 实际界面验证

独立测试 origin http://127.0.0.1:5198/：标题拖动实时移动、参数控件不移动父窗口、宽度调整与重开位置记忆、渐变增加/键盘移动/径向/反向、保存重开参数保留、子颜色窗口 Escape 不关闭父窗口、脏草稿关闭确认、完整重置均已验证。截图：docs/verification/2026-11-18-layer-style-refinement.png。

## 剩余边界

- 图层对齐取几何内容范围，未扫描位图内部透明像素；复杂变形/蒙版可见边界不保证像素级紧贴。
- 外投影没有背景混合模式；其他混合模式在当前图层滤镜内部计算，不宣称完整 Photoshop 等效。
- 预设、批量应用、同类效果多实例和发光/浮雕不在本阶段。
- 文档隐藏/重新激活与极小屏幕暂未逐项实机验证；窗口有最小尺寸、视口限制和中部滚动。
- 开发热更新曾出现 Context 重建白屏，整页刷新恢复；本轮正式前端构建通过。
