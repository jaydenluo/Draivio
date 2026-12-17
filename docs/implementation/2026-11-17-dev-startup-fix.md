# 开发启动修复

状态：已实现并验证，待用户使用。

## 原因与变更

macOS Bash 3.2 在 `$DEV_PORT` 后紧接中文逗号时，将逗号字节视为变量名的一部分；`set -u` 因未定义变量退出。旧 `npm run dev` 直接启动 Vite，固定端口被旧服务占用时失败。

统一使用 Node 端口清理脚本，由 `dev.sh` 和 npm `predev` 共用。先向监听进程发送 SIGTERM 并等待释放；必要时对原监听进程发送 SIGKILL，释放失败则报错，避免继续启动。固定使用 localhost:5173。

变更文件：
- `scripts/clear-dev-port.mjs`：macOS/Linux 通过 lsof 查找监听进程，Windows 通过 PowerShell 查询。
- `dev.sh`：调用共享清理逻辑，保留实时日志及命令退出码。
- `package.json`：加入 predev 自动清理 5173。
- `scripts/dev-startup.node-test.mjs`：真实监听端口及启动脚本回归测试。
- `README.md`：说明自动清理行为、日志、平台及环境变量用途。

## 验证

- 修复前重现 `/bin/bash dev.sh` 的 `DEV_PORT�: unbound variable`。
- `node --test scripts/dev-startup.node-test.mjs`：4 项通过（占用端口释放、重复清理、日志保存、退出状态及非法端口校验）。
- `bash -n dev.sh`、`node --check scripts/clear-dev-port.mjs`、`git diff --check`：通过。
- `npm run dev`：成功清理原 5173 进程并启动 Vite。
- `DRAIVIO_DEV_COMMAND='npm run dev' ./dev.sh`：成功清理上一服务并启动；HTTP 返回 200，日志保存在 `logs/dev-20261117-095043.log`。
- `vibeplan check`：通过。

剩余验证：当前仅在 macOS 实测，Windows/Linux 分支尚未实机验证；本次未启动 Tauri 编译。浏览器开发服务保持运行。

## 后续：直接运行 ./dev.sh

用户要求直接运行脚本，清理一个端口再启动。已将默认启动方式由 Tauri 调整为浏览器 Vite 服务：共享脚本清理一次端口，成功后直接启动 Vite，避免再经 npm predev 重复清理。DRAIVIO_DEV_PORT 同时控制默认模式的清理端口与监听端口；Tauri 可通过 DRAIVIO_DEV_COMMAND 显式启动。

修改 `dev.sh` 和 `README.md`。实际执行 `./dev.sh`，成功清理旧 5173 监听进程并重新启动，HTTP 200，日志为 `logs/dev-20261117-103702.log`。4 项启动回归测试、Bash 语法检查、diff 检查和 Vibe Plan 检查通过。浏览器服务保持运行，待用户使用。


## 后续：运行中更新脚本导致 EOF 与 Tauri 启动验证

状态：修复已验证，待用户使用。

用户报告的 10:36 Tauri 实例，其前端在此前 10:37 的启动验证清理 5173 时被停止，导致 beforeDevCommand 非零退出。sha256_file 仅为未使用警告，不是编译失败原因。当前磁盘脚本通过语法检查；进一步用临时副本测试复现：Bash 等待长时间命令结束后，继续从已被编辑器替换的脚本文件中读取剩余内容，产生与用户相同的 unexpected EOF / syntax error。

修复：dev.sh 将完整启动流程放入预先解析的 main 函数，在函数内退出，避免长时间命令结束后再读取磁盘脚本。保留端口清理、日志及退出码。新增真实副本改写回归测试，修复前失败、修复后通过。Rust 中仅测试使用的哈希辅助函数及导入增加 cfg(test)，移除正常编译中的未使用警告。

在实际桌面启动中发现 WindowControls 重复调用 setTitle('')，但 capability 未授予该命令，产生未处理拒绝。移除重复 effect，由 tauri.conf.json 已有的空 title 配置负责标题。

变更文件：dev.sh、scripts/dev-startup.node-test.mjs、src-tauri/src/models.rs、src/components/WindowControls.tsx、README.md。

验证证据：
- node --test scripts/dev-startup.node-test.mjs：5 项通过，含运行期间替换脚本的回归测试。
- cargo test --lib models::tests：2 项通过；测试配置中另有既存 database 未使用警告。
- npx vitest run src/components/WindowControls.test.ts：3 项通过。
- 独立端口 60650 配合临时 Tauri 配置执行脚本：Finished dev profile，Running target/debug/draivio，原生进程运行，前端 HTTP 200。Ctrl+C 后正常退出（退出码 0），没有 EOF。
- 已有 5173 进程 17763 在验证前后保持不变。
- bash -n dev.sh、git diff --check、vibeplan check：通过。

剩余事项：GitHub 更新检查请求当前未成功，日志由更新插件记录，未阻止本次桌面启动；本次未修改发布或更新地址。Windows/Linux 未实机验证。临时验证配置已删除。

## 后续：显式选择 Web / 桌面模式

状态：已实现，待用户使用。

修改 dev.sh 和 README.md：`./dev.sh web` 启动 Vite，`./dev.sh desktop` 执行 npm run tauri:dev，省略参数默认 web，`--help` / `-h` 显示帮助。两种模式保留端口清理与日志。未知模式、多余参数及桌面模式的非 5173 端口在清理前拒绝，避免误停服务。DRAIVIO_DEV_COMMAND 仍可覆盖启动命令。

验证：Bash 语法检查与帮助显示通过；5 项已有脚本回归测试通过；用真实入口检查三种无效参数情形，均在清理前以 2 退出；vibeplan check 和 git diff --check 通过。当前步骤未重新启动 Tauri 窗口，其底层启动命令已在上一节实测。本次无新增已知问题。
