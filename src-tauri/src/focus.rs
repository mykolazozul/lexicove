// Focus mode (src/pages/FocusPage.tsx): a function key that opens it from anywhere, and a
// YouTube panel. The website can't show youtube.com in a frame, so the desktop app lays a
// webview of its own over the panel; the page tells it where the panel is.
//
// The YouTube webview only ever shows YouTube and Google's sign-in pages; everything else opens
// in the user's browser. It gets none of the app's commands: the capabilities only match the
// Lexicove pages (capabilities/*.json).

use std::sync::Mutex;

use tauri::{
    webview::{NewWindowResponse, WebviewBuilder},
    AppHandle, Emitter, LogicalPosition, LogicalSize, Manager, Url, WebviewUrl,
};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, Shortcut};

/// The YouTube panels: the main one (lessons) and one for music.
const PANELS: [&str; 2] = ["youtube", "music"];
static CREATING: std::sync::Mutex<()> = std::sync::Mutex::new(());

const YOUTUBE_HOME: &str = "https://www.youtube.com/";

/// The function key that opens focus mode ("F8"), or "" for none.
pub struct FocusKey(pub Mutex<String>);

pub fn is_focus_key(app: &AppHandle, shortcut: &Shortcut) -> bool {
    let key = app.state::<FocusKey>().0.lock().map(|key| key.clone()).unwrap_or_default();
    !key.is_empty() && key.parse::<Shortcut>().map(|focus| focus == *shortcut).unwrap_or(false)
}

/// The key was pressed: bring the app forward and let the page open or close focus mode.
pub fn on_focus_key(app: &AppHandle) {
    // get_window, not get_webview_window: with YouTube panels the window holds several webviews.
    if let Some(window) = app.get_window("main") {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
    }
    let _ = app.emit_to("main", "lexicove-focus", ());
}

/// Settings → Focus mode: F1–F12, or "" to turn the key off.
#[tauri::command]
pub fn set_focus_key(app: AppHandle, key: String) -> Result<(), String> {
    let key = key.trim().to_uppercase();
    let valid = key.is_empty() || (key.starts_with('F') && matches!(key[1..].parse::<u8>(), Ok(1..=12)));
    if !valid {
        return Err("bad key".into());
    }
    let state = app.state::<FocusKey>();
    let mut current = state.0.lock().map_err(|_| "busy".to_string())?;
    if *current == key {
        return Ok(());
    }
    let shortcuts = app.global_shortcut();
    if !current.is_empty() {
        let _ = shortcuts.unregister(current.as_str());
    }
    if !key.is_empty() {
        if let Err(error) = shortcuts.register(key.as_str()) {
            // Taken by another program: keep the old one working.
            if !current.is_empty() {
                let _ = shortcuts.register(current.as_str());
            }
            return Err(error.to_string());
        }
    }
    *current = key;
    Ok(())
}

/// YouTube and Google's sign-in, nothing else.
fn is_youtube(url: &Url) -> bool {
    if url.scheme() != "https" {
        return url.as_str() == "about:blank";
    }
    let host = url.host_str().unwrap_or_default();
    let under = |domain: &str| host == domain || host.ends_with(&format!(".{domain}"));
    under("youtube.com") || host == "youtu.be" || under("google.com") || under("gstatic.com") || under("youtube-nocookie.com")
}

fn open_outside(app: &AppHandle, url: &Url) {
    use tauri_plugin_opener::OpenerExt;
    if matches!(url.scheme(), "http" | "https") {
        let _ = app.opener().open_url(url.as_str(), None::<&str>);
    }
}


/// One of the YouTube panels by its id ("youtube" or "music"); anything else is refused.
fn panel_id(id: &str) -> Result<&'static str, String> {
    PANELS.iter().copied().find(|panel| *panel == id).ok_or_else(|| "bad panel".to_string())
}

/// Puts a YouTube panel at this place of the main window (in CSS pixels), creating it the
/// first time.
#[tauri::command]
// Async: creating a webview from a synchronous command would block the main thread on Windows.
pub async fn youtube_place(app: AppHandle, id: String, x: f64, y: f64, width: f64, height: f64) -> Result<(), String> {
    let result = place(&app, &id, x, y, width, height);
    #[cfg(debug_assertions)]
    eprintln!("[youtube] place {id} {x:.0},{y:.0} {width:.0}x{height:.0}: {result:?}");
    result
}

fn place(app: &AppHandle, id: &str, x: f64, y: f64, width: f64, height: f64) -> Result<(), String> {
    let id = panel_id(id)?;
    let (width, height) = (width.max(1.0), height.max(1.0));
    let main = app.get_window("main").ok_or("no window")?;
    // One at a time, so two quick calls don't both try to create the same panel.
    let _creating = CREATING.lock().map_err(|_| "busy")?;
    if let Some(view) = app.get_webview(id) {
        view.set_position(LogicalPosition::new(x, y)).map_err(|e| e.to_string())?;
        view.set_size(LogicalSize::new(width, height)).map_err(|e| e.to_string())?;
        view.show().map_err(|e| e.to_string())?;
        return Ok(());
    }
    let nav = app.clone();
    let popup = app.clone();
    let home: Url = YOUTUBE_HOME.parse().map_err(|_| "bad url")?;
    let builder = WebviewBuilder::new(id, WebviewUrl::External(home))
        .on_navigation(move |url| {
            let ok = is_youtube(url);
            if !ok {
                open_outside(&nav, url);
            }
            ok
        })
        .on_new_window(move |url, _features| {
            // A link meant for a new tab: YouTube's own stay in the panel, the rest go out.
            if is_youtube(&url) {
                if let Some(view) = popup.get_webview(id) {
                    let _ = view.navigate(url);
                }
            } else {
                open_outside(&popup, &url);
            }
            NewWindowResponse::Deny
        });
    main.add_child(builder, LogicalPosition::new(x, y), LogicalSize::new(width, height))
        .map_err(|e| e.to_string())?;
    Ok(())
}

/// Hides a panel for now (a menu or the layout editor is over it); it keeps its page and its
/// sound, so music goes on.
#[tauri::command]
pub fn youtube_hide(app: AppHandle, id: String) {
    if let Some(view) = panel_id(&id).ok().and_then(|id| app.get_webview(id)) {
        let _ = view.hide();
    }
}

/// Leaving focus mode or closing the panel: the page goes away and frees its memory.
#[tauri::command]
pub fn youtube_close(app: AppHandle, id: Option<String>) {
    for panel in PANELS {
        if id.as_deref().is_none_or(|id| id == panel) {
            if let Some(view) = app.get_webview(panel) {
                let _ = view.close();
            }
        }
    }
}

/// A pasted YouTube link, or "back" / "home".
#[tauri::command]
pub fn youtube_go(app: AppHandle, id: String, to: String) -> Result<(), String> {
    #[cfg(debug_assertions)]
    eprintln!("[youtube] go {id} {to}");
    let view = app.get_webview(panel_id(&id)?).ok_or("no panel")?;
    match to.as_str() {
        "back" => view.eval("history.back()").map_err(|e| e.to_string()),
        "home" => view.navigate(YOUTUBE_HOME.parse().map_err(|_| "bad url")?).map_err(|e| e.to_string()),
        link => {
            let url: Url = link.trim().parse().map_err(|_| "bad url".to_string())?;
            if !is_youtube(&url) {
                return Err("not youtube".into());
            }
            view.navigate(url).map_err(|e| e.to_string())
        }
    }
}

/// The player buttons of the panels: play or pause, skip, speed, volume, the next or previous
/// track. Only these fixed scripts run in the YouTube page; the value is a plain number.
#[tauri::command]
pub fn youtube_control(app: AppHandle, id: String, action: String, value: Option<f64>) -> Result<(), String> {
    let view = app.get_webview(panel_id(&id)?).ok_or("no panel")?;
    let value = value.unwrap_or(0.0);
    if !value.is_finite() {
        return Err("bad value".into());
    }
    let video = "const v = document.querySelector('video'); if (!v) return;";
    let script = match action.as_str() {
        "toggle" => format!("(() => {{ {video} v.paused ? v.play() : v.pause() }})()"),
        "seek" => format!("(() => {{ {video} v.currentTime = Math.max(0, v.currentTime + {}) }})()", value.clamp(-600.0, 600.0)),
        "speed" => format!("(() => {{ {video} v.playbackRate = {} }})()", value.clamp(0.25, 3.0)),
        "volume" => format!("(() => {{ {video} v.volume = {}; v.muted = false }})()", value.clamp(0.0, 1.0)),
        "mute" => format!("(() => {{ {video} v.muted = !v.muted }})()"),
        "next" => "(() => { const b = document.querySelector('.ytp-next-button'); if (b) b.click() })()".to_string(),
        "previous" => "(() => { const v = document.querySelector('video'); if (v && v.currentTime > 3) { v.currentTime = 0; return } history.back() })()".to_string(),
        _ => return Err("bad action".into()),
    };
    view.eval(&script).map_err(|e| e.to_string())
}

/// The video being watched in the main panel, with the moment in it (…&t=95s), to keep with a word.
#[tauri::command]
pub async fn youtube_moment(app: AppHandle) -> Option<String> {
    let view = app.get_webview(PANELS[0])?;
    // Write the current time into the address, then read the address back.
    let _ = view.eval(
        "(() => { const v = document.querySelector('video'); if (!v) return; \
         const u = new URL(location.href); u.searchParams.set('t', Math.floor(v.currentTime) + 's'); \
         history.replaceState(history.state, '', u.toString()) })()",
    );
    tokio_sleep(200).await;
    let url = view.url().ok()?;
    let watching = url.path() == "/watch" || url.host_str() == Some("youtu.be") || url.path().starts_with("/shorts/");
    watching.then(|| url.to_string())
}

async fn tokio_sleep(ms: u64) {
    tauri::async_runtime::spawn_blocking(move || std::thread::sleep(std::time::Duration::from_millis(ms)))
        .await
        .ok();
}
