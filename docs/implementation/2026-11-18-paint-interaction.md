# 绘画交互完善 · 实施记录

状态：已实现，可供用户验收。无绑定的具体任务 ID；未提交、推送或修改云端验收状态。

## 实现

- 左侧工具栏增加前景/背景双色块，复用已有可拖动、Portal 颜色选择器。X 交换、D 恢复黑白；命令接入自定义快捷键。背景绘画色与文档背景分开。
- 油漆桶按点击颜色生成连续区域，支持 0–255 容差、关闭连续、当前/所有可见图层取样；所有可见取样包含锁定图层，但结果仅写入当前可编辑图层。
- 区域填色以带选区掩膜的 fill 形状保存在原图层，保留源图和其他对象，可一步撤销。选区约束结果；完整坐标链使区域随变换图层正确定位。
- 无选区且当前图层取样时，点击闭合矢量形状修改其填色，保留形状与描边；有选区时使用局部区域填色。
- 整层/选区填色保留为独立命令，编辑菜单提供前景/背景色填充；默认 Alt+Backspace / Mod+Backspace，可修改。油漆桶工具栏也提供显式入口。
- 油漆桶/吸管专用光标、画笔实际屏幕尺寸范围圈、不可用光标与原因提示。
- 统一 toolHelp 文案供工具菜单、悬停、画布下方动态提示、顶部问号帮助使用。帮助窗口复用 AnchoredWindow，支持标题拖动与右上关闭，Portal 到 body。

## 本次涉及文件

src/canvas/{bucketFill.ts,bucketFill.test.ts,PaintInteraction.test.tsx,toolCursor.ts,CanvasViewport.tsx}
src/components/{PaintColors.tsx,paintColors.css,ToolHelp.tsx,ToolOptionsBar.tsx,ToolRail.tsx,ToolFlyout.tsx}
src/tools/toolHelp.ts
src/state/editor.tsx
src/commands/{shortcuts.ts,editorCommands.ts,ApplicationMenu.tsx}
src/styles/theme.css

这些文件中已有本轮之前的修改，保留不动；上述列表仅描述本次范围。

## 验证

- 新测试初次运行因 bucketFill 模块尚未实现失败，随后实现并通过。
- npx vitest run src/canvas/PaintInteraction.test.tsx src/canvas/bucketFill.test.ts src/commands/ApplicationMenu.test.tsx src/components/ToolRail.test.tsx src/tools/useToolShortcuts.test.tsx src/canvas/CanvasObjectTools.test.tsx src/canvas/CanvasViewport.test.tsx：7 文件、46 测试通过。
- npx vitest run src/document/projectFormat.test.ts src/canvas/rasterTools.test.ts src/canvas/rasterBrush.test.ts：3 文件、41 测试通过。
- npm run build:desktop：通过（保留现有大包/无效动态导入警告）。
- git diff --check：通过。
- vibeplan check：通过；CLI 未登录，项目规则模板存在本地差异，未覆盖自定义规则。
- 独立浏览器 http://127.0.0.1:5198/：新增空图层，用 4px 画笔手绘四条闭合边，交换颜色后点击内部，实际仅内部变白、外部背景保留；帮助窗口从左上拖到右侧成功，关闭正常；背景色编辑成功且文档不变。
- 截图：docs/verification/2026-11-18-paint-interaction.png。

## 限制和后续

- 油漆桶按颜色连通性判断，手绘边界须闭合；容差用于控制相近颜色范围。
- 开启所有可见图层取样或存在选区时生成局部填色，不直接修改矢量形状属性。
- 未运行完整测试套件；前序已知 ToolInteraction 的旧“折叠历史”断言与已移除的历史条不符，本次未改动该无关测试。

## 后续微调

按用户反馈，前景/背景色块由 28px 缩小至 24px，重叠偏移从 15/14px 收至 13/12px，容器同步收紧。仅调整 CSS；git diff --check 通过，未新增测试。

## 交换图标微调

按用户草图，将双色块旁的直线交换符号改成带弯角的双向 SVG 箭头，保持灰色描边；交换操作、提示与 X 快捷键不变。修改 PaintColors.tsx、paintColors.css。ToolRail 与 PaintInteraction 共 16 项测试通过；git diff --check 通过。

双色块再次收紧：24px → 20px，内边距 2px → 1px，外部顶部留白 8px → 4px，容器 44×51px → 38×44px，重叠偏移和交换箭头同步缩小。仅 CSS 变更，git diff --check 通过；未新增或重跑行为测试。

双色块继续缩小：20px → 16px，容器 38×44px → 32×36px，顶部留白降为 2px；交换与重置图标同步缩小。仅 CSS 变更，git diff --check 通过，未重跑行为测试。

## 填充光标精准点击

用户反馈旧油漆桶看不清实际点击点。更新工具按钮为倾斜桶身与滴色，共享 paintBucketGlyph；鼠标光标将十字瞄准点置于左上，桶身缩小移到右下，实际热点设置为十字中心 (6,6)，沿用黑白双描边。修改 ToolIcon.tsx、toolCursor.ts，新增 paintBucketGlyph.ts、toolCursor.test.ts。热点回归测试先失败再通过；toolCursor、PaintInteraction、ToolRail 共 18 项通过，npx tsc -b 与 git diff --check 通过。此次未进行浏览器视觉验证。
