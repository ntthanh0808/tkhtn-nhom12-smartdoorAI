use std::process::{Command, Child, Stdio};
use std::sync::Mutex;
use tauri::State;

// State để quản lý Python backend process
struct BackendProcess(Mutex<Option<Child>>);

#[tauri::command]
fn start_backend(state: State<BackendProcess>) -> Result<String, String> {
    let mut process = state.0.lock().unwrap();
    
    if process.is_some() {
        return Ok("Backend đã chạy rồi".to_string());
    }
    
    // Khởi động Python backend
    let child = Command::new("python")
        .arg("../app.py")
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|e| format!("Không thể khởi động backend: {}", e))?;
    
    *process = Some(child);
    Ok("Backend đã khởi động".to_string())
}

#[tauri::command]
fn stop_backend(state: State<BackendProcess>) -> Result<String, String> {
    let mut process = state.0.lock().unwrap();
    
    if let Some(mut child) = process.take() {
        child.kill().map_err(|e| format!("Không thể dừng backend: {}", e))?;
        Ok("Backend đã dừng".to_string())
    } else {
        Ok("Backend chưa chạy".to_string())
    }
}

#[tauri::command]
fn get_backend_url() -> String {
    "http://localhost:8000".to_string()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .manage(BackendProcess(Mutex::new(None)))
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
        start_backend,
        stop_backend,
        get_backend_url
    ])
    .run(tauri::generate_context!())
    .expect("error while running tauri application");
}
