# LI17 原尺寸分块导出与流式编码执行计划

任务c5503408-2cfa-42bc-9c6f-175a6efc3370；Git基线8455b704e305be877d363234162a4b3754dd262f。整批授权有效，保留其他改动，不提交/推送。

目标与步骤：先建立下列行为、像素、失败取消与过期的失败回归。冻结内容版本并持有全部资源lease，区域场景按条带/图块输出原生PNG/JPEG/WebP编码sink，禁止完整Canvas/纹理/Base64。逐格式确认实际内存限额、alpha/背景/ICC。受控目标以同目录临时文件flush/fsync并原子替换，取消/编码/磁盘错误保留旧目标。并发编辑不能混入导出，也不改变文档dirty。独立解码器校验尺寸/ICC/位深/关键像素与接缝，真实大图记录整个进程组RSS及磁盘。

相关文件（核实真实路径后实施）：src/render/ExportDialog.tsx与export流程；src-tauri/src/export_service.rs及native worker；src/assets/区域场景契约。

验收映射：

- 62ad1599-d786-4409-ae90-e3c6f498a212：支持范围内大图原尺寸导出无需完整Canvas/纹理或整幅Base64，峰值内存/磁盘按预算记录。
- 4c588c29-170b-4464-91e6-0fcc7da6ab3b：独立解码器校验输出尺寸、位深/ICC、alpha、图层/文字/效果关键像素，不仅检查文件非空。
- 90d19377-3641-47b8-99a0-fdb02f36c832：导出期间修改不会混用作品版本，取消/写盘失败保留原目标和文档。
- c64f162f-5710-45fb-b287-54a55039b884：PNG/JPEG/WebP逐项公布真实格式和内存限制；未完成路径不能计为全面适配完成。

检查：独立worker串行实现；协调方运行针对Vitest、Rust与独立解码验证、npm run build、npm run build:desktop、vibeplan check；LI18负责全量集成。明确区分既有失败/新增失败、记录真实命令与退出码；未执行GUI/平台/内存不能当通过。独立spec与质量review，最多三次有依据实现修复。

推荐前序LI05–LI14提供持久资源、区域像素和事务契约，无新增硬依赖。缺少集成输出如实blocked，不放宽验收。工具窗口使用Portal拖动公共组件，Checkbox为14px公共组件，参数滚动条按统一样式隐藏。
