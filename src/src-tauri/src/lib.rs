use std::fs;
use std::path::Path;
use serde::{Deserialize, Serialize};

mod adb;

fn is_ja_locale(locale: &str) -> bool {
    locale.starts_with("ja")
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct NativeDirEntry {
    pub name: String,
    pub is_dir: bool,
    pub is_file: bool,
    pub size: u64,
    pub modified_ms: u64,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct PathExistsResult {
    pub exists: bool,
    pub is_dir: bool,
}

#[tauri::command]
async fn pick_project_directory(default_path: Option<String>, locale: String) -> Result<Option<String>, String> {
    let title = if is_ja_locale(&locale) {
        "文字盤プロジェクトのフォルダーを選択"
    } else {
        "选择表盘项目目录"
    };
    let mut dialog = rfd::AsyncFileDialog::new().set_title(title);
    if let Some(ref path) = default_path {
        dialog = dialog.set_directory(path);
    }
    let folder = dialog.pick_folder().await;
    Ok(folder.map(|f| f.path().to_string_lossy().to_string()))
}

#[tauri::command]
fn native_fs_read_dir(path: String, locale: String) -> Result<Vec<NativeDirEntry>, String> {
    let dir = Path::new(&path);
    if !dir.is_dir() {
        return Err(if is_ja_locale(&locale) {
            format!("'{}' はディレクトリではないか、存在しません", path)
        } else {
            format!("'{}' 不是目录或不存在", path)
        });
    }
    let read = fs::read_dir(dir).map_err(|e| {
        if is_ja_locale(&locale) {
            format!("ディレクトリの読み込みに失敗しました '{}': {}", path, e)
        } else {
            format!("读取目录失败 '{}': {}", path, e)
        }
    })?;
    let mut entries = Vec::new();
    for entry in read.flatten() {
        let name = entry.file_name().to_string_lossy().to_string();
        let metadata = entry.metadata().ok();
        let is_dir = metadata.as_ref().map(|m| m.is_dir()).unwrap_or(false);
        let is_file = metadata.as_ref().map(|m| m.is_file()).unwrap_or(false);
        let size = metadata.as_ref().map(|m| m.len()).unwrap_or(0);
        let modified_ms = metadata
            .and_then(|m| m.modified().ok())
            .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
            .map(|d| d.as_millis() as u64)
            .unwrap_or(0);

        entries.push(NativeDirEntry {
            name,
            is_dir,
            is_file,
            size,
            modified_ms,
        });
    }
    Ok(entries)
}

#[tauri::command]
fn native_fs_read_file(path: String, locale: String) -> Result<Vec<u8>, String> {
    fs::read(&path).map_err(|e| {
        if is_ja_locale(&locale) {
            format!("ファイルの読み込みに失敗しました '{}': {}", path, e)
        } else {
            format!("读取文件失败 '{}': {}", path, e)
        }
    })
}

#[tauri::command]
fn native_fs_write_file(path: String, content: Vec<u8>, locale: String) -> Result<(), String> {
    let file_path = Path::new(&path);
    if let Some(parent) = file_path.parent() {
        fs::create_dir_all(parent).map_err(|e| {
            if is_ja_locale(&locale) {
                format!("ディレクトリの作成に失敗しました '{}': {}", parent.display(), e)
            } else {
                format!("创建目录失败 '{}': {}", parent.display(), e)
            }
        })?;
    }
    fs::write(file_path, content).map_err(|e| {
        if is_ja_locale(&locale) {
            format!("ファイルの書き込みに失敗しました '{}': {}", path, e)
        } else {
            format!("写入文件失败 '{}': {}", path, e)
        }
    })
}

#[tauri::command]
fn native_fs_create_dir(path: String, locale: String) -> Result<(), String> {
    fs::create_dir_all(&path).map_err(|e| {
        if is_ja_locale(&locale) {
            format!("ディレクトリの作成に失敗しました '{}': {}", path, e)
        } else {
            format!("创建目录失败 '{}': {}", path, e)
        }
    })
}

#[tauri::command]
fn native_fs_remove_entry(path: String, recursive: bool, locale: String) -> Result<(), String> {
    let p = Path::new(&path);
    if !p.exists() {
        return Ok(());
    }
    let message = |e: std::io::Error| {
        if is_ja_locale(&locale) {
            format!("削除に失敗しました '{}': {}", path, e)
        } else {
            format!("删除失败 '{}': {}", path, e)
        }
    };
    if p.is_dir() {
        if recursive {
            fs::remove_dir_all(p).map_err(message)
        } else {
            fs::remove_dir(p).map_err(message)
        }
    } else {
        fs::remove_file(p).map_err(message)
    }
}

#[tauri::command]
fn native_fs_rename_entry(old_path: String, new_path: String, locale: String) -> Result<(), String> {
    let src = Path::new(&old_path);
    let dst = Path::new(&new_path);
    if let Some(parent) = dst.parent() {
        fs::create_dir_all(parent).map_err(|e| {
            if is_ja_locale(&locale) {
                format!("ディレクトリの作成に失敗しました '{}': {}", parent.display(), e)
            } else {
                format!("创建目录失败 '{}': {}", parent.display(), e)
            }
        })?;
    }
    fs::rename(src, dst).map_err(|e| {
        if is_ja_locale(&locale) {
            format!("名前の変更に失敗しました '{}': {}", old_path, e)
        } else {
            format!("重命名失败 '{}': {}", old_path, e)
        }
    })
}

#[tauri::command]
fn native_fs_check_exists(path: String) -> Result<PathExistsResult, String> {
    let p = Path::new(&path);
    Ok(PathExistsResult {
        exists: p.exists(),
        is_dir: p.is_dir(),
    })
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            if cfg!(debug_assertions) {
                app.handle().plugin(
                    tauri_plugin_log::Builder::default()
                        .level(log::LevelFilter::Info)
                        .build(),
                )?;
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            pick_project_directory,
            native_fs_read_dir,
            native_fs_read_file,
            native_fs_write_file,
            native_fs_create_dir,
            native_fs_remove_entry,
            native_fs_rename_entry,
            native_fs_check_exists,
            adb::adb_check_environment,
            adb::adb_list_devices,
            adb::adb_deploy_watchface,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
