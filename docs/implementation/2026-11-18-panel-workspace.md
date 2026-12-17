# 可组合面板工作区

状态：本次功能已实现，相关回归、桌面构建和浏览器手势验证通过。用户授权右侧功能块的高度调整、排序、任意合并标签，以及公共组件扩展。没有独立绑定 Vibe Plan 任务，不提交或推送。

设计：通用 DockWorkspace 接收功能注册表（id、名称、内容组件），维护有序面板组（标签、活动标签、折叠状态、高度权重）。默认沿用现有顶部标签组。拖动标题/标签超过阈值出现预览；命中组上沿/下沿拆分排序，组中间合并标签，任意组均可合并；单个标签可再次拆出。组间分隔线实时调整相邻高度，限制最小高度；支持键盘调整。折叠组释放正文高度。布局本机保存，校验失效配置；新增面板自动加入。业务内容通过固定 Portal 容器随组移动，保留组件状态。外部视图菜单仍能激活面板。拖动 Escape、blur、pointercancel 取消。

计划：
- [x] 布局纯函数、校验与尺寸调整测试。
- [x] 公共 DockWorkspace、面板组、拖动预览/命中/高度分隔线，稳定内容宿主。
- [x] Inspector 注册现有三块功能，兼容外部激活及右侧 AI 输入区。
- [x] 真实组件交互测试、回归、浏览器手势和边界检查。
- [x] 更新验证和剩余问题。

文件：src/ui/dock/*；src/components/Inspector.tsx、Inspector.test.tsx；新增 dock CSS。保留其他工作中的文件改动。


## 使用与扩展

- 拖动组间分隔线调整相邻高度；方向键上/下也可调整。最小高度 110px，空间不足时工作区整体滚动，标题仍可访问；折叠组不参与高度分配。
- 拖动功能标签到目标组上/下边缘拆出并排序；中间或目标标签位置合并。每个组规则相同，不区分顶部和底部。拖到某个标签上可插入到它前面，拖回自身不改变顺序。
- 点击当前标签或正文功能标题折叠，点击其他标签切换内容；F7/视图菜单的重复激活也能展开当前已折叠面板。
- 本地键 draivio-inspector-layout-v1 保存分组、活动标签、折叠与高度权重。无效/重复/删除的面板会被校验清理，新增注册面板自动加入。
- 扩展位置为 Inspector.tsx 的 inspectorPanels。每项提供 id、title、component；DockWorkspace 不依赖具体业务面板名称或数量。DockWorkspace 的稳定 Portal 宿主保持内容挂载，拖动跨组不重置本地输入、筛选和滚动容器。

## 实际改动

- 新增 src/ui/dock/dockLayout.ts：纯布局模型、恢复校验、移动/合并/排序与高度约束。
- 新增 src/ui/dock/DockWorkspace.tsx、dockWorkspace.css：公共工作区、功能组、标题拖动、触控笔/鼠标手势、预览/目标提示、分隔线、本地持久化。
- 修改 src/components/Inspector.tsx：注册现有图层、属性、AI 结果，替换固定的顶部/底部分支，保留 AI 输入区与宽度调整。
- 修改 src/commands/editorCommands.ts：面板激活事件，允许对同一面板重复展开请求。
- 测试：src/ui/dock/dockLayout.test.ts、DockWorkspace.test.tsx、src/components/Inspector.test.tsx、src/commands/ApplicationMenu.test.tsx。
- 截图：docs/verification/2026-11-18-panel-workspace.png。

## 验证结果

- 先运行新增布局测试确认缺少模型时报错；实现后覆盖拆分、任意组合、排序、自身拖放、无重复、失效存储与高度边界。
- 最终命令：npx vitest run src/ui/dock src/components/Inspector.test.tsx src/components/ResizableWorkspace.test.tsx src/components/AppShell.test.tsx src/commands/ApplicationMenu.test.tsx src/creation/ComposerLayout.test.tsx src/components/TopBarWindows.test.tsx src/commands/shortcuts.test.ts src/layers/LayersPanel.compact.test.tsx --maxWorkers=4。10 文件、46 项通过，退出码 0。
- npm run build:desktop：TypeScript + Vite 通过，退出码 0。保留既有包体积和混合动态导入提示。
- git diff --check、vibeplan check：通过。
- 浏览器实际鼠标拖动验证：属性拆到下方；相邻高度从约 306/306 调整为 376/236；图层合并到下方属性，属性拆出到最上方排序，AI 结果再合并到图层；合并后继续填满侧栏；点击折叠后 F7 展开；重新载入保持组合。最终截图显示 AI 结果独立上方、属性/图层标签组在下方。最后手势确认无原生文字选中。
- 独立代码审查发现同一面板重复激活不展开，已增加激活信号与菜单/F7 回归；另修复自身标签拖回的顺序变化。真实浏览器发现合并后权重总和小于 1 导致空白，已归一化渲染权重并补充断言。

## 剩余问题与边界

- 较宽回归曾包含 src/creation/Inspector.test.tsx，1 项失败：生成请求 selection 为 null，而该测试期望 initialEditorState.selection；与先前记录的选区初始值问题一致，本次未修改其业务与断言。未声称全量测试通过；最后核心 46 项通过。
- 本次范围为右侧纵向工作区的分组、排序、调高，不增加独立浮窗或左右拆分。后续功能块只需注册组件。
- 未创建或验收云任务，未提交或推送，其他工作中的改动保持原样。
