# AI Composer Modes Implementation Plan

> 后续截图修改已完成：三模式统一输入与参数布局，移除旧提示和高级参考图区，添加固定图片按钮及粘贴功能。新增文档级临时草稿保证停靠时保留附件与模式；最终实施和验证记录见 `docs/implementation/2026-11-17-composer-image-input.md`。下述原计划保留作历史记录。

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 将 AI 操作区重构为“生成图片 / 修改图片 / 智能操作”三种清晰模式。

**Architecture:** 保留 `AIComposer` 现有图片生成、图像编辑和文档计划执行逻辑，以现有 `composerMode` + `sentenceEdit` 作为内部状态；仅重做顶部模式切换、模式相关参数渲染和智能操作的紧凑高级设置。通过新增回归测试锁定三模式的可见内容和键盘行为。

**Tech Stack:** React、TypeScript、Vitest、Testing Library、现有 ComposerPopover 与编辑计划执行链路。

---

### Task 1: 锁定三模式和输入行为

**Files:**
- Modify: `src/creation/AIComposer.editPlan.test.tsx`
- Modify: `src/creation/AIComposer.remote.test.tsx`
- Create: `src/creation/AIComposerModes.test.tsx`

- [x] 添加测试：三种模式按钮存在；智能操作隐藏模型/尺寸/数量，显示自动识别提示；生成和修改显示生图参数。
- [x] 添加测试：智能操作高级设置默认收起，展开后显示参考图入口；Enter 触发计划，Shift+Enter 只换行。
- [x] 更新现有测试中的用户可见文案和范围控件名称。
- [x] 运行新增测试并完成回归。

### Task 2: 实现三模式入口和智能操作紧凑布局

**Files:**
- Modify: `src/creation/AIComposer.tsx`
- Modify: `src/styles/theme.css`

- [x] 增加明确的生成图片、修改图片、智能操作模式按钮；切换时取消当前计划、弹层和过期执行状态。
- [x] 将智能操作的占位符、自动意图提示、高级展开和参考图入口整理为紧凑区域。
- [x] 仅在图片模式渲染模型、尺寸、数量、强度和供应商计费字段；智能操作不要求用户选择作用对象或规划方式。
- [x] 统一 Enter 发送、Shift+Enter 换行；输入法组合输入期间不抢占 Enter。
- [x] 保持已有计划预览、编辑预览、确认、取消、采用、撤销、最小化和停靠行为。

### Task 3: 回归验证和文档记录

**Files:**
- Modify: `src/creation/AIComposerModes.test.tsx`
- Create: `docs/implementation/2026-11-17-ai-composer-modes.md`

- [x] 运行 Composer 相关测试和新增模式测试。
- [x] 运行 `npm run build`；最终 `git diff --check`、`vibeplan check` 见实现记录。
- [x] 在 localhost:5173 验证三模式、智能操作高级设置和计划预览。
- [x] 记录改动、测试结果和剩余限制。
