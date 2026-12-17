# 色阶直接拖动编辑

状态：ready_for_review，待用户验收。用户要求参考 Photoshop 的色阶操作，支持直接拖动图形调整。无本轮 Vibe task ID，本地记录；不提交或推送。Git 基线沿用当前 HEAD：8455b704e305be877d363234162a4b3754dd262f，工作区含大量既有改动，仅维护本任务涉及的部分。

设计：输入色阶显示直方图及黑/灰/白三个三角滑块，输出色阶显示灰度渐变及黑/白两个滑块。单击轨道/直方图选择最近滑块，拖动实时更新画面与数值。中间调位置使用实际 gamma 映射（输入区间内 0.5^gamma），黑白场改变时中间调随区间移动。保留现有文档色阶参数与RGB综合作用，不新增通道模型或项目格式。

- [x] 测试直接拖动、gamma方向和实际采样、边界、取消、键盘、禁用、预览关闭、数值同步。
- [x] 实现 LevelsGraph，输入直方图/三角滑块、输出灰度轨道/滑块，紧凑布局；沿用 NumericScrubber。
- [x] 复用调整临时草稿接入色阶，拖动松手一次提交，取消回滚；保存与导出不泄漏草稿，切层清理。
- [x] 相关回归测试、构建、Vibe检查、浏览器真实拖动及截图。
- [x] 记录变更文件、验证结果及限制，待用户验收。

风险：拖动不能逐帧写历史；预览关闭时仅保留本地草稿；现有黑白端点不可交叉约束继续生效；复用像素管线避免视觉与导出不一致；Pointer Capture、pointercancel/失焦/Escape正确清理。优先验证无窗口/新增弹窗。

实际变更：新增 `src/layers/LevelsGraph.tsx` 与交互测试；修改 CurveEditor 及样式、PropertiesPanel 输入直方图与草稿接线、EditorContext 草稿类型、CanvasViewport 临时预览；扩展 CurveEditor 和 PropertiesPanel.curves 集成测试。未更改色阶底层算法及项目格式。输入直方图复用已解码像素，排除当前曲线/色阶，拖动过程不重新计算全图直方图。

验证：旧实现新增交互测试红测 2 failed / 4 passed；实现后最终相关回归 132 passed / 0 failed，进程退出 0（`/tmp/draivio-levels-final.json`）。`npm run build`、`vibeplan check`、`git diff --check` 均退出 0。构建保留既有包体积与重复静态/动态导入警告。浏览器实际将输入黑场 0 拖至 38、一次撤销恢复 0，中间调向左从 1 变为 1.66，输出黑场从 0 变为 24；数值与滑块同步、画面变化。320px 侧栏中五个滑块与数字框完整显示，截图见 `docs/verification/2026-11-18-levels-sliders.png`。

限制与剩余：本轮实现综合 RGB 色阶，未新增单独 R/G/B 通道、自动色阶或黑灰白吸管。示例海报没有可解码位图来源，直方图为空；有已解码来源的图层使用真实像素直方图，不造假数据。本轮浏览器文件选择器两次等待超时，未完成真实文件导入的直方图视觉验证；直方图 bins 渲染已有自动化覆盖。未运行原生平台打包。Vibe CLI 未登录且本轮无任务 ID，保留本地证据，不执行远端任务状态变更。

下一步：用户实际使用色阶并验收；执行证据见 `docs/verification/2026-11-18-levels-sliders-results.json`。

## 用户反馈：压缩直方图高度

最新反馈：48px 仍然偏高，继续将直方图降至24px，输入/输出渐变条降至6px/8px，标题上下间距缩短，数值标签间距由4px降至2px，滑块轨道由25px降至22px并保留22px操作目标。状态：ready_for_review。变更文件：`src/layers/curveEditor.css`、本计划、`docs/verification/2026-11-18-levels-compact24.png`。已有色阶相关测试13 passed / 0 failed，退出0（`/tmp/draivio-levels-compact24.json`）；`npm run build`、`vibeplan check`、`git diff --check` 均退出0。浏览器测量直方图实际24px，输入/输出区及全部滑块和数值框无重叠。只修改展示尺寸，拖动事件与算法不变；无新增功能问题，保留上文范围限制和既有构建警告，待用户验收。

2026-11-18：截图标示的色阶区域偏高。将 `src/layers/curveEditor.css` 的输入直方图从 96px 减到 48px；保留滑块 22px 点击高度和 25px 轨道，优先减少展示空间而不缩小拖动目标。色阶数学与预览逻辑不变。状态：ready_for_review。已有 CurveEditor、LevelsGraph、PropertiesPanel.curves 测试 13 passed / 0 failed，退出 0（`/tmp/draivio-levels-compact.json`）；`npm run build`、`vibeplan check`、`git diff --check` 均退出 0。浏览器实际测量直方图高度为 48px，五个滑块及数字框完整显示，截图 `docs/verification/2026-11-18-levels-compact.png`。本次变更文件为该样式、本计划和截图，无新增功能问题，仍保留上文已列的功能范围限制。
