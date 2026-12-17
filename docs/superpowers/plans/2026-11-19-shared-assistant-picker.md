# 统一助手模型选择器

状态：实现与本地验证完成，待用户体验验收。用户已确认复用现有模型选择器；本次在当前工作区内完成，不提交或发布。

目标：智能操作与自动理解共用已记忆的助手模型，沿用图片模型选择器的搜索、来源分组、选中态、计费说明与服务管理入口。

设计：扩展 ModelSourcePicker 的用途筛选，默认保持图片模式；文本模式只列出已启用、已授权且声明文本能力、协议已接入的模型。助手偏好独立于图片偏好，兼容服务设置中已有 assistantModel。官方云端也使用同一偏好，退出登录后不得悄悄切换到另一供应商。自动理解不再单独显示原生 select，不再替模型补授文本能力。智能模式不显示无关的图片尺寸和张数参数。

- [x] 先新增回归测试：文本模型过滤、共享选择、重开记忆、图片选择互不覆盖；确认旧实现失败。
- [x] 实现共享助手偏好 hook，统一服务设置与 AI Composer 的偏好来源。
- [x] 扩展既有选择器；智能操作与自动理解接入同一个按钮和助手配置。
- [x] 检查理解与规划调用的模型及失效保护；不发送真实付费请求。
- [x] 执行选择器、自动理解、智能规划、参数偏好等相关测试与构建，记录结果。

相关文件：src/creation/{ModelSourcePicker,modelSources,useAssistantModel,AIComposer,AutoIntentTrial,ServiceSourceSettings}；对应测试与本计划。

验收：文本/图片能力正确过滤；按服务来源区分同名模型；切换模式与重开记住选择；原生 select 移除；模型变更使旧理解失效；复用现有 Portal 和标题拖动，不创建新的窗口逻辑。

验证：14 个测试文件、109 项通过（Vitest，maxWorkers=1），npm run build 与相关 git diff --check 通过。新用例先在旧实现失败，再验证通过；覆盖共享/重开记忆、图片独立、官方云端退出、不支持来源过滤、来源用途配置、理解结果失效、切换模型取消旧规划。浏览器使用 5199 独立测试来源与模拟配置，验证 Portal、标题拖动、搜索、选中、自动理解复用；未读取或改动 localhost:5173 用户配置，未发送真实模型请求。

修复：useServiceSources 的各使用者采用独立云端订阅函数，防止关闭选择窗口清掉其他组件的共享订阅。非 compact 选择窗口也通过已有 ComposerPopover 挂载 Portal，不增加拖动实现。

变更文件：本计划所列源码及测试；另含 ServiceSourceEditor.tsx、styles/service-settings.css、test/setup.ts、AssistantPicker.test.tsx。证据见 docs/verification/2026-11-19-shared-assistant-picker-results.json 与同名前缀截图。

剩余问题：macOS/Windows 原生 WebView 和真实供应商计费调用未测。构建仍有既有大包/动态导入提示；未提交、推送、发布。

## 用户反馈修复：自动理解缺少生图参数

状态：修复与本地验证完成，待用户体验验收。原决定“智能模式不显示图片参数”仅适用于纯智能操作，不适用于可进入生成/改图的自动理解。

根因：autoIntent 被纳入 smartMode，参数栏据此只渲染助手选择。图片参数没有丢失，但没有可用的配置入口。

- [x] 新增失败回归：自动理解同时展示两个模型入口、可调整尺寸与张数，并在确认生成时保留所选图片参数。
- [x] 将助手弹层参数与图片弹层参数分开，沿用既有选择器、Portal 和拖动；纯智能操作只显示助手。
- [x] 运行相关测试、构建和 diff 检查，记录结果与剩余问题。

变更范围：AIComposer.tsx、AssistantPicker.test.tsx、AutoIntentTrial.test.tsx、本计划及验证记录。不修改模型请求协议，不调用真实付费模型。

验证：8 个实际测试文件、77 项通过；npm run build 与本次相关文件 git diff --check 通过。两项新回归先因找不到图片模型/尺寸按钮失败，修复后通过。自动理解新增助手/图片用途前缀；窄容器参数允许换行。未发送真实付费模型请求，未做原生平台或本轮浏览器视觉验收，未提交或发布。


## 界面调整：自动理解与三个模式按钮合并

状态：2026-11-20 实现与验证完成，待用户体验验收。按用户截图指定，自动理解成为顶部第四个模式按钮，共用 composer-mode-tabs 样式与互斥选中态；移除单独复选框和静态说明，保留理解结果、错误、进度。点击当前模式不取消模式，不额外发请求。模型与生图参数行为保持原样。窄面板标题栏允许换行。

- [x] 添加失败回归：四按钮同组、互斥选中、重复点击保持、自动理解仍可配置图片参数。
- [x] 迁移入口，移除 AutoIntentTrial 的 onToggle 与 Checkbox，更新相关测试交互。
- [x] 验证相关测试和构建，记录变更与限制。

变更文件：AIComposer.tsx、AutoIntentTrial.tsx、composerScope.css、AIComposerModes.test.tsx、AssistantPicker.test.tsx、AutoIntentTrial.test.tsx、本计划及验证记录。

补充修复：自动理解作为第四种 manualMode 保存在 ComposerDraftProvider，避免两个挂载点切换时丢失；文档切换沿用原有草稿重置规则。相关最小化测试明确选择自动理解，避免用自然语言草稿推断模式而依赖图片参数始终存在。

验证：7 文件 52 项测试通过；npm run build、相关 git diff --check 通过。浏览器独立来源 127.0.0.1:5203 验证浮动画布与320px侧栏：四按钮24px高、11px字、同组选中，双向停靠保留自动模式；静态复选框和说明已移除，助手、图片模型、尺寸、数量可见。截图 docs/verification/2026-11-20-auto-intent-mode.png。源码额外修改 ComposerDraft.tsx，测试额外修改 ComposerLayout.test.tsx。

剩余问题：未做 macOS/Windows 原生WebView 验证；无真实付费模型请求。保留既有构建大包/动态导入提示。未提交、推送或发布。


## 2026-11-20 修复：已有服务助手列表为空

状态：方案已被下节用户反馈取代，未实施“所有未知型号可选”策略。用户指出助手下拉应与图片选择器同源；根因是旧配置没有 modelCapabilities，却被默认 image:true/text:false 分类。

调整原决定：自定义 OpenAI 兼容/火山协议的已启用且有密钥的模型，没有用途声明时可直接在助手列表选择，不需要标记用途；显式声明 text:false 的模型仍排除，官方云端仍以官方目录能力为准。列表可选不代表供应商一定支持文本；不按模型名称猜测能力。已有图片列表和配置顺序保持不变，不自动改写配置。视觉上传继续要求声明 vision:true。

- [ ] 新增失败回归，覆盖旧配置选择、自动理解与智能规划真实调用路径（模拟供应商），不只修下拉。
- [ ] 统一助手候选判断，修复 modelSources、能力候选和远程规划的拦截；调整空状态与服务说明。
- [ ] 更新旧测试约束并运行相关测试、构建及 diff 检查；记录证据与剩余限制。

相关文件：modelCapabilities.ts、modelSources.ts、remotePlanner.ts、ModelSourcePicker.tsx、ServiceSourceSettings.tsx、useAssistantModel.ts 与相关测试。未调用真实付费服务，不修改用户已保存的服务记录。


## 2026-11-20 用户纠正：推理与图片模型严格分类

状态：实现与本地验证完成，待用户体验验收。最新用户要求覆盖上一节“未知用途可直接选助手”的方案，尚未实施的宽松方案取消。界面统一命名“推理模型”，GPT 等文本模型不能因缺少元数据默认成为图片模型。

范围：复用原选择器与存储；显式用途配置优先，缺少配置时按已知型号识别文本/图片；看图输入不等于图片生成。未识别用途不自动进入任一列表，在来源编辑中可选“未分类/图片/推理/图片与推理”。不根据名称自动授予视觉上传权限，不迁移或覆盖用户显式配置，云端遵循目录能力。

基线：8455b704e305be877d363234162a4b3754dd262f，保留当前工作区其他修改。本次是用户直接反馈修复，相关历史 Vibe Plan A06 已 done，不修改已验收云任务或创建新任务。

- [x] 添加并运行失败测试：普通 GPT、GPT 图片、文本看图模型、未知型号、显式覆盖、来源隔离、真实组件下拉与请求模型。
- [x] 修改 modelCapabilities.ts 的缺省分类；来源编辑增加未分类状态和推理命名，列表继续按同一能力字段过滤。
- [x] 统一界面中的助手模型称呼，保持内部兼容字段和已记忆的选择。
- [x] 运行专项测试、构建、vibeplan check，记录结果与剩余问题。

相关文件：src/ai/providers/modelCapabilities.ts、src/creation/{ServiceSourceEditor,ServiceSourceSettings,ModelSourcePicker,useAssistantModel,AIComposer,AutoIntentTrial}.tsx（hook 为 .ts）、相应测试、此计划和验证记录。无远程付费调用；不修改其他编辑器功能。


本轮验证：13 文件 124 项专项测试通过，npm run build 退出 0，vibeplan check 退出 0，修改文件 git diff --check 通过。新增回归先验证旧实现失败：GPT 默认 image:true/text:false、编辑器用途标错、旧助手名称及规划拦截；修复后验证两个选择列表、自动理解请求及远程规划请求。ComposerPreferences 的私有模型测试显式声明图片用途，以符合未知型号不再默认生图的规则。

浏览器验证：独立 localhost:5207 通过界面添加虚构 API 来源（无真实 Key），gpt-6.5-sol/gpt-4o 自动归为推理，gpt-image-2.5-flare 归为图片，private-deployment 为未分类；分别打开两个列表验证隔离。未改 localhost:5173 的用户配置，未点击发送或测试远程连接。截图 docs/verification/2026-11-20-reasoning-model-picker.png。

剩余问题：扩展回归中 src/ai/e2e/workflows.test.tsx 的 uses Enter to submit 用例仍期望图层搜索框默认可见，当前图层界面需先展开搜索。通过临时 Vitest alias 使用 Git HEAD 修复前的 modelCapabilities.ts 单独复跑，同样失败；未修改无关图层功能或放宽该断言。本轮不宣称全项目测试全部通过。构建有既有大包和动态导入警告；未验证原生 macOS/Windows 或真实供应商能力，自定义别名仍需手动分类，显式用途优先于默认分类。未提交、推送、发布，未修改已验收云端任务。
