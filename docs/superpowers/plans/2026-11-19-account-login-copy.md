# 账户菜单登录说明文案

需求：将截图中“登录 / 注册”下方说明替换为“登录后，快速使用AI能力”。

状态：文案修改与验证完成，待用户查看。

文件：`src/components/TopBar.tsx`、`src/account/AccountIntegration.test.tsx`。仅修改菜单说明，不变更登录行为。

验证：`npm test -- --run src/account/AccountIntegration.test.tsx`：4 项通过，退出码 0；相关文件 `git diff --check`：退出码 0。

剩余问题：本次范围无。
