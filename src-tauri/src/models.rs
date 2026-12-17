use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::{
    collections::{HashMap, HashSet},
    fs,
    io::{self, Write},
    path::{Path, PathBuf},
    sync::Mutex,
};
use tauri::{AppHandle, Emitter, Manager, State};

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ModelRecord {
    pub model_id: String,
    pub status: String,
    pub downloaded_bytes: u64,
    pub total_bytes: u64,
    pub error: Option<String>,
}
#[derive(Default)]
pub struct ModelStore {
    active_downloads: Mutex<HashSet<String>>,
}

struct ActiveDownload<'a> {
    downloads: &'a Mutex<HashSet<String>>,
    model_id: String,
}

impl Drop for ActiveDownload<'_> {
    fn drop(&mut self) {
        if let Ok(mut downloads) = self.downloads.lock() {
            downloads.remove(&self.model_id);
        }
    }
}
pub(crate) fn model_dir(app: &AppHandle, model_id: &str) -> Result<PathBuf, String> {
    let root = app
        .path()
        .app_data_dir()
        .map_err(|e| e.to_string())?
        .join("models");
    if model_id.is_empty()
        || model_id.contains('/')
        || model_id.contains('\\')
        || model_id.contains("..")
    {
        return Err("无效的模型 ID".into());
    }
    fs::create_dir_all(&root).map_err(|e| e.to_string())?;
    Ok(root.join(model_id))
}
struct ModelDownload {
    sources: &'static [&'static str],
    size: u64,
    sha256: &'static str,
}

fn catalog(model_id: &str) -> Option<ModelDownload> {
    let (sources, size, sha256): (&[&str], _, _) = match model_id {
        "u2net" => (
            &[
                "https://modelscope.cn/models/AI-ModelScope/U2Net/resolve/c500aa30b8191be3998b512c4efb372eedb9ea5e/u2net.onnx",
                "https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2net.onnx",
            ],
            175_997_641,
            "8d10d2f3bb75ae3b6d527c77944fc5e7dcd94b29809d47a739a7a728a912b491",
        ),
        "u2netp" => (
            &[
                "https://modelscope.cn/models/budaoshou/U2NetP-ONNX/resolve/959c8c08650aa9402e8418cd43127833a67b62ba/u2netp.onnx",
                "https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2netp.onnx",
            ],
            4_574_861,
            "309c8469258dda742793dce0ebea8e6dd393174f89934733ecc8b14c76f4ddd8",
        ),
        "rmbg-2.0" => (
            &[
                "https://modelscope.cn/models/AI-ModelScope/RMBG-2.0/resolve/be7ea76d8713fd74a5a52a15bbdf2d7ead501712/onnx/model.onnx",
            ],
            1_024_331_469,
            "5b486f08200f513f460da46dd701db5fbb47d79b4be4b708a19444bcd4e79958",
        ),
        "realesrgan-x4plus" => (
            &[
                "https://modelscope.cn/models/AI-ModelScope/RealESRGAN_x4plus/resolve/11797f3585f24f49d2120b6d7a2e67f61ffc542c/RealESRGAN_x4plus.pth",
                "https://github.com/xinntao/Real-ESRGAN/releases/download/v0.1.0/RealESRGAN_x4plus.pth",
            ],
            67_040_989,
            "4fa0d38905f75ac06eb49a7951b426670021be3018265fd191d2125df9d682f1",
        ),
        "realesrgan-anime" => (
            &[
                "https://modelscope.cn/models/amd/realesrgan-x4plus-anime-6b/resolve/8cc9a4a928e5d494d6b0fef5f6e66ed8850e347f/RealESRGAN_x4plus_anime_6B.pth",
                "https://github.com/xinntao/Real-ESRGAN/releases/download/v0.2.2.4/RealESRGAN_x4plus_anime_6B.pth",
            ],
            17_938_799,
            "f872d837d3c90ed2e05227bed711af5671a6fd1c9f7d7e91c911a61f155e99da",
        ),
        "real-hat-gan" => (
            &[
                "https://hf-mirror.com/iiSHAQii/Real_HAT_GAN_sharper/resolve/c1541af91ce89877217361cf745bf78d646aa024/Real_HAT_GAN_sharper.pth",
                "https://huggingface.co/iiSHAQii/Real_HAT_GAN_sharper/resolve/c1541af91ce89877217361cf745bf78d646aa024/Real_HAT_GAN_sharper.pth",
            ],
            170_277_017,
            "5800b67136006eb8cab3b4ed7c8d73b6a195bb18e6cc709b674f9aa069c00271",
        ),
        "dat-x4" => (
            &[
                "https://hf-mirror.com/OzzyGT/DAT_X4/resolve/549c8c9c3611084e1dc0ce235eba8c5fa8bca9ae/DAT_x4.safetensors",
                "https://huggingface.co/OzzyGT/DAT_X4/resolve/549c8c9c3611084e1dc0ce235eba8c5fa8bca9ae/DAT_x4.safetensors",
            ],
            154_152_604,
            "dba7a57401c8684239e769bb358e3624beb4ce8bbe8bb0a5326621b3063f3b5a",
        ),
        "birefnet-lite" => (
            &[
                "https://modelscope.cn/models/zhiliaomatters/danielgatis-rembg/resolve/6273c14c8f43d7f552674cab7b59d1c3c64d33d8/birefnet-general-lite.onnx",
            ],
            224_005_088,
            "5600024376f572a557870a5eb0afb1e5961636bef4e1e22132025467d0f03333",
        ),
        "birefnet-matting" => (
            &[
                "https://modelscope.cn/models/grazier/birefnet-matting-deformconv/resolve/784b2325d82dd9f5468e7203e13d96bbeb7f439b/birefnet_matting_deformconv.onnx",
            ],
            929_963_644,
            "5aae0819fdb4521ec4c8914a4f898a8d83d2fae5edb91753a306712e6ea2bd42",
        ),
        "isnet-anime" => (
            &[
                "https://modelscope.cn/models/shiertier/ComfyUI-rembg/resolve/0877e0e6b6ab466297f70620a4578bc53cfbd215/isnet-anime.onnx",
            ],
            176_069_933,
            "f15622d853e8260172812b657053460e20806f04b9e05147d49af7bed31a6e99",
        ),
        "sam2" => (
            &[
                "https://modelscope.cn/models/muse/onnx-sam2/resolve/56e49a25d9cdb1eaccba5f19f2f8621355de5a1a/sam2_hiera_base_plus_encoder.onnx",
            ],
            339_781_223,
            "06bd6845e7c4977511cf5179d32a8486ea1b824774e9e0f2101cea792959ea26",
        ),
        "sam2-decoder" => (
            &[
                "https://modelscope.cn/models/muse/onnx-sam2/resolve/80335039f9a7855df8fb4a4bb576e9d0848377bd/sam2_hiera_base_plus.decoder.onnx",
            ],
            20_640_886,
            "666f00ce2664de31211a71068b6b74c3fc5aeee089ebeb2fc9c37834b9ce03b4",
        ),
        _ => return None,
    };
    Some(ModelDownload {
        sources,
        size,
        sha256,
    })
}
fn model_weights(id: &str) -> Result<Vec<(ModelDownload, &'static str)>, String> {
    if id == "sam2-decoder" {
        return Err("请安装完整的 SAM 2 模型".into());
    }
    let model = catalog(id).ok_or("该模型暂未配置可下载地址")?;
    let mut weights = vec![(model, "model.bin")];
    if id == "sam2" {
        weights.push((
            catalog("sam2-decoder").expect("SAM 2 decoder in catalog"),
            "decoder.onnx",
        ));
    }
    Ok(weights)
}

#[tauri::command]
pub fn model_status(app: AppHandle) -> Result<HashMap<String, ModelRecord>, String> {
    let mut records = HashMap::new();
    for id in [
        "u2net",
        "u2netp",
        "rmbg-2.0",
        "birefnet-lite",
        "birefnet-matting",
        "isnet-anime",
        "sam2",
        "realesrgan-x4plus",
        "realesrgan-anime",
        "real-hat-gan",
        "dat-x4",
    ] {
        let dir = model_dir(&app, id)?;
        let weights = model_weights(id)?;
        let total = weights.iter().map(|(weight, _)| weight.size).sum();
        let installed = weights.iter().all(|(weight, name)| {
            dir.join(name)
                .metadata()
                .is_ok_and(|file| file.is_file() && file.len() == weight.size)
        });
        records.insert(
            id.into(),
            ModelRecord {
                model_id: id.into(),
                status: if installed {
                    "installed".into()
                } else {
                    "uninstalled".into()
                },
                downloaded_bytes: if installed { total } else { 0 },
                total_bytes: total,
                error: None,
            },
        );
    }
    Ok(records)
}
#[tauri::command]
pub async fn model_download(
    app: AppHandle,
    state: State<'_, ModelStore>,
    model_id: String,
) -> Result<(), String> {
    let weights = model_weights(&model_id)?;
    let total = weights.iter().map(|(weight, _)| weight.size).sum();
    {
        let mut downloads = state
            .active_downloads
            .lock()
            .map_err(|_| "模型状态锁定失败")?;
        if !downloads.insert(model_id.clone()) {
            return Err("该模型正在下载".into());
        }
    }
    let _active = ActiveDownload {
        downloads: &state.active_downloads,
        model_id: model_id.clone(),
    };
    let dir = model_dir(&app, &model_id)?;
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let data_dir = app
        .path()
        .app_data_dir()
        .map_err(|_| "无法读取应用数据目录")?;
    let runtime = crate::model_runtime::Runtime::for_model(&model_id);
    let _ = app.emit(
        "model-progress",
        ModelRecord {
            model_id: model_id.clone(),
            status: "preparing".into(),
            downloaded_bytes: 0,
            total_bytes: total,
            error: None,
        },
    );
    tauri::async_runtime::spawn_blocking(move || crate::model_runtime::ensure(&data_dir, runtime))
        .await
        .map_err(|_| "模型运行环境准备任务意外中止")??;

    let client = reqwest::Client::builder()
        .user_agent(concat!("Draivio/", env!("CARGO_PKG_VERSION")))
        .connect_timeout(std::time::Duration::from_secs(15))
        .read_timeout(std::time::Duration::from_secs(60))
        .build()
        .map_err(|e| e.to_string())?;
    let mut completed = 0;
    for (model, filename) in weights {
        let temp = partial_path(&dir, &model);
        let destination = dir.join(filename);
        if !destination
            .metadata()
            .is_ok_and(|file| file.is_file() && file.len() == model.size)
            || sha256_file(&destination).ok().as_deref() != Some(model.sha256)
        {
            download_model_weights(&client, &model, &temp, |downloaded| {
                let _ = app.emit(
                    "model-progress",
                    ModelRecord {
                        model_id: model_id.clone(),
                        status: "downloading".into(),
                        downloaded_bytes: completed + downloaded,
                        total_bytes: total,
                        error: None,
                    },
                );
            })
            .await?;
            fs::rename(&temp, destination).map_err(|e| e.to_string())?;
        }
        completed += model.size;
    }
    Ok(())
}
fn partial_path(dir: &Path, model: &ModelDownload) -> PathBuf {
    let filename = model.sources[0]
        .rsplit('/')
        .next()
        .expect("catalog URL has a filename");
    dir.join(format!("{filename}.part"))
}

async fn download_model_weights(
    client: &reqwest::Client,
    model: &ModelDownload,
    temp: &Path,
    on_progress: impl Fn(u64),
) -> Result<(), String> {
    let mut last_error = "该模型暂未配置可下载地址".to_string();
    for url in model.sources {
        let result = download_from_source(client, url, temp, model, &on_progress).await;
        match result {
            Ok(()) => return Ok(()),
            Err(error) => last_error = error,
        }
    }
    Err(last_error)
}

async fn download_from_source(
    client: &reqwest::Client,
    url: &str,
    temp: &Path,
    model: &ModelDownload,
    on_progress: impl Fn(u64),
) -> Result<(), String> {
    let total = model.size;
    let start = fs::metadata(temp).map(|m| m.len()).unwrap_or(0);
    let start = if start < total { start } else { 0 };
    let mut request = client.get(url);
    if start > 0 {
        request = request.header(reqwest::header::RANGE, format!("bytes={start}-"));
    }
    let mut response = request.send().await.map_err(model_network_error)?;
    if start > 0 {
        let expected_range = format!("bytes {start}-{}/{total}", total - 1);
        let rejected_resume = matches!(
            response.status(),
            reqwest::StatusCode::FORBIDDEN | reqwest::StatusCode::RANGE_NOT_SATISFIABLE
        );
        let invalid_range = response.status() == reqwest::StatusCode::PARTIAL_CONTENT
            && response
                .headers()
                .get(reqwest::header::CONTENT_RANGE)
                .and_then(|value| value.to_str().ok())
                != Some(expected_range.as_str());
        if rejected_resume || invalid_range {
            drop(response);
            response = client.get(url).send().await.map_err(model_network_error)?;
            if response.status() != reqwest::StatusCode::OK {
                return Err(format!("重新下载失败：{}", response.status()));
            }
        }
    }
    let append = start > 0 && response.status() == reqwest::StatusCode::PARTIAL_CONTENT;
    let offset = if append { start } else { 0 };
    if !append && response.status() != reqwest::StatusCode::OK {
        return Err(format!("下载失败：{}", response.status()));
    }
    let mut file = fs::OpenOptions::new()
        .create(true)
        .write(true)
        .append(append)
        .truncate(!append)
        .open(temp)
        .map_err(|e| e.to_string())?;
    let mut downloaded = offset;
    use futures_util::StreamExt;
    let mut stream = response.bytes_stream();
    while let Some(chunk) = stream.next().await {
        let bytes = chunk.map_err(model_network_error)?;
        if downloaded + bytes.len() as u64 > total {
            return Err("下载文件超过预期大小".into());
        }
        file.write_all(&bytes).map_err(|e| e.to_string())?;
        downloaded += bytes.len() as u64;
        on_progress(downloaded);
    }
    if downloaded != total {
        return Err(format!(
            "下载不完整：收到 {downloaded} 字节，应为 {total} 字节"
        ));
    }
    file.flush().map_err(|e| e.to_string())?;
    drop(file);
    if sha256_file(temp)? != model.sha256 {
        fs::remove_file(temp).map_err(|e| e.to_string())?;
        return Err("模型下载文件校验失败，请重试".into());
    }
    Ok(())
}
fn model_network_error(error: reqwest::Error) -> String {
    if error.is_timeout() {
        "模型下载超时，请检查到下载源的网络连接后重试".into()
    } else {
        format!("模型下载连接失败：{}", error.without_url())
    }
}
#[tauri::command]
pub fn model_pause(_model_id: String) -> Result<(), String> {
    Ok(())
}
#[tauri::command]
pub fn model_cancel(
    app: AppHandle,
    state: State<'_, ModelStore>,
    model_id: String,
) -> Result<(), String> {
    let downloads = state
        .active_downloads
        .lock()
        .map_err(|_| "模型状态锁定失败")?;
    if downloads.contains(&model_id) {
        return Err("该模型正在下载".into());
    }
    let dir = model_dir(&app, &model_id)?;
    let _ = fs::remove_file(dir.join("model.part"));
    for (model, _) in model_weights(&model_id)? {
        let _ = fs::remove_file(partial_path(&dir, &model));
    }
    Ok(())
}
#[tauri::command]
pub fn model_delete(
    app: AppHandle,
    state: State<'_, ModelStore>,
    model_id: String,
) -> Result<(), String> {
    let downloads = state
        .active_downloads
        .lock()
        .map_err(|_| "模型状态锁定失败")?;
    if downloads.contains(&model_id) {
        return Err("该模型正在下载".into());
    }
    let dir = model_dir(&app, &model_id)?;
    if dir.exists() {
        fs::remove_dir_all(dir).map_err(|e| e.to_string())?;
    }
    Ok(())
}
fn sha256_file(path: &Path) -> Result<String, String> {
    let mut file = fs::File::open(path).map_err(|e| e.to_string())?;
    let mut hasher = Sha256::new();
    io::copy(&mut file, &mut hasher).map_err(|e| e.to_string())?;
    Ok(format!("{:x}", hasher.finalize()))
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn catalog_rejects_unknown() {
        assert!(catalog("../bad").is_none());
    }
    #[test]
    fn falls_back_when_primary_weight_fails_checksum() {
        use std::{io::BufRead, net::TcpListener, thread};

        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let port = listener.local_addr().unwrap().port();
        let source = |path| -> &'static str {
            Box::leak(format!("http://127.0.0.1:{port}/{path}").into_boxed_str())
        };
        let sources = Box::leak(Box::new([source("primary"), source("fallback")]));
        let model = ModelDownload {
            sources,
            size: 3,
            sha256: "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
        };
        let server = thread::spawn(move || {
            for (path, body) in [("primary", "bad"), ("fallback", "abc")] {
                let (mut stream, _) = listener.accept().unwrap();
                let request = io::BufReader::new(&stream);
                let headers: Vec<_> = request
                    .lines()
                    .map(Result::unwrap)
                    .take_while(|line| !line.is_empty())
                    .collect();
                assert_eq!(headers[0], format!("GET /{path} HTTP/1.1"));
                write!(
                    stream,
                    "HTTP/1.1 200 OK\r\nContent-Length: 3\r\nConnection: close\r\n\r\n{body}"
                )
                .unwrap();
            }
        });
        let folder = tempfile::tempdir().unwrap();
        let temp = folder.path().join("weight.part");
        tauri::async_runtime::block_on(async {
            let client = reqwest::Client::builder()
                .timeout(std::time::Duration::from_secs(5))
                .build()
                .unwrap();
            download_model_weights(&client, &model, &temp, |_| {})
                .await
                .unwrap();
        });
        server.join().unwrap();
        assert_eq!(fs::read(temp).unwrap(), b"abc");
    }

    #[test]
    fn restarts_when_source_rejects_resume() {
        use std::{io::BufRead, net::TcpListener, thread};

        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let url = format!("http://{}/weight", listener.local_addr().unwrap());
        let server = thread::spawn(move || {
            for (expect_range, status, body) in
                [(true, "403 Forbidden", ""), (false, "200 OK", "abc")]
            {
                let (mut stream, _) = listener.accept().unwrap();
                let headers: Vec<_> = io::BufReader::new(&stream)
                    .lines()
                    .map(Result::unwrap)
                    .take_while(|line| !line.is_empty())
                    .collect();
                assert_eq!(
                    headers
                        .iter()
                        .any(|line| line.eq_ignore_ascii_case("range: bytes=1-")),
                    expect_range
                );
                write!(
                    stream,
                    "HTTP/1.1 {status}\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
                    body.len()
                )
                .unwrap();
            }
        });
        let model = ModelDownload {
            sources: &[],
            size: 3,
            sha256: "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
        };
        let folder = tempfile::tempdir().unwrap();
        let temp = folder.path().join("weight.part");
        fs::write(&temp, b"a").unwrap();
        tauri::async_runtime::block_on(async {
            let client = reqwest::Client::builder()
                .timeout(std::time::Duration::from_secs(5))
                .build()
                .unwrap();
            download_from_source(&client, &url, &temp, &model, |_| {})
                .await
                .unwrap();
        });
        server.join().unwrap();
        assert_eq!(fs::read(temp).unwrap(), b"abc");
    }

    #[test]
    fn hashes_file() {
        let path = std::env::temp_dir().join(format!("draivio-hash-{}", std::process::id()));
        fs::write(&path, b"abc").unwrap();
        assert_eq!(
            sha256_file(&path).unwrap(),
            "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
        );
        let _ = fs::remove_file(path);
    }
}
