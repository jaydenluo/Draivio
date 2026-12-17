# 渐变画笔修复

授权：用户报告渐变画笔无渐变，要求修复。无具体 Vibe Plan 绑定任务；不提交/推送，保留无关修改。

根因：ToolOptionsBar 提供末色，但 BrushSettings/BrushStroke 没有末色，CanvasViewport 没有传递；BrushScene 始终单色。isLayerTool 遗漏 gradient-brush 导致变换层坐标错误。

- [x] 先添加失败测试：真实工具创建末色与预览/提交；SVG 像素首尾颜色；项目保存往返。
- [x] 笔迹新增可选 endColor，仅渐变画笔记录。SVG 使用起止点的物理像素轴渐变；单点使用前景色，闭合笔迹轴退化时用最远点。保持已有单色笔迹与项目兼容。
- [x] 渐变画笔接入图层坐标与普通画笔的选区/位图处理；像素绘制使用相同渐变轴。
- [x] 验证专项/回归、构建、diff 与 vibeplan check；实际界面验证并保存截图。

## 结果

6 文件 39 项专项/相关测试通过；ToolInteraction 中绘制与选区相关 3 项通过，历史栏 1 项过滤未运行。先前扩大回归中旧历史栏测试失败：仍查找已移除的「折叠历史」，已独立记录，未修改无关功能。实际界面横向/斜向渐变已验证并保存截图；详细结果见 docs/implementation/2026-11-18-gradient-brush-fix.md。
