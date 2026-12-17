# 模型选择前的上传图片按钮

状态：界面修改已实现并验证；桌面完整构建受范围外图层测试类型错误阻挡。用户直接授权，没有独立绑定 Vibe Plan 任务。

按截图在模型选择前显示「图片图标 + 上传图片」，复用已有文件选择、格式校验、附件缩略图和移除流程，不增加重复上传逻辑。原入口仅有小图标；本次强化可发现性。按钮与参数栏同高，最小化时只保留图标。沿用「添加图片」可访问名称兼容现有操作与测试，悬停提示为「上传图片文件（也可粘贴）」。选择文件只添加本地附件，发送时沿用原有业务语义。

改动：src/creation/AIComposer.tsx、src/creation/composerScope.css。截图：docs/verification/2026-11-18-composer-upload.png。

验证：
- npx vitest run src/creation/AIComposerModes.test.tsx src/creation/ComposerLayout.test.tsx src/creation/composerImage.test.ts --maxWorkers=4：3 文件、14 项通过，退出码 0。
- 浏览器检查：按钮显示「上传图片」，位置在模型之前；按钮约 79 × 27px、模型按钮起点在其右侧，两者间距 5px。
- git diff --check、vibeplan check：通过。
- npm run build:desktop：退出码 1；src/layers/LayersPanel.compact.test.tsx 和 src/layers/layerPanelModel.test.ts 中 LayerMask.disabled、set-selected-layer-properties、place-layer、update-layer-mask 类型不存在。错误文件不在本次修改范围，未修改其他正在进行的图层工作。

剩余：完整桌面构建需先解决上述图层类型错误。未提交、推送或创建云任务。
