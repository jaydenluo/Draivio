# Photoshop 式图层样式窗口

用户明确要求将参数编辑改为 Photoshop 式弹窗，取代上一版内联参数。

- [x] 编写窗口草稿、取消/确定、预览及撤销测试。
- [x] 复用 AnchoredWindow 实现左侧效果列表、右侧参数、确定/取消与实时预览；Portal、标题拖动和屏幕边界沿用公共组件。
- [x] 属性列表点击名称打开窗口，图层 fx 双击/效果名称点击也打开同一组件。
- [x] 草稿独立于项目状态，确定一次提交；取消与卸载清理预览，切换图层关闭窗口。
- [x] 运行相关测试、桌面构建、Vibe Plan 检查，并记录实际界面证据。

范围仅现有五类图层样式，不添加新算法；保留右键复制/粘贴/清除功能。不提交、推送或改变云端验收。

验证：11 个测试文件、43 项测试通过；build:desktop、git diff --check、vibeplan check 均退出 0。浏览器验证独立 5197 origin，截图 docs/verification/2026-11-18-layer-style-window.png。实现报告 docs/implementation/2026-11-18-layer-style-window.md。
