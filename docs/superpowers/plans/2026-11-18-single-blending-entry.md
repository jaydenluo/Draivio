# 统一图层混合选项入口

需求：移除图层右键/更多菜单重复的“图层样式”效果子菜单，只保留“混合选项…”打开统一窗口。

范围：删除 LayersPanel 中重复菜单配置及专用 action 分支；保留窗口内效果、图层行 fx、复制/粘贴/清除样式及通用菜单子菜单能力。

步骤：
- [x] 检查原入口计划、菜单与样式集成测试。
- [x] 更新既有集成用例，验证仅有一个入口及窗口内效果可切换。
- [x] 移除重复菜单与失效分支。
- [x] 运行相关测试、构建、项目检查并记录。

文件：`src/layers/LayersPanel.tsx`、`src/layers/LayerStyles.integration.test.tsx`。

状态：本地实现完成，待用户查看。

验证：先运行更新后的集成测试，确认原重复菜单导致 2 项预期失败；移除后 4 文件 28 项相关测试通过。修正测试查询的类型后，最终集成 3 项重跑通过、`npm run build` 退出码 0。`vibeplan check`、相关文件 `git diff --check` 均退出码 0。

剩余问题：本次范围无；构建保留包体积与混合动态/静态导入警告。CLI 未登录，本轮未变更云任务。原入口计划中的效果子菜单设计由本次用户要求替代。

## 2026-11-20 · 明确样式范围与独立图层

已确认设计。样式窗口显示目标图层和整层范围。画布右键提供当前图层的混合选项。有选区时可复制当前图层可见像素到独立图层。画布上的矩形、椭圆、直线和箭头各自创建可编辑的形状图层。复用选区栅格化和异步文档校验。已有形状及填充继续按现有项目数据渲染。

基线 8455b70。状态为本地实现完成，待体验验收，无绑定任务。

修改文件包括 CanvasSelectionMenu.tsx、CanvasViewport.tsx、CanvasScene.tsx、retouchScope.ts、LayerStyleWindow.tsx、editor.tsx 和 toolHelp.ts。对应回归覆盖 CanvasSelectionMenu.test.tsx、CanvasObjectTools.test.tsx 和 retouchScope.test.ts。选区复制创建位于当前画板顶层的像素副本，支持一次撤销。画布绘制的矩形、椭圆、直线和箭头独立成层，旧项目中的形状及矢量编辑器已有操作沿用原数据结构。独立审查检查了智能对象嵌套、调整图层和未提交形状预览，发现的问题已修正。

验证完成。9 个相关测试文件共 59 项通过，覆盖实际 SVG 像素采样、撤销、目标图层投影及样式弹窗拖动和边界。桌面模式 Vite 打包、vibeplan check、git diff --check 通过。最新完整桌面构建在 filterPipeline.test.ts 的 7 个 SmartFilterKind 类型错误处停止。另一次扩展测试有 4 项失败，涉及空选区填充、旧历史栏、模型选择弹窗和充值登录文案。
