# 画布视图菜单实施计划

状态：ready_for_review，等待用户验收。用户授权优化截图中的视图入口，并允许采用下拉菜单；在当前工作区实施，保留其他修改，不提交或推送。无本轮 Vibe task ID，维护本地记录。

Git 基线：`8455b704e305be877d363234162a4b3754dd262f`。

目标：视图入口不再将表单直接挤进画布底栏；采用紧凑菜单处理开关与快捷添加，详细参数使用可拖动窗口。

方案：底栏保留撤销、重做、视图、缩放与适应；标尺、参考线、网格和吸附统一在视图菜单显示勾选状态。菜单通过 Portal 挂到 body，优先向上弹出，限制视口范围，支持外点关闭、Escape、方向键及焦点返回。详细设置通过 AnchoredWindow 独立打开，左标题右关闭，正文滚动，使用现有 NumericScrubber。参考线支持新建、坐标调整、锁定、删除，保留现有文档状态和历史。

取舍：不再保留内联 details（会改变工具条布局），也不把全部表单放入菜单（长列表仍遮挡画布）。普通菜单不要求拖动；详细参数窗口遵循 AGENTS.md。

- [x] 新增 GuideControls 回归测试：菜单开关与状态、外点/Escape/键盘、边界定位、详细设置独立挂载、参考线增改锁删、窗口拖动与正文不误拖动、忙碌禁用。
- [x] 运行新增测试，确认旧实现因缺少菜单而失败。
- [x] 修改 src/components/GuideControls.tsx，实现 Portal 菜单；新增 ViewSettingsWindow.tsx 与 guideControls.css，复用 AnchoredWindow 和 NumericScrubber。
- [x] 修改 src/canvas/CanvasViewport.tsx，合并重复的视图开关并传递 busy；更新 CanvasSnapping.test.tsx 从菜单切换吸附。
- [x] 运行相关测试、npm run build、git diff --check、vibeplan check；浏览器验证菜单定位与详细窗口拖动，单测验证窄视口定位约束，保存截图。
- [x] 更新计划状态、变更文件、测试结果和剩余事项，交用户验收。

验收：关闭菜单时工具条高度不变；打开不推动画布、不裁切；开关实时生效；详细窗口可拖动、可关闭、列表滚动且标题可访问；操作不触发画布绘制或浏览器缩放。

## 执行结果

- 已移除内联 details；视图菜单通过 Portal 向上弹出，保留四项开关与两种参考线快捷添加，底栏不随菜单展开而变高。
- 详细设置独立复用 AnchoredWindow，新增可选 above 定位（既有调用默认 below 不变）；坐标与网格间距复用 NumericScrubber，横纵间距可独立设置，锁定后禁止修改和删除。
- 新增参考线时自动显示参考线；菜单外点、Escape、方向键、焦点返回和处理期间禁用均覆盖测试。
- TDD：旧实现新增6项测试均因缺少菜单按钮失败；后续向上定位测试单独预期失败后修复。日志：`/tmp/draivio-view-menu-red.log`、`/tmp/draivio-view-above-red.log`。
- 最终相关测试45项通过、0失败，退出码0。`npm run build`、`git diff --check`、`vibeplan check`均退出码0。
- 浏览器验证：224px菜单宽度无横向溢出，Portal挂到body，向上打开；详细窗口标题拖动实时生效，拖到边缘限制为约8px，标题和关闭按钮可访问，关闭及Escape返回视图按钮。未修改预览文档内容。
- 截图：`docs/verification/2026-11-18-canvas-view-menu.png`；详细证据：`docs/verification/2026-11-18-canvas-view-menu-results.json`。

## 变更文件与剩余事项

实现与测试：`src/components/GuideControls.tsx`、`src/components/GuideControls.test.tsx`、`src/components/ViewSettingsWindow.tsx`、`src/components/guideControls.css`、`src/ui/AnchoredWindow.tsx`、`src/canvas/CanvasViewport.tsx`、`src/canvas/CanvasSnapping.test.tsx`。CanvasSnapping测试会更新已有的指针性能JSON证据。

无已知本任务阻塞问题；本轮验证Web前端，未打包原生安装程序。保留现有构建包体积与导入提示。Vibe CLI未登录、无本轮task ID，仅维护本地证据，未提交或推送，未代替用户验收。
