# LI13 跨块选区填充和裁剪执行计划

任务a48f734a-7880-4b84-9370-a4e7b0f020c2；基线8455b704e305be877d363234162a4b3754dd262f，整批授权，不提交/推送，保留原有改动。

目标：几何选区、魔棒/连通填充、逆选布尔/羽化、mask渐变与crop/resize以原始坐标和受预算工作集跨块工作，并保持可撤销语义。

先写连通区域跨边/角、透明/不同容差、旋转/非整块mask和中途取消的旧整图参考。几何mask按全局坐标局部求值，羽化按支持范围halo处理；逆选/布尔作用于整个文档的稀疏表示，不能只翻转已加载视口。flood维护跨块frontier与visited，超内存分页到临时磁盘，连通判断跨四/八邻域按旧定义，不能每tile独立。大扫描阶段发布真实phase/已访问量，可取消；mask/填充全部完成才一次事务提交。

裁剪区分文档几何与破坏性重采样：canvas resize移动层/选区坐标并保留source原件，image resize按原算法采样新不可变资源；透视/旋转crop须按全局逆映射读取halo。undo/redo恢复原尺寸、层参数、mask和像素ref，无全幅PNG复制。选区提交绑定版本，失败不留半选区；超配额明确拒绝，不能静默截断。

文件：canvas selectionRaster/bucketFill/selectionGeometry、filters selection/warp、masks refine、documentGeometry、LI11 region/transaction与native临时分页。验收e96caa78-9f6f-4e1e-8a16-b59fd05c8c00→跨块连通；2309d702-e117-45e9-8e16-b515c1835d3e→mask/羽化/坐标；534fbc77-50fc-4453-8441-01487786d01b→crop尺寸undo；ab0d418c-706d-4d0f-b8db-0ce449cac65e→扫描取消/预算原子性。

检查：实际小图旧算法逐像素与工具生产入口集成、大范围扫描磁盘/内存高水位、取消清理、项目恢复；相关TS/Rust测试、npm build/build:desktop、vibeplan check。既有geometry默认选区测试漂移记录独立，不借机改无关默认行为；推荐LI11后串行3次尝试，实际WebView未测明确not_run。
