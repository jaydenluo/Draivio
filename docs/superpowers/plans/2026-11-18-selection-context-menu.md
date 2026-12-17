# 画布选区右键菜单升级

状态：ready_for_review，待用户验收。用户要求改善截图中选区菜单的质感并增加实际功能。沿用现有深色编辑器、Photoshop 操作习惯和紧凑布局；无本轮 Vibe task ID，维护本地记录，不提交或推送。

设计决定：采用约244px宽的纵向菜单，细边框、柔和阴影、8px圆角、16px同一线宽图标、右侧快捷键，顶部只显示选区及实际像素尺寸。分三组：AI局部修改/内容识别填充；选择并遮住/扩展/收缩/创建蒙版；全选/反选/取消选择。相比悬浮工具条，文字菜单能解释动作；相比参数窗口，无需额外常驻面板。取消“关闭菜单”条目，点击外部、Esc、滚动、视口变化关闭，方向键导航。普通菜单无需窗口标题栏和拖动。

- [x] 添加有意义的回归测试：菜单Portal、分组、关闭与键盘、实际选区操作、锁定保护、文字右键互不干扰。
- [x] 复用 LayerMenu 定位/Portal/键盘逻辑，扩展可选图标、快捷键与紧凑标题，不另写菜单定位逻辑。
- [x] CanvasViewport 接入上下文菜单，复用已有反选/收缩扩展/蒙版命令、内容识别工作区；打通选择并遮住和AI修改输入焦点，AI入口不直接发送或计费。
- [x] 验证相关回归、构建、Vibe检查、浏览器真实菜单和边界截图；记录结果待用户验收。

文件范围：src/layers/LayerMenu.tsx、layers-panel.css；src/canvas/CanvasViewport.tsx、新选区菜单组件及样式/测试；src/components/AppContextMenu.tsx及测试；src/app/AppShell.tsx；src/creation/AIComposer.tsx及事件常量。按实际实现更新。

风险：菜单不得被画布缩放或overflow影响；Esc关闭菜单不能顺带取消选区；锁定/不可见图层不可写入蒙版或补洞；现有蒙版不静默覆盖；AI入口只展开编辑器并聚焦，不执行远端请求。菜单与选中文本复制互斥，文档/图层/选区变化时清理过期菜单。快捷键取现有用户自定义配置。

验收：九个动作连接真实能力；至少验证反选可撤销、扩展/收缩改变选区、蒙版不覆盖已有对象、精修工作区可打开、AI修改不生成；菜单外点/Esc关闭且选区保留、窄屏边界夹紧、可键盘使用。

实际文件：新增 CanvasSelectionMenu.tsx、canvasSelectionMenu.css、CanvasSelectionMenu.test.tsx、creation/composerEvents.ts、commands/editorCommands.selection.test.ts；修改 LayerMenu.tsx、layers-panel.css、CanvasViewport.tsx、AppShell.tsx、AppContextMenu.tsx、AIComposer.tsx、commands/editorCommands.ts。全选现在明确创建矩形全画布选区，避免从椭圆选区继承形状和羽化。LayerMenu增加图标、标题、快捷键；Portal挂在body，焦点preventScroll，外部滚动/点击/失焦关闭。菜单既可从画布也可从选区边缘手柄打开。生成能力是否可用沿用AI输入框现有模型检查。

执行记录：初始新增菜单测试8项全部红测；修复并新增手柄右键与矩形全选回归后，最终10个文件57 tests passed、0 failed，进程退出0（/tmp/draivio-selection-menu-final.json）。`npm run build`退出0，保留既有chunk体积与混合静态/动态导入提示；`vibeplan check`、`git diff --check`均退出0。中途工作区并发更新LayerStyleEditor时有语法/缺少LayerStyleWindow依赖，做过一个闭合括号修正；该依赖随后出现，最终完整回归和构建通过，没有重置其余样式功能。

浏览器：真实绘制159×152px选区，显示九项菜单；点击选择并遮住打开现有精修工作区；AI局部修改展开并聚焦AI文本框，切至修改模式，没有调用生成；右下位置打开菜单时bottom=712、viewport height=720，留8px边距；Esc关闭不取消选区。截图 `docs/verification/2026-11-18-selection-context-menu.png`。截图API会使非活动菜单失焦关闭，使用原生浏览器截图保存完整菜单。

剩余与范围：未原生平台打包；未调用真实付费AI；本地填充采用现有能力，已有蒙版需通过蒙版工具修改，菜单不覆盖。Vibe未登录，无本轮任务ID，仅本地计划与证据。下一步由用户体验并验收。
