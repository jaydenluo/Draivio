use base64::{Engine, engine::general_purpose::STANDARD};
use serde_json::Value;
use std::{
    fs,
    path::Path,
    process::{Command, Stdio},
    sync::{Arc, Mutex},
    thread,
    time::{Duration, Instant},
};
use tauri::Manager;

const SCRIPT: &str = include_str!("../../scripts/semantic/gateway.py");
const MAX_INPUT: usize = 16 * 1024 * 1024;
const MAX_RESULT: u64 = 32 * 1024 * 1024;

#[derive(Default)]
pub struct SegmentationWorker(Arc<Mutex<()>>);

fn execute(
    python: &Path,
    model_path: &Path,
    model: &str,
    image: &str,
    prompt: Option<Vec<f64>>,
) -> Result<Value, String> {
    let encoded = image
        .strip_prefix("data:image/png;base64,")
        .ok_or("分割输入必须为 PNG")?;
    if encoded.is_empty() || encoded.len() > MAX_INPUT.div_ceil(3) * 4 {
        return Err("分割输入超出 16 MiB 限制".into());
    }
    let bytes = STANDARD.decode(encoded).map_err(|_| "分割输入编码无效")?;
    if bytes.len() > MAX_INPUT || !bytes.starts_with(b"\x89PNG\r\n\x1a\n") {
        return Err("分割输入不是有效的 PNG 或超出 16 MiB 限制".into());
    }
    if !model_path.is_file() {
        return Err(format!("{model} 未安装，请在扣图工具的模型管理中安装"));
    }
    let temp = tempfile::tempdir().map_err(|_| "无法创建分割临时目录")?;
    let input = temp.path().join("source.png");
    let output = temp.path().join("result.json");
    fs::write(&input, bytes).map_err(|_| "无法写入分割输入")?;

    let mut command = Command::new(python);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        command.creation_flags(0x08000000);
    }
    command.args(["-I", "-c", SCRIPT, "--worker-model", model, "--model"]);
    command.arg(model_path);
    if let Some(prompt) = prompt {
        if model != "sam2"
            || !matches!(prompt.len(), 2 | 4)
            || prompt.iter().any(|value| !(0.0..=1.0).contains(value))
        {
            return Err("对象选择坐标无效".into());
        }
        command
            .arg("--prompt")
            .arg(serde_json::to_string(&prompt).map_err(|e| e.to_string())?);
    } else if model == "sam2" {
        return Err("请通过点击或框选指定对象".into());
    }
    let mut child = command
        .arg("--input")
        .arg(input)
        .arg("--output")
        .arg(&output)
        .current_dir(temp.path())
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .map_err(|_| "无法启动 Python，请安装桌面分割运行环境")?;
    let deadline = Instant::now() + Duration::from_secs(120);
    let status = loop {
        match child.try_wait() {
            Ok(Some(status)) => break status,
            Ok(None) if Instant::now() < deadline => thread::sleep(Duration::from_millis(25)),
            other => {
                let _ = child.kill();
                let _ = child.wait();
                return Err(if other.is_ok() {
                    "本机分割超时"
                } else {
                    "无法等待分割进程"
                }
                .into());
            }
        }
    };
    match status.code() {
        Some(0) => {}
        Some(3) => return Err(format!("{model} 权重校验失败，请重新安装模型")),
        Some(4) if model == "birefnet-matting" => {
            return Err(
                "BiRefNet Matting 需要 ONNX Runtime 1.25 或更新版本、NumPy 和 Pillow".into(),
            );
        }
        Some(4) => {
            return Err("Python 缺少 ONNX Runtime、NumPy 或 Pillow，请安装桌面分割运行环境".into());
        }
        Some(5) => return Err("图像无有效主体或超出分割尺寸限制".into()),
        _ => return Err("本机模型推理失败".into()),
    }
    if fs::metadata(&output)
        .map_err(|_| "分割进程未返回结果")?
        .len()
        > MAX_RESULT
    {
        return Err("分割输出超出大小限制".into());
    }
    serde_json::from_reader(fs::File::open(output).map_err(|_| "无法读取分割结果")?)
        .map_err(|_| "分割结果格式无效".into())
}

#[tauri::command]
pub async fn image_segment(
    app: tauri::AppHandle,
    worker: tauri::State<'_, SegmentationWorker>,
    image: String,
    model: String,
    prompt: Option<Vec<f64>>,
) -> Result<Value, String> {
    if !matches!(
        model.as_str(),
        "u2net"
            | "u2netp"
            | "rmbg-2.0"
            | "birefnet-lite"
            | "birefnet-matting"
            | "isnet-anime"
            | "sam2"
    ) {
        return Err("不支持的本机分割模型".into());
    }
    let model_path = crate::models::model_dir(&app, &model)?.join("model.bin");
    if !model_path.is_file()
        || (model == "sam2" && !model_path.with_file_name("decoder.onnx").is_file())
    {
        return Err(format!("{model} 未安装，请在扣图工具的模型管理中安装"));
    }
    let data_dir = app
        .path()
        .app_data_dir()
        .map_err(|_| "无法读取应用数据目录")?;
    let worker = worker.0.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let _running = worker
            .try_lock()
            .map_err(|_| "本机分割正在处理，请稍后重试")?;
        let python = crate::model_runtime::ensure(
            &data_dir,
            crate::model_runtime::Runtime::for_model(&model),
        )?;
        execute(&python, &model_path, &model, &image, prompt)
    })
    .await
    .map_err(|_| "本机分割工作线程失败".to_string())?
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    #[ignore = "requires installed Python runtime, ONNX weights and a PNG fixture"]
    fn runs_real_model_in_rust_spawned_worker() {
        let python = std::env::var_os("DRAVIO_TEST_SEG_PYTHON").unwrap();
        let weights = std::env::var_os("DRAVIO_TEST_SEG_WEIGHTS").unwrap();
        let model = std::env::var("DRAVIO_TEST_SEG_MODEL").unwrap_or_else(|_| "u2netp".into());
        let png = fs::read(std::env::var_os("DRAVIO_TEST_SEG_PNG").unwrap()).unwrap();
        let image = format!("data:image/png;base64,{}", STANDARD.encode(png));
        let prompt = std::env::var("DRAVIO_TEST_SEG_PROMPT")
            .ok()
            .map(|value| serde_json::from_str(&value).unwrap());
        let result = execute(
            Path::new(&python),
            Path::new(&weights),
            &model,
            &image,
            prompt,
        )
        .unwrap();
        assert_eq!(result["model"], format!("{model}-onnx"));
        let alpha = result["candidates"][0]["alpha"].as_array().unwrap();
        assert_eq!(
            alpha.len() as u64,
            result["width"].as_u64().unwrap() * result["height"].as_u64().unwrap()
        );
        assert!(alpha.contains(&Value::from(0)) && alpha.contains(&Value::from(255)));
    }
}
