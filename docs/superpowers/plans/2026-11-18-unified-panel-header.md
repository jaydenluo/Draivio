# 统一停靠面板标题栏计划

状态：ready_for_review，等待用户验收；用户已确认方案，直接授权当前工作区实施。保留既有更改，不提交或推送。无本轮 Vibe task ID，维护本地证据。

目标：属性、图层、AI结果各只显示一次名称；32px固定标题栏合并紧凑标签、当前上下文与工具，保留拖动、折叠、状态和列表固定底栏。

架构：DockWorkspace 为每个注册面板创建稳定的正文和标题操作 Portal host，随分组移动。PanelHeader 通过 Context 接收标题 host，停靠时仅将上下文与操作投放至宿主，独立挂载时保留原标题。标题操作事件不得启动拖动。空白标题栏可拖当前活动面板，标签保留点击折叠、拖动归组。单面板标题左对齐无强调线，多标签短线强调。32px标题常量与CSS变量共用，更新高度调整计算。

- [x] 回归测试：停靠后无重复heading、标题操作位于相同header、切换动作按面板更新、重组保留搜索输入、控件不触发拖动、单标题空白可拖、折叠展开。
- [x] 新增 src/ui/dock/PanelHeader.tsx；修改 DockWorkspace.tsx 与 dockWorkspace.css，稳定挂载标题工具，保留独立面板兼容与键盘操作。
- [x] LayersPanel/PropertiesPanel/ResultsPanel 接入，当前画板／图层名／结果数使用精简上下文，图层搜索／更多保留原事件。
- [x] 属性默认隐藏零滤镜，提供按需添加入口；空效果摘要改为“添加效果”，保留编辑功能。
- [x] 运行 dock、Inspector、layers、菜单快捷键相关测试与 npm run build、git diff --check、vibeplan check。
- [x] 浏览器检查单／多标签、上下分组、240–520px、拖动折叠、属性滚动和图层固定底栏，截图并更新证据。

风险与验证：Portal事件冒泡不能误触折叠或拖动；活动面板工具不得来自其他标签；同面板移组不卸载；小宽度优先标签和图标，长名称省略；独立LayersPanel测试仍可使用搜索与菜单。

## 执行证据

- Git 基线：`8455b704e305be877d363234162a4b3754dd262f`。仅修改本任务相关内容，保留工作区其他变更，未提交或推送。
- 标题合并与折叠后搜索展开均先运行新增测试观察预期失败，再实现通过。失败日志：`/tmp/draivio-unified-header-red.log`、`/tmp/draivio-header-collapse-red.log`。
- 相关回归：84 项全部通过，0 失败，退出码 0。JSON：`/tmp/draivio-header-final.json`。
- `npm run build` 退出码 0；保留既有包体积与静态/动态导入提示。日志：`/tmp/draivio-header-build-final.log`。
- `git diff --check`、`vibeplan check` 退出码 0。Vibe CLI 未登录、无本轮 task ID，本地保存证据，未提交云端报告或标记验收完成。
- 浏览器检查单标题、多标签归组、上下拆分、约 240–520px 宽度无横向溢出；标签拖动、折叠、标题按钮自动展开、搜索状态保留及更多菜单正常。
- 属性正文独立滚动，标题与图层底栏固定；智能滤镜按需展开/收起。标题操作按钮不触发面板拖动。
- 截图：`docs/verification/2026-11-18-unified-panel-header.jpg`。验证结果：`docs/verification/2026-11-18-unified-panel-header-results.json`。

## 剩余事项

- 本轮已完成前端验证；未生成或验证 macOS/Windows 原生安装包。
- 无已知本任务阻塞问题，等待用户查看界面并验收。
