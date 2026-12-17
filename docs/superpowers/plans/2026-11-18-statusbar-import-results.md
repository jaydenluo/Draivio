# 底部区域整理 Implementation Plan

Goal: 用单行状态栏替换底部历史区，迁移真实导入流程到文件菜单，统一 AI 结果及按需对比。
Architecture: StatusBar 展示真实画布信息；ImageImportControl 监听文件菜单命令，选择图片后通过已有可拖动 SettingsDialog 确认尺寸/色彩后导入；ResultsPanel 区分单图预览与选中结果对比并通过 Portal 展示。保留撤销重做，移除伪历史与伪对比入口，不添加尚无真实操作语义的历史面板。
Tech Stack: React / TypeScript / Vitest

- [x] 加入布局与文件菜单回归测试，确认修复前失败。
- [x] 新建 StatusBar，AppShell 底部改 24px，移除 HistoryStrip 与占位样式/组件。
- [x] 迁移导入逻辑，保留 ICC / 尺寸策略、异步期间文档切换和版本守卫，增加确认与取消测试。
- [x] 右侧 AI 结果保留实际数据，成功结果可选择 2–4 张比较；单图预览独立，浮窗 Portal。
- [x] 更新受旧底部入口影响的测试，执行相关回归、构建、浏览器验证与 vibeplan check，记录证据。

不提交/推送，不删除实际历史数据或用户恢复内容。用户本轮已确认范围。
