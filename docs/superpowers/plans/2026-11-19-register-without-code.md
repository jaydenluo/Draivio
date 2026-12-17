# 可选免验证码注册并自动登录

需求：注册时允许免验证码，明确提示确保邮箱正确，否则无法找回密码。

方案：注册页添加公共 Checkbox“免验证码注册”，默认不勾选以保留已有验证码注册路径。勾选后隐藏验证码输入与发送按钮，并显示“请确保邮箱地址正确，否则无法找回密码。”；填写邮箱和 8–128 位密码，注册成功自动进入账号。找回密码和验证码登录继续必须验证邮件，不接受空验证码绕过。

后端新增 POST /api/auth/register，仅用于创建新账号。校验邮箱、密码和安装标识，按邮箱/IP 限流，使用既有密码哈希、USER 角色、设备及会话创建逻辑；重复邮箱返回 ACCOUNT_EXISTS，不能覆盖已有账号。所有创建事务失败回滚，并发重复注册最多成功一次。沿用 web HttpOnly cookie 和 desktop 双令牌响应约定。无需数据库结构迁移，不将免验证码账号标记为已验证邮箱。

范围：Draivio 注册表单/账号客户端/Tauri 路径白名单及测试；video-maker/cloud 认证控制器/服务、接口文档及测试。用户指定注册策略已授权，无需再次确认。

任务：
- [x] 阅读双方规范及现有认证、复选框和注册接口。
- [x] 添加前端切换/提示、请求契约和后端真实注册回归，观察失败。
- [x] 实现前后端与 Tauri 支持，保持错误单 message 和弹窗拖动。
- [x] 单元/临时测试库集成、构建、UI 检查，重启本机云服务。
- [x] 记录文件、验证、状态和剩余边界。

状态：本地实现及验证完成，待用户查看。验证未使用用户邮箱新建账号；集成测试只在任务临时数据库中创建虚拟邮箱，不发真实邮件。

文件：Draivio `src/account/CloudAccountDialog.tsx`、`CloudAccountDialog.test.tsx`、`cloudAccount.ts`、`cloudAccount.test.ts`、`cloudAccount.css`、`src-tauri/src/cloud_account.rs`；共享云 `apps/api/src/auth/auth.controller.ts`、`auth.dto.ts`、`auth.service.ts`、`apps/api/test/auth.int-spec.ts`、`README.md`、`docs/account-api-and-api-keys.md`；video-maker `docs/api/server-api.md`；本计划。

验证：
- 修复前前端 3 个新用例失败（缺少开关和账号方法），Tauri 注册路径白名单测试失败，后端 5 个注册用例因接口 404 失败。
- `npm test -- --run src/account/CloudAccountDialog.test.tsx src/account/cloudAccount.test.ts src/account/AccountIntegration.test.tsx src/ui/Checkbox.test.tsx`：42 项通过，退出码 0。
- `cargo test cloud_account::tests --lib`：3 项通过，退出码 0；保留既有 database 未使用警告。
- 隔离临时 PostgreSQL _test 数据库应用全部迁移，使用 EMAIL_MODE=test 运行 `pnpm --filter @moviviz/api test test/auth.int-spec.ts test/user-api-keys.int-spec.ts test/devices.int-spec.ts test/user-api-keys.spec.ts`：66 项通过，退出码 0。覆盖免验证码创建及密码登录、角色与哈希、不生成邮件验证码、重复和并发邮箱、非法参数、web cookie、事务回滚、IP 限流及既有设备和 API Key 隔离。临时数据库已删除；未修改业务数据库结构。
- `npm run build`、`pnpm --filter @moviviz/api build`、`vibeplan check` 和双方相关文件 diff check：均退出码 0。前端保留既有包体积和混合导入警告。
- 浏览器注册页勾选开关后验证码消失，正确提示邮箱恢复要求；DOM 检查 Checkbox 为 14×14。页面因既有 HMR 上下文异常一度空白，重新加载后恢复；没有为此修改无关编辑器代码。未提交真实邮箱注册。
- 本机云服务已通过 CLOUD_RUN_MIGRATIONS=0 ./start-cloud.sh 重启就绪（API health 200），启动器报告 Encrypted 0 provider credentials。实际新接口发送空 JSON 返回 400 INVALID_EMAIL，证明已加载新路由；无账号创建。

剩余边界：尚未部署生产服务；已安装桌面客户端需要重新构建后才包含新路径。免验证码注册默认不勾选，用户可切换回验证码注册。未通过真实业务数据库创建测试账号。

## 补充：注册后自动登录反馈（2026-11-19）

用户要求：注册成功后直接登录。两种注册路径已经复用 authenticate，使用注册返回的会话读取账号、余额与模型并通知订阅界面；不额外发送密码登录请求。此次补充统一成功 message“注册成功，已自动登录”，随后关闭注册弹窗。失败与取消不显示成功，不把重复邮箱错误当作已有账号登录。

任务：
- [x] 核对两种注册接口与客户端会话发布、弹窗关闭逻辑。
- [x] 增加真实账号客户端 + 注册表单 + 顶部账号组件的集成回归（仅模拟网络响应）。新用例确认自动登录状态原本生效，但缺少成功提示：2 项成功路径因提示缺失失败，重复邮箱和取消 2 项通过。
- [x] 注册成功后使用公共 message 显示单条成功提示。
- [x] 运行账号回归、前端构建并记录结果。

本次文件：`src/account/CloudAccountDialog.tsx`、`src/account/RegistrationIntegration.test.tsx`、本计划。状态：本地实现及验证完成，待用户查看。

本次验证：
- `npm test -- --run src/account/RegistrationIntegration.test.tsx src/account/CloudAccountDialog.test.tsx src/account/cloudAccount.test.ts src/account/AccountIntegration.test.tsx`：4 个测试文件、45 项通过，退出码 0。新增 4 项覆盖两种注册后的真实客户端状态发布、顶部账号与零余额更新、单条成功提示、关闭后继续认证请求、不额外密码登录、重复邮箱失败及取消后迟到响应。
- `npm run build`：退出码 0，保留既有包体积及静态/动态混合导入警告。
- `git diff --check -- src/account/CloudAccountDialog.tsx`：退出码 0。

本轮未改后端，未在业务数据库创建账号，也未部署。新增集成测试模拟 HTTP 响应，注册表单、账号客户端、订阅与顶部组件使用真实实现。原有自动登录逻辑已由测试证实；此次代码改动补全成功反馈。
