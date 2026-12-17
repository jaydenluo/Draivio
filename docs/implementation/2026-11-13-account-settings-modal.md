# 账户设置改为居中弹窗

状态：实现与本地验证完成。用户要求点击账户菜单后在弹窗中操作，原右上角窄面板太小。沿用简洁深色界面，不新增装饰或设置项。

改动：
- src/components/SettingsDialog.tsx：共享居中弹窗，遮罩、Esc/关闭按钮、Tab焦点约束、背景滚动锁定、关闭后焦点恢复。
- src/creation/ServiceSourceSettings.tsx：服务来源使用共享弹窗，原有配置、测试、保存及生成设置沿用。
- src/components/TopBar.tsx：账户菜单保留入口，服务来源和云服务充值点击后关闭菜单并打开独立弹窗。
- src/styles/service-settings.css：宽680px且适配窄屏；标题16px、字段13px、输入34px、按钮32px；长内容在弹窗内部滚动。

验证（2026-11-13）：
- npm test -- --run src/creation/ServiceSourceSettings.test.tsx src/components/ButtonAudit.test.tsx src/tools/useToolShortcuts.test.tsx：3个文件16项通过，exit 0。
- npm run build：通过，exit 0。
- git diff --check：通过，exit 0。
- vibeplan check：通过，exit 0。本次未绑定云端任务，不修改其他任务。
- 浏览器：检查服务来源新增表单及充值弹窗居中显示；验证Esc关闭充值弹窗、焦点回到账户按钮。未保存密钥，未提交充值。

剩余限制：本次只改变展示容器与交互，充值沿用原有演示逻辑，未接入支付。无自动提交或推送，保留其他工作区修改。

## 2026-11-21 充值弹窗改版

- 已实现。套餐使用紧凑卡片，选中时高亮边框，隐藏单选圆圈并保留键盘切换。自定义金额独占一行，底部并排展示到账积分与付款操作。
- 改动涉及 `src/components/BillingDialog.tsx`、`src/styles/billing-dialog.css`、`src/styles/service-settings.css`、`src/components/BillingDialog.test.tsx` 和 `src/account/AccountIntegration.test.tsx`。
- 充值和账号相关的 14 项测试及充值标题拖动测试通过。桌面前端构建与 Vibe Plan 检查通过。浏览器通过模拟云端数据验证三列布局、键盘切换、标题拖动、关闭、自定义金额及短窗口滚动。
- 扩大测试范围后有四项失败，在 Git 基线复现，涉及未登录文案、模型选择器标题拖动及文件快捷入口。支付下单路径使用模拟接口验证。

充值金额输入样式已统一。自定义金额复用 `NumericScrubber`，支持留空、输入和加减操作。微信支付和支付宝按钮高度调整为 36 像素。改动涉及 `BillingDialog.tsx`、`NumericScrubber.tsx`、`BillingDialog.test.tsx` 及两个弹窗样式文件。17 项相关测试和桌面前端构建通过。浏览器验证了数字控件样式、金额校验、支付按钮高度，以及小窗口中的拖动和关闭。

支付按钮已加高到 40 像素，并加入微信绿、支付宝蓝和品牌图标。不可用时加深底色和图标色。改动涉及 `src/components/BillingDialog.tsx` 与 `src/styles/billing-dialog.css`。15 项相关测试和桌面前端构建通过。浏览器使用模拟接口核对了可用、选中和禁用状态。图标来自 [Simple Icons](https://github.com/simple-icons/simple-icons/tree/14.15.0/icons)。

## 2026-11-22 保持登录复选框位置

- 密码登录、验证码登录和注册账户统一在底栏左侧显示「保持登录」，操作按钮靠右。改动涉及 `src/account/CloudAccountDialog.tsx`、`src/account/cloudAccount.css` 和 `src/account/CloudAccountDialog.test.tsx`。
- 29 项相关测试与桌面前端构建通过。浏览器模拟桌面会话存储能力，验证了各登录方式的复选框位置、Space 切换、窄窗口布局、标题拖动和右上角关闭。
