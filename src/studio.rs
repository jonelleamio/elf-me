//! The Tauri desktop window and the commands the UI can call.

use crate::dice::{Command, View};
use crate::game_store;
use crate::workspace::{self, Status};
use anyhow::Result;
use arboard::{Clipboard, ImageData};
use std::path::PathBuf;
use tauri::{State, WebviewWindow};

struct Workspace(PathBuf);

type CommandResult<T> = std::result::Result<T, String>;

fn text<T>(result: Result<T>) -> CommandResult<T> {
    result.map_err(|err| format!("{err:#}"))
}

#[tauri::command(async)]
fn get_game(ws: State<Workspace>) -> CommandResult<View> {
    text(game_store::access(&ws.0, None))
}

#[tauri::command(async)]
fn play_game(ws: State<Workspace>, revision: u64, command: Command) -> CommandResult<View> {
    text(game_store::access(&ws.0, Some((revision, command))))
}

#[tauri::command]
fn list_media(ws: State<Workspace>) -> CommandResult<Status> {
    text(workspace::status(&ws.0))
}

#[tauri::command]
fn read_media(ws: State<Workspace>, kind: String, name: String) -> CommandResult<String> {
    text(workspace::read_data_url(&ws.0, &kind, &name))
}

#[tauri::command]
fn grab_clipboard(ws: State<Workspace>, label: Option<String>) -> CommandResult<String> {
    let path = text(workspace::grab(&ws.0, None, label.as_deref(), None))?;
    Ok(name_of(&path))
}

fn name_of(path: &std::path::Path) -> String {
    path.file_name()
        .map(|n| n.to_string_lossy().into_owned())
        .unwrap_or_default()
}

fn store(dir: PathBuf, label: &str, data_url: &str) -> CommandResult<PathBuf> {
    text(
        workspace::decode_data_url(data_url)
            .and_then(|img| workspace::save_image(&dir, label, &img)),
    )
}

#[tauri::command]
fn import_image(ws: State<Workspace>, label: String, data_url: String) -> CommandResult<String> {
    Ok(name_of(&store(ws.0.join("inbox"), &label, &data_url)?))
}

#[tauri::command]
fn save_planche(ws: State<Workspace>, label: String, data_url: String) -> CommandResult<String> {
    Ok(name_of(&store(ws.0.join("planche"), &label, &data_url)?))
}

#[tauri::command]
fn delete_media(ws: State<Workspace>, kind: String, name: String) -> CommandResult<()> {
    text(workspace::delete(&ws.0, &kind, &name))
}

#[tauri::command]
fn move_sheet_image(ws: State<Workspace>, name: String, restore: bool) -> CommandResult<()> {
    text(workspace::move_sheet_image(&ws.0, &name, restore))
}

/// Saves into the user's Downloads folder and returns the full path.
#[tauri::command]
fn export_png(ws: State<Workspace>, label: String, data_url: String) -> CommandResult<String> {
    let dir = dirs::download_dir().unwrap_or_else(|| ws.0.join("exports"));
    Ok(store(dir, &label, &data_url)?.display().to_string())
}

#[tauri::command]
fn copy_image(data_url: String) -> CommandResult<()> {
    let img = text(workspace::decode_data_url(&data_url))?.into_rgba8();
    let data = ImageData {
        width: img.width() as usize,
        height: img.height() as usize,
        bytes: img.into_raw().into(),
    };
    Clipboard::new()
        .and_then(|mut clipboard| clipboard.set_image(data))
        .map_err(|err| err.to_string())
}

#[tauri::command]
fn print_page(window: WebviewWindow) -> CommandResult<()> {
    window.print().map_err(|err| err.to_string())
}

pub fn run(ws: PathBuf) -> Result<()> {
    workspace::ensure_dirs(&ws)?;
    tauri::Builder::default()
        .manage(Workspace(ws))
        .invoke_handler(tauri::generate_handler![
            get_game,
            play_game,
            list_media,
            read_media,
            grab_clipboard,
            import_image,
            save_planche,
            delete_media,
            move_sheet_image,
            export_png,
            copy_image,
            print_page
        ])
        .run(tauri::generate_context!())?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use anyhow::anyhow;
    use std::path::Path;

    #[test]
    fn name_of_returns_the_file_name() {
        assert_eq!(name_of(Path::new("/a/b/sam.png")), "sam.png");
        assert_eq!(name_of(Path::new("")), "");
    }

    #[test]
    fn text_shows_the_whole_error_chain() {
        let err = anyhow!("disk full").context("Could not save");
        assert_eq!(
            text::<()>(Err(err)),
            Err("Could not save: disk full".to_string())
        );
        assert_eq!(text(Ok(3)), Ok(3));
    }

    #[test]
    fn store_saves_a_decoded_image() {
        let dir = std::env::temp_dir().join(format!("elf-me-store-{}", std::process::id()));
        let png = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";
        let saved = store(dir.clone(), "Sam", png).unwrap();
        assert!(saved.is_file());
        assert!(store(dir.clone(), "Sam", "data:image/png;base64,@@@").is_err());
        std::fs::remove_dir_all(dir).unwrap();
    }
}
