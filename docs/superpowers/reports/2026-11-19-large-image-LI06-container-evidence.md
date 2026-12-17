# LI06 v4 容器部分实现证据

任务 19a79239-d46c-46d8-bd27-80eb39dd2473。没有提交或推送；文件包含实施前脏基线，只记录相关增量。

已接通桌面原生打开、保存、另存与受控 token 拖放。16 字节 magic、ZIP64 Stored 条目、目录/manifest 预检、SHA/CRC、metadata 重新探测、同目录临时写入与原子替换；原件不经 Base64 IPC。旧项目升级另存新文件名，浏览器检查头后明确拒绝 v4。

协调方实际检查：

- >256MiB 真实测试 1 通过，104.84 秒 debug；容器 284096876 字节，原件 200080134 字节、差分 83886080 字节及其他。独立资源库重开校验原 SHA 与完整差分 SHA；监测临时文件已写 >1MiB 后取消，旧文件内容精确保留。日志 `/tmp/draivio-li06-coordinator-large.log`。
- alpha/ICC/WebP 真实测试 1 通过，Pillow 独立解码尺寸/像素与 ICC 哈希对照。日志 `/tmp/draivio-li06-coordinator-pixels.log`。
- native 容器默认 8 通过、2 显式外部样图 ignored；完整 cargo 67 通过、3 ignored，exit0。本轮不复用此前 cloud_account 失败结论。日志 `/tmp/draivio-li06-coordinator-frozen-native.log`、`/tmp/draivio-li06-coordinator-full-rust.log`。
- 最终 cleanup/实际工作区/容器/旧项目 4 文件 36 测试通过，exit0；最终 build、desktop build、vibecheck exit0。日志 `/tmp/draivio-li06-coordinator-cleanup.log`、`/tmp/draivio-li06-coordinator-cleanup-build.log`、`/tmp/draivio-li06-coordinator-repaired-desktop.log`、`/tmp/draivio-li06-coordinator-final-vibe.log`。
- 恢复生命周期单项既有失败仍在：丢弃后 startup/view 重建 localStorage，LI07 负责；协调相关检查 13 通过/1 失败、exit1。日志 `/tmp/draivio-li06-coordinator-ui-checkpoint.log`。

独立规格审查发现 ICC 恢复类型和异步打开槽位竞态，经 RED/GREEN 修复，复审 30 项通过并 scoped approval。独立质量审查发现 dispose 失败丢失清理闭包，现模块队列跨卸载保留，确认 dispose 才释放 roots、下次打开重试；独立 4 文件 20 项通过并 scoped approval。协调最终计数 36 项源于不同测试集合，不能混用。

未完成：opaque 差分仅原生存储往返，UI 无 codec/渲染则明确拒绝；资源图层仅只读预览、不挂编辑/AI/导出。LI10/11–17 完成后再解除保护。真实 WebView、Windows、>4GiB、真实断电与整体 RSS/P95 未测。当前证据不是“秒开且完整编辑”交付，报告 outcome=blocked。
