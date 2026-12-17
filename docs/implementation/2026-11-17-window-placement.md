# 更多工具定位与浮层遮挡修复

状态：已实现并验证，待用户查看。

## 原因和方案

旧“更多工具”使用顶部栏内的 details + absolute 面板，left:16px 相对整个标题栏定位，导致出现在最左侧；父级 stacking context 导致再高的子级 z-index 也会被编辑工具和标尺遮挡。嵌在父窗口内的子弹窗，还会受父窗口 translate 影响，出现 fixed 定位偏移。

复用 FloatingSurface 和 useDraggableDialog，新增 AnchoredWindow：通过 Portal 挂到 body、相对触发按钮确定初始位置、限制宽高和屏幕边界，保留标准标题、右上角关闭、标题拖动。浮层高于编辑界面，子模态窗口高于父浮层。

## 已完成

- 更多工具改为可拖动的独立窗口，默认在按钮下方右对齐，关闭后回到按钮。
- 账户窗口采用相同机制，保留点外部关闭；两个入口互斥。
- RAW、文档尺寸、画板复制的子窗口独立挂到 body，避免父窗口的位移、滚动、层级影响。
- FloatingSurface 忽略来自 Portal 子窗口的跨 DOM 事件冒泡，避免 Escape 或拖动误操作父窗口。
- AGENTS.md 补充 Portal、按钮定位、父子窗口层级规范。

## 相关文件

- `src/ui/AnchoredWindow.tsx`、`src/ui/anchoredWindow.css`、`src/ui/FloatingSurface.tsx`
- `src/components/TopBar.tsx`、`src/components/topBar.css`
- `src/raw/RawControls.tsx`
- `src/document/DocumentSizeControl.tsx`、`src/document/ArtboardControls.tsx`
- `src/components/TopBarWindows.test.tsx`、`src/components/CreativeTools.test.tsx`、`src/ai/capabilities/releaseGates.test.tsx`
- `AGENTS.md`

## 验证

- 新回归测试先复现 5 项失败，定位到缺少独立 dialog 和 body 挂载。
- `npx vitest run src/components/TopBarWindows.test.tsx src/components/CreativeTools.test.tsx src/ai/capabilities/releaseGates.test.tsx src/creation/AIComposer.doubleExposure.test.tsx src/creation/AIComposer.recipeBatch.test.tsx src/ui/DialogWindows.test.tsx src/ui/useDraggableDialog.test.tsx src/document/DocumentTabs.test.tsx src/document/RecoveryNotice.test.tsx src/document/DocumentSizeControl.test.tsx src/raw/RawControls.test.tsx src/creation/ComposerPopover.test.tsx --testTimeout=20000`：12 个文件、58 项通过，退出码 0。
- 构建首次发现测试误用 Playwright 的 exact 选项；已删除该选项，Testing Library 默认完整匹配保持不变，重新验证相关测试及 `npm run build` 通过，退出码 0。
- `git diff --check` 与 `vibeplan check` 通过。未绑定独立任务，不变更其他 Vibe Plan 状态。
- 浏览器实测：窗口初始在 `(586,50)`，位于按钮下方且 body 直接挂载；命中测试确认标题上没有其他元素遮挡。拖动后到 `(366,151)`；此时打开文档尺寸仍独立居中，标题可操作；关闭子窗口保留父窗口。
- 截图：`docs/verification/2026-11-17-more-tools-window.png`。

## 剩余事项

无本次范围内已知阻塞。保留构建已有的包体积和动态导入警告；未执行生成、RAW 解码或更改用户文档。代码未提交或推送。
