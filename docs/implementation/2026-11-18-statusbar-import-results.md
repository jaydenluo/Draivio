# 底部历史区移除、单行状态栏与图片导入整理

状态：已实现并通过验证，待用户验收。用户已明确同意移除旧区域并迁移真实功能。

行为：
- 移除底部历史/生成结果/伪对比卡片，替换为 24px 单行状态栏，显示画布尺寸、模式、缩放、图层数、当前工具和 AI 处理状态，超长省略。
- 文件菜单增加“导入图片”，可通过快捷键设置分配键位。选择文件后出现可拖动的导入设置：原图尺寸/保持画布，以及原有 ICC 策略。确认后才创建新图层；取消不改变画布。异步操作保留文档 ID 与版本守卫，切换或编辑后不覆盖新状态。
- AI 结果统一在右侧实际结果面板。选中 2–4 张成功图片后打开真实并排对比；单图预览只显示所点图片。预览/对比通过 Portal 挂载，支持拖动、右上关闭和 Escape，打开时获取焦点，关闭恢复焦点。
- 保留撤销/重做与已有历史兼容数据；没有新增先前建议中“后续若需要”的真实历史面板。

变更文件：
- 新增 src/components/StatusBar.tsx、ImageImportControl.tsx、imageImport.css。
- 移除 src/components/HistoryStrip.tsx、src/history/ResultThumbnail.tsx。
- src/app/AppShell.tsx、src/styles/theme.css：底部布局与样式。
- src/commands/ApplicationMenu.tsx、shortcuts.ts：导入命令与菜单。
- src/layers/ResultsPanel.tsx、ResultsPanel.css：按需对比和预览。
- 更新 src/components/AppShell.test.tsx、ButtonAudit.test.tsx、src/creation/Inspector.test.tsx；导入测试迁移到 src/components/ImageImportControl.test.tsx；新增 src/layers/ResultsPanel.test.tsx。

验证：
- 布局测试修复前失败（旧底部仍存在）；对比测试修复前失败（未分离对比窗口/超出4张没有禁用）。修复后通过。
- npx vitest run src/components/AppShell.test.tsx src/components/ImageImportControl.test.tsx src/layers/ResultsPanel.test.tsx src/commands/ApplicationMenu.test.tsx src/components/ButtonAudit.test.tsx src/creation/Inspector.test.tsx src/ai/tools/RestorationPanel.contract.test.tsx src/ai/maskedEdit/provider.test.tsx --maxWorkers=4 --testTimeout=20000：8 文件 33 项通过。
- npm run build:desktop：通过。
- git diff --check、vibeplan check：通过。
- 浏览器确认状态栏高度24px、旧历史区不存在、文件菜单可打开系统文件选择；选择测试图片后出现导入设置，拖动实测 translate 为 50px -40px，取消后关闭。未向供应商发送 AI 请求，未在浏览器执行实际图片导入。
- 截图 docs/verification/2026-11-18-statusbar-import-menu.png 和 docs/verification/2026-11-18-image-import-settings.png。

限制/剩余问题：测试中原有 jsdom canvas getContext 提示及构建分包提示仍在；结果对比通过集成测试验证，未为浏览器验证发起付费生成。无已知本次功能问题。未提交/推送，未更改云端任务验收状态。
