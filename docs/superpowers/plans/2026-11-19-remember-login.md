# 登录界面记住账号与密码

需求来源：用户要求登录界面记住账号与密码，默认勾选记住密码。Git 基线：8455b704e305be877d363234162a4b3754dd262f；保留工作区已有修改。

设计：密码输入框下增加公共 Checkbox“记住账号与密码”，首次默认勾选。当前设备按云服务 origin 分开保存最后一次成功的密码登录凭据，重新打开时填回邮箱与密码。失败、取消和未提交不保存；取消勾选立即清除并记住取消状态。切换验证码登录、注册、找回密码时不把已保存密码带入这些表单；回到密码登录恢复该邮箱的记忆密码。重置密码成功后清除同邮箱的旧记忆密码。

存储：独立的本地登录偏好 localStorage 记录，浏览器与 Tauri WebView 均持久化；密码以明文保存在本地记录中，不写入日志、项目文件、云账号状态或网络请求附加字段；不会自动提交登录。存储不可用时仍允许登录，通过公共 message 提示未能保存。此需求明确授权记住密码，因此更新旧的“密码一律不持久化”登录表单测试；会话 access/refresh token 继续只放内存。

范围：登录表单、登录偏好存储、账号相关测试及少量公共样式；不改后端和登录会话协议。

- [x] 阅读项目规范、现有登录表单与存储方式，确认交互及存储边界。
- [x] 添加默认选择、成功后重开回填、取消清除、失败不覆盖、地址隔离、模式切换和存储异常回归，先观察失败。
- [x] 实现本地偏好和紧凑复选框，复用现有拖动弹窗。
- [x] 执行账号测试、构建、界面验证并记录结果。

状态：本地实现及验证完成，待用户查看。尚未提交或部署。

变更文件：`src/account/rememberedLogin.ts`、`CloudAccountDialog.tsx`、`CloudAccountDialog.test.tsx`、`cloudAccount.css`、`RegistrationIntegration.test.tsx`（清理测试偏好）及本计划。补充边界：弹窗打开期间若云服务地址发生变化，阻止继续发送账号请求，要求重新打开，避免把旧服务的记忆密码发给新地址。

验证记录：
- 实现前登录表单回归 7 项失败，缺少复选框、保存/回填和存储失败反馈；其余 16 项通过。增加服务地址变化用例后单独运行也观察到预期失败，再补充拦截。
- `npm test -- --run src/account/CloudAccountDialog.test.tsx src/account/RegistrationIntegration.test.tsx src/account/AccountIntegration.test.tsx src/account/cloudAccount.test.ts src/ui/Checkbox.test.tsx`：5 个文件、55 项通过，退出码 0。覆盖默认勾选、成功保存并重开回填、立即取消并记住取消状态、失败不覆盖、重置后清除旧密码、关闭后迟到响应不保存、服务隔离/变更拦截、注册/找回不回填以及存储错误不妨碍已成功登录。
- `npm run build`：退出码 0；既有包体积及混合导入警告仍存在。
- `git diff --check -- src/account/CloudAccountDialog.tsx src/account/CloudAccountDialog.test.tsx src/account/cloudAccount.css src/account/RegistrationIntegration.test.tsx`、`vibeplan check`：退出码 0。未刷新项目 Vibe 规则或操作其他云任务。
- 浏览器 localhost:5173 观察密码下方的紧凑选项与默认勾选；Space 可取消再勾选，DOM 测得公共 Checkbox 为 14×14px，与密码输入列对齐。复用 SettingsDialog 原有 Portal、拖动和右上角关闭，没有新增拖动实现。本轮没有提交真实账号密码登录；自动回填与保存通过真实本地存储和模拟账号响应的组件测试验证。

剩余边界：密码保存在本地 localStorage 明文记录中；浏览器与安装版的存储各自独立。会话令牌仍不持久化；记住密码只回填表单，不自动发送登录请求。已安装桌面版需重新构建才能包含本次界面变更。
