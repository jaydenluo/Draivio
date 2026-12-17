use crate::model_runtime::{Runtime, ensure, no_console};
use serde::{Deserialize, Serialize};
use std::{
    fs,
    path::PathBuf,
    process::{Child, Command, Stdio},
    sync::{Arc, Mutex},
    thread,
    time::{Duration, Instant},
};
use tauri::Manager;

const SCRIPT: &str = include_str!("../../scripts/restoration/gateway.py");

#[derive(Clone, Deserialize, Serialize)]
pub struct Connection {
    endpoint: String,
    token: String,
}

struct Worker {
    child: Child,
    connection: Connection,
}

impl Drop for Worker {
    fn drop(&mut self) {
        drop(self.child.stdin.take());
        let _ = self.child.kill();
        let _ = self.child.wait();
    }
}

#[derive(Default)]
pub struct RestorationWorker {
    lightweight: Arc<Mutex<Option<Worker>>>,
    torch: Arc<Mutex<Option<Worker>>>,
}

fn start(
    data_dir: PathBuf,
    state: Arc<Mutex<Option<Worker>>>,
    requires_torch: bool,
) -> Result<Connection, String> {
    let mut current = state.lock().map_err(|_| "无法访问超分进程状态")?;
    if let Some(worker) = current.as_mut() {
        if matches!(worker.child.try_wait(), Ok(None)) {
            return Ok(worker.connection.clone());
        }
    }
    *current = None;

    let temp = tempfile::tempdir().map_err(|_| "无法创建超分临时目录")?;
    let ready = temp.path().join("ready.json");
    let runtime = if requires_torch {
        Runtime::Torch
    } else {
        Runtime::Espcn
    };
    let python = ensure(&data_dir, runtime)?;
    let mut command = Command::new(python);
    no_console(&mut command);
    if requires_torch {
        command.args(["-I", "-c", SCRIPT, "--requires-torch"]);
    } else {
        command.args(["-I", "-c", SCRIPT]);
    }
    let mut child = command
        .arg("--ready-file")
        .arg(&ready)
        .stdin(Stdio::piped())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .map_err(|_| "无法启动超分运行环境")?;
    let deadline = Instant::now() + Duration::from_secs(90);
    while matches!(child.try_wait(), Ok(None)) && Instant::now() < deadline {
        if let Ok(bytes) = fs::read(&ready) {
            if let Ok(connection) = serde_json::from_slice::<Connection>(&bytes) {
                *current = Some(Worker {
                    child,
                    connection: connection.clone(),
                });
                return Ok(connection);
            }
        }
        thread::sleep(Duration::from_millis(80));
    }
    drop(child.stdin.take());
    let _ = child.kill();
    let _ = child.wait();
    let _ = fs::remove_file(&ready);
    Err("无法启动超分运行环境，请重试".into())
}

#[tauri::command]
pub async fn restoration_start(
    app: tauri::AppHandle,
    state: tauri::State<'_, RestorationWorker>,
    requires_torch: Option<bool>,
) -> Result<Connection, String> {
    let data_dir = app
        .path()
        .app_data_dir()
        .map_err(|_| "无法读取应用数据目录")?;
    let requires_torch = requires_torch.unwrap_or(false);
    let worker = Arc::clone(if requires_torch {
        &state.torch
    } else {
        &state.lightweight
    });
    tauri::async_runtime::spawn_blocking(move || start(data_dir, worker, requires_torch))
        .await
        .map_err(|_| "超分启动任务意外中止")?
}
