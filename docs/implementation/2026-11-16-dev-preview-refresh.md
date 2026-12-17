# 开发预览仍显示旧界面的排查

状态：已完成本地配置修复与验证，未提交或推送。

## 证据与原因

- 在 `/Users/szys/AI/Draivio` 执行 `npm run dev`，Vite 提供最新源码；HTTP 返回的 `RulerOverlay.tsx` 包含工作区标尺交汇角。
- 同地址的两个浏览器标签运行内容不同：旧标签标尺父级仍为 `.canvas-document`；新标签父级为 `.canvas-area`，包含标尺交汇角。旧标签未重新载入当前模块，重启服务本身不能替换已运行的页面。未确认浏览器内部保留旧标签的具体机制。
- 修复前重复启动 Vite，实际输出 `Port 5173 is in use, trying another one...` 并改用 5174。用户继续访问 5173 存在连接到其他进程的风险；这不是旧标签保留内容的已证实原因。

## 修改

- `vite.config.ts`：固定端口 5173，启用 strictPort；开发响应设为 `Cache-Control: no-store`。
- `README.md`：说明端口冲突行为、保存后关闭旧预览重新打开，以及清理端口并输出日志的现有 `dev.sh` 浏览器运行方式。

## 实际验证

- 占用 5173 后再次执行 `npm run dev`：启动非零退出，提示 `Port 5173 is already in use`，不再自动换端口。
- HTTP HEAD 检查 HTML 和 `/src/main.tsx`：均返回 `Cache-Control: no-store`。
- 最新预览检查：标尺直接挂载在 `.canvas-area`，交汇角存在。
- `npm run build`：退出码 0；保留现有分块大小/重复导入警告。
- `vibeplan check`：退出码 0。
- `git diff --check`：退出码 0。

## 使用

先保存作品并关闭旧预览标签，然后在项目目录执行 `npm run dev`，重新打开终端显示的地址。需要清理占用及保存日志时执行 `DRAIVIO_DEV_COMMAND="npm run dev" ./dev.sh`。本次未修改应用数据或项目文件存储，未清理浏览器数据。
