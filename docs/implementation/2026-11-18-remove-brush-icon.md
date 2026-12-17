# 移除画笔图标

2026-11-18，用户要求更换移除画笔图标。已完成，无具体绑定 Vibe Plan 云任务，未提交/推送。

原因：公共 ToolIcon 缺少 remove-object 分支，仍使用默认圆形加号。新增「画笔 + 消除星光」SVG，沿用 currentColor、24×24 及统一线条风格；工具菜单与工具栏共用此图标。

修改：src/components/ToolIcon.tsx。

验证：`npx vitest run src/components/ToolIcon.test.tsx src/components/ToolRail.test.tsx --maxWorkers=2`，2文件13项通过；`git diff --check`、`vibeplan check` 通过。仅图标替换，未运行原生安装包构建。本次范围内无已知剩余问题。
