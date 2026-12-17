# 标尺细化

2026-11-18，用户要求上方数字居中、左标尺收窄/弱化背景、底部提示右移。已实现，待用户体验验收。无具体绑定云任务，不提交/推送。

修改：src/canvas/RulerOverlay.tsx、rulerOverlay.css、RulerOverlay.test.tsx、CanvasViewport.tsx。

- 横标尺18px高，数字以主刻度为中心；主次刻度独立绘制，减轻线条对比。
- 左标尺24 → 20px，背景 #11151a 接近画布 #0d1013，低对比细边框。
- 提示 left=标尺宽度+12px；隐藏标尺时恢复18px。
- 修复水平/垂直主刻度重复增加标尺宽/高的坐标偏移，并在画布平移后重新测量原点。测量回归测试先观察到 100px 原点落在124px，再修复通过。

验证：`npx vitest run src/canvas/RulerOverlay.test.tsx src/canvas/CanvasSnapping.test.tsx src/canvas/CanvasViewport.test.tsx --maxWorkers=3`，3文件12项通过；包含参考线拖出与撤销。`npm run build:desktop`、`git diff --check`、`vibeplan check` 通过。前端构建仍有包大小/混合导入提示，未构建原生安装包。

独立origin 5198实际截图检查，DOM测得0刻度与数字水平中心均为366.796875px；纵标尺20px，提示距其右边12px。截图：docs/verification/2026-11-18-ruler-refinement.png。

剩余问题：本次范围内无已知问题。Vibe Plan仍提示未登录与模板差异，未修改云端状态或本地规则。
