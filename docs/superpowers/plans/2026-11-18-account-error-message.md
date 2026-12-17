# 账号请求错误只提示一次

需求：登录窗口中的同一请求错误不同时出现在 message 和表单正文。

设计：保留 CloudAccountDialog 的错误码翻译和统一 message.error 调用；移除请求失败分支的 setError。本地输入校验仍使用表单错误，正常验证码受理和密码重置状态保留。底层 requestJson 负责传输与错误返回，不新增全局自动 toast，避免与业务处理重复。

任务：
- [x] 检查请求层、登录窗口和公共 message 的调用链。
- [x] 回归验证登录及验证码请求失败只有一条消息，本地校验不发送请求。
- [x] 修复并运行账号相关测试和构建。

文件：`src/account/CloudAccountDialog.tsx`、`src/account/CloudAccountDialog.test.tsx`。

状态：本地修复完成，待用户查看。无新窗口或布局变动，不测试真实凭据、不发送验证码。

验证：新增登录和发送验证码失败的单消息回归，修复前均因两份相同错误失败；本地校验测试通过。接入真实 MessageHost 后两个既有登录错误用例也暴露重复 alert。去掉请求错误分支的 setError 后，`npm test -- --run src/account/CloudAccountDialog.test.tsx src/account/AccountIntegration.test.tsx src/components/MessageHost.test.tsx` 共 15 项通过，退出码 0。`npm run build`、`vibeplan check` 和本次文件 `git diff --check` 均退出码 0。

剩余问题：本次范围无；构建保留既有包体积与混合导入警告。真实账号的设备上限及对应中文映射属于此前登录测试已记录事项，本次未改动。
