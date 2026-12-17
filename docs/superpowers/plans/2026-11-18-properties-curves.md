# 属性面板与曲线交互优化

状态：ready_for_review（待用户验收）。用户授权优化属性布局并修复曲线无法直接拖动。无本轮 Vibe task ID，本地维护证据；保留其他改动，不提交或推送。
Git 基线：8455b704e305be877d363234162a4b3754dd262f。

设计：属性正文使用一致的紧凑分组。变换标题右侧放单位，两列数值，旋转与锁定同行。曲线与色阶采用页签切换；曲线图使用方形网格、直方图、平滑曲线及可拖动控制点，下方仅显示选中点的输入/输出。基础调整、高级调色、滤镜/效果按需展开。保留已有文字属性、滤镜和预设业务。

曲线：点击图内添加锚点，拖动实时预览；端点固定横坐标，锚点不能越过相邻锚点。Delete/Backspace或双击删除内部锚点，方向键微调，Escape/取消拖动恢复原曲线。显示曲线必须使用与像素管线一致的PCHIP采样。最多64点。禁用/锁定/高精度资源不允许曲线编辑。一次拖动仅提交一次历史；临时曲线不写入文档保存，切层或取消后清除。

- [x] 测试先行：添加/拖动/取消/删除/键盘/通道/禁用/预览关闭；图形采样一致性；单次撤销与临时预览隔离。
- [x] 新增 CurveGraph，改造 CurveEditor 使用选中点与曲线/色阶页签，数值统一 NumericScrubber，色阶紧凑排列。
- [x] 接入临时曲线预览，拖动结束才提交；回归历史、导出及锁定保护。
- [x] PropertiesPanel 分组、布局及统一样式，保留功能，调整相关测试适配可见交互。
- [x] 相关测试、构建、diff检查、vibeplan检查、浏览器实际拖动与截图验证。
- [x] 更新变更文件、验证结果和剩余事项，交用户验收。

风险：不要把拖动每帧加入历史；预览关闭不修改数据；Pointer Capture保证拖出区域仍结束，窗口失焦/pointercancel回滚；UI显示必须与实际渲染插值一致。避免新增弹窗，不改变项目文件格式。


## 实施与验证结果

- 属性面板分为变换、曲线与色阶、基础调整、高级调色和外观；基础及高级调整按需展开，保留文字、预设和智能滤镜。
- 新增可交互曲线图：平滑采样与像素管线一致，点击加点、拖动、键盘微调及删除，取消/失焦回滚，保护紧密导入锚点。
- 拖动实时预览，松手提交一次历史；临时草稿不进入项目保存或导出。锁定、CMYK 和高精度资源禁用曲线编辑。
- 相关回归测试 130 项全部通过，退出码 0；生产构建通过，退出码 0；vibeplan check 通过，退出码 0。
- 浏览器实际验证：拖动曲线提亮画面、一次撤销恢复；240px 窄面板 clientWidth / scrollWidth 均为 239，无横向溢出；色阶分页布局正常。
- 截图：docs/verification/2026-11-18-properties-curves.png。
- 结构化证据：docs/verification/2026-11-18-properties-curves-results.json。

## 本轮相关文件

src/layers/PropertiesPanel.tsx、propertiesPanel.css、CurveEditor.tsx、CurveEditor.test.tsx、CurveGraph.tsx、CurveGraph.test.tsx、curveEditor.css、PropertiesPanel.curves.test.tsx、PropertiesPanel.pixels.test.tsx；src/state/editor.tsx；src/canvas/CanvasViewport.tsx、CanvasScene.tsx、AdjustmentFilter.tsx。

## 限制与后续

本轮验证 Web 前端交互与生产构建，未执行 macOS / Windows 原生打包。保留既有构建包体积及静态/动态导入警告。Vibe Plan 当前未登录且无本轮 task ID，仅保存本地计划与证据，未提交云端验收。未提交或推送 Git；其余工作区修改保留。

## 用户反馈：HSL 与色彩平衡输入框对齐

状态：ready_for_review。按用户截图将本组全部数字控件统一为 104px，靠右对齐，并为角度单位固定预留一列，避免带单位的行缩进不一致；左侧标签保留剩余宽度，过长省略。仅修改 src/layers/propertiesPanel.css，不改变数值操作逻辑。

验证：浏览器读取全部 37 个控件，宽度均为 104px，左边界均为 1144、右边界均为 1248；已目视检查面板。npm run build 与 vibeplan check 退出码均为 0；git diff --check 通过。本轮纯样式微调未新增单元测试。截图：docs/verification/2026-11-18-hsl-input-alignment.png。无本轮新增未解决问题。

## 用户反馈：数字输入框焦点边框缺角、缺底边

状态：ready_for_review。根因：焦点轮廓绘制在内部无圆角的 input 上，外层控件 overflow:hidden 且部分内层高度大于可用高度，导致轮廓圆角与底边不完整。统一改为 numeric-scrubber-control:focus-within 绘制原有 1px 外边框高亮，取消内部 input outline，外框含数字区与加减按钮且跟随原有圆角；不改尺寸和业务逻辑。变更文件：src/styles/theme.css。

验证：浏览器聚焦 HSL red lightness，外框四边均为 rgb(119,199,255)，边框 1px、圆角 5px，内部无重复 outline；截图确认左侧圆角和底边连续。NumericScrubber 既有 2 项测试通过、npm run build、vibeplan check、git diff --check 均退出 0。本轮纯样式修复未新增单元测试。截图：docs/verification/2026-11-18-numeric-focus.png。无新增未解决问题；未进行原生打包。

## 用户反馈：移除数字输入框后的角度符号

状态：ready_for_review。按用户要求，NumericScrubber 统一不渲染「°」后缀；HSL 与色彩平衡移除单位预留列，保持全部104px控件右对齐。变更文件：src/components/NumericScrubber.tsx、src/layers/propertiesPanel.css。只调整单位展示与空位，不更改数值范围、角度数据、加减或拖动逻辑。

验证：NumericScrubber.test.tsx、PropertiesPanel.pixels.test.tsx 共4项测试通过；npm run build、vibeplan check、git diff --check 均退出0。本轮低影响显示微调未新增测试；未原生打包，无新增未解决问题。

## 用户反馈：旋转与锁定比例按指定红线对齐

状态：ready_for_review。仅修改 src/layers/propertiesPanel.css：旋转行与上方位置/尺寸行使用等宽两列和同一列间距；旋转输入框删除无单位空列；锁定比例在第二列按其数字输入框左边界缩进。窄面板同样使用匹配的标签宽度与列距，保持一行。

验证：浏览器实际测量宽度输入框与旋转输入框右边界均1114.5；高度输入框与锁定比例复选框左边界均1160.5，精确对齐；截图 docs/verification/2026-11-18-transform-align.png。npm run build、vibeplan check、git diff --check 退出码均为0。本轮纯CSS低影响调整未新增单元测试，无新增未解决问题。
