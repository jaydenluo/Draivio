# 生图与改图功能测试

日期：2026-11-19。用户授权测试生图、改图。使用现有 localhost:5173 浏览器及当前 tokenfls / gpt-image-2.5-flare 配置。未修改密钥或能力配置，未提交推送。

## 实际接口与界面

1. 生图：将数量改为 1，保留原提示词“一张春日黄昏海报，暖色天空，远山和树影，安静、留白、杂志感”，实际提交一次。返回“密钥无效或无生图权限”，完成 0/1，任务卡片显示失败、原因与重试按钮。没有进行重复付费重试。该文案在代码中对应 HTTP 401/403 分支，本次没有捕获具体 HTTP 状态码或供应商原始响应，不能断定是无效密钥还是模型权限。
2. 无参考图改图：切换“修改图片”，执行按钮禁用，说明“此模型未声明蒙版编辑能力，请选择支持的模型”。未发出改图请求。
3. 参考图改图：生成并上传本地 128×128 红方块测试 PNG，读取和预览正常。发送按钮变为可用，点击后前置校验阻止提交，记录错误“此模型不支持参考图片，请更换模型后重试”。未发送实际改图请求。
4. 测试结束移除临时输入附件，恢复生成模式，保留两条任务测试记录与单张数量。未采用任何生成结果，未改动画布内容。测试附件保留于任务会话记录。
5. 本地云 API 3313 端口没有监听，本次没有进行云账号/云端生图测试。

## 发现

- 当前来源生图受鉴权/权限阻塞，需要检查该来源密钥、模型授权和额度，才能验证真实图片质量与回写。
- 当前模型没有参考图及蒙版编辑能力声明；不能仅根据模型名字猜测供应商支持，应核实供应商协议后配置。
- 参考图上传后发送按钮未提前反映“不支持参考图”，点击后才拦截。建议按钮在提交前禁用并显示原因；本轮仅测试，未修改业务代码。
- 浏览器历史控制台另有 useToolShortcuts 对 undefined key 调用 toLowerCase 的错误，不由本轮生图测试复现，未归因为生成故障。

## 自动化验证

`npx vitest run src/creation/ImageGeneration.test.tsx src/creation/ImageGeneration.consent.test.ts src/creation/openaiImages.test.ts src/creation/imageEdits.test.ts src/creation/generationOptions.test.ts src/ai/maskedEdit/workflow.test.ts src/ai/maskedEdit/provider.test.tsx src/ai/maskedEdit/maskedEdit.test.ts src/ai/execution/generationJobs.test.ts src/state/generationCandidates.test.ts --reporter=json --outputFile=/tmp/draivio-image-validation.json`：10 文件、58 项通过，exit 0。

`npx vitest run src/creation/imageBatch.test.ts src/creation/imageProtocols.test.ts --reporter=json --outputFile=/tmp/draivio-image-protocol-validation.json`：2 文件、11 项通过，exit 0。

覆盖生成参数、参考图端点、蒙版语义、区域保护与合成、上下文过期、取消迟到结果、批量部分成功、失败重试、云报价及来源会话绑定、候选采用与撤销。测试使用 mock/本地测试 IO；不等于真实供应商端到端成功。

截图：2026-11-19-live-image-test.png。

状态：本轮测试完成，真实端到端成功仍被来源权限及能力配置阻塞；无指定 Vibe Plan 云任务 ID，未变更验收状态。
