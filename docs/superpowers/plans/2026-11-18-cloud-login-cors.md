# 云服务登录 CORS 修复

需求：Draivio 浏览器登录被本机共享云 API 的 CORS 预检阻断。

证据：运行中的 API 为 video-maker/cloud 的 dist/main.js，端口 3313。对 /api/auth/password-login 发送 localhost:5173 和 127.0.0.1:5173 来源的 OPTIONS，均返回 500。后端 developmentOrigins 缺少 5173，而 Draivio 开发端口为 5173。

范围：在共享云 API 开发白名单加入两个精确来源；生产环境继续仅接受已有桌面来源、APP_ORIGIN 和显式配置来源。保留云仓库已有未提交修改，不修改账号、密码或数据库。

任务：
- [x] 读取两个项目规范、已有 CORS 配置及运行进程，复现错误。
- [x] 添加回归测试，观察新增失败。
- [x] 修改开发来源白名单并补充文档。
- [x] 测试、构建，重启当前本机云服务，验证实际预检响应。
- [x] 更新验证与剩余问题。

文件：`/Users/szys/AI/video-maker/cloud/apps/api/src/main.ts`、`cloud/apps/api/test/main-body-limit.spec.ts`、`cloud/README.md`。

状态：CORS 修复已在本机运行实例验证。后续经用户授权完成真实账号登录测试，密码校验通过，但登录受已有设备数量上限阻挡。

验证：
- 回归测试修改前 3 项失败，分别为两个开发来源不被接受、真实 bootstrap 预检返回 500。
- `pnpm --filter @moviviz/api test test/main-body-limit.spec.ts`：6 项通过，退出码 0；包含开发允许、生产默认拒绝、显式配置允许、伪造来源拒绝及登录路径预检头。
- `pnpm --filter @moviviz/api build`：退出码 0。
- 重启命令 `CLOUD_RUN_MIGRATIONS=0 ./start-cloud.sh`；API/Web 均已就绪。跳过数据库结构迁移，启动器报告 Encrypted 0 provider credentials。未改动账号、密码、余额或模型配置。
- 运行中 3313 API：localhost:5173、127.0.0.1:5173、tauri://localhost 的 OPTIONS 均 204，并返回匹配的 allow-origin、credentials=true 和所需自定义头。
- 空体 POST 无用户凭据，返回 401 INVALID_CREDENTIALS 且具有正确 CORS 头，确认进入鉴权流程。初次验证脚本错误预期空体 400，已依据真实鉴权响应修正为 401 并重跑通过，退出码 0。
- 结果：`docs/verification/2026-11-18-cloud-login-cors-results.json`。
- `vibeplan check`（Draivio）、云修改相关文件 `git diff --check`：退出码 0。

## 真实登录测试（2026-11-18）

- [x] 在现有 `http://localhost:5173/` 页面，通过登录表单分别测试用户提供的两种密码大小写；不记录密码或令牌。
- [x] 第一种返回 401，界面显示“邮箱或密码不正确”。第二种返回 409，界面显示“账号请求失败，请检查网络后重试”。对应服务日志请求为 `req-1d`、`req-1f`；预检均成功。
- [x] 追踪共享云 `apps/api/src/auth/auth.service.ts`：passwordLogin 在验证密码、确认 ACTIVE 状态后调用 ensureDevice；该路径的 409 为 `DEVICE_LIMIT_REACHED`（已有 3 台有效 LOGIN 设备，当前安装尚未登记）。因此第二种密码通过校验，但未创建成功登录会话。
- [x] 截图：`docs/verification/2026-11-18-login-test.png`。本次只新增验证记录和截图，没有修改实现、账号、密码、设备或余额。

剩余问题：完整登录及余额读取尚未验证，需要用户先通过已有登录会话管理设备。前端 `CloudAccountDialog.tsx` 缺少 `DEVICE_LIMIT_REACHED` 的中文错误映射，导致设备上限被显示为网络问题。未部署生产服务。既有云配置及未提交改动保留。
