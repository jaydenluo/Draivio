# AI 输入区统一布局与图片粘贴

## 用户要求与设计

以本轮截图为准，移除智能操作的“自动识别”“更多”“添加参考图”说明区和“输入一句话开始编辑”空状态。三种模式复用现有图片输入布局：顶部模式切换、输入框、底部图片按钮/模型/尺寸/数量及发送按钮。添加图片按钮始终可用，包括最小化形态。保留已有停靠、拖动、键盘发送、模型参数选择和结果采用流程。

图片用紧凑缩略图显示，右上角可移除；文件名放到提示与可访问名称中。支持从文件和输入区剪贴板添加一张 PNG/JPEG/WebP（8MB 内）图片。普通文字粘贴不被接管。切换模式、最小化与停靠保留附件；各文档使用独立临时草稿，附件不进入项目文件、自动恢复副本或撤销历史。异步读取只接受最后一次结果，读取期间不能发送，取消文件选择及错误不会删除已有附件。

生成/修改模式携带附件时走现有参考图片 API；没有附件时沿用原有文生图和画布蒙版编辑。智能操作把附件提供给已有视觉规划链路。JPEG/WebP 转 PNG，兼容 multipart 图片端点。未声明参考图能力的模型明确报错，不能悄悄丢图退回文生图；现有云端不支持的参考图请求在报价/请求之前拦截。

## 执行计划

- [x] 三种模式统一参数栏，移除截图红框内的解释与空状态。
- [x] 固定添加图片入口、缩略图、移除和文件选择。
- [x] 接入剪贴板图片、文字粘贴兼容、格式/大小与异步状态保护。
- [x] 附件接入图片 API 与视觉规划，保留现有请求取消、重试与候选结果链路。
- [x] 完成 Composer 和图片请求回归、构建与可视检查，记录实际结果。
- [x] 实际停靠会重新挂载输入组件，新增文档级 ComposerDraftProvider 保留附件与所选模式，修复真实应用集成问题。
- [x] 修复替换图片读取过程中删除附件后，发送按钮持续禁用的问题；先复现失败再修复。

## 改动文件

- src/creation/AIComposer.tsx：共用输入、附件及错误状态、粘贴与模式保留。
- src/creation/composerImage.ts：剪贴板文件提取、图片读取及 PNG 转换。
- src/creation/ComposerDraft.tsx、src/state/editor.tsx：文档级临时草稿及附件读取生命周期，不受停靠位置改变影响。
- src/creation/ImageGeneration.tsx：附件参考图请求、来源校验与候选来源信息。
- src/creation/composerScope.css：固定图片入口、紧凑缩略图与错误样式。
- 相关 Composer、图片读取、图片生成与视觉规划测试。

## 约束与验证记录

不调用真实付费服务；测试通过模拟请求验证实际载荷。仅实现单张参考图，与现有 API 适配器契约一致。保持现有云端能力边界，不新增后端接口。此项为当前用户直接授权的界面修改，未创建新云任务；当前无可用 Vibe Plan 登录会话，执行记录保存在本文。

## 验证结果

- `npx vitest run src/creation src/components/Inspector.test.tsx src/components/CreativeTools.test.tsx src/components/AppShell.test.tsx src/document/DocumentTabs.test.tsx --testTimeout=20000 --reporter=json --outputFile=/tmp/draivio-composer-final-test.json`：44 个文件、184 项全部通过。
- `npm run build`：退出码 0；保留现有大包及混用静态/动态导入提示。
- `git diff --check`：通过。
- `vibeplan check`：通过；当前 CLI 未登录，未提交云端任务状态。
- 浏览器验证：真实图片剪贴板粘贴、三模式参数栏、缩略图、左右停靠保留、最小化图片入口、输入框聚焦展开；未调用付费模型。
- 界面截图：`docs/verification/2026-11-17-composer-image-input.png`。

状态：本地实现与验证完成，待用户查看界面。剩余限制：单张参考图，当前云端接口尚不支持参考图请求，需要使用声明支持参考图的第三方 API 模型。
