#!/usr/bin/env python3
"""Local CPU super-resolution using OpenCV or PyTorch."""
import argparse,base64,hashlib,hmac,json,os,pathlib,secrets,sys,tempfile,threading,urllib.request
from http.client import HTTPException
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
HASH={2:'59f77351e1d7c0057bf6fe088b4a8a07e42c468c8c8aebb674a6b4ea1823221d',4:'e403f06309229cf36009cd8fb0da032ba7643fae9f15cf94fe562e8edf8fef47'}
ROOT=pathlib.Path.home()/'.cache/draivio/espcn'
ESPCN_REVISION = 'a899033b12cd0400454fb5777600883a9d7e86c3'
TORCH_MODEL_HASHES = {
 'realesrgan-x4plus': '4fa0d38905f75ac06eb49a7951b426670021be3018265fd191d2125df9d682f1',
 'realesrgan-anime': 'f872d837d3c90ed2e05227bed711af5671a6fd1c9f7d7e91c911a61f155e99da',
 'real-hat-gan': '5800b67136006eb8cab3b4ed7c8d73b6a195bb18e6cc709b674f9aa069c00271',
 'dat-x4': 'dba7a57401c8684239e769bb358e3624beb4ce8bbe8bb0a5326621b3063f3b5a',
}
def installed_models_root():
 if sys.platform == 'darwin':
  root = pathlib.Path.home() / 'Library/Application Support'
 elif sys.platform == 'win32':
  root = pathlib.Path(os.environ.get('APPDATA', pathlib.Path.home()))
 else:
  root = pathlib.Path(os.environ.get('XDG_DATA_HOME', pathlib.Path.home() / '.local/share'))
 return root / 'com.draivio.app/models'

def install(root, scales=HASH):
 root.mkdir(parents=True,exist_ok=True)
 for scale in scales:
  digest=HASH[scale]
  filename = f'ESPCN_x{scale}.pb'
  sources = (
   (f'https://raw.githubusercontent.com/fannymonori/TF-ESPCN/{ESPCN_REVISION}/export/{filename}', False),
   (f'https://api.github.com/repos/fannymonori/TF-ESPCN/contents/export/{filename}?ref={ESPCN_REVISION}', True),
  )
  for url, is_json in sources:
   try:
    request = urllib.request.Request(url, headers={'User-Agent': 'Draivio'})
    with urllib.request.urlopen(request, timeout=30) as response:
     data = response.read(256 * 1024)
    if is_json:
     data = base64.b64decode(json.loads(data)['content'])
    if hashlib.sha256(data).hexdigest() != digest:
     raise ValueError('模型 SHA256 校验失败')
   except (OSError, ValueError, KeyError, HTTPException) as error:
    last_error = error
    continue
   break
  else:
   raise ValueError(f'无法下载 {filename}') from last_error
  with tempfile.NamedTemporaryFile(dir=root, delete=False) as output:
   temporary=pathlib.Path(output.name)
  try:
   temporary.write_bytes(data)
   temporary.replace(root / filename)
  finally:
   temporary.unlink(missing_ok=True)
class Restorer:
 def __init__(self,root,models_root=None,managed=False):
  import cv2
  cv2.setNumThreads(2)
  self.espcn_root = root
  self.models_root = models_root if models_root is not None else installed_models_root()
  self.active = None
  self.lock = threading.Lock()
  self.managed = managed

 def load_model(self, model_id, scale):
  if model_id == 'espcn':
   path, digest = self.espcn_root / f'ESPCN_x{scale}.pb', HASH[scale]
  else:
   path, digest = self.models_root / model_id / 'model.bin', TORCH_MODEL_HASHES[model_id]
  if not path.is_file() and model_id == 'espcn' and self.managed:
   try:
    install(self.espcn_root, (scale,))
   except (OSError, ValueError, KeyError):
    raise ValueError('无法下载 ESPCN 权重，请检查网络后重试')
  if not path.is_file():
   raise ValueError('模型未安装，请先下载所选模型')
  stat = path.stat()
  key = (model_id, scale, stat.st_size, stat.st_mtime_ns, stat.st_ino)
  if self.active is not None and self.active[0] == key:
   return self.active[1]
  if hashlib.sha256(path.read_bytes()).hexdigest() != digest:
   raise ValueError('模型 SHA256 不匹配，请重新安装')
  if model_id == 'espcn':
   import cv2
   model = cv2.dnn_superres.DnnSuperResImpl_create()
   model.readModel(str(path))
   model.setModel('espcn', scale)
  else:
   try:
    import torch
    from spandrel import ImageModelDescriptor, ModelLoader
   except ImportError:
    raise ValueError('本机缺少 PyTorch 超分依赖，请安装并重启增强服务')
   torch.set_num_threads(2)
   if model_id == 'dat-x4':
    from safetensors.torch import load_file
    weights = load_file(str(path), device='cpu')
   else:
    checkpoint = torch.load(path, map_location='cpu', weights_only=True)
    weights = checkpoint['params_ema']
   model = ModelLoader('cpu').load_from_state_dict(weights)
   if not isinstance(model, ImageModelDescriptor) or model.scale != scale:
    raise ValueError('模型权重与超分倍率不匹配')
   model.eval()
  self.active = (key, model)
  return model

 def run(self,value):
  import cv2,numpy as np
  model_id=value.get('model')
  if value.get('protocol')!='draivio-restoration-v1' or (model_id != 'espcn' and model_id not in TORCH_MODEL_HASHES):raise ValueError('未知模型或协议')
  if value.get('mode')!='size':raise ValueError('当前模型仅支持尺寸增强')
  scale=value.get('scale');image=value.get('image',{});w=image.get('width');h=image.get('height');data=image.get('data')
  if type(scale) is not int or scale not in ((2, 4) if model_id == 'espcn' else (4,)) or type(w) is not int or type(h) is not int or min(w,h)<1 or max(w,h)>512 or not isinstance(data,list) or len(data)!=w*h*4 or any(type(v) is not int or not 0<=v<=255 for v in data):raise ValueError('倍率、像素或分块范围无效')
  source=np.array(data,dtype=np.uint8).reshape((h,w,4))
  with self.lock:
   model = self.load_model(model_id, scale)
   if model_id == 'espcn':
    bgr = cv2.cvtColor(source[:, :, :3], cv2.COLOR_RGB2BGR)
    output = cv2.cvtColor(model.upsample(bgr), cv2.COLOR_BGR2RGB)
   else:
    import torch
    tensor = torch.from_numpy(source[:, :, :3].copy()).permute(2, 0, 1).float().unsqueeze(0) / 255
    with torch.inference_mode():
     prediction = model(tensor)
    output = (prediction[0].permute(1, 2, 0).clamp(0, 1) * 255).round().byte().numpy()
  alpha=cv2.resize(source[:,:,3],(w*scale,h*scale),interpolation=cv2.INTER_NEAREST)
  rgba=np.dstack((output,alpha));rgba[alpha==0,:3]=0
  return {'width':w*scale,'height':h*scale,'data':rgba.flatten().tolist(),'model':model_id,'scale':scale}
def handler(restorer, token=None):
 class Handler(BaseHTTPRequestHandler):
  def log_message(self,*args):pass
  def reply_headers(self,status):
   self.send_response(status);self.send_header('Content-Type','application/json');self.send_header('Access-Control-Allow-Origin','*');self.send_header('Access-Control-Allow-Headers','Content-Type, Authorization');self.send_header('Access-Control-Allow-Methods','GET, POST, OPTIONS');self.end_headers()
  def do_OPTIONS(self):self.reply_headers(204)
  def do_GET(self):self.reply_headers(200);self.wfile.write(b'{"model":"espcn","scales":[2,4],"modes":["size"]}')
  def do_POST(self):
   try:
    if token and not hmac.compare_digest(self.headers.get('Authorization', '').encode(), f'Bearer {token}'.encode()):
     self.reply_headers(403);self.wfile.write(b'{}');return
    if self.path!='/restore':raise ValueError('未知路径')
    length=int(self.headers.get('Content-Length',0))
    if not 0<length<=8*1024*1024:raise ValueError('请求过大')
    result=restorer.run(json.loads(self.rfile.read(length)));self.reply_headers(200);self.wfile.write(json.dumps(result,separators=(',',':')).encode())
   except (ValueError,KeyError,TypeError) as error:self.reply_headers(422);self.wfile.write(json.dumps({'error':str(error)}).encode())
   except MemoryError:self.reply_headers(507);self.wfile.write(b'{}')
   except (BrokenPipeError,ConnectionResetError):pass
   except Exception:self.reply_headers(500);self.wfile.write(b'{"error":"Inference failed"}')
 return Handler
def main():
 p=argparse.ArgumentParser();p.add_argument('--model-dir',type=pathlib.Path,default=ROOT);p.add_argument('--install-model',action='store_true');p.add_argument('--port',type=int,default=8767);p.add_argument('--ready-file',type=pathlib.Path);p.add_argument('--requires-torch',action='store_true');args=p.parse_args()
 if args.install_model:install(args.model_dir);print('Verified ESPCN 2x/4x installed');return
 managed = args.ready_file is not None
 try:
  if args.requires_torch:
   import torch, spandrel
  restorer=Restorer(args.model_dir, managed=managed)
 except ImportError:
  if managed: sys.exit(4)
  raise
 token = secrets.token_urlsafe(32) if managed else None
 with ThreadingHTTPServer(('127.0.0.1', 0 if managed else args.port),handler(restorer, token)) as server:
  endpoint = f'http://127.0.0.1:{server.server_port}/restore'
  if managed:
   def watch_parent():
    sys.stdin.buffer.read()
    os._exit(0)
   threading.Thread(target=watch_parent, daemon=True).start()
   ready = args.ready_file.with_suffix('.tmp')
   ready.write_text(json.dumps({'endpoint':endpoint,'token':token}), encoding='utf-8')
   ready.replace(args.ready_file)
  else:
   print(f'ESPCN ready at {endpoint}',flush=True)
  server.serve_forever()
if __name__=='__main__':main()
