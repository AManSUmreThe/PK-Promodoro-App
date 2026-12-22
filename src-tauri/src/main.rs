#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use serde::{Deserialize, Serialize};
use std::net::TcpListener;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use tauri::{Emitter, Manager, State};
use tauri::menu::{Menu, MenuItem};
use tauri::tray::{TrayIcon, TrayIconBuilder};


/// Cross-process single-instance lock.
///
/// Binds to a reserved localhost port before creating the Tauri app.
/// If the bind fails, another instance is already running — exit immediately.
const SINGLE_INSTANCE_PORT: u16 = 47123;

fn acquire_single_instance_lock() -> bool {
    TcpListener::bind(format!("127.0.0.1:{SINGLE_INSTANCE_PORT}")).is_ok()
}

#[derive(Debug, Serialize, Deserialize)]
struct StorageReadRequest {
    key: String,
}

#[derive(Debug, Serialize, Deserialize)]
struct StorageWriteRequest {
    key: String,
    value: String,
}

#[derive(Debug, Serialize, Deserialize)]
struct NotifyRequest {
    title: String,
    body: String,
}

#[derive(Debug, Serialize, Deserialize)]
struct SetTrayTitleRequest {
    title: String,
}

struct TrayState {
    tray: Mutex<Option<TrayIcon>>,
}

/// Shared runtime state for window/tray behavior (M-002 / close-to-tray).
struct AppState {
    close_to_tray: AtomicBool,
    tray_available: AtomicBool,
}

#[tauri::command]
fn ping() -> String {
    "Pong from Rust".into()
}

#[tauri::command]
fn storage_read(app: tauri::AppHandle, request: StorageReadRequest) -> Option<String> {
    let app_dir = app.path().app_data_dir().ok()?;
    let file_path = app_dir.join(format!("{}.json", request.key));
    std::fs::read_to_string(file_path).ok()
}

#[tauri::command]
fn storage_write(app: tauri::AppHandle, request: StorageWriteRequest) -> Result<(), String> {
    let app_dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    std::fs::create_dir_all(&app_dir).map_err(|e| e.to_string())?;
    let file_path = app_dir.join(format!("{}.json", request.key));
    std::fs::write(file_path, request.value).map_err(|e| e.to_string())
}

#[tauri::command]
fn notify(request: NotifyRequest) -> Result<(), String> {
    notify_rust::Notification::new()
        .summary(&request.title)
        .body(&request.body)
        .show()
        .map(|_| ())
        .map_err(|e| e.to_string())
}

#[tauri::command]
fn set_tray_title(state: State<'_, TrayState>, request: SetTrayTitleRequest) -> Result<(), String> {
    if let Some(tray) = state.tray.lock().map_err(|e| e.to_string())?.as_ref() {
        tray.set_title(Some(&request.title)).map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
fn set_close_to_tray(state: State<'_, AppState>, enabled: bool) {
    state.close_to_tray.store(enabled, Ordering::Relaxed);
}

#[tauri::command]
fn quit_app(app: tauri::AppHandle) {
    app.exit(0);
}

#[tauri::command]
fn set_widget_mode(window: tauri::WebviewWindow, enabled: bool) {
    let _ = window.set_decorations(!enabled);
    let _ = window.set_always_on_top(enabled);
    if enabled {
        let _ = window.set_size(tauri::LogicalSize::new(320.0, 120.0));
        let _ = window.set_ignore_cursor_events(false);
    } else {
        let _ = window.set_size(tauri::LogicalSize::new(900.0, 700.0));
    }
}

#[tauri::command]
fn get_widget_mode(window: tauri::WebviewWindow) -> bool {
    window.is_always_on_top().unwrap_or(false)
}

#[tauri::command]
fn set_window_position(window: tauri::WebviewWindow, x: f64, y: f64) {
    let _ = window.set_position(tauri::LogicalPosition::new(x, y));
}



fn main() {
    // Single-instance lock (M-001 / decision D6).
    // If another instance is already holding the port, exit silently.
    if !acquire_single_instance_lock() {
        return;
    }

    tauri::Builder::default()
        .manage(TrayState { tray: Mutex::new(None) })
        .manage(AppState {
            close_to_tray: AtomicBool::new(false),
            tray_available: AtomicBool::new(false),
        })
        .invoke_handler(tauri::generate_handler![
            ping,
            storage_read,
            storage_write,
            notify,
            set_tray_title,
            set_close_to_tray,
            quit_app,
            set_widget_mode,
            get_widget_mode,
            set_window_position
        ])
        .setup(|app| {
            // Build the system tray menu (FR-9)
            let toggle = MenuItem::with_id(app, "toggle", "Start / Pause", true, None::<&str>)?;
            let skip = MenuItem::with_id(app, "skip", "Skip", true, None::<&str>)?;
            let show = MenuItem::with_id(app, "show", "Show Window", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;

            let menu = Menu::with_items(app, &[&toggle, &skip, &show, &quit])?;

            let tray = TrayIconBuilder::new()
                .menu(&menu)
                .title("Pomodoro Desktop")
                .tooltip("Pomodoro Desktop")
                // Tray menu item clicks (Start/Pause, Skip, Show, Quit)
                .on_menu_event(|app, event| {
                    let payload = match event.id.as_ref() {
                        "toggle" => "toggle",
                        "skip" => "skip",
                        "show" => "show",
                        "quit" => "quit",
                        _ => return,
                    };
                    // Emit an event the frontend listens for (FR-9 tray controls)
                    let _ = app.emit("tray-action", payload);
                })
                .build(app)?;

            // Store the tray handle so the frontend can update the title
            app.state::<TrayState>()
                .tray
                .lock()
                .map_err(|e| e.to_string())?
                .replace(tray);

            // Mark tray as available so close-to-tray can work
            app.state::<AppState>()
                .tray_available
                .store(true, Ordering::Relaxed);

            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                let s = window.state::<AppState>();
                let close_to_tray = s.close_to_tray.load(Ordering::Relaxed);
                let tray_available = s.tray_available.load(Ordering::Relaxed);
                if close_to_tray && tray_available {
                    api.prevent_close();
                    let _ = window.hide();
                }
                // Otherwise: allow close (quit). On desktops without a tray,
                // tray_available stays false so closing quits (decision D5).
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}