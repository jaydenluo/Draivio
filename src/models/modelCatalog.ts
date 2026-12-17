export type ModelKind = 'cutout' | 'upscale'
export type SegmentationModel = 'u2net' | 'u2netp' | 'rmbg-2.0' | 'birefnet-lite' | 'birefnet-matting' | 'isnet-anime'
export type InstallableUpscaleModel = 'realesrgan-x4plus' | 'realesrgan-anime' | 'real-hat-gan' | 'dat-x4'
export type ModelId = SegmentationModel | InstallableUpscaleModel | 'sam2'

export type ModelDescriptor = {
  id: ModelId
  kind: ModelKind
  name: string
  description: string
  features: string
  version: string
  sizeBytes: number
  requiredBytes: number
  sha256: string
  urls: string[]
  licenseUrl: string
  unavailableReason?: string
  conditions?: string
  additionalWeight?: { filename: string; url: string }
}

export function isSegmentationModel(value: unknown): value is SegmentationModel {
  return value === 'u2net' || value === 'u2netp' || value === 'rmbg-2.0' || value === 'birefnet-lite' || value === 'birefnet-matting' || value === 'isnet-anime'
}

const model = (descriptor: ModelDescriptor) => descriptor

export const MODEL_CATALOG: readonly ModelDescriptor[] = [
  model({ id: 'u2net', kind: 'cutout', name: 'U2Net', description: '通用扣图，适合人像和商品图。', features: '适合常见前景与背景分离，兼顾人像和商品。', version: '1.0', sizeBytes: 175_997_641, requiredBytes: 220_000_000, sha256: '8d10d2f3bb75ae3b6d527c77944fc5e7dcd94b29809d47a739a7a728a912b491', urls: ['https://modelscope.cn/models/AI-ModelScope/U2Net/resolve/c500aa30b8191be3998b512c4efb372eedb9ea5e/u2net.onnx', 'https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2net.onnx'], licenseUrl: 'https://github.com/xuebinqin/U-2-Net' }),
  model({ id: 'u2netp', kind: 'cutout', name: 'U2Netp ONNX', description: '本地主体分割，供扣图和主体选择共用。', features: '轻量权重，适合快速扣图和主体选择。', version: '1.0-onnx', sizeBytes: 4_574_861, requiredBytes: 8_000_000, sha256: '309c8469258dda742793dce0ebea8e6dd393174f89934733ecc8b14c76f4ddd8', urls: ['https://modelscope.cn/models/budaoshou/U2NetP-ONNX/resolve/959c8c08650aa9402e8418cd43127833a67b62ba/u2netp.onnx', 'https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2netp.onnx'], licenseUrl: 'https://github.com/xuebinqin/U-2-Net/blob/master/LICENSE' }),
  model({
    id: 'rmbg-2.0', kind: 'cutout', name: 'RMBG-2.0',
    description: '高质量扣图。权重按 CC BY-NC 4.0 许可提供，商用需 BRIA 授权。',
    features: '高分辨率主体分割，适合发丝与复杂轮廓。',
    version: '2.0-onnx', sizeBytes: 1_024_331_469, requiredBytes: 1_250_000_000,
    sha256: '5b486f08200f513f460da46dd701db5fbb47d79b4be4b708a19444bcd4e79958',
    urls: ['https://modelscope.cn/models/AI-ModelScope/RMBG-2.0/resolve/be7ea76d8713fd74a5a52a15bbdf2d7ead501712/onnx/model.onnx'],
    licenseUrl: 'https://modelscope.cn/models/AI-ModelScope/RMBG-2.0',
  }),
  model({
    id: 'birefnet-lite', kind: 'cutout', name: 'BiRefNet General Lite',
    description: '人像与商品一键扣图。', features: '轻量 BiRefNet，输入 1024 × 1024。', version: 'ONNX',
    sizeBytes: 224_005_088, requiredBytes: 268_806_105,
    sha256: '5600024376f572a557870a5eb0afb1e5961636bef4e1e22132025467d0f03333',
    urls: ['https://modelscope.cn/models/zhiliaomatters/danielgatis-rembg/resolve/6273c14c8f43d7f552674cab7b59d1c3c64d33d8/birefnet-general-lite.onnx'],
    licenseUrl: 'https://github.com/ZhengPeng7/BiRefNet/blob/main/LICENSE',
  }),
  model({
    id: 'birefnet-matting', kind: 'cutout', name: 'BiRefNet Matting',
    description: '为发丝、毛绒和薄纱生成透明度蒙版。', features: '连续 Alpha，保留半透明边缘。', version: 'ONNX',
    sizeBytes: 929_963_644, requiredBytes: 1_115_956_372,
    sha256: '5aae0819fdb4521ec4c8914a4f898a8d83d2fae5edb91753a306712e6ea2bd42',
    urls: ['https://modelscope.cn/models/grazier/birefnet-matting-deformconv/resolve/784b2325d82dd9f5468e7203e13d96bbeb7f439b/birefnet_matting_deformconv.onnx'],
    conditions: 'CPU 即可运行，无需独立显卡。自动配置支持 Apple 芯片 Mac，Intel Mac 需有兼容环境。',
    licenseUrl: 'https://github.com/ZhengPeng7/BiRefNet/blob/main/LICENSE',
  }),
  model({
    id: 'isnet-anime', kind: 'cutout', name: 'IS-Net Anime',
    description: '面向动漫角色与插画的扣图。', features: '针对动漫轮廓和细线条训练。', version: 'ONNX',
    sizeBytes: 176_069_933, requiredBytes: 211_283_919,
    sha256: 'f15622d853e8260172812b657053460e20806f04b9e05147d49af7bed31a6e99',
    urls: ['https://modelscope.cn/models/shiertier/ComfyUI-rembg/resolve/0877e0e6b6ab466297f70620a4578bc53cfbd215/isnet-anime.onnx'],
    licenseUrl: 'https://github.com/SkyTNT/anime-segmentation',
  }),
  model({
    id: 'sam2', kind: 'cutout', name: 'SAM 2',
    description: '在主体选择工具中通过点或框指定对象。', features: '适合有多个主体的照片，使用 Hiera Base Plus。', version: 'ONNX',
    sizeBytes: 360_422_109, requiredBytes: 432_506_530,
    sha256: '06bd6845e7c4977511cf5179d32a8486ea1b824774e9e0f2101cea792959ea26',
    urls: ['https://modelscope.cn/models/muse/onnx-sam2/resolve/56e49a25d9cdb1eaccba5f19f2f8621355de5a1a/sam2_hiera_base_plus_encoder.onnx'],
    additionalWeight: { filename: 'decoder.onnx', url: 'https://modelscope.cn/models/muse/onnx-sam2/resolve/80335039f9a7855df8fb4a4bb576e9d0848377bd/sam2_hiera_base_plus.decoder.onnx' },
    licenseUrl: 'https://github.com/facebookresearch/sam2/blob/main/LICENSE',
  }),
  model({ id: 'realesrgan-x4plus', kind: 'upscale', name: 'Real-ESRGAN x4plus', description: '通用照片 4 倍超分。', features: '原生 4×，针对低清照片和压缩痕迹。', version: '1.0', sizeBytes: 67_040_989, requiredBytes: 90_000_000, sha256: '4fa0d38905f75ac06eb49a7951b426670021be3018265fd191d2125df9d682f1', urls: ['https://modelscope.cn/models/AI-ModelScope/RealESRGAN_x4plus/resolve/11797f3585f24f49d2120b6d7a2e67f61ffc542c/RealESRGAN_x4plus.pth', 'https://github.com/xinntao/Real-ESRGAN/releases/download/v0.1.0/RealESRGAN_x4plus.pth'], licenseUrl: 'https://github.com/xinntao/Real-ESRGAN' }),
  model({ id: 'realesrgan-anime', kind: 'upscale', name: 'Real-ESRGAN anime', description: '插画和动漫图像超分。', features: '原生 4×，适合动漫线条和色块。', version: '1.0', sizeBytes: 17_938_799, requiredBytes: 30_000_000, sha256: 'f872d837d3c90ed2e05227bed711af5671a6fd1c9f7d7e91c911a61f155e99da', urls: ['https://modelscope.cn/models/amd/realesrgan-x4plus-anime-6b/resolve/8cc9a4a928e5d494d6b0fef5f6e66ed8850e347f/RealESRGAN_x4plus_anime_6B.pth', 'https://github.com/xinntao/Real-ESRGAN/releases/download/v0.2.2.4/RealESRGAN_x4plus_anime_6B.pth'], licenseUrl: 'https://github.com/xinntao/Real-ESRGAN' }),
  model({
    id: 'real-hat-gan', kind: 'upscale', name: 'Real-HAT-GAN 4×（锐化）', description: '适合低清照片和压缩照片。',
    features: '原生 4×，锐化版侧重边缘和纹理。',
    version: '4x', sizeBytes: 170_277_017, requiredBytes: 220_000_000,
    sha256: '5800b67136006eb8cab3b4ed7c8d73b6a195bb18e6cc709b674f9aa069c00271',
    urls: [
      'https://hf-mirror.com/iiSHAQii/Real_HAT_GAN_sharper/resolve/c1541af91ce89877217361cf745bf78d646aa024/Real_HAT_GAN_sharper.pth',
      'https://huggingface.co/iiSHAQii/Real_HAT_GAN_sharper/resolve/c1541af91ce89877217361cf745bf78d646aa024/Real_HAT_GAN_sharper.pth',
    ],
    licenseUrl: 'https://github.com/XPixelGroup/HAT/blob/main/LICENSE',
  }),
  model({
    id: 'dat-x4', kind: 'upscale', name: 'DAT 4×', description: '适合建筑、规则纹理和较干净的低分辨率图像。',
    features: '原生 4×，适合规则纹理和细线条。',
    version: '4x', sizeBytes: 154_152_604, requiredBytes: 200_000_000,
    sha256: 'dba7a57401c8684239e769bb358e3624beb4ce8bbe8bb0a5326621b3063f3b5a',
    urls: [
      'https://hf-mirror.com/OzzyGT/DAT_X4/resolve/549c8c9c3611084e1dc0ce235eba8c5fa8bca9ae/DAT_x4.safetensors',
      'https://huggingface.co/OzzyGT/DAT_X4/resolve/549c8c9c3611084e1dc0ce235eba8c5fa8bca9ae/DAT_x4.safetensors',
    ],
    licenseUrl: 'https://github.com/zhengchen1999/DAT/blob/main/LICENSE',
  }),
]

export function getModel(modelId: ModelId): ModelDescriptor { return MODEL_CATALOG.find((item) => item.id === modelId) ?? MODEL_CATALOG[0] }
export function modelsForKind(kind: ModelKind): readonly ModelDescriptor[] { return MODEL_CATALOG.filter((item) => item.kind === kind) }
export function formatBytes(bytes: number): string { if (bytes >= 1_000_000_000) return `${(bytes / 1_000_000_000).toFixed(1)} GB`; return `${Math.max(1, Math.round(bytes / 1_000_000))} MB` }

export function isInstallableUpscaleModel(value: unknown): value is InstallableUpscaleModel {
  return MODEL_CATALOG.some(model => model.kind === 'upscale' && model.id === value)
}
