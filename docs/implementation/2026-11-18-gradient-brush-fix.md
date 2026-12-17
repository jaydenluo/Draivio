# 渐变画笔修复

2026-11-18。授权：修复渐变画笔没有渐变效果。无绑定具体 Vibe Plan 云任务，未提交或推送。

## 原因与修复

工具栏已有渐变末色，但 BrushSettings 没有对应字段、CanvasViewport 未记录末色、BrushScene 仅使用单色。gradient-brush 也遗漏于图层工具坐标转换列表。

- BrushSettings/BrushStroke 新增可选 endColor；只有渐变画笔记录，旧笔迹保持兼容。
- SVG 笔迹以起点到终点为轴，前景色到末色线性渐变，显式使用物理像素坐标和 sRGB；水平、竖直笔迹均正确。单点使用前景色；闭合笔迹退化时使用距离起点最远的点作为轴终点。
- 位图绘制按相同渐变轴逐像素插值，保留选区遮罩、压力和源图不可变语义。
- 渐变画笔接入普通画笔的图层坐标转换及位图落笔路径。保存项目时保留末色，并校验新增字段。

## 文件

src/canvas/BrushEngine.ts、BrushScene.tsx、rasterBrush.ts、CanvasViewport.tsx、GradientBrush.test.tsx；src/document/projectValidation.ts；本记录、计划、验证截图。

## 验证

1. 先运行新增测试，观察工具预览缺渐变、SVG 末端仍是红色、位图末端仍是红色共 3 项失败，再实施修复。
2. `npx vitest run src/canvas/GradientBrush.test.tsx src/canvas/BrushScene.test.tsx src/canvas/rasterBrush.test.ts src/canvas/BrushEngine.test.ts src/document/projectFormat.test.ts src/canvas/CanvasViewport.test.tsx --maxWorkers=4 --testTimeout=20000`：6 文件、39 项通过，退出码 0。覆盖实际 SVG 像素、像素落笔、选区遮罩、项目往返、预览/提交/撤销、变换层坐标、竖直/闭合/单点及旧笔迹。
3. `npx vitest run src/canvas/ToolInteraction.test.tsx -t 'canvas tools perform|selection tool creates|selection handles resize' --maxWorkers=2 --testTimeout=20000`：3 项通过，1 项过滤跳过，退出码 0。
4. 扩大运行 ToolInteraction 完整文件时有 1 项失败：`history strip collapses and restores its results area` 仍查找「折叠历史」。该历史栏已在此前需求中移除，与本轮渐变改动无关，未删除/改写此旧测试；不能声称完整回归全通过。
5. `npm run build:desktop`：修正新增测试 fixture 的 TypeScript 类型后通过；这是 desktop 模式前端构建，未运行原生安装包构建。仍有包大小/静动态混合导入提示。
6. `git diff --check` 与 `vibeplan check`：通过；Vibe Plan 未登录且规则模板有差异，未变更规则或云端任务。

独立 origin http://127.0.0.1:5198/ 实测新图层，以 #FF765F 到 #4060FF 绘制横向和斜向两笔，均呈现连续渐变，缩略图同步。截图：docs/verification/2026-11-18-gradient-brush-fix.png。

## 边界与剩余问题

渐变按起止点空间轴计算，不按曲线行进距离逐段变色。早先已经保存为单色且没有末色信息的旧笔迹不能自动推断末色，需要重新绘制。另有上述无关旧历史栏测试待单独更新。
