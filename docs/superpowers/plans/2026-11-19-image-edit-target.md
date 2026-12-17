# 修改图片目标实施计划

用户已批准：目标与参考图分开，默认选区→选中对象→画布，可切换和预览；上传图可明确设为目标。选中对象以实际轮廓为蒙版，选中文字允许像素结果。结果仍需预览/采用，默认新增图层。

Git 基线：8455b70。保留现有未提交改动，不提交推送。

- [x] 增加统一目标解析与回归测试。
- [x] 蒙版准备支持选区、对象、画布，保护范围外像素及非目标文字/锁定图层。
- [x] 编辑请求分离附加参考图，接入界面目标选择、范围预览和上传图目标入口。
- [x] 运行像素、请求、组件测试和构建，记录结果。

## 实施与验证

状态：实现完成。目标模式随当前文档草稿保留，切换停靠位置不会丢失；上传参考图不再覆盖目标，上传图目标需明确选择。默认选区优先，其次当前选中图层/对象，其次画布。对象蒙版取渲染透明度，包含旋转、组与多选轮廓。明确选中的文字允许像素编辑，非目标文字与锁定层继续受保护。

修改：新增 imageEditTarget.ts / ImageEditTargetControl.tsx 及对应测试；修改 ComposerDraft.tsx、AIComposer.tsx、ImageGeneration.tsx、workflow.ts、openaiImages.ts、generativeTools.ts、service_connections.rs、composerScope.css、CanvasViewport.tsx 及相关回归测试。原有结果预览/采用流程继续使用，不自动改变图层。

前端验证：`npx vitest run src/creation/imageEditTarget.test.ts src/ai/maskedEdit/workflow.test.ts src/creation/ImageGeneration.test.tsx src/creation/imageEdits.test.ts src/creation/AIComposerModes.test.tsx src/creation/imageRouting.test.ts src/creation/ComposerPreferences.test.tsx src/canvas/viewportFit.test.ts --reporter=dot`，77 项通过，退出0。另运行 ImageEditTargetControl.test.tsx，1 项通过，退出0，覆盖缩放不触发预览反复重算。

原生验证：`cargo test --manifest-path src-tauri/Cargo.toml service_connections::tests --lib`，7 项通过，退出0；其中双图JSON顺序、multipart接受及不泄漏内部参数已验证。原生multipart显式排序，保证目标图先于参考图。

浏览器：独立本地验证页确认目标选择、实际像素预览及画布蓝色高亮；修复预览和自动缩放互相触发的循环，展开预览不挤占自动适应画布预算。截图：docs/verification/2026-11-19-image-edit-target.png。保留用户原标签页和任务结果，未刷新原页面。

其余：build:desktop、git diff --check、vibeplan check 通过。构建仍有原有分包体积/动态导入警告。本次未执行付费服务调用；真实模型的双图与蒙版支持仍由供应商决定，失败不会退回无参考图生图。没有新增原生协议适配器。
