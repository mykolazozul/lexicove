// The desktop shell around the live website (lexicove.vercel.app). Everything the user sees is the
// site, so a deploy shows up in the app at once; this frame changes rarely and updates itself from
// GitHub Releases (updates.rs). It adds what a browser can't: a tray icon, a small always-on-top
// card window for the word of the moment, a global hotkey that adds the highlighted word, start
// with the system, a remembered window size, and links to other sites opening in the browser.
//
// Start-up: a tiny local page (src-tauri/shell) checks the connection and goes to the site, or
// shows "no connection" with a retry button. See docs/desktop.md.

mod focus;
mod updates;

use std::{
    sync::{
        atomic::{AtomicU64, Ordering},
        Mutex,
    },
    thread,
    time::Duration,
};

use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    webview::NewWindowResponse,
    AppHandle, Emitter, Manager, Url, WebviewUrl, WebviewWindowBuilder, WindowEvent,
};
use tauri_plugin_clipboard_manager::ClipboardExt;
use tauri_plugin_deep_link::DeepLinkExt;
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};
use tauri_plugin_opener::OpenerExt;
use tauri_plugin_window_state::StateFlags;

/// The site the app shows. Debug builds use the Vite dev server instead (`devUrl`).
const APP_URL: &str = "https://lexicove.vercel.app";

/// Which card window is the newest, and which one has shown itself (see show_card).
static CARD_GENERATION: AtomicU64 = AtomicU64::new(0);
static CARD_SHOWN: AtomicU64 = AtomicU64::new(0);

/// A lexicove://open link the app was started with, kept until the page asks (take_open_link).
static OPEN_LINK: Mutex<Option<String>> = Mutex::new(None);

const CARD_WIDTH: f64 = 380.0;
const CARD_HEIGHT: f64 = 300.0;
const CARD_MARGIN: f64 = 24.0;

/// The pages a window may show: the site, the local start-up page, and the dev server in debug.
fn is_ours(url: &Url) -> bool {
    let host = url.host_str().unwrap_or_default();
    match url.scheme() {
        "https" => host == "lexicove.vercel.app",
        // The local start-up page: tauri://localhost on macOS and Linux, http://tauri.localhost on Windows.
        "tauri" => host == "localhost",
        "http" => host == "tauri.localhost" || (cfg!(debug_assertions) && host == "localhost" && url.port() == Some(5173)),
        "about" => url.as_str() == "about:blank",
        _ => false,
    }
}

/// Anything else goes to the user's browser (web pages and mail only, never files or programs).
fn open_outside(app: &AppHandle, url: &Url) {
    if matches!(url.scheme(), "http" | "https" | "mailto") {
        let _ = app.opener().open_url(url.as_str(), None::<&str>);
    }
}

/// A window that only ever shows our pages; links elsewhere and pop-ups open in the browser.
fn guarded<'a>(app: &'a AppHandle, builder: WebviewWindowBuilder<'a, tauri::Wry, AppHandle>) -> WebviewWindowBuilder<'a, tauri::Wry, AppHandle> {
    let nav = app.clone();
    let popup = app.clone();
    builder
        .on_navigation(move |url| {
            let ours = is_ours(url);
            if !ours {
                open_outside(&nav, url);
            }
            ours
        })
        .on_new_window(move |url, _features| {
            open_outside(&popup, &url);
            NewWindowResponse::Deny
        })
}

/// A route of the site, e.g. `/desktop/card`.
fn page(path: &str) -> Result<WebviewUrl, String> {
    if cfg!(debug_assertions) {
        return Ok(WebviewUrl::App(path.trim_start_matches('/').into()));
    }
    let url: Url = format!("{APP_URL}{path}").parse().map_err(|_| "bad path".to_string())?;
    if !is_ours(&url) {
        return Err("bad path".into());
    }
    Ok(WebviewUrl::External(url))
}

/// Opens the small card window at a route of the app (`/desktop/card` or `/desktop/add?...`),
/// in the bottom-right corner, above every other window. An open card is replaced.
#[tauri::command]
fn show_card(app: AppHandle, path: String) -> Result<(), String> {
    // Only the app's own desktop routes, never an outside address.
    if !path.starts_with("/desktop/") || path.contains("..") || path.contains('\\') {
        return Err("bad path".into());
    }
    let url = page(&path)?;
    if let Some(card) = app.get_webview_window("card") {
        let _ = card.close();
    }

    let (x, y) = match app.primary_monitor().ok().flatten() {
        Some(monitor) => {
            let scale = monitor.scale_factor();
            let size = monitor.size();
            (
                size.width as f64 / scale - CARD_WIDTH - CARD_MARGIN,
                size.height as f64 / scale - CARD_HEIGHT - CARD_MARGIN - 48.0,
            )
        }
        None => (CARD_MARGIN, CARD_MARGIN),
    };

    // The card is built hidden and shown only once its page says it has drawn (card_ready). A
    // page that never draws (a WebView that didn't paint, no network) closes itself instead of
    // leaving a black box on top of everything.
    let generation = CARD_GENERATION.fetch_add(1, Ordering::SeqCst) + 1;
    let watcher = app.clone();
    thread::spawn(move || {
        thread::sleep(Duration::from_secs(15));
        if CARD_GENERATION.load(Ordering::SeqCst) == generation && CARD_SHOWN.load(Ordering::SeqCst) != generation {
            hide_card(watcher);
        }
    });

    guarded(&app, WebviewWindowBuilder::new(&app, "card", url))
        .title("Lexicove")
        .inner_size(CARD_WIDTH, CARD_HEIGHT)
        .position(x, y)
        .resizable(false)
        .decorations(false)
        .always_on_top(true)
        .skip_taskbar(true)
        .background_color(tauri::window::Color(0, 0, 0, 255))
        .visible(false)
        .focused(true)
        .on_page_load(|_, payload| {
            #[cfg(debug_assertions)]
            eprintln!("[card] page {:?} {}", payload.event(), payload.url());
            let _ = payload;
        })
        .build()
        .map(|_| ())
        .map_err(|error| error.to_string())
}

/// The card's page has drawn: show it now (see show_card).
#[tauri::command]
fn card_ready(app: AppHandle) {
    #[cfg(debug_assertions)]
    eprintln!("[card] ready");
    if let Some(card) = app.get_webview_window("card") {
        CARD_SHOWN.store(CARD_GENERATION.load(Ordering::SeqCst), Ordering::SeqCst);
        let _ = card.show();
        let _ = card.set_focus();
    }
}

/// Closes the card window (its own close button calls this).
#[tauri::command]
fn hide_card(app: AppHandle) {
    if let Some(card) = app.get_webview_window("card") {
        let _ = card.close();
    }
}

#[tauri::command]
fn update_status(app: AppHandle) -> updates::UpdateStatus {
    updates::status(&app)
}

#[tauri::command]
fn update_check(app: AppHandle) {
    tauri::async_runtime::spawn(updates::check(app));
}

#[tauri::command]
fn update_install(app: AppHandle) -> Result<(), String> {
    updates::install(&app)
}

/// The hotkey's key with Ctrl+Shift (Settings → Desktop app). Only a letter or digit, so the
/// copy that follows can't collide with the user's other modifiers.
struct Hotkey(Mutex<String>);

fn hotkey_text(key: &str) -> String {
    format!("CmdOrCtrl+Shift+{key}")
}

#[tauri::command]
fn set_hotkey(app: AppHandle, key: String) -> Result<(), String> {
    let key = key.trim().to_uppercase();
    if key.len() != 1 || !key.chars().all(|c| c.is_ascii_alphanumeric()) {
        return Err("bad key".into());
    }
    let state = app.state::<Hotkey>();
    let mut current = state.0.lock().unwrap();
    if *current == key {
        return Ok(());
    }
    let shortcuts = app.global_shortcut();
    let _ = shortcuts.unregister(hotkey_text(&current).as_str());
    if let Err(error) = shortcuts.register(hotkey_text(&key).as_str()) {
        // Taken by another program: keep the old one working.
        let _ = shortcuts.register(hotkey_text(&current).as_str());
        return Err(error.to_string());
    }
    *current = key;
    Ok(())
}

/// True while a full-screen game, video or presentation is in front, or nobody is at the
/// computer: no word cards then.
#[tauri::command]
fn user_busy() -> bool {
    #[cfg(windows)]
    {
        use windows_sys::Win32::UI::Shell::{
            SHQueryUserNotificationState, QUNS_BUSY, QUNS_NOT_PRESENT, QUNS_PRESENTATION_MODE, QUNS_QUIET_TIME,
            QUNS_RUNNING_D3D_FULL_SCREEN,
        };
        let mut state = 0;
        // SAFETY: the function only writes the state into the integer we pass.
        let ok = unsafe { SHQueryUserNotificationState(&mut state) } >= 0;
        // Also while the screen is locked or the user is away (not present), and in quiet hours.
        ok && matches!(
            state,
            QUNS_BUSY | QUNS_RUNNING_D3D_FULL_SCREEN | QUNS_PRESENTATION_MODE | QUNS_NOT_PRESENT | QUNS_QUIET_TIME
        )
    }
    #[cfg(not(windows))]
    {
        false
    }
}

fn show_main(app: &AppHandle) {
    // get_window: in focus mode the main window also holds the YouTube webviews.
    if let Some(window) = app.get_window("main") {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
    }
}

/// `lexicove://signin#…`: the website finished a sign-in in the user's browser (Google and the
/// like refuse embedded browsers). The main window checks the one-time state it started with
/// and takes the session (src/lib/desktopSignIn.ts).
/// `lexicove://open?path=…`: "open in the app" on the website; the main window goes to that
/// page and signs in first if it must. Anything else is ignored.
fn open_link(app: &AppHandle, url: &Url) {
    if url.scheme() != "lexicove" {
        return;
    }
    let event = match url.host_str() {
        Some("signin") => "lexicove-signin",
        Some("open") => "lexicove-open",
        _ => return,
    };
    #[cfg(debug_assertions)]
    eprintln!("[link] {event}");
    show_main(app);
    let _ = app.emit_to("main", event, url.as_str());
}

/// The lexicove://open link the app was started with, once (see open_link).
#[tauri::command]
fn take_open_link() -> Option<String> {
    let link = OPEN_LINK.lock().ok().and_then(|mut link| link.take());
    #[cfg(debug_assertions)]
    eprintln!("[link] taken at start: {link:?}");
    link
}

/// Percent-encodes text for a query string.
fn encode(text: &str) -> String {
    text.bytes()
        .map(|byte| match byte {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => (byte as char).to_string(),
            _ => format!("%{byte:02X}"),
        })
        .collect()
}

/// Copies whatever is highlighted in the app in front (by pressing Ctrl+C for the user), reads
/// it from the clipboard and opens the quick-add card with it.
fn add_highlighted(app: AppHandle) {
    thread::spawn(move || {
        let before = app.clipboard().read_text().unwrap_or_default();
        {
            use enigo::{Direction, Enigo, Key, Keyboard, Settings};
            if let Ok(mut keys) = Enigo::new(&Settings::default()) {
                // The hotkey's own modifiers may still be held; let go of them first.
                let _ = keys.key(Key::Shift, Direction::Release);
                let _ = keys.key(Key::Meta, Direction::Release);
                let _ = keys.key(Key::Control, Direction::Press);
                let _ = keys.key(Key::Unicode('c'), Direction::Click);
                let _ = keys.key(Key::Control, Direction::Release);
            }
        }
        thread::sleep(Duration::from_millis(180));
        let copied = app.clipboard().read_text().unwrap_or_default();
        // Nothing new was copied: fall back to what was on the clipboard already.
        let text = if copied.trim().is_empty() { before } else { copied };
        let word: String = text.trim().chars().take(200).collect();
        let _ = show_card(app, format!("/desktop/add?word={}", encode(&word)));
    });
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        // A second launch brings the running app forward instead of opening another one.
        // With the deep-link feature it also hands a lexicove:// link to the running app.
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| show_main(app)))
        .plugin(tauri_plugin_deep_link::init())
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(
            // Size, place and "maximized" survive a restart; visibility doesn't (start in the tray).
            tauri_plugin_window_state::Builder::default()
                .with_denylist(&["card"])
                .with_state_flags(StateFlags::all() & !StateFlags::VISIBLE)
                .build(),
        )
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            Some(vec!["--hidden"]),
        ))
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                // Two shortcuts: the focus mode key (on press, src/focus.rs) and the add-a-word
                // one (on release, when its modifiers let go; set_hotkey keeps it to one).
                .with_handler(|app, shortcut, event| {
                    if focus::is_focus_key(app, shortcut) {
                        if event.state() == ShortcutState::Pressed {
                            focus::on_focus_key(app);
                        }
                    } else if event.state() == ShortcutState::Released {
                        add_highlighted(app.clone());
                    }
                })
                .build(),
        )
        .manage(updates::Updates::default())
        .manage(Hotkey(Mutex::new("E".into())))
        .manage(focus::FocusKey(Mutex::new(String::new())))
        .invoke_handler(tauri::generate_handler![
            show_card,
            hide_card,
            update_status,
            update_check,
            update_install,
            set_hotkey,
            user_busy,
            card_ready,
            take_open_link,
            focus::set_focus_key,
            focus::youtube_place,
            focus::youtube_hide,
            focus::youtube_close,
            focus::youtube_go,
            focus::youtube_control,
            focus::youtube_moment
        ])
        .setup(move |app| {
            let handle = app.handle().clone();

            // Started with the system: stay in the tray until called.
            let hidden = std::env::args().any(|arg| arg == "--hidden");
            let config = app
                .config()
                .app
                .windows
                .iter()
                .find(|window| window.label == "main")
                .cloned()
                .expect("tauri.conf.json has the main window");
            guarded(&handle, WebviewWindowBuilder::from_config(&handle, &config)?)
                .visible(!hidden)
                .build()?;

            // Ctrl+Shift+E until the site sets the user's own key (Settings → Desktop app).
            if let Err(error) = app.global_shortcut().register(hotkey_text("E").as_str()) {
                eprintln!("hotkey: {error}");
            }

            // The installer registers lexicove:// for release builds. A development build takes the
            // links over only when asked (LEXICOVE_DEV_LINKS=1), so trying it out doesn't leave the
            // installed app's sign-in links pointing at the build folder.
            #[cfg(all(debug_assertions, any(windows, target_os = "linux")))]
            if std::env::var("LEXICOVE_DEV_LINKS").is_ok() {
                let _ = app.deep_link().register_all();
            }
            // Started by a lexicove://open link: the page isn't there yet to hear it, so keep it.
            if let Ok(Some(urls)) = app.deep_link().get_current() {
                if let Some(url) = urls.iter().find(|url| url.scheme() == "lexicove" && url.host_str() == Some("open")) {
                    if let Ok(mut link) = OPEN_LINK.lock() {
                        *link = Some(url.to_string());
                    }
                }
            }
            let links = handle.clone();
            app.deep_link().on_open_url(move |event| {
                for url in event.urls() {
                    open_link(&links, &url);
                }
            });

            let open = MenuItem::with_id(app, "open", "Lexicove", true, None::<&str>)?;
            let word = MenuItem::with_id(app, "word", "Word now / Слово зараз", true, None::<&str>)?;
            let update = MenuItem::with_id(app, "update", "Check for updates / Перевірити оновлення", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "Quit / Вийти", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&open, &word, &update, &quit])?;

            TrayIconBuilder::with_id("main")
                .icon(app.default_window_icon().cloned().expect("the app has an icon"))
                .tooltip("Lexicove")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| match event.id().as_ref() {
                    "open" => show_main(app),
                    "word" => {
                        let _ = show_card(app.clone(), "/desktop/card".into());
                    }
                    // The site shows the progress and the restart button (and a toast when ready).
                    "update" => {
                        show_main(app);
                        tauri::async_runtime::spawn(updates::check(app.clone()));
                    }
                    "quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = event {
                        show_main(tray.app_handle());
                    }
                })
                .build(app)?;

            // Development only: LEXICOVE_TEST_FOCUS=1 opens focus mode as a guest with the two
            // YouTube panels, to check them without clicking through the app.
            #[cfg(debug_assertions)]
            if std::env::var("LEXICOVE_TEST_FOCUS").is_ok() {
                let tester = handle.clone();
                thread::spawn(move || {
                    thread::sleep(Duration::from_secs(8));
                    if let Some(main) = tester.get_webview("main") {
                        let _ = main.eval(
                            "localStorage.setItem('lexicove-local-guest','1'); \
                             localStorage.setItem('lexicove-focus', JSON.stringify({ version: 2, state: { look: { toolbar: 'show', fullscreen: false } } })); \
                             location.href = '/focus'",
                        );
                    }
                    thread::sleep(Duration::from_secs(6));
                    if let Some(main) = tester.get_webview("main") {
                        let _ = main.eval(
                            "import('/src/stores/focus.ts').then(({ useFocus }) => { \
                             const s = useFocus.getState(); s.usePreset('video'); s.togglePanel('music') })",
                        );
                    }
                });
            }

            // Development only: LEXICOVE_TEST_CARD=1 opens a word card a few seconds after start.
            #[cfg(debug_assertions)]
            if std::env::var("LEXICOVE_TEST_CARD").is_ok() {
                let tester = handle.clone();
                thread::spawn(move || {
                    thread::sleep(Duration::from_secs(6));
                    let _ = show_card(tester, "/desktop/card".into());
                });
            }

            updates::start(handle);
            Ok(())
        })
        // Closing the main window keeps Lexicove running in the tray, so the cards keep coming.
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                if window.label() == "main" {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running Lexicove");
}
