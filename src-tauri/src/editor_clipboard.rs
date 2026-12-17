use arboard::{Clipboard, Error, ImageData};
use base64::{Engine, engine::general_purpose::STANDARD};
use image::{ExtendedColorType, ImageEncoder, ImageFormat, ImageReader, Limits};
use serde::Serialize;
use std::{io::Cursor, sync::Mutex};

const IMAGE_PREFIX: &str = "data:image/png;base64,";
const MAX_IMAGE_PIXELS: usize = 16 * 1024 * 1024;
const MAX_PASTE_BYTES: usize = 16 * 1024 * 1024;

// Keep the clipboard owner alive on Linux, where dropping it can lose copied data.
static CLIPBOARD: Mutex<Option<Clipboard>> = Mutex::new(None);

fn with_clipboard<T>(
    action: impl FnOnce(&mut Clipboard) -> Result<T, String>,
) -> Result<T, String> {
    let mut clipboard = CLIPBOARD.lock().map_err(|_| "无法访问系统剪贴板")?;
    if clipboard.is_none() {
        *clipboard = Some(Clipboard::new().map_err(|_| "无法打开系统剪贴板，请重试")?);
    }
    action(clipboard.as_mut().unwrap())
}

#[derive(Serialize)]
pub struct ClipboardContent {
    image: Option<String>,
    text: Option<String>,
}

#[tauri::command]
pub async fn read_editor_clipboard() -> Result<ClipboardContent, String> {
    tauri::async_runtime::spawn_blocking(|| {
        let (image, text) = with_clipboard(|clipboard| match clipboard.get_image() {
            Ok(image) => Ok((Some(image), None)),
            Err(Error::ContentNotAvailable | Error::ConversionFailure) => {
                match clipboard.get_text() {
                    Ok(text) => Ok((None, Some(text))),
                    Err(Error::ContentNotAvailable) => Ok((None, None)),
                    Err(_) => Err("无法读取系统剪贴板，请重试".into()),
                }
            }
            Err(_) => Err("无法读取系统剪贴板，请重试".into()),
        })?;
        let Some(image) = image else {
            return Ok(ClipboardContent { image: None, text });
        };
        if image.width > 16384
            || image.height > 16384
            || image.width.saturating_mul(image.height) > MAX_IMAGE_PIXELS
        {
            return Err("剪贴板图片超出当前图层的像素预算".into());
        }
        let mut png = Vec::new();
        image::codecs::png::PngEncoder::new(&mut png)
            .write_image(
                &image.bytes,
                image.width as u32,
                image.height as u32,
                ExtendedColorType::Rgba8,
            )
            .map_err(|_| "无法转换剪贴板图片")?;
        if png.len() > MAX_PASTE_BYTES {
            return Err("剪贴板图片超过 16 MiB，请缩小后重试".into());
        }
        Ok(ClipboardContent {
            image: Some(format!("{IMAGE_PREFIX}{}", STANDARD.encode(png))),
            text: None,
        })
    })
    .await
    .map_err(|_| "无法读取系统剪贴板")?
}

#[tauri::command]
pub async fn write_editor_clipboard_png(source: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        let data = source
            .strip_prefix(IMAGE_PREFIX)
            .ok_or("剪贴板图片格式错误")?;
        if data.len() > 90 * 1024 * 1024 {
            return Err("选区图片过大，请缩小选区后重试".into());
        }
        let bytes = STANDARD.decode(data).map_err(|_| "剪贴板图片数据损坏")?;
        let mut reader = ImageReader::with_format(Cursor::new(bytes), ImageFormat::Png);
        let mut limits = Limits::default();
        limits.max_image_width = Some(16384);
        limits.max_image_height = Some(16384);
        limits.max_alloc = Some(128 * 1024 * 1024);
        reader.limits(limits);
        let image = reader
            .decode()
            .map_err(|_| "无法解码选区图片")?
            .into_rgba8();
        with_clipboard(|clipboard| {
            clipboard
                .set_image(ImageData {
                    width: image.width() as usize,
                    height: image.height() as usize,
                    bytes: image.into_raw().into(),
                })
                .map_err(|_| "无法写入系统剪贴板，请重试".into())
        })
    })
    .await
    .map_err(|_| "无法写入系统剪贴板")?
}
