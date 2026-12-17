# 修补、减淡、加深工具图标

2026-11-18，用户要求修复三个工具图标重复。已完成；无绑定具体 Vibe Plan 云任务，不提交/推送。

原因：patch、dodge、burn 在公共 ToolIcon 中没有分支，均使用默认圆形加号。新增补丁轮廓/缝线、减淡棒、手形加深三个 SVG，沿用 24×24、currentColor、统一线宽。菜单与工具栏共享组件，自动同步。

修改：src/components/ToolIcon.tsx。验证：`npx vitest run src/components/ToolIcon.test.tsx src/components/ToolRail.test.tsx --maxWorkers=2`，2 文件 13 项通过；`git diff --check`、`vibeplan check` 通过。实际菜单已截图检查，三个轮廓不同且线条风格一致：docs/verification/2026-11-18-retouch-tool-icons.png。

范围内无已知剩余问题；仅 SVG 图标修改，未额外构建原生安装包。
