# LI11 区域像素与事务执行计划

任务3fdb9078-98de-4903-9aa9-74e331f89cbd，基线8455b704e305be877d363234162a4b3754dd262f；整批授权有效，不提交/推送，保留既有改动。

目标：给工具统一原始工作像素区域接口与整操作原子事务；局部编辑不克隆整图，undo/redo精确恢复。真正接入editor历史与资源生命周期，非孤立内存Map演示。

先测试跨tile读写/边缘、跨多个tile取消或第N块失败零提交、文档切换/undo旧任务拒绝、精确undo/redo和差分root保护。接口readLayerRegion/readCompositeRegion明确原始坐标、矩阵、alpha/ICC、stride/sample类型；typed工作buffer不得取显示preview/有损LOD。每请求按像素/字节checked预算，源与输出都入账、halo并发/临时缓冲计入；大范围需stream iterator不能整图返回。

事务捕获documentId/contentVersion/layerId/source asset revision和操作参数，所有dirty块先写私有staging并校验，单次manifest/版本切换提交；commit前重查captured版本，失败/取消清理staging保持原图不动。不可变tile revision/delta描述符进入undo，不把整图PNG/base64塞snapshot。undo/redo移动版本引用，原件/差分只在document/undo/redo/recovery/未提交tx引用全释放后GC。异步undo撤销时不允许已完成旧worker复活结果。

文件：src/engine/raster/TiledRasterSurface.ts、src/assets/regionAccess.ts、src/assets/editTransaction.ts、src/state/editor.tsx/history桥接、native差分原子发布与LI05store。保留旧小图RasterSurface，统一算法可消费有限region，不能加一个更高像素常量。

验收2bdef69d-f602-4122-8188-2b2312fd3975→跨块参考/权威像素；7b1ac090-d779-40c3-b71f-5c08ffa8d9fd→失败原子性/过期；50003126-1613-48d7-8295-6b81a71452bc→undo/redo无整图复制；986b4cef-2da2-40d1-b2a7-97a0dd307a67→压力下root/lease与GC稳定。

检查：真实small整图与跨块操作字节对照、磁盘差分重开/故障注入、editor历史集成与AI过期回归、重复操作的buffer/磁盘高水位，npm build/build:desktop、cargo test、vibeplan check。600MP只局部有界读写，不用Mock宣称大图整编辑完成；未完成链路not_run。推荐LI05/08/10后串行worker，无硬依赖，最多3次尝试。
