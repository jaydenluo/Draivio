# 参数菜单选中样式

状态：实现完成，待用户查看。

用户要求：数量菜单选中项左侧不显示红色标记。

变更：src/styles/theme.css 删除 parameter-popover 选中按钮的左侧内阴影，保留选中背景和文字高亮；复用此样式的参数菜单保持一致。

检查：git diff --check 通过；vibeplan check 输出 checks passed。纯 CSS 删除，未运行自动化测试或浏览器验证。无指定云任务 ID，未更改云任务状态；未提交、未推送。
