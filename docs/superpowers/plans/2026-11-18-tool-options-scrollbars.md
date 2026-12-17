# 工具参数栏隐藏滚动条

目标：所有工具的顶部参数栏不显示滚动条，超宽选项仍可通过鼠标滚轮、触控板及键盘聚焦访问。

原因：公共 `.tool-options-controls` 样式显式设置 `scrollbar-width:thin`，且未隐藏 WebKit 滚动条。选区、画笔等长参数栏因此出现滚动条。

范围：所有注册工具共用的 ToolOptionsBar，包括独立的减淡/加深参数和变换工具栏插槽；不修改文档内容或图像算法。

计划：
- [x] 审查工具注册表、共用参数容器和独立子组件，确认没有额外滚动容器。
- [x] 公共样式隐藏滚动条，保留 overflow 和现有滚轮逻辑。
- [x] 记录工具栏规范。
- [x] 浏览器检查工具切换、超宽参数访问，并运行相关测试、构建与项目检查。

涉及文件：`src/styles/theme.css`、`AGENTS.md`。

状态：本地修复并验证，待用户查看。

验证：
- 浏览器切换全部 11 组工具，并逐一检查 43 个二级工具；加上独立扣图、超分，共覆盖 45 个工具。公共容器的标准 scrollbar-width 和 WebKit display 均为 none，overflow-x 保持 auto。
- 超宽主体选择工具栏宽 806px、内容宽 1301px；鼠标向下滚动后 scrollLeft 从 0 变为 494.5，确认隐藏滚动条不阻断访问。
- `npm test -- --run src/components/ToolOptionsBar.test.tsx src/components/ToolRail.test.tsx`：2 文件、19 项测试通过，退出码 0。
- `npm run build`：退出码 0，仍有包体积及混合动态/静态导入警告。
- `vibeplan check`：退出码 0；CLI 未登录，本轮未变更云任务。

剩余问题：本次范围无。浏览器验证为 macOS 当前浏览器环境，未运行 Windows 桌面端。
