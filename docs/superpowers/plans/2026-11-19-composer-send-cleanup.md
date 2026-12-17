# 发送草稿与聊天滚动条

用户要求：发送后清空输入框，聊天记录滚动条非常细小、美观。只调整现有 Composer，不新增窗口或依赖。

设计：生成/修改通过同步校验并进入准备阶段时，将原提示词固定到任务记录和请求，清空已提交草稿；智能操作创建记录后清空，规划继续使用提交时的内容。校验未通过保留输入；异步准备/请求失败可从记录复用。清空不新增撤销项，不修改画布。后续输入不被任务完成或重试清除。智能操作的原状态检查只允许自身清空草稿造成的差异，其他变化仍使计划失效。

滚动条：聊天记录 3px 宽透明轨道、圆角低对比滑块，悬停略加亮；标准浏览器 thin 回退。保留滚轮、触控板与拖动滚动能力。

- [x] 添加发送清空、原请求保留提示词、失败保留、智能预览采用回归，先运行确认失败。
- [x] 实现已提交草稿清空与智能操作上下文兼容；细化聊天记录滚动条。
- [x] 跑相关测试及构建，记录结果与限制。

状态：实施与验证完成，等待用户体验验收。普通本地任务，无新增云任务/提交/推送。

## 已实现

- `src/state/editor.tsx`：增加只消费匹配已提交草稿的 UI action，不新增画布撤销记录。
- `src/creation/ImageGeneration.tsx`：同步校验通过后立即清空草稿，任务/请求保留原提示词；重试与完成均不清除新草稿。
- `src/creation/AIComposer.tsx`：智能操作保存原提示词后清空，原计划状态检查只允许本次清空造成的变化，手动编辑仍会失效。
- `src/creation/composerHistory.css`：WebKit/Chromium 为 3px 滚动条，透明轨道、低对比圆角滑块；标准 thin 回退，保留滚动。
- 测试：新增生成/修改的清空及后续输入保护、智能操作清空后采用与复用；调整旧测试中再次发送时主动填写提示词。旧颜色选区测试显式建立选区，避免依赖已取消的示例默认选区。

## 浏览器验证

正式 localhost 页面，新建独立测试文档，使用本地智能操作发送四条记录，无收费请求。发送后输入框为空，历史保留原提示词并溢出可滚动。读取渲染样式确认滚动条宽 3px、轨道 rgba(0,0,0,0)、滑块 rgba(156,166,178,0.25)。截图：`docs/verification/2026-11-19-composer-send-cleanup.png`。

本轮未修改后端、未提交或推送；未在桌面 WebView 逐平台实测。

## 最终验证

- `npm test -- --run src/creation/AIComposer*.test.tsx src/creation/ImageGeneration.test.tsx src/creation/ResultDelivery.test.tsx src/ai/maskedEdit/provider.test.tsx --maxWorkers=1 --reporter=json --outputFile=/tmp/draivio-send-final-tests.json`：11 文件、72 项通过，0 失败，退出码 0。
- `npm run build`：TypeScript 与 Vite 构建通过，退出码 0；原有大包/动态导入警告保留。
- `git diff --check`：本轮相关已跟踪代码通过，退出码 0。
- 并发两 worker 曾有一项像素测试触发 5 秒超时，未修改实现，串行复跑全部通过。
