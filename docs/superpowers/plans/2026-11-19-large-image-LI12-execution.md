# LI12 局部笔刷和采样执行计划

任务68eaa3af-c9f8-45e2-878d-d6710908d4ab；基线8455b704e305be877d363234162a4b3754dd262f。整批授权，保留既有改动，不提交/推送。

目标：吸管、画笔/铅笔/柔边/渐变/直线、橡皮/背景橡皮、仿制/修复与涂抹、加深减淡按真实原始区域处理，保持当前压力、颜色、选区、连续轨迹、撤销语义。按LI01实际tool path矩阵迁移，不遗漏CanvasViewport混合分支；模型类修复由LI16负责，不能改变已有工具语义混为模型。

先写跨512边界同一笔迹与旧整图算法精确对照；吸管在多LOD/缩放/DPR按既有采样规则取level0或原始场景区域，不从屏幕采样。每笔捕获目标/选区/参数/源版本，计算全局笔迹与brush halo包围，只读取受影响tile；alpha/压力/渐变种子/spacing以全局轨迹计算，不能每块重新开始。仿制同时读取源offset对应区域，aligned状态跨块连续；涂抹携带采样尾迹，避免block独立运算接缝。

接入CanvasViewport/BrushEngine与LI11事务，交互预览可降采样但提交只能原始工作像素。整笔一次原子commit，Escape/切文档/undo使旧任务无效，多块任一失败零部分提交；撤销存块差分与参数而非整图PNG。极端半径/速度/区域需分段背压与真实预算，不能超限整幅fallback。旧小图算法复用，并验证透明/边缘/蒙版/selection与ICC工作空间。

文件：CanvasViewport、BrushEngine/rasterBrush、retouch cloneHeal/tonalBrush、assets region/transaction、必要worker算法。验收6fd27af0-fad0-4f57-9a84-e09521d933dd→吸管规则；28aaef27-95ba-4d46-8060-53d1f05fee93→跨块笔迹；215f9993-b31b-4773-9eb9-d14285c65c33→仿制/涂抹；fcf74d8c-edf2-4d35-a4e4-6e02696f1ef0→事务/预算。

检查：真实小图逐像素参考+实际viewport event→transaction→undo集成；600MP32px笔刷100point/s2秒固定负载内存/反馈/commit分别记录，未WebView不宣称交互50ms通过。相关Vitest/Rust、npm build/build:desktop、vibeplan check；推荐LI11后串行worker，无硬依赖，最多3次尝试。
