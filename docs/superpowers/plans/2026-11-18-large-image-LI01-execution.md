# LI01 大图基线与能力清单执行计划

任务：54a56705-0232-4108-8b01-bf1d25b31b22；基线8455b704e305be877d363234162a4b3754dd262f。用户已授权全计划，保留共享未提交改动、不提交/推送。

目标：创建可复现样图manifest、真实文件阶段基准和工具/source消费者清单。范围仅LI01，不宣称完成新解码器或超大图编辑。

步骤：先为元数据/manifest校验、基准统计/失败记录写失败测试；实现分目录fixture生成、manifest校验和benchmark-large-images入口；借现有真实canvas/Pillow验证受预算样图。枚举TOOL_GROUPS和生产source消费候选并人工归类，列明整图调用及LI04–LI17迁移归属。大样图生成使用受控子进程、显式磁盘/内存预算及增量写入，不在Node/JS一次性保留600MP RGBA。保存真实运行及未测阶段。没有WebView绘制观测前T_firstPreview/T_fitQuality/T_editReady必须not_run，不能用native decode代替。

文件：scripts/benchmark-large-images.mjs、scripts/large-images/、docs/verification/large-images/；仅限本任务新增，不修改现有工具行为。

检查：新Node/Python真实文件测试、样图SHA/metadata校验、benchmark命令，npm run build及vibeplan check；性能不从静态限制推算。完整npm test在集成阶段执行，针对新代码应先通过focused检查。

验收映射：manifest覆盖合法来源和故障文件；基准保留每次结果、设备/缓存口径/统计与失败；工具消费者矩阵可由注册表和扫描重现且每项有归属；候选性能目标/格式范围明确，未达或未测不算通过。

风险：TIFF tiled生成需验证工具；600MP耗费存储；Pillow全幅内存分配不作为受控方案；Windows/WebView实测尚缺。缺失证据写remainingIssues，不提交成功报告。
