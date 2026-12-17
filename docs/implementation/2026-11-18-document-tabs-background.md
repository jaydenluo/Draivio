# 标签栏空白区域背景

状态：已修改。用户直接授权的颜色调整，无独立绑定任务。

将 src/document/documentTabs.css 的 .document-tabs-bar 背景从 --ink-950 改为 --ink-850，与相邻 .tool-options-bar 一致。标签之外的空白区域及新增按钮区域统一使用该颜色，保留活动标签的顶部强调线。

验证：静态核对两处背景变量一致；git diff --check、vibeplan check 通过。仅 CSS 颜色修改，未新增测试或重跑完整构建。
