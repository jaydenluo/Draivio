# 大图实施期间的既有全量回归基线

执行：`npm test -- --run`；日志 `/tmp/draivio-large-image-full-tests.log`。实际退出码1，耗时207.15秒。

- 文件：357；299通过、55失败、3跳过。
- 测试：1861；1744通过、111失败、6跳过。
- 这不是大图功能集成通过结果。运行时LI03生产前端尚未接入，工作区存在大量更早的UI/状态/测试修改；不能将全部失败归因于新代码，也不能忽略这些失败宣称全项目通过。

独立只读定位的代表问题：

1. `documentGeometry.test.ts`两项依赖旧的默认可见选区；现有`editor.tsx` diff将默认选区改为零尺寸/隐藏，selection-to-mask因此无产物。
2. `ModelManagerDialog.accessibility.test.tsx`两项的modelApi mock缺少生产已使用的supportsLocalModels导出，在焦点断言前失败。
3. poster integration/export样例找不到旧“海报排版”入口；现有AIComposer diff删除旧配方入口。该失败发生在字体/像素校验前，没有证据归因libvips安装或字体环境。

针对复验：`npx vitest run src/document/documentGeometry.test.ts src/models/ModelManagerDialog.accessibility.test.tsx src/ai/recipes/poster.integration.test.tsx --reporter=verbose`退出1，5失败/12通过；`npx vitest run src/ai/recipes/poster.export.test.tsx -t 'fallback 中文 竖版' --reporter=verbose`退出1，1失败/29跳过。日志`/tmp/draivio-large-image-triage.log`与`/tmp/draivio-large-image-poster-triage.log`。

以上仅定位代表原因，未宣称解释全部111失败，未修改这些无关功能。大图新增单元/原生/真实样本检查另行留证；最终LI18仍须重新评估全量与真实应用集成，不能用本基线免除新回归。

## LI03 主crate检查补记

worker的最终确认运行`cargo test --manifest-path src-tauri/Cargo.toml`为46通过、退出0（日志`/tmp/draivio-li03-final-cargo-confirmed.log`）。随后协调方独立同命令退出101，45通过/1失败：`cloud_account::tests::local_http_preserves_code_status_and_idempotency_without_echoing_error_text`期望HTTP402但得到502（`/tmp/draivio-li03-coordinator-cargo.log`）。该既有本地HTTP测试此前也出现失败/隔离通过的波动，不能只保留绿的运行；本次不修改无关云账号实现。

大图原生服务对应的全部14个生产模块测试、native6个真实像素/解码测试和TS客户端8项，在协调方各自独立命令中退出0。主crate最终失败仍计为未通过，不能据此提交success。

## LI04–LI06 检查点

LI05 worker最新完整Rust运行57通过/1失败/1显式可选ignored，唯一失败仍为上述cloud_account502/402（`/tmp/li05-review-final-full-rust.log`）；受影响image模块修复后32通过/1可选ignored。协调方同源host26通过/1可选ignored，新增稳定引用回收回归另执行1项通过。

LI05时普通build曾因其他工作改动`ComposerLayout.test.tsx:22`使用不支持的ByRoleOptions.exact退出1；随后观察到该工作修为name正则，协调方重新build退出0（`/tmp/draivio-after-external-build-fix.log`）。此历史失败保留，不表述为持续存在。

LI04协调方最终定向6文件31项通过（`/tmp/draivio-li04-coordinator-dialog.log`），desktop build退出0，vibe check退出0。mock原生测试只验证入口编排，不代替真实WebView、EXIF/ICC/alpha和200MB首屏指标。

LI06修改前协调方`npx vitest run src/document/projectStorage.test.ts src/document/ProjectFileControl.test.tsx src/document/RecoveryLifecycle.test.tsx src/document/RecoveryNotice.test.tsx`退出1，9通过/1失败。失败为RecoveryLifecycle明确丢弃后startup/view仍创建v1 localStorage恢复副本（`/tmp/draivio-li06-ui-before.log`）。这是容器修改前的实际基线，交LI07恢复流程处理；不以该基线免除容器新增回归。
