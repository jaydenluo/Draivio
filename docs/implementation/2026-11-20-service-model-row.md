# 服务来源模型列表单行布局

实现与验证完成。

- `src/styles/service-settings.css` 将模型勾选及名称放在左侧，用途下拉框和「支持看图」在右侧按列对齐。图片模型的用途下拉框与推理模型保持同列。
- `src/creation/ServiceSourceEditor.tsx` 为过长模型名提供悬停全文，窄容器内保持单行。
- 26 项服务来源、推理模型和复选框测试通过。`npm run build`、`vibeplan check` 和 `git diff --check` 通过。
- 浏览器实测了常规与 380px 视口下的布局，以及复选框键盘切换、焦点和弹窗拖动、关闭。桌面安装包未单独验证。
