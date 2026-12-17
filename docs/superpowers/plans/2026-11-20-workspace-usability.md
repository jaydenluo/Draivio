# 创作工作区交互优化

用户已确认五项界面建议。Git 基线 8455b70。状态为已实现并完成专项验证。

- [x] 在修改输入区显示实际目标。更换目标用紧凑菜单，悬停或聚焦时复用发送时使用的像素掩码。附件标记参考图或修改原图。
- [x] 普通生图优先加入当前作品，保留新文档入口。局部修改显示目标图层，沿用版本校验和撤销。使用「另存图片」区分自动留存。
- [x] 首次打开默认自动理解，记住用户选择的模式。智能操作改名为编辑画布。确认区突出操作和范围，参数可展开查看。缺少推理模型时，对明确指令使用本地规则生成待确认建议。
- [x] 选择并遮住默认收起高级参数，预览和应用分别可取消。先渲染最长边 256 像素的预览，停止调整约 250 毫秒后补算最长边 1024 像素的预览。应用时按文档完整分辨率计算，最多 1600 万像素。
- [x] 充值卡展示分项、单价和预计到账。扫码视图显示订单金额、积分和有效期，支持失败重试。使用模拟支付接口验证。
- [x] 运行专项测试、构建和 Vibe Plan 检查。

主要修改位于 `src/creation/` 的 AIComposer、ComposerDraft、AutoIntentTrial、ImageEditTargetControl、ResultStage、ResultDelivery，`src/layers/ResultsPanel.tsx`，以及 `src/app/AppShell.tsx`、`src/components/SelectionRefinePanel.tsx`、`src/canvas/CanvasViewport.tsx`、`src/masks/`、`src/ui/AnchoredWindow.tsx` 和 `src/components/BillingDialog.tsx`。同步更新了对应样式和交互测试。

60 个专项测试文件共 389 项通过，构建、`vibeplan check` 和 `git diff --check` 均退出 0。专项运行排除了两个仍有旧界面断言的测试文件，分别涉及 AI 旧加载按钮以及图层标题、重命名和搜索入口。浏览器验证了默认模式、目标跟随选区、精修浮窗打开、移动、滑杆预览和关闭。预览见 `docs/verification/2026-11-20-workspace-usability.png`。真实支付、付费模型和原生窗口未单独运行。
