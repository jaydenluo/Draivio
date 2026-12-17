# 本机超分服务

在桌面版或本地开发版点击「执行超分」时，Draivio 会按需启动服务。同一次应用会话会复用该进程。首次使用 ESPCN 时，如果所选倍率的权重尚未缓存，服务会下载并校验权重。

桌面版在安装模型或首次执行时按需准备本机推理环境。安装到应用数据目录下的 `model-runtimes`，也可复用已有兼容的 `restoration-runtime` 或系统 Python。ESPCN 使用轻量环境，高级超分按需准备 PyTorch，并共用一份环境。Intel Mac 的高级超分需有兼容环境。Vite 开发版沿用项目的 `.venv-restoration`、系统 Python 或 uv。

本目录提供真实 CPU ESPCN 超分辨率推理，不使用最近邻或演示图片作为模型输出。2x/4x 模型来自 [TF-ESPCN](https://github.com/fannymonori/TF-ESPCN)，上游为 Apache-2.0；安装时核对 SHA256。模型下载到 `~/.cache/draivio/espcn`，不进入项目或 Git。

```sh
python3 -m venv .venv-restoration
.venv-restoration/bin/pip install -r scripts/restoration/requirements.txt
.venv-restoration/bin/python scripts/restoration/gateway.py --install-model
.venv-restoration/bin/python scripts/restoration/gateway.py
```

以上命令也可用于单独调试服务，手动启动时默认监听 `http://127.0.0.1:8767/restore`。执行超分会逐层处理当前文档的像素内容，包括隐藏图层，并在全部处理成功后一次更新图层和画布。可撤销整次操作。取消、切换文档或编辑文档后，应用会丢弃迟到的结果。

通过桌面「超分 → 管理模型」可安装 Real-ESRGAN x4plus、Real-ESRGAN anime、Real-HAT-GAN 4× 锐化版和 DAT 4×。这几款模型原生支持 4×，也可输入目标分辨率。应用校验本机权重后再推理。手动配置 Python 时，需另外安装以下依赖。

```sh
.venv-restoration/bin/pip install "torch>=2.6,<3" "spandrel>=0.4,<0.5"
```

前端以重叠分块串行请求，使用预乘 alpha 权重融合，默认总工作内存预算 256 MiB。后端保留最近邻扩展的原图 alpha，仅推理 RGB。超出预算、像素非法或服务失败时不生成候选；无自动付费调用或重试。

ESPCN 只开放学习型尺寸增强，**不提供去模糊或生成式细节补全**。增加像素不等于恢复真实信息；小字、人脸和重复纹理必须对照原图检查。当前验证图像是自制合成小字、重复纹理、示意人脸和透明区域，不是实际人脸质量验收。

真实验证（需先启动 gateway）：

```sh
.venv-restoration/bin/python -m unittest discover -s scripts/restoration -p 'test_*.py' -v
npm test -- --run --config scripts/restoration/vitest.live.config.ts --maxWorkers=1
```

第二条真实调用共享 HTTP 封装和 TypeScript 分块实现，比对完整模型推理与分块输出。产物及成本 0 记录在 `docs/implementation/fixtures/restoration/`。离线契约测试不能替代这些真实推理记录。
