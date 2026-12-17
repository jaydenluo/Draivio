# 超分、扣图窗口被标尺遮挡

状态：实现与验证完成，待用户验收。

原因：两个工具窗口都以内联 absolute 定位挂载在 canvas-workspace 内，enhancement-panel 层级 12 低于标尺 22，且会受父层裁剪/层叠影响。

修改文件：
- src/components/EnhancementWindow.tsx：共用 AnchoredWindow，以工具栏按钮为锚点打开。
- src/ui/AnchoredWindow.tsx：支持 right 放置；右侧放置按窗口高度限制初始位置，保证内容尽量可见。
- src/components/EnhancementPanel.tsx：扣图改用公共工具窗口，移除重复拖动接入。
- src/ai/tools/RestorationPanel.tsx：超分改用相同窗口，保留处理中关闭时取消请求的行为。
- src/components/enhancement-panel.css：正文去除绝对定位，窗口层级 90（高于标尺 22、低于模型管理模态层 100）；支持溢出滚动，标题栏保持可访问。
- src/components/EnhancementPanel.test.tsx：两个工具均检查 Portal、fixed 定位、标题拖动和操作控件不触发拖动。

验证：
- Portal 回归断言修复前两项失败，修复后通过。
- npx vitest run src/components/EnhancementPanel.test.tsx src/ai/tools/RestorationPanel.test.tsx src/components/TopBarWindows.test.tsx --maxWorkers=4：3 文件 14 项通过。
- npm run build:desktop：通过；原有体积及动态导入提示仍在。
- git diff --check：通过。
- vibeplan check：通过。
- 浏览器打开两个窗口并实际拖过标尺；elementFromPoint 确认窗口接收重叠位置点击，Portal 父节点为 body；右上角关闭返回选择工具。最终层级从公共默认 115 下调到 90，继续高于标尺并让模型管理子窗口居上。
- 截图 docs/verification/2026-11-18-upscale-layer.png 和 docs/verification/2026-11-18-cutout-layer.png。

剩余问题：本次范围无已知问题。未执行模型下载或增强请求，未提交或推送。没有绑定本次云端任务，未修改任务验收状态。

## 抠图工具栏样式调整

已移除「本机分割服务」地址输入框。U2Netp 使用默认本机地址，模型下拉聚焦时只显示一圈细边框。改动涉及 `src/components/EnhancementOptions.tsx`、`src/components/EnhancementOptions.test.tsx` 和 `src/styles/theme.css`。

7 项相关测试及桌面前端构建通过。浏览器验证了键盘焦点样式、地址字段移除和抠图按钮状态。默认服务地址由测试核对，真实分割请求未执行。

## 模型安装状态与下拉菜单定位

- 已实现。抠图和超分的模型菜单从按钮下方展开，安装和卸载后刷新可选状态。改动涉及 `EnhancementOptions`、`EnhancementModelMenu`、`ModelManagerDialog` 及其样式和测试。
- U2Net、U2Netp 和两款 Real-ESRGAN 接入既有本机推理网关。分割与超分客户端将所选模型传给网关，网关读取已安装的对应权重。依赖和启动方式记录在 `scripts/semantic/README.md` 与 `scripts/restoration/README.md`。
- 17 项相关测试和桌面前端构建通过。浏览器用模拟桌面安装接口验证安装后可选、下方定位、键盘焦点恢复。独立 HTTP 网关用真实权重验证两款 U2Net 模型、两款 Real-ESRGAN 模型和 ESPCN。当前机器的默认分割端口 8766 被另一个本机 HTTP 进程占用，真实推理使用独立端口验证。
