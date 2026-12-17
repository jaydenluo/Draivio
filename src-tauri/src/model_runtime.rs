use sha2::{Digest, Sha256};
use std::{
    fs,
    io::{self, Cursor},
    path::{Path, PathBuf},
    process::{Command, Stdio},
    thread,
    time::{Duration, Instant},
};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) enum Runtime {
    Segmentation,
    Matting,
    Espcn,
    Torch,
}

impl Runtime {
    pub(crate) fn for_model(id: &str) -> Self {
        match id {
            "espcn" => Self::Espcn,
            "realesrgan-x4plus" | "realesrgan-anime" | "real-hat-gan" | "dat-x4" => Self::Torch,
            "birefnet-matting" => Self::Matting,
            _ => Self::Segmentation,
        }
    }

    fn folder(self) -> &'static str {
        match self {
            Self::Segmentation | Self::Matting => "segmentation-v1",
            Self::Espcn => "espcn-v1",
            Self::Torch => "torch-v1",
        }
    }

    fn legacy_folder(self) -> &'static str {
        match self {
            Self::Segmentation | Self::Matting => "segmentation-runtime",
            Self::Espcn | Self::Torch => "restoration-runtime",
        }
    }

    fn probe(self) -> &'static str {
        match self {
            Self::Segmentation => "import onnxruntime, numpy, PIL",
            Self::Matting => {
                "import onnxruntime, numpy, PIL; assert tuple(map(int, onnxruntime.__version__.split('.')[:2])) >= (1, 25)"
            }
            Self::Espcn => "import cv2, numpy; assert hasattr(cv2, 'dnn_superres')",
            Self::Torch => {
                "import cv2, numpy, torch, spandrel; assert tuple(map(int, torch.__version__.split('.')[:2])) >= (2, 6)"
            }
        }
    }
}

const UV_VERSION: &str = "0.10.12";
const PYTHON: &str = "3.12.13";
const SETUP_TIMEOUT: Duration = Duration::from_secs(1200);

fn uv_wheel() -> Option<(&'static str, &'static str, usize)> {
    Some(match (std::env::consts::OS, std::env::consts::ARCH) {
        ("macos", "aarch64") => (
            "ce/db/c41ace81b8ef5d5952433df38e321c0b6e5f88ce210c508b14f84817963f/uv-0.10.12-py3-none-macosx_11_0_arm64.whl",
            "551f799d53e397843b6cde7e3c61de716fb487da512a21a954b7d0cbc06967e0",
            20454594,
        ),
        ("macos", "x86_64") => (
            "5c/90/4fd10d7337a084847403cdbff288395a6a12adbaaac975943df4f46c2d31/uv-0.10.12-py3-none-macosx_10_12_x86_64.whl",
            "e0f0ef58f0ba6fbfaf5f91b67aad6852252c49b8f78015a2a5800cf74c7538d5",
            21852701,
        ),
        ("windows", "x86_64") => (
            "b5/9c/1954092ce17c00a8c299d39f8121e4c8d60f22a69c103f34d8b8dc68444d/uv-0.10.12-py3-none-win_amd64.whl",
            "76ebe11572409dfbe20ec25a823f9bc8781400ece5356aa33ec44903af7ec316",
            24219668,
        ),
        ("linux", "x86_64") => (
            "8d/42/139e68d7d92bb90a33b5e269dbe474acb00b6c9797541032f859c5bf4c4d/uv-0.10.12-py3-none-manylinux_2_17_x86_64.manylinux2014_x86_64.whl",
            "101481a1f48db6becf219914a591a588c0b3bfd05bef90768a5d04972bd6455e",
            23498314,
        ),
        ("linux", "aarch64") => (
            "5d/07/a990708c5ba064b4eb1a289f1e9c484ebf5c1a0ea8cad049c86625f3b467/uv-0.10.12-py3-none-manylinux_2_17_aarch64.manylinux2014_aarch64.musllinux_1_1_aarch64.whl",
            "a5afe619e8a861fe4d49df8e10d2c6963de0dac6b79350c4832bf3366c8496cf",
            22212546,
        ),
        _ => return None,
    })
}

pub(crate) fn no_console(command: &mut Command) -> &mut Command {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        command.creation_flags(0x08000000);
    }
    command
}

fn run(command: &mut Command, timeout: Duration) -> Result<(), String> {
    let mut child = no_console(command)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .map_err(|_| "无法启动运行环境准备程序")?;
    let deadline = Instant::now() + timeout;
    loop {
        match child.try_wait() {
            Ok(Some(status)) if status.success() => return Ok(()),
            Ok(Some(_)) => return Err("运行环境准备失败".into()),
            Ok(None) if Instant::now() < deadline => thread::sleep(Duration::from_millis(100)),
            _ => {
                let _ = child.kill();
                let _ = child.wait();
                return Err("运行环境准备超时或意外中断".into());
            }
        }
    }
}

fn probe(python: &Path, runtime: Runtime) -> bool {
    run(
        Command::new(python).args(["-I", "-c", runtime.probe()]),
        Duration::from_secs(180),
    )
    .is_ok()
}

fn venv_python(path: &Path) -> PathBuf {
    path.join(if cfg!(windows) {
        "Scripts/python.exe"
    } else {
        "bin/python"
    })
}

fn install_uv(root: &Path) -> Result<PathBuf, String> {
    let binary = if cfg!(windows) { "uv.exe" } else { "uv" };
    let target = root.join(format!("uv-{UV_VERSION}"));
    fs::create_dir_all(&target).map_err(|_| "无法创建模型运行环境目录")?;
    let executable = target.join(binary);
    if executable.is_file() {
        return Ok(executable);
    }

    let (file, checksum, length) = uv_wheel().ok_or("当前系统没有可自动安装的模型运行环境")?;
    let data = tauri::async_runtime::block_on(async {
        let client = reqwest::Client::builder()
            .connect_timeout(Duration::from_secs(15))
            .timeout(Duration::from_secs(180))
            .build()
            .map_err(|_| "无法创建环境下载连接")?;
        let mut response = client
            .get(format!("https://files.pythonhosted.org/packages/{file}"))
            .send()
            .await
            .and_then(reqwest::Response::error_for_status)
            .map_err(|_| "无法下载模型环境组件，请检查网络后重试")?;
        let mut data = Vec::with_capacity(length);
        while let Some(chunk) = response
            .chunk()
            .await
            .map_err(|_| "模型环境组件下载中断，请重试")?
        {
            if data.len() + chunk.len() > length {
                return Err("模型环境组件大小异常");
            }
            data.extend_from_slice(&chunk);
        }
        Ok::<_, &str>(data)
    })?;
    if data.len() != length || format!("{:x}", Sha256::digest(&data)) != checksum {
        return Err("模型环境组件校验失败，请重试".into());
    }

    let mut archive =
        zip::ZipArchive::new(Cursor::new(data)).map_err(|_| "无法读取模型环境组件")?;
    let name = format!("uv-{UV_VERSION}.data/scripts/{binary}");
    let mut entry = archive.by_name(&name).map_err(|_| "找不到模型环境组件")?;
    let mut output = tempfile::NamedTempFile::new_in(target).map_err(|_| "无法创建模型环境组件")?;
    io::copy(&mut entry, &mut output).map_err(|_| "无法写入模型环境组件")?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        output
            .as_file()
            .set_permissions(fs::Permissions::from_mode(0o755))
            .map_err(|_| "无法设置模型环境组件权限")?;
    }
    output
        .persist(&executable)
        .map_err(|_| "无法保存模型环境组件")?;
    Ok(executable)
}

fn uv_command(executable: &Path, root: &Path) -> Command {
    let mut command = Command::new(executable);
    for (name, _) in std::env::vars_os() {
        if name.to_string_lossy().starts_with("UV_") {
            command.env_remove(name);
        }
    }
    command
        .args(["--no-config", "--no-progress"])
        .current_dir(root)
        .env("UV_PYTHON_INSTALL_DIR", root.join("python"))
        .env("UV_CACHE_DIR", root.join("cache"));
    command
}

pub(crate) fn ensure(data_dir: &Path, runtime: Runtime) -> Result<PathBuf, String> {
    let root = data_dir.join("model-runtimes");
    fs::create_dir_all(&root).map_err(|_| "无法创建模型运行环境目录")?;
    let lock = fs::OpenOptions::new()
        .create(true)
        .truncate(false)
        .write(true)
        .open(root.join("setup.lock"))
        .map_err(|_| "无法打开模型环境锁")?;
    lock.lock().map_err(|_| "无法锁定模型运行环境")?;

    let environment = root.join(runtime.folder());
    let python = venv_python(&environment);
    let ready = environment.join(".draivio-ready");
    if ready.is_file() && python.is_file() && probe(&python, runtime) {
        return Ok(python);
    }

    let legacy = venv_python(&data_dir.join(runtime.legacy_folder()));
    let system = PathBuf::from(if cfg!(windows) {
        "python.exe"
    } else {
        "python3"
    });
    for candidate in [legacy, system] {
        if probe(&candidate, runtime) {
            return Ok(candidate);
        }
    }

    let intel_mac = cfg!(all(target_os = "macos", target_arch = "x86_64"));
    if intel_mac && matches!(runtime, Runtime::Matting | Runtime::Torch) {
        return Err("此模型所需版本没有适用于 Intel Mac 的官方运行环境。请选择其他模型。".into());
    }

    let uv = install_uv(&root)?;
    let command = || uv_command(&uv, &root);
    run(
        command().args(["python", "install", PYTHON, "--no-bin"]),
        SETUP_TIMEOUT,
    )
    .map_err(|error| format!("无法准备本机 Python，请检查网络后重试。{error}"))?;

    if environment.exists() {
        fs::remove_dir_all(&environment).map_err(|_| "无法清理未完成的模型运行环境")?;
    }
    run(
        command()
            .args(["venv", "--python", PYTHON, "--managed-python"])
            .arg(&environment),
        SETUP_TIMEOUT,
    )?;
    let mut install = command();
    install
        .args(["pip", "install", "--only-binary", ":all:", "--python"])
        .arg(&python);
    match runtime {
        Runtime::Segmentation | Runtime::Matting => {
            let onnx = if intel_mac {
                "onnxruntime==1.23.2"
            } else {
                "onnxruntime>=1.25,<2"
            };
            install.args([onnx, "numpy>=1.24,<3", "Pillow>=10,<13"]);
        }
        Runtime::Espcn | Runtime::Torch => {
            install.args(["opencv-contrib-python-headless==5.0.0.93", "numpy==2.0.2"]);
            if runtime == Runtime::Torch {
                install.args(["torch>=2.8,<3", "spandrel==0.4.2"]);
                if !cfg!(target_os = "macos") {
                    install.args(["--index", "https://download.pytorch.org/whl/cpu"]);
                }
            }
        }
    }
    run(&mut install, SETUP_TIMEOUT)
        .map_err(|error| format!("无法安装模型依赖，请检查网络和可用磁盘空间后重试。{error}"))?;
    if !probe(&python, runtime) {
        return Err("模型运行环境验证失败，请重试".into());
    }
    fs::write(ready, b"ready").map_err(|_| "无法保存模型运行环境状态")?;
    Ok(python)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn groups_models_by_shared_runtime() {
        assert_eq!(Runtime::for_model("sam2"), Runtime::Segmentation);
        assert_eq!(
            Runtime::for_model("birefnet-matting").folder(),
            Runtime::Segmentation.folder()
        );
        assert_eq!(Runtime::for_model("real-hat-gan"), Runtime::Torch);
        assert_eq!(Runtime::for_model("espcn"), Runtime::Espcn);
    }

    #[test]
    #[ignore = "requires network and installs isolated runtimes"]
    fn provisions_and_reuses_runtime() {
        let folder = tempfile::tempdir().unwrap();
        let runtime = Runtime::for_model(
            &std::env::var("DRAIVIO_TEST_RUNTIME_MODEL")
                .unwrap_or_else(|_| "birefnet-matting".into()),
        );
        let python = match ensure(folder.path(), runtime) {
            Ok(python) => python,
            Err(error) => panic!("{error}: {:?}", folder.keep()),
        };
        assert!(python.starts_with(folder.path().join("model-runtimes")));
        assert!(probe(&python, runtime));
        let root = folder.path().join("model-runtimes");
        let uv = root.join(format!("uv-{UV_VERSION}"));
        fs::rename(&uv, root.join("uv-disabled-for-reuse-test")).unwrap();
        assert_eq!(ensure(folder.path(), runtime).unwrap(), python);
        assert!(!uv.exists());
    }
}
