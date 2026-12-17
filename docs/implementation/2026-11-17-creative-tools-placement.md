# 高级创作工具入口整理

状态：已实现并验证，待用户视觉验收。

## 需求与方案

用户截图指出底部 AI 对话框下方的操作配方、海报排版、人像精修等入口位置不合理。这些是不同的预设创作流程，常驻在提示词区域使对话框过高。

将八个入口移到顶部「更多工具 → 创作工具」中，打开独立非模态浮动面板，分为排版与识字、图像修饰、配方与批处理三组。保持原有工作区组件、预览与应用逻辑，只有打开面板时才挂载。可关闭、按 Escape 关闭、拖动，内容超出时鼠标滚动，隐藏滚动条。关闭面板卸载工作区并调用现有清理逻辑；重新打开重置未提交表单。提示词及 Composer 参数不受影响。

面板通过 Portal 脱离顶部栏的布局与裁剪；层级在恢复通知之上、模态窗口之下，关闭按钮不被恢复入口遮挡。打开时聚焦面板，关闭后焦点返回顶部「更多工具」。

## 修改文件

- src/components/CreativeTools.tsx、creativeTools.css：独立创作工具面板与样式。
- src/components/TopBar.tsx：顶部入口及开关。
- src/creation/AIComposer.tsx：移除八个常驻工具入口。
- src/components/CreativeTools.test.tsx：入口、关闭、Escape、提示词保留集成验证。
- src/creation/AIComposer.doubleExposure.test.tsx、AIComposer.recipeBatch.test.tsx：更新实际生产入口验证。
- README.md：说明入口。

## 验证

- 新集成测试在移除旧入口前失败，确认捕获截图中的问题。
- npx vitest run src/creation/AIComposer*.test.tsx src/creation/ComposerLayout.test.tsx src/components/CreativeTools.test.tsx src/components/AppShell.test.tsx --testTimeout=20000：10 个文件、30 项通过。
- 初次使用默认 5 秒超时，两个 SVG 像素比较测试耗时超限；仅在验证命令中放宽到 20 秒后通过，未改测试断言或项目超时配置。
- npm run build：通过，保留既有分包体积与动态导入提示。
- vibeplan check、git diff --check：通过。
- 浏览器实测顶部入口、展开海报排版、关闭与重新打开；底部对话框已无八个入口，面板在窗口内滚动、关闭按钮可见。
- 视觉证据：docs/verification/2026-11-17-creative-tools.png。

剩余事项：本次调整入口与容器，不改变各工具原有服务能力；未发送模型请求或应用画布操作。原有工作区内部表单后续可继续细化。
