# 登录设备满额后自动替换最早登录设备

需求：保留 3 台登录设备上限；新设备登录时不再拒绝，自动退出最早登录的一台，允许后来者登录。

设计：密码与验证码登录共用 ensureDevice。在账号事务锁内按 lastLoginAt 升序、createdAt/id 稳定排序，只处理有效 LOGIN 设备；当前有效设备重复登录不挤出其他设备。满额时撤销最旧设备及其全部刷新会话，再激活新设备并创建会话，同一事务失败全部回滚。恢复被撤销设备按新设备处理，API 和 INTEGRATION 设备不参与淘汰。密码登录复用现有 serializable 重试，避免并发登录的事务冲突直接变成 500。不修改认证凭据、限流、API Key 或独立集成授权。

范围：共享后端 `/Users/szys/AI/video-maker/cloud` 的 auth.service.ts、认证与 API Key 设备隔离测试、README；无需数据库结构迁移。旧设备在下次账号/业务请求或刷新令牌时被拒绝，不新增推送连接。

任务：
- [x] 阅读项目规则、登录事务、设备撤销、会话鉴权和已有测试。
- [x] 更新旧上限测试，增加替换顺序、旧令牌失效、重复登录与并发回归，确认修复前失败。
- [x] 实现原子替换、事务重试和文档。
- [x] 运行单元、隔离测试库集成与构建；更新本机服务并验证可用性。

状态：本机实现与真实登录验证完成，待用户查看。用户已明确授权此策略；未手动清空真实设备数据或取消限流。

修改文件：共享云 `apps/api/src/auth/auth.service.ts`、`apps/api/test/auth.int-spec.ts`、`apps/api/test/user-api-keys.spec.ts`、`apps/api/test/user-api-keys.int-spec.ts`、`README.md`；共享项目 `docs/api/server-api.md`；本计划及浏览器截图 `docs/verification/2026-11-18-device-replacement-login.png`。

验证：
- 修改前设备替换单元回归失败，原逻辑抛出 409 DEVICE_LIMIT_REACHED；修改后通过。
- 初次使用既有 moviviz_dev_test 跑集成，23 项因该测试库缺列 usageHistoryClearedBefore 和测试邮件环境未设置失败。未改动业务数据库或该库结构；改用新建的任务临时 _test 数据库、全部 migrations 和 EMAIL_MODE=test，测试后只删除本次临时数据库。
- 最终 `pnpm --filter @moviviz/api test test/auth.int-spec.ts test/user-api-keys.int-spec.ts test/devices.int-spec.ts test/user-api-keys.spec.ts`：4 文件 61 项通过，退出码 0。覆盖验证码第四设备、密码并发登录、最近登录顺序、同设备重复登录、错密码不挤出、会话创建失败回滚、被退出设备重新登录、旧 access 在 me/余额接口 401、旧 refresh 401，以及 API/INTEGRATION 不受影响。回滚用例刻意产生一次受控 500，测试断言通过。
- `pnpm --filter @moviviz/api build`、相关文件 `git diff --check`：退出码 0。
- `CLOUD_RUN_MIGRATIONS=0 ./start-cloud.sh` 重启当前本机服务，API/Web 已就绪；跳过业务数据库结构迁移，启动器报告 Encrypted 0 provider credentials。
- 用户既有浏览器 localhost:5173 中点击登录成功，登录窗关闭，界面余额 163.99 积分。运行中 API 日志：POST password-login 201（req-3），GET me/balance/models 均 200（req-5/8/9）。未生成图片、充值或改动密码。
- video-maker 的旧规则命令 `vibe check` 不存在（127）；已使用已安装的 `vibeplan check` 验证本任务项目规则。

剩余边界：生产服务未部署；旧设备界面不会收到推送，其后续受保护请求或刷新会话会被拒绝。原有设备及会话历史保留，未删除记录。
