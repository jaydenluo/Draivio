# 顶部右侧留白与未登录菜单

状态：已实现并验证，待用户视觉验收。

## 需求与实现

- 顶部账户操作过于贴近窗口右边缘。标题栏清空外边距后，内容区没有补充右侧留白；在 `src/components/topBar.css` 为标题栏内容区增加 20px 右内边距，原生窗口控制仍维持原有定位。
- 未登录时不显示退出登录。在 `src/components/TopBar.tsx` 仅对已认证账户渲染退出项及其分隔线，保留原有登录、充值和服务来源入口。
- 更新 `src/account/AccountIntegration.test.tsx`，验证未登录不显示退出项与“当前未登录”文案；原有已登录退出流程测试继续通过。

## 验证

- `npx vitest run src/account/AccountIntegration.test.tsx src/components/WindowControls.test.tsx src/components/CreativeTools.test.tsx src/ui/DialogWindows.test.tsx`：实际匹配 3 个文件，16 项通过（窗口控制测试扩展名为 .ts，随后单独运行）。
- `npx vitest run src/components/WindowControls.test.ts`：通过。
- `npm run build`：通过；保留既有分包体积及动态导入提示。
- `vibeplan check`：通过。
- `git diff --check`：通过。
- 浏览器实测：1596px 视口中头像距右边缘约 19.33px（浏览器缩放取整），未登录账户面板没有退出登录项。

剩余事项：用户视觉验收。没有关联的本地 Vibe Plan 任务文件，本次按直接请求实施，未创建或变更云端任务。
