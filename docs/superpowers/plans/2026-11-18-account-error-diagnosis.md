# 登录请求错误诊断

需求：浏览器 localhost:5173 登录显示网络错误，用户未在后端看到请求，需要核实请求链路并修复误导性提示。

已知证据：3313 API 在线（health 200）；localhost:5173 登录预检 204；Vite 实际发送模块中的默认云地址为 http://127.0.0.1:3313。此前真实密码测试的 409 DEVICE_LIMIT_REACHED 被窗口泛化为网络错误。

方案：按可信结构化错误分类，区分服务器业务错误、HTTP 状态、浏览器/桌面网络与超时、客户端准备失败。保留单条公共 message，不显示原始异常文本或响应体。不改变账号设备上限，不移除设备，不自动重试。

任务：
- [x] 检查运行地址、API 健康和 CORS。
- [x] 为错误分类及单消息增加回归，修复误导性提示。
- [x] 在现有浏览器窗口复现，确认具体原因。
- [x] 记录检查与剩余问题。

文件：`src/account/CloudAccountDialog.tsx`、`src/account/CloudAccountDialog.test.tsx`、本计划与 `docs/verification/2026-11-18-account-error-diagnosis.png`。

状态：本地修复并复现验证完成，待用户查看。真实登录只使用用户此前授权凭据；不发送验证码、不修改密码或设备。

结果：现有 localhost:5173 窗口在修复错误分类后，点击登录显示“登录设备已达 3 台上限，请在已登录设备中移除旧设备后重试”。该文本由服务端 DEVICE_LIMIT_REACHED 错误码映射而来，说明此次请求已到服务端并被业务规则拒绝。用户未见后端请求的观察不能仅凭健康检查归因；默认配置地址为本机 3313，但未读取浏览器持久化覆盖配置。未改动云地址或绕过设备限制。

验证：新增首批五类错误回归修复前全部失败；修复后进一步覆盖未知服务器错误和桌面桥接错误，避免再次混淆客户端与服务端故障。`npm test -- --run src/account/CloudAccountDialog.test.tsx src/account/cloudAccount.test.ts src/account/AccountIntegration.test.tsx src/components/MessageHost.test.tsx` 共 41 项通过，退出码 0。真实窗口截图记录具体设备上限及单条 message。`npm run build` 退出码 0（保留既有包体积和混合导入警告）。

剩余问题：完整登录仍受 3 台设备上限阻挡，需要用户先在已有登录会话管理旧设备；本次没有完成账户和余额加载。未部署生产服务。

后续更新：用户授权将满额拒绝改为自动退出最早登录设备，现已实现并在本机真实登录成功；见 `2026-11-18-login-device-replacement.md`。上段保留为本次排查时的历史边界。
