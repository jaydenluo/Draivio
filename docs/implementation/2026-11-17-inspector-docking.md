# 操作面板单处停靠与折叠

状态：已实现，待用户查看。没有绑定独立 Vibe Plan 任务，不变更其他任务状态。

## 已授权范围与实现

- 图层、属性、AI 结果共用停靠逻辑；拖到底部后从顶部标签移除，拖回后恢复。
- 多个面板可以依次停靠到底部；顶部标签栏保留拖回目标。
- 点击当前顶部标签或底部标题折叠，再次点击展开。切换到其他顶部标签时展开目标面板。
- 拖动超过 5px 才识别为拖动；拖动结束后的 click 不触发折叠。
- 折叠通过 hidden 隐藏正文，保留当前挂载面板内部状态，底部折叠后释放占用高度。
- 复用现有鼠标/指针停靠手势，没有新增弹窗或窗口拖动实现。

## 变更文件

- src/components/Inspector.tsx
- src/components/Inspector.test.tsx
- src/styles/theme.css

## 验证与剩余事项

- Inspector、ResizableWorkspace、AppShell、creation/Inspector：4 个测试文件 20 项通过。
- 首次 build:desktop 发现历史 generate 标签类型需要收窄；改用在现有顶部标签中查找，修复后 build:desktop 通过。
- vibeplan check 通过；git diff --check 通过。
- 保留既有构建包体积和动态导入警告。尚未执行真实浏览器手势验收；鼠标停靠、单处标题、折叠和拖回由回归测试覆盖。
- 未提交或推送。

## 后续：拖动预览

用户授权拖动期间展示跟随鼠标的面板预览。已在现有 Inspector 鼠标/指针手势中接入预览坐标：超过 5px 阈值后显示半透明卡片（面板名称、内容轮廓），Portal 到 body，pointer-events:none 避免遮挡停靠命中，位置限制在视口内。不重新挂载业务面板，无重复控件或业务副作用。松开、pointercancel、Escape 或窗口 blur 清除预览；pointercancel 不执行停靠。

变更仍限 Inspector.tsx、Inspector.test.tsx 与 theme.css。

验证：Inspector 和 ResizableWorkspace 共 9 项通过；git diff --check、vibeplan check 通过。Vite desktop 单独打包通过。完整 npm run build:desktop 被本次未修改的 src/canvas/CanvasObjectTools.test.tsx 第 113、122、127 行的 ByRoleOptions.exact 类型错误阻塞，未修改其他工作的文件。尚未进行真实浏览器视觉检查。
