# 服务来源简化、云端充值与登录默认模型

状态：本次实现与专项验证完成，待用户查看；用户直接授权本次界面及默认选择修改，不新建或变更已验收 Vibe Plan 云任务。

目标：移除服务来源顶部推理模型配置和说明，模型选择仅保留在创作区；Draivio 云端行右侧添加充值入口；登录成功后图片和推理分别使用云端可用默认模型。

设计：复用 TopBar 登录/充值窗口及现有 Portal、拖动、关闭逻辑。云端目录已有 isDefault 字段，客户端解析时保留，按用途选择可用默认型号；无默认标记时使用同类首个可用型号。没有可用型号不伪造、不切换其他计费来源。每次登录及会话恢复只应用一次，余额刷新、来源窗口关闭、创作区重挂载不能覆盖后续手动选择；退出后保留云端选择为不可用。API来源及推理模型存储键继续兼容。

实施步骤：

- [x] 新增失败回归：移除顶部区、充值按钮位置、未登录直达登录/已登录直达充值、目录默认字段解析、按用途选默认、余额刷新不覆盖用户选择、退出后重新登录。
- [x] ServiceSourceSettings 去掉重复推理设置，云端行添加充值按钮；TopBar 监听共享充值事件并关闭来源窗口。
- [x] cloudAccount 保留 isDefault；cloudModels 提供按用途选择默认；EditorProvider 接入一次登录默认处理，复用推理偏好存储，不污染撤销记录。
- [x] 调整受影响的旧测试；运行相关测试、构建、vibeplan check、diff 检查并记录证据。

相关文件：src/creation/ServiceSourceSettings.tsx、src/components/TopBar.tsx、src/account/{cloudAccount,cloudModels,useCloudModelDefaults}.ts、src/creation/useAssistantModel.ts、src/state/editor.tsx 与相关测试、本计划和验证记录。保留其他工作区改动；不发送真实登录、付费模型或支付请求，不创建支付订单。

验证：

- 14 个相关测试文件共 142 项通过，进程退出码 0；包含云端模型进入选择器、用途过滤、默认选择及充值入口回归。
- `npm run build` 退出码 0；保留既有分包体积及重复静态/动态导入警告。
- `vibeplan check` 与本次修改文件的 `git diff --check` 均退出码 0。
- 独立浏览器开发服务 `localhost:5207` 实测服务来源布局及未登录充值直达登录，截图：`docs/verification/2026-11-20-service-cloud-sources.png`。
- 构建时发现 AutoIntentTrial 读取不存在的 `modelImageCapabilities` 字段，移除该无效读取，保留已有 `imageCapabilities`。

范围与剩余限制：未测试真实付款或付费模型调用，未启动原生桌面验证。本轮为专项检查，不代表全仓库所有测试通过；既有 `src/ai/e2e/workflows.test.tsx` 的图层搜索默认可见旧断言失败不属于本次修改。没有提交、推送或更改已验收云任务状态。

## 2026-11-21 打开模型列表时刷新

本地实现完成。已登录时打开图片或推理模型选择器，立即显示当前会话缓存并请求云端模型目录。刷新失败保留可用缓存并提示重新打开重试。并发打开共用请求，会话切换后忽略旧响应，余额刷新与目录刷新并行时按请求顺序保留较新的目录。

修改文件：src/account/cloudAccount.ts、cloudAccount.test.ts、src/creation/ModelSourcePicker.tsx、ModelSourcePicker.test.tsx、src/lib/http.ts。

验证：账号、默认模型、模型选择器、自动理解与弹窗专项 7 文件 73 项通过。桌面前端构建、vibeplan check、git diff --check 通过。测试使用模拟目录，未使用生产账号验收。

## 2026-11-21 固定模型选择窗口高度

本地实现完成。图片与推理模型窗口统一使用 440 CSS 像素，视口不足时按屏幕高度缩小。搜索、目录刷新及空状态只更新可滚动的列表区域。标题、关闭和管理入口保留在窗口内。

涉及 ComposerPopover、AIComposer、ModelSourcePicker、model-picker.css、ModelSourcePicker.test.tsx 和 DialogWindows.test.tsx。20 项相关测试通过，覆盖搜索后高度稳定、小视口边界和标题拖动。桌面前端构建、vibeplan check 和 git diff --check 通过。已有充值文案断言单独失败，专项重跑排除该项。

## 2026-11-21 按供应商折叠模型

本地实现完成。图片与推理模型窗口中的供应商默认展开，标题按钮可分别折叠或展开。搜索时展开匹配组，清空搜索后还原各组状态。折叠只调整列表内容，窗口沿用固定高度。

修改文件：src/creation/ModelSourcePicker.tsx、src/creation/ModelSourcePicker.test.tsx、src/styles/model-picker.css。模型选择器、弹窗和自动理解的 31 项测试通过，覆盖独立折叠、搜索恢复、键盘焦点及高度稳定。桌面前端构建、vibeplan check 和 git diff --check 通过。未单独运行原生安装包。

## 2026-11-21 云端模型分组排查

本地开发目录返回可用的 gpt-image-2，已在当前浏览器的图片模型下拉验证。16 个公开文本模型均返回 NO_AVAILABLE_SUPPLIER，其 18 条已发布销售记录均未关联供应商线路。更新 ModelSourcePicker.tsx 与 ModelSourcePicker.test.tsx，登录后无可选模型时在云端分组显示目录状态。57 项专项测试、桌面前端构建、vibeplan check 和 git diff --check 通过。云端推理仍需关联经确认的供应商线路。生产目录需要登录，未核实其模型数据。

## 2026-11-21 模型列表滚动条

本地实现完成。src/styles/model-picker.css 为图片和推理模型列表使用透明轨道和淡色滚动滑块。WebKit 和 Chromium 使用 3 px 宽度，其他支持标准属性的浏览器使用细滚动条。悬停或列表内聚焦时提高滑块可见度。桌面前端构建、vibeplan check 和 git diff --check 通过。未单独运行各浏览器的视觉检查。

## 2026-11-21 云端模型按品牌并列

本地实现完成。图片与推理模型选择器读取云端目录的公开厂商字段，将模型显示在并列且可独立折叠的品牌组。OpenAI 与 Anthropic 分别显示为「OpenAI · 云端」和「Claude · 云端」。没有厂商字段的条目归入「Draivio 云端」。各组使用同一个云端来源进行选择和计费。

涉及 src/account/cloudAccount.ts、cloudAccount.test.ts、src/creation/ModelSourcePicker.tsx 和 ModelSourcePicker.test.tsx。50 项专项测试通过，覆盖厂商解析、独立折叠、按厂商搜索和跨品牌选择。桌面前端构建、vibeplan check 和 git diff --check 通过。本地目录已核实 gpt-image-2 的厂商为 OpenAI，Claude 分组使用测试目录验证。
