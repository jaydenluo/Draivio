# LI14 分块调整滤镜与统计执行计划

任务f6087a78-f34f-4802-b777-4689d608c27b；基线8455b704e305be877d363234162a4b3754dd262f。整批授权有效，不提交/推送，保留既有改动。

目标：全部已注册调整/滤镜/图层样式在分块输出下保持现有工作像素语义；每项有真实整图对照，入口存在不算迁移完成。

首先从生产registry枚举算法与参数域，维护pointwise/local halo/global stats/global remap分类与输入支持范围；测试registry覆盖防漏。pointwise复用现有曲线/色阶/HSL/曝光等公式，按相同工作ICC处理；滤镜链从输出区域反向传播halo/依赖，多步不可只取最大单步半径。模糊/锐化/降噪/阴影发光大半径按条带/多遍有界处理，只提交中心区，不能块边缘clamp导致接缝。

运动/径向中心、透视/网格用原始全局坐标逆映射，noise随机seed由全局pixel坐标与固定seed决定，不每块重置。直方图/自动调整多遍：先全局统计合并（按旧alpha/通道规则），再用冻结统计处理所有块；预览取样必须明确近似，apply不得把近似当精确全局结果。非局部结构未迁移要显式能力拒绝，不全图fallback。

接入真实filter UI/scene与LI10/11，取消/旧revision不提交，undo保存recipe/工作差分。预览与apply使用相同冻结参数，ICC显示转换与工作转换分离避免重复，alpha保持。跨块透明边界/链式样式比较精确或逐用例明确误差，不统一放宽。

文件：adjustments、render/filterPipeline/layerEffects、imaging、engine tiledFilterPipeline、worker与相关UI调用；遵守参数栏scrollbar公共规范。验收e90ed8b7-2159-4e56-afd3-949cca0e0a02→registry全覆盖；897c0601-8f8e-4585-8e5a-4eb9f7ffee0d→halo无缝；fd75c0b2-1a63-4b29-9d86-439a6712c49d→全局坐标/统计；44fa6d33-38bb-4b82-b1cf-00495d8b24b3→生命周期/ICC/alpha。

检查：每注册项small整图vs跨多tile像素对照、链halo/seed/统计、真实工具apply/undo/保存恢复、600MP bounded workload及native高水位；TS/Rust targeted、npm build/build:desktop、vibeplan check。推荐LI10/11后串行独立worker，3次尝试，未测性能/格式明确not_run，不把单项通过当全部滤镜通过。
