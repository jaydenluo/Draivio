# 比例与分辨率窗口滚动条

状态：完成。

按用户截图要求，仅隐藏比例与分辨率窗口外层滚动条，保留 overflow:auto 及滚轮、触控板滚动能力。其他窗口不受此规则影响。

修改：src/styles/theme.css。

验证：ComposerPopover.test.tsx 和 OutputFormat.test.tsx 共 6 项通过，命令退出 0；vibeplan check 输出检查通过。未进行浏览器视觉验证。本次仅修改滚动条样式，沿用现有 Portal、标题拖动和关闭行为。
