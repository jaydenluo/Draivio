//! Tauri transport. Path capabilities originate only from the OS picker.
use crate::{
    image_assets::{AssetError, ImageAssets, Resource},
    image_protocol,
};
use base64::{engine::general_purpose::STANDARD, Engine};
use serde::Serialize;
use std::io::Read;
use tauri::Manager;

enum PickedImage {
    Native(crate::image_assets::Asset),
    Webp(serde_json::Value),
}

fn read_picked_webp(path: &std::path::Path) -> Result<serde_json::Value, AssetError> {
    const LIMIT: u64 = 16 * 1024 * 1024;
    let error = |code: &str, message: &str| AssetError {
        code: code.into(),
        message: message.into(),
    };
    let unreadable = || error("input_unavailable", "无法读取 WebP 文件");
    let file = std::fs::File::open(path).map_err(|_| unreadable())?;
    let metadata = file.metadata().map_err(|_| unreadable())?;
    if !metadata.is_file() {
        return Err(unreadable());
    }
    let oversized = || error("input_budget", "WebP 兼容导入上限为 16 MiB");
    if metadata.len() > LIMIT {
        return Err(oversized());
    }
    let mut bytes = Vec::new();
    file.take(LIMIT + 1)
        .read_to_end(&mut bytes)
        .map_err(|_| unreadable())?;
    if bytes.len() as u64 > LIMIT {
        return Err(oversized());
    }
    if bytes.get(..4) != Some(b"RIFF") || bytes.get(8..12) != Some(b"WEBP") {
        return Err(error("decode_invalid", "文件不是有效的 WebP，或文件已损坏"));
    }
    Ok(serde_json::json!({
        "kind": "webp",
        "name": path.file_name().unwrap_or_default().to_string_lossy(),
        "base64": STANDARD.encode(bytes),
    }))
}
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct TransportResource {
    #[serde(flatten)]
    resource: Resource,
    resource_url: String,
}
fn transport_resource(
    window: &tauri::WebviewWindow,
    resource: Resource,
) -> Result<serde_json::Value, AssetError> {
    // Ask Tauri for the platform's real scheme origin (WebView2 uses http[s]).
    let origin = window
        .convert_file_src("origin", Some("draivio-image"))
        .map_err(|_| AssetError::new("protocol_unavailable"))?;
    let origin = origin
        .strip_suffix("/origin")
        .ok_or_else(|| AssetError::new("protocol_unavailable"))?;
    let resource_url = format!(
        "{origin}/{}/{}?revision={}",
        resource.session, resource.resource_id, resource.revision
    );
    serde_json::to_value(TransportResource {
        resource,
        resource_url,
    })
    .map_err(|_| AssetError::new("worker_protocol"))
}
fn asset_transport(
    window: &tauri::WebviewWindow,
    asset: crate::image_assets::Asset,
) -> Result<serde_json::Value, AssetError> {
    let profile = asset.profile.clone();
    let mut value = serde_json::to_value(asset).map_err(|_| AssetError::new("worker_protocol"))?;
    if let Some(p) = profile {
        value["profile"] = transport_resource(window, p)?;
    }
    Ok(value)
}
fn job_transport(
    window: &tauri::WebviewWindow,
    job: crate::image_assets::Job,
) -> Result<serde_json::Value, AssetError> {
    let resource = job.resource.clone();
    let mut value = serde_json::to_value(job).map_err(|_| AssetError::new("worker_protocol"))?;
    if let Some(r) = resource {
        value["resource"] = transport_resource(window, r)?;
    }
    Ok(value)
}
pub fn worker_path(app: &tauri::AppHandle) -> Option<std::path::PathBuf> {
    #[cfg(debug_assertions)]
    if let Some(value) = std::env::var_os("DRAIVIO_IMAGE_WORKER") {
        let path = std::path::PathBuf::from(value);
        return path
            .is_absolute()
            .then(|| path.canonicalize().ok())
            .flatten()
            .filter(|p| p.is_file());
    }
    let name = if cfg!(windows) {
        "draivio-image-worker.exe"
    } else {
        "draivio-image-worker"
    };
    let root = app.path().resource_dir().ok()?.join("image-worker");
    #[cfg(target_os = "macos")]
    {
        let architecture = if cfg!(target_arch = "aarch64") {
            "macos-arm64"
        } else {
            "macos-x86_64"
        };
        let packaged = root.join(architecture).join(name);
        if packaged.is_file() {
            return Some(packaged);
        }
    }
    let worker = root.join(name);
    worker.is_file().then_some(worker)
}
#[tauri::command]
pub async fn image_asset_pick(
    window: tauri::WebviewWindow,
    state: tauri::State<'_, ImageAssets>,
) -> Result<Option<serde_json::Value>, AssetError> {
    let service = state.inner().clone();
    let generation = service.generation();
    let picked = tauri::async_runtime::spawn_blocking(move || {
        let Some(path) = rfd::FileDialog::new()
            .set_title("选择图片")
            .add_filter("Images", &["jpg", "jpeg", "png", "webp", "tif", "tiff"])
            .pick_file()
        else {
            return Ok(None);
        };
        if path
            .extension()
            .is_some_and(|ext| ext.eq_ignore_ascii_case("webp"))
        {
            return read_picked_webp(&path).map(|webp| Some(PickedImage::Webp(webp)));
        }
        service
            .import_for_generation(path, generation)
            .map(|asset| Some(PickedImage::Native(asset)))
    })
    .await
    .map_err(|_| AssetError::new("worker_crashed"))??;
    picked
        .map(|item| match item {
            PickedImage::Webp(webp) => Ok(webp),
            PickedImage::Native(asset) => asset_transport(&window, asset),
        })
        .transpose()
}
#[tauri::command]
pub async fn image_asset_snapshot(
    window: tauri::WebviewWindow,
    state: tauri::State<'_, ImageAssets>,
    asset_id: String,
    revision: u64,
    lease: String,
) -> Result<serde_json::Value, AssetError> {
    let a = state.asset(&asset_id, revision, &lease)?;
    asset_transport(&window, a)
}
#[tauri::command]
pub fn image_asset_start(
    window: tauri::WebviewWindow,
    state: tauri::State<'_, ImageAssets>,
    asset_id: String,
    revision: u64,
    lease: String,
    operation: String,
    max_edge: u32,
    timeout_ms: u64,
) -> Result<serde_json::Value, AssetError> {
    job_transport(
        &window,
        state.start(
            &asset_id, revision, &lease, &operation, max_edge, timeout_ms,
        )?,
    )
}
#[tauri::command]
pub fn image_asset_job(
    window: tauri::WebviewWindow,
    state: tauri::State<'_, ImageAssets>,
    asset_id: String,
    revision: u64,
    lease: String,
    job_id: String,
) -> Result<serde_json::Value, AssetError> {
    // Terminal source_changed errors remain observable after revision invalidation.
    let job = state.job(&job_id)?;
    if job.asset_id != asset_id || job.revision != revision {
        return Err(AssetError::new("revision_stale"));
    }
    if job.phase == "ready" || job.phase == "running" || job.phase == "queued" {
        state.asset(&asset_id, revision, &lease)?;
    } else {
        state.authorize_job(&asset_id, &lease)?;
    }
    job_transport(&window, job)
}
#[tauri::command]
pub fn image_asset_cancel(
    state: tauri::State<'_, ImageAssets>,
    asset_id: String,
    revision: u64,
    lease: String,
    job_id: String,
) -> Result<(), AssetError> {
    state.authorize_job(&asset_id, &lease)?;
    let job = state.job(&job_id)?;
    if job.asset_id != asset_id || job.revision != revision {
        return Err(AssetError::new("revision_stale"));
    }
    state.cancel(&job_id)
}
#[tauri::command]
pub fn image_asset_dispose(
    state: tauri::State<'_, ImageAssets>,
    asset_id: String,
    lease: String,
) -> Result<(), AssetError> {
    state.dispose(&asset_id, &lease)
}
#[tauri::command]
pub async fn image_asset_read_original_chunk(
    state: tauri::State<'_, ImageAssets>,
    resource_url: String,
    offset: u64,
    length: u64,
) -> Result<tauri::ipc::Response, AssetError> {
    let service = state.inner().clone();
    tauri::async_runtime::spawn_blocking(move || {
        image_protocol::read_original_chunk(&service, &resource_url, offset, length)
            .map(tauri::ipc::Response::new)
    })
    .await
    .map_err(|_| AssetError::new("resource_unavailable"))?
}

pub fn protocol<R: tauri::Runtime>(
    context: tauri::UriSchemeContext<'_, R>,
    request: tauri::http::Request<Vec<u8>>,
    responder: tauri::UriSchemeResponder,
) {
    let service = context.app_handle().state::<ImageAssets>().inner().clone();
    tauri::async_runtime::spawn_blocking(move || {
        let origin = request
            .headers()
            .get("Origin")
            .and_then(|v| v.to_str().ok());
        let allowed = origin.is_none_or(|s| {
            [
                "tauri://localhost",
                "http://tauri.localhost",
                "https://tauri.localhost",
                "http://localhost:5173",
            ]
            .contains(&s)
        });
        let result = if !allowed {
            Err(AssetError::new("origin_denied"))
        } else if request.method() != tauri::http::Method::GET || !request.body().is_empty() {
            Err(AssetError::new("invalid_method"))
        } else {
            image_protocol::read_resource(
                &service,
                &request.uri().to_string(),
                request.headers().get("Range").and_then(|v| v.to_str().ok()),
            )
        };
        let mut response = tauri::http::Response::builder()
            .header("X-Content-Type-Options", "nosniff")
            .header("Cache-Control", "private, no-store")
            .header("Vary", "Origin")
            .header(
                "Access-Control-Expose-Headers",
                "Content-Length, Content-Range, Accept-Ranges",
            );
        if allowed {
            if let Some(origin) = origin {
                response = response.header("Access-Control-Allow-Origin", origin);
            }
        }
        match result {
            Ok(r) => {
                response = response
                    .status(r.status)
                    .header("Content-Type", r.mime)
                    .header("Content-Length", r.bytes.len())
                    .header("Accept-Ranges", "bytes");
                if r.partial {
                    response = response.header(
                        "Content-Range",
                        format!(
                            "bytes {}-{}/{}",
                            r.start,
                            r.start + r.bytes.len() as u64 - 1,
                            r.total
                        ),
                    );
                }
                responder.respond(response.body(r.bytes).unwrap());
            }
            Err(e) => {
                let status = match e.code.as_str() {
                    "origin_denied" => 403,
                    "request_budget" | "invalid_range" => 416,
                    "busy" => 429,
                    "invalid_method" => 405,
                    _ => 404,
                };
                responder.respond(
                    response
                        .status(status)
                        .header("Content-Type", "application/json")
                        .body(serde_json::to_vec(&e).unwrap())
                        .unwrap(),
                );
            }
        }
    });
}

#[tauri::command]
pub async fn image_resource_reopen(
    window: tauri::WebviewWindow,
    state: tauri::State<'_, ImageAssets>,
    reference: crate::image_resource_store::RasterReference,
) -> Result<serde_json::Value, AssetError> {
    let service = state.inner().clone();
    let generation = service.generation();
    let asset = tauri::async_runtime::spawn_blocking(move || {
        service.reopen_for_generation(&reference, generation)
    })
    .await
    .map_err(|_| AssetError::new("worker_crashed"))??;
    asset_transport(&window, asset)
}
#[tauri::command]
pub async fn image_resource_replace_root(
    state: tauri::State<'_, ImageAssets>,
    owner: crate::image_resource_store::ResourceRoot,
    references: Vec<crate::image_resource_store::RasterReference>,
) -> Result<(), AssetError> {
    let service = state.inner().clone();
    tauri::async_runtime::spawn_blocking(move || service.replace_root(&owner, &references))
        .await
        .map_err(|_| AssetError::new("worker_crashed"))?
}

#[derive(serde::Deserialize)]
pub struct RootReplacement {
    owner: crate::image_resource_store::ResourceRoot,
    references: Vec<crate::image_resource_store::RasterReference>,
}
#[tauri::command]
pub async fn image_resource_replace_roots(
    state: tauri::State<'_, ImageAssets>,
    roots: Vec<RootReplacement>,
) -> Result<(), AssetError> {
    let service = state.inner().clone();
    tauri::async_runtime::spawn_blocking(move || {
        service.replace_roots(
            &roots
                .into_iter()
                .map(|r| (r.owner, r.references))
                .collect::<Vec<_>>(),
        )
    })
    .await
    .map_err(|_| AssetError::new("worker_crashed"))?
}

#[tauri::command]
pub async fn image_resource_claim_import(
    state: tauri::State<'_, ImageAssets>,
    owner: crate::image_resource_store::ResourceRoot,
    reference: crate::image_resource_store::RasterReference,
) -> Result<(), AssetError> {
    let service = state.inner().clone();
    tauri::async_runtime::spawn_blocking(move || service.claim_import(&owner, &reference))
        .await
        .map_err(|_| AssetError::new("worker_crashed"))?
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn webp_picker_preserves_original_bytes_and_filename() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("透明.WEBP");
        let encoded = "UklGRhoAAABXRUJQVlA4TA4AAAAvAAAAAAcQEf0PRET/Aw==";
        std::fs::write(&path, STANDARD.decode(encoded).unwrap()).unwrap();
        let picked = read_picked_webp(&path).unwrap();
        assert_eq!(picked["kind"], "webp");
        assert_eq!(picked["name"], "透明.WEBP");
        assert_eq!(picked["base64"], encoded);
    }

    #[test]
    fn webp_picker_rejects_invalid_headers_and_oversized_files() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("invalid.webp");
        std::fs::write(&path, b"not a WebP").unwrap();
        assert_eq!(read_picked_webp(&path).unwrap_err().code, "decode_invalid");
        let file = std::fs::OpenOptions::new().write(true).open(&path).unwrap();
        file.set_len(16 * 1024 * 1024 + 1).unwrap();
        assert_eq!(read_picked_webp(&path).unwrap_err().code, "input_budget");
    }
}
