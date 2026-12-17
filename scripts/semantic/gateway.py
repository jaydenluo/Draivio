#!/usr/bin/env python3
"""Local ONNX subject segmentation. See README for the supported models.
No model inference is substituted by a geometric/background-color heuristic.
"""
import argparse, base64, hashlib, io, json, os, pathlib, sys, threading, urllib.request
from http.client import HTTPException
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
MODEL_URLS = (
    'https://modelscope.cn/models/budaoshou/U2NetP-ONNX/resolve/959c8c08650aa9402e8418cd43127833a67b62ba/u2netp.onnx',
    'https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2netp.onnx',
)
MODEL_SHA256='309c8469258dda742793dce0ebea8e6dd393174f89934733ecc8b14c76f4ddd8'
MODEL_HASHES = {
    'birefnet-lite': '5600024376f572a557870a5eb0afb1e5961636bef4e1e22132025467d0f03333',
    'birefnet-matting': '5aae0819fdb4521ec4c8914a4f898a8d83d2fae5edb91753a306712e6ea2bd42',
    'isnet-anime': 'f15622d853e8260172812b657053460e20806f04b9e05147d49af7bed31a6e99',
    'sam2': '06bd6845e7c4977511cf5179d32a8486ea1b824774e9e0f2101cea792959ea26',
    'rmbg-2.0': '5b486f08200f513f460da46dd701db5fbb47d79b4be4b708a19444bcd4e79958',
    'u2netp': MODEL_SHA256,
    'u2net': '8d10d2f3bb75ae3b6d527c77944fc5e7dcd94b29809d47a739a7a728a912b491',
}
def model_path(model='u2netp'):
    if sys.platform=='darwin': root=pathlib.Path.home()/'Library/Application Support/com.draivio.app'
    elif sys.platform=='win32': root=pathlib.Path(os.environ.get('APPDATA',pathlib.Path.home()))/'com.draivio.app'
    else: root=pathlib.Path(os.environ.get('XDG_DATA_HOME',pathlib.Path.home()/'.local/share'))/'com.draivio.app'
    return root/'models'/model/'model.bin'
def verify(path, model='u2netp', expected_hash=None):
    if not path.is_file(): raise ValueError(f'{model} ONNX 模型未安装')
    digest = hashlib.sha256()
    with path.open('rb') as source:
        for chunk in iter(lambda: source.read(1024 * 1024), b''):
            digest.update(chunk)
    if digest.hexdigest() != (expected_hash or MODEL_HASHES[model]):
        raise ValueError(f'{model} 模型校验失败，请重新安装')
def install(path):
    path.parent.mkdir(parents=True,exist_ok=True)
    for url in MODEL_URLS:
        try:
            request = urllib.request.Request(url, headers={'User-Agent': 'Draivio'})
            with urllib.request.urlopen(request, timeout=60) as response:
                data = response.read(4_574_862)
            if len(data) != 4_574_861 or hashlib.sha256(data).hexdigest() != MODEL_SHA256:
                raise ValueError('下载模型大小或 SHA256 无效')
        except (OSError, ValueError, HTTPException) as error:
            last_error = error
            continue
        temp = path.with_suffix('.part')
        temp.write_bytes(data)
        temp.replace(path)
        return
    raise ValueError('无法从 ModelScope 或 GitHub 下载 U2Netp') from last_error
DECODER_SHA256 = '666f00ce2664de31211a71068b6b74c3fc5aeee089ebeb2fc9c37834b9ce03b4'

def onnx_session(path):
    import onnxruntime as ort
    options = ort.SessionOptions()
    options.intra_op_num_threads = 2
    options.inter_op_num_threads = 1
    options.log_severity_level = 3
    return ort.InferenceSession(str(path), sess_options=options, providers=['CPUExecutionProvider'])

def image_tensor(source, size, interpolation, normalization):
    import numpy as np
    array = np.asarray(source.resize(size, interpolation), dtype=np.float32)
    maximum = float(array.max())
    if maximum <= 0:
        raise ValueError('输入图像没有可分析内容')
    array /= maximum if normalization == 'u2net' else 255
    if normalization != 'anime':
        array -= np.array([.485, .456, .406], dtype=np.float32)
        array /= np.array([.229, .224, .225], dtype=np.float32)
    return np.transpose(array, (2, 0, 1))[None, ...]

class Segmenter:
    model_name = 'u2netp-onnx'
    targets = ['subject', 'background']

    def __init__(self, path, model='u2netp'):
        verify(path, model)
        self.model = model
        self.model_name = f'{model}-onnx'
        if model == 'birefnet-matting':
            import onnxruntime as ort
            if tuple(map(int, ort.__version__.split('.')[:2])) < (1, 25):
                raise ImportError('BiRefNet Matting needs ONNX Runtime 1.25+')
        if model == 'sam2':
            decoder = path.with_name('decoder.onnx')
            verify(decoder, model, DECODER_SHA256)
            self.decoder = onnx_session(decoder)
        self.session = onnx_session(path)

    def predict_object(self, source, prompt):
        import numpy as np
        from PIL import Image
        if not isinstance(prompt, list) or len(prompt) not in (2, 4):
            raise ValueError('请通过点击或框选指定对象')
        if any(type(value) not in (int, float) or not 0 <= value <= 1 for value in prompt):
            raise ValueError('对象选择坐标无效')
        if len(prompt) == 4 and (prompt[0] >= prompt[2] or prompt[1] >= prompt[3]):
            raise ValueError('对象选择框无效')
        tensor = image_tensor(source, (1024, 1024), Image.Resampling.BILINEAR, 'imagenet')
        features = self.session.run(None, {'image': tensor})
        inputs = dict(zip((item.name for item in self.session.get_outputs()), features))
        coords = np.asarray(prompt, dtype=np.float32).reshape(1, -1, 2) * 1024
        inputs.update(
            point_coords=coords,
            point_labels=np.asarray([[1] if len(prompt) == 2 else [2, 3]], dtype=np.float32),
            mask_input=np.zeros((1, 1, 256, 256), dtype=np.float32),
            has_mask_input=np.zeros((1,), dtype=np.float32),
        )
        masks, scores = self.decoder.run(['masks', 'iou_predictions'], inputs)
        if not np.isfinite(scores).all():
            raise ValueError('对象分割结果无效')
        return (masks[0, int(scores[0].argmax())] > 0).astype(np.float32)

    def run(self, image, target='subject', query=None, prompt=None):
        if self.model != 'sam2' and target not in self.targets:
            raise ValueError('当前模型仅支持显著主体/背景，不支持指定物体语义；请使用已部署的实例分割服务')
        import numpy as np
        from PIL import Image, ImageOps
        with Image.open(io.BytesIO(image)) as decoded:
            if decoded.width * decoded.height > 16_777_216:
                raise ValueError('图像过大')
            source = ImageOps.exif_transpose(decoded).convert('RGB')
        u2net = self.model in ('u2net', 'u2netp')
        interpolation = Image.Resampling.LANCZOS if u2net else Image.Resampling.BILINEAR
        if self.model == 'sam2':
            probabilities = self.predict_object(source, prompt)
        else:
            size = 320 if u2net else 1024
            normalization = 'u2net' if u2net else 'imagenet'
            width = height = size
            x = y = 0
            model_image = source
            if self.model == 'isnet-anime':
                normalization = 'anime'
                factor = size / max(source.size)
                width, height = (max(1, round(value * factor)) for value in source.size)
                x, y = (size - width) // 2, (size - height) // 2
                model_image = Image.new('RGB', (size, size))
                model_image.paste(source.resize((width, height), interpolation), (x, y))
            tensor = image_tensor(model_image, (size, size), interpolation, normalization)
            prediction = self.session.run(None, {self.session.get_inputs()[0].name: tensor})[0][0, 0]
            prediction = prediction[y:y + height, x:x + width]
            lo, hi = float(prediction.min()), float(prediction.max())
            if not np.isfinite(prediction).all() or hi - lo < 1e-8:
                raise ValueError('模型未产生有效分割')
            if u2net:
                probabilities = (prediction - lo) / (hi - lo)
            elif self.model in ('birefnet-lite', 'birefnet-matting'):
                probabilities = 1 / (1 + np.exp(-np.clip(prediction, -80, 80)))
            else:
                probabilities = np.clip(prediction, 0, 1)
        mask = Image.fromarray(np.rint(probabilities * 255).astype(np.uint8))
        alpha = np.asarray(mask.resize(source.size, interpolation), dtype=np.uint8)
        if not alpha.any():
            raise ValueError('模型未发现主体')
        return {'width': source.width, 'height': source.height, 'model': self.model_name,
                'candidates': [{'id': 'salient-subject', 'label': '显著主体（需确认）', 'confidence': .5,
                                'alpha': alpha.flatten().tolist()}]}

class InstalledSegmenters:
    model_name = 'u2netp-onnx'
    targets = Segmenter.targets

    def __init__(self, u2netp_path):
        self.paths = {model: model_path(model) for model in MODEL_HASHES if model != 'sam2'}
        self.paths['u2netp'] = u2netp_path
        self.active = None
        self.lock = threading.Lock()

    def run(self, image, target='subject', query=None, model='u2netp'):
        if model not in self.paths:
            raise ValueError('未知的分割模型')
        path = self.paths[model]
        if not path.is_file():
            raise ValueError(f'{model} ONNX 模型未安装')
        stat = path.stat()
        key = (model, stat.st_size, stat.st_mtime_ns, stat.st_ino)
        with self.lock:
            if self.active is None or self.active[0] != key:
                self.active = (key, Segmenter(path, model))
            return self.active[1].run(image, target, query)

def handler(segmenter):
 class Handler(BaseHTTPRequestHandler):
    def log_message(self,*_): pass
    def reply_headers(self,status):
        self.send_response(status);self.send_header('Content-Type','application/json');self.send_header('Access-Control-Allow-Origin','*');self.send_header('Access-Control-Allow-Headers','Content-Type');self.send_header('Access-Control-Allow-Methods','POST, GET, OPTIONS');self.end_headers()
    def do_OPTIONS(self): self.reply_headers(204)
    def do_GET(self):
        self.reply_headers(200);self.wfile.write(json.dumps({'ready':segmenter is not None,'model':segmenter.model_name,'targets':segmenter.targets,'objectSupported':'object' in segmenter.targets}).encode())
    def do_POST(self):
        try:
            if self.path!='/segment': raise ValueError('未知分割路径')
            length=int(self.headers.get('Content-Length',0))
            if length<1 or length>16*1024*1024: raise ValueError('输入大小无效')
            data=json.loads(self.rfile.read(length));image=data.get('image','')
            if not image.startswith('data:image/') or ';base64,' not in image: raise ValueError('仅接受内联图像')
            raw=base64.b64decode(image.split(',',1)[1],validate=True)
            model = data.get('model')
            target, query = data.get('target', 'subject'), data.get('query')
            if isinstance(segmenter, InstalledSegmenters):
                result = segmenter.run(raw, target, query, 'u2netp' if model is None else model)
            else:
                if model is not None and f'{model}-onnx' != segmenter.model_name:
                    raise ValueError('当前分割服务未配置该模型')
                result = segmenter.run(raw, target, query)
            self.reply_headers(200);self.wfile.write(json.dumps(result,separators=(',',':')).encode())
        except (ValueError,KeyError,TypeError) as error:
            self.reply_headers(422);self.wfile.write(json.dumps({'error':str(error)},ensure_ascii=False).encode())
        except (BrokenPipeError,ConnectionResetError): pass
        except Exception:
            self.reply_headers(500);self.wfile.write(b'{"error":"Local inference failed"}')
 return Handler
def run_worker(model, model_file, input_file, output_file, prompt=None):
    try:
        segmenter = Segmenter(model_file, model)
    except (ValueError, OSError):
        return 3
    except ImportError:
        return 4
    try:
        from PIL import Image
    except ImportError:
        return 4
    try:
        with Image.open(input_file) as image:
            if max(image.size) > 4096 or image.width * image.height > 4_194_304:
                return 5
        result = segmenter.run(input_file.read_bytes(), prompt=prompt)
        output_file.write_text(json.dumps(result, separators=(',', ':')), encoding='utf-8')
        return 0
    except ImportError:
        return 4
    except (ValueError, OSError, Image.DecompressionBombError):
        return 5

def main():
    p=argparse.ArgumentParser();p.add_argument('--worker-model', choices=MODEL_HASHES);p.add_argument('--prompt', type=json.loads);p.add_argument('--grounded-config',type=pathlib.Path);p.add_argument('--model',type=pathlib.Path,default=model_path());p.add_argument('--install-model',action='store_true');p.add_argument('--port',type=int,default=8766);p.add_argument('--target',choices=['subject','background','object'],default='subject');p.add_argument('--query');p.add_argument('--input',type=pathlib.Path);p.add_argument('--output',type=pathlib.Path);args=p.parse_args()
    if args.worker_model:
        if not args.input or not args.output: p.error('--worker-model requires --input and --output')
        sys.exit(run_worker(args.worker_model, args.model, args.input, args.output, args.prompt))
    if args.install_model: install(args.model);print(f'Installed verified U2Netp: {args.model}');return
    if args.grounded_config:
        from grounded import GroundedSegmenter
        segmenter=GroundedSegmenter.from_config(args.grounded_config)
    else: segmenter=InstalledSegmenters(args.model)
    if args.input:
        result=segmenter.run(args.input.read_bytes(),args.target,args.query);args.output.write_text(json.dumps(result));print(json.dumps({'model':result['model'],'width':result['width'],'height':result['height'],'candidates':len(result['candidates']),'min':min(result['candidates'][0]['alpha']),'max':max(result['candidates'][0]['alpha'])}));return
    print(f'{segmenter.model_name} ready at http://127.0.0.1:{args.port}/segment',flush=True)
    ThreadingHTTPServer(('127.0.0.1',args.port),handler(segmenter)).serve_forever()
if __name__=='__main__': main()
