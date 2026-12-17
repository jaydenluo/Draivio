# LI15 合并、智能对象与源消费者兼容执行计划

任务fa2ad5ea-badd-4ab1-b171-06968c120db9；Git基线8455b704e305be877d363234162a4b3754dd262f。整批授权有效，保留其他改动，不提交/推送。

目标与步骤：先建立下列行为、像素、失败取消与过期的失败回归。逐项审计source消费者；以区域场景和不可变事务实现合并/栅格化，源图层可撤销；智能对象源版本与链接实例更新防过期。批处理、缩略图、软打样保持ICC/CMYK/高精度既有语义。禁止预览URL旁路整图处理，明确首版u8边界，不把u16/f32/RAW降为8位冒充支持。

相关文件（核实真实路径后实施）：src/document/smartObjects.ts、segmentedMerge.tsx、groupTransforms.tsx；src/render/precisionAsset.ts、precisionScene.ts；src/color/softProof.ts；src/batch/、src/layers/。

验收映射：

- 2fab25a9-15ce-42b4-9fbd-cefc4a9ec9b8：工具/source消费者清单逐项有实际验证，不能通过遗留Data URL旁路再解码巨幅原图。
- a334df64-7032-4002-b9f8-25babec50b8d：合并/栅格化像素与参考一致，原图层撤销恢复且不复制整幅PNG字符串。
- f3afe6cf-0df8-4497-a5fa-edaf7689c09c：智能对象、链接实例、批处理及缩略图保留资产身份与版本，不出现过期覆盖。
- 30758805-3b0a-4168-ba48-99b1c2f24cd6：普通范围内软打样/CMYK/高精度/RAW回归通过；超大图位深/格式能力明确，原件不被静默降采样。

检查：独立worker串行实现；协调方运行针对Vitest、Rust与独立解码验证、npm run build、npm run build:desktop、vibeplan check；LI18负责全量集成。明确区分既有失败/新增失败、记录真实命令与退出码；未执行GUI/平台/内存不能当通过。独立spec与质量review，最多三次有依据实现修复。

推荐前序LI05–LI14提供持久资源、区域像素和事务契约，无新增硬依赖。缺少集成输出如实blocked，不放宽验收。工具窗口使用Portal拖动公共组件，Checkbox为14px公共组件，参数滚动条按统一样式隐藏。
