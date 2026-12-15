//! Files on disk: `<workspace>/inbox` holds photos, `<workspace>/planche` holds finished elves.

use anyhow::{bail, Context, Result};
use arboard::Clipboard;
use base64::Engine;
use image::{DynamicImage, GenericImageView, ImageBuffer, Rgba};
use serde::Serialize;
use std::{
    fs,
    path::{Path, PathBuf},
    time::{SystemTime, UNIX_EPOCH},
};

#[derive(Serialize)]
pub struct MediaItem {
    pub name: String,
    pub path: PathBuf,
    pub width: u32,
    pub height: u32,
    pub modified_ms: u64,
}

#[derive(Serialize)]
pub struct Status {
    pub inbox: Vec<MediaItem>,
    pub planche: Vec<MediaItem>,
    pub archive: Vec<MediaItem>,
}

/// `--workspace`, else `./workspace`, else the checkout's `workspace/`, else the user data dir.
pub fn resolve(explicit: Option<PathBuf>) -> PathBuf {
    if let Some(path) = explicit {
        return path;
    }
    let local = PathBuf::from("workspace");
    if local.is_dir() {
        return local;
    }
    let checkout = Path::new(env!("CARGO_MANIFEST_DIR")).join("workspace");
    if checkout.is_dir() {
        return checkout;
    }
    dirs::data_dir()
        .map(|dir| dir.join("elf-me"))
        .unwrap_or(local)
}

pub fn ensure_dirs(ws: &Path) -> Result<()> {
    fs::create_dir_all(ws.join("inbox"))?;
    fs::create_dir_all(ws.join("planche"))?;
    fs::create_dir_all(ws.join("planche-archive"))?;
    Ok(())
}

fn folder(ws: &Path, kind: &str) -> Result<PathBuf> {
    match kind {
        "inbox" | "planche" => Ok(ws.join(kind)),
        "archive" => Ok(ws.join("planche-archive")),
        _ => bail!("Unknown folder '{kind}'"),
    }
}

fn mime_of(path: &Path) -> Option<&'static str> {
    match path.extension()?.to_str()?.to_ascii_lowercase().as_str() {
        "png" => Some("image/png"),
        "jpg" | "jpeg" => Some("image/jpeg"),
        "webp" => Some("image/webp"),
        _ => None,
    }
}

/// Only a plain image file name directly inside the folder is accepted.
fn file_in(ws: &Path, kind: &str, name: &str) -> Result<PathBuf> {
    let plain = Path::new(name).file_name().and_then(|n| n.to_str()) == Some(name);
    if !plain || name.contains('\\') || mime_of(Path::new(name)).is_none() {
        bail!("Invalid file name");
    }
    Ok(folder(ws, kind)?.join(name))
}

fn millis(time: SystemTime) -> u64 {
    time.duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

pub fn slug(label: &str) -> String {
    let cleaned: String = label
        .to_lowercase()
        .chars()
        .map(|c| if c.is_alphanumeric() { c } else { '-' })
        .take(32)
        .collect();
    match cleaned.trim_matches('-') {
        "" => "elf".to_string(),
        trimmed => trimmed.to_string(),
    }
}

/// `<slug>-<millis>.png`, never overwriting an existing file.
fn new_path(dir: &Path, label: &str) -> PathBuf {
    let stem = slug(label);
    let mut stamp = millis(SystemTime::now());
    loop {
        let path = dir.join(format!("{stem}-{stamp}.png"));
        if !path.exists() {
            return path;
        }
        stamp += 1;
    }
}

fn file_name(path: &Path) -> String {
    path.file_name()
        .map(|n| n.to_string_lossy().into_owned())
        .unwrap_or_default()
}

pub fn list(ws: &Path, kind: &str) -> Result<Vec<MediaItem>> {
    let dir = folder(ws, kind)?;
    if !dir.exists() {
        return Ok(Vec::new());
    }
    let mut items = Vec::new();
    for entry in fs::read_dir(dir)? {
        let entry = entry?;
        let path = entry.path();
        if entry.file_type()?.is_symlink() || !path.is_file() || mime_of(&path).is_none() {
            continue;
        }
        let Ok((width, height)) = image::image_dimensions(&path) else {
            continue;
        };
        let modified_ms = entry.metadata()?.modified().map(millis).unwrap_or(0);
        items.push(MediaItem {
            name: file_name(&path),
            path,
            width,
            height,
            modified_ms,
        });
    }
    items.sort_by_key(|item| std::cmp::Reverse(item.modified_ms));
    Ok(items)
}

pub fn status(ws: &Path) -> Result<Status> {
    Ok(Status {
        inbox: list(ws, "inbox")?,
        planche: list(ws, "planche")?,
        archive: list(ws, "archive")?,
    })
}

pub fn move_sheet_image(ws: &Path, name: &str, restore: bool) -> Result<()> {
    let (from, to) = if restore {
        ("archive", "planche")
    } else {
        ("planche", "archive")
    };
    let source = file_in(ws, from, name)?;
    let destination = file_in(ws, to, name)?;
    if !fs::symlink_metadata(folder(ws, from)?)?
        .file_type()
        .is_dir()
    {
        bail!("Source is not a directory");
    }
    if !fs::symlink_metadata(&source)?.file_type().is_file() {
        bail!("Sheet image is not a regular file");
    }
    let dir = folder(ws, to)?;
    fs::create_dir_all(&dir)?;
    if !fs::symlink_metadata(&dir)?.file_type().is_dir() {
        bail!("Destination is not a directory");
    }
    fs::hard_link(&source, &destination)
        .context("Could not move sheet image without overwriting")?;
    if let Err(err) = fs::remove_file(&source) {
        if let Err(rollback) = fs::remove_file(&destination) {
            bail!("Could not remove source: {err}; could not remove destination: {rollback}");
        }
        return Err(err).context("Could not remove source");
    }
    Ok(())
}

pub fn read_data_url(ws: &Path, kind: &str, name: &str) -> Result<String> {
    let path = file_in(ws, kind, name)?;
    let mime = mime_of(&path).context("Unsupported image type")?;
    let bytes = fs::read(&path)?;
    let encoded = base64::engine::general_purpose::STANDARD.encode(bytes);
    Ok(format!("data:{mime};base64,{encoded}"))
}

pub fn delete(ws: &Path, kind: &str, name: &str) -> Result<()> {
    fs::remove_file(file_in(ws, kind, name)?)?;
    Ok(())
}

pub fn decode_data_url(data_url: &str) -> Result<DynamicImage> {
    let payload = data_url.split_once(',').map_or(data_url, |(_, b64)| b64);
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(payload.trim())
        .context("Invalid base64 image data")?;
    image::load_from_memory(&bytes).context("Data is not a supported image")
}

pub fn save_image(dir: &Path, label: &str, img: &DynamicImage) -> Result<PathBuf> {
    fs::create_dir_all(dir)?;
    let path = new_path(dir, label);
    img.save(&path)?;
    Ok(path)
}

fn clipboard_image() -> Result<DynamicImage> {
    let mut clipboard = Clipboard::new().context("Failed to access system clipboard")?;
    let data = clipboard
        .get_image()
        .context("No image found in clipboard. Copy a screenshot or image first.")?;
    let buffer: ImageBuffer<Rgba<u8>, Vec<u8>> = ImageBuffer::from_raw(
        u32::try_from(data.width)?,
        u32::try_from(data.height)?,
        data.bytes.into_owned(),
    )
    .context("Invalid RGBA dimensions from clipboard")?;
    Ok(DynamicImage::ImageRgba8(buffer))
}

fn parse_crop(spec: &str) -> Result<(u32, u32, u32)> {
    let parts: Vec<&str> = spec.split(',').map(str::trim).collect();
    let [x, y, size] = parts[..] else {
        bail!("Invalid --crop format '{spec}'. Expected x,y,size");
    };
    let size: u32 = size.parse()?;
    if size == 0 {
        bail!("Crop size must be greater than 0");
    }
    Ok((x.parse()?, y.parse()?, size))
}

fn crop(img: DynamicImage, spec: &str) -> Result<DynamicImage> {
    let (x, y, size) = parse_crop(spec)?;
    let (w, h) = img.dimensions();
    if w == 0 || h == 0 {
        bail!("Empty image dimensions");
    }
    let x = x.min(w - 1);
    let y = y.min(h - 1);
    Ok(img.crop_imm(x, y, size.min(w - x), size.min(h - y)))
}

/// Saves a photo into the inbox from a file, or from the clipboard when `file` is `None`.
pub fn grab(
    ws: &Path,
    file: Option<&Path>,
    label: Option<&str>,
    crop_spec: Option<&str>,
) -> Result<PathBuf> {
    ensure_dirs(ws)?;
    let mut img = match file {
        Some(path) => image::open(path)
            .with_context(|| format!("Failed to open image file {}", path.display()))?,
        None => clipboard_image()?,
    };
    if let Some(spec) = crop_spec {
        img = crop(img, spec)?;
    }
    save_image(&ws.join("inbox"), label.unwrap_or("photo"), &img)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn slug_is_safe_and_keeps_accents() {
        assert_eq!(slug("Zoé & Sam!"), "zoé---sam");
        assert_eq!(slug("../../"), "elf");
    }

    #[test]
    fn rejects_paths_outside_the_workspace() {
        let ws = Path::new("ws");
        for name in ["../a.png", "a/b.png", "..", "notes.txt", "..\\a.png"] {
            assert!(file_in(ws, "inbox", name).is_err(), "{name}");
        }
        assert!(file_in(ws, "other", "a.png").is_err());
        assert!(file_in(ws, "inbox", "a.png").is_ok());
    }

    #[test]
    fn saves_lists_reads_and_deletes() -> Result<()> {
        let ws = std::env::temp_dir().join(format!("elf-me-test-{}", std::process::id()));
        let img = DynamicImage::new_rgba8(4, 3);
        let first = save_image(&ws.join("inbox"), "Sam", &img)?;
        let second = save_image(&ws.join("inbox"), "Sam", &img)?;
        assert_ne!(first, second);
        assert_eq!(list(&ws, "inbox")?.len(), 2);
        let url = read_data_url(&ws, "inbox", &file_name(&first))?;
        assert_eq!(decode_data_url(&url)?.dimensions(), (4, 3));
        delete(&ws, "inbox", &file_name(&first))?;
        assert_eq!(list(&ws, "inbox")?.len(), 1);
        fs::remove_dir_all(ws)?;
        Ok(())
    }

    fn temp_workspace(name: &str) -> PathBuf {
        std::env::temp_dir().join(format!("elf-me-{name}-{}", std::process::id()))
    }

    #[test]
    fn parses_valid_crops_and_rejects_bad_ones() {
        assert_eq!(parse_crop("1,2,30").unwrap(), (1, 2, 30));
        assert_eq!(parse_crop(" 1 , 2 , 30 ").unwrap(), (1, 2, 30));
        for spec in ["", "1,2", "1,2,3,4", "a,b,c", "1,2,0", "-1,2,3"] {
            assert!(parse_crop(spec).is_err(), "{spec:?}");
        }
    }

    #[test]
    fn crop_clamps_to_the_image() -> Result<()> {
        let img = DynamicImage::new_rgba8(10, 8);
        assert_eq!(crop(img.clone(), "2,3,4")?.dimensions(), (4, 4));
        assert_eq!(crop(img.clone(), "8,6,50")?.dimensions(), (2, 2));
        assert_eq!(crop(img, "99,99,5")?.dimensions(), (1, 1));
        Ok(())
    }

    #[test]
    fn grab_from_file_saves_into_the_inbox() -> Result<()> {
        let ws = temp_workspace("grab");
        let source = ws.join("source.png");
        fs::create_dir_all(&ws)?;
        DynamicImage::new_rgba8(10, 8).save(&source)?;

        let plain = grab(&ws, Some(&source), Some("Zoé Pine"), None)?;
        assert_eq!(plain.parent(), Some(ws.join("inbox").as_path()));
        assert!(file_name(&plain).starts_with("zoé-pine"));
        assert_eq!(image::open(&plain)?.dimensions(), (10, 8));

        let cropped = grab(&ws, Some(&source), None, Some("1,1,4"))?;
        assert!(file_name(&cropped).starts_with("photo"));
        assert_eq!(image::open(&cropped)?.dimensions(), (4, 4));
        assert_eq!(list(&ws, "inbox")?.len(), 2);
        fs::remove_dir_all(ws)?;
        Ok(())
    }

    #[test]
    fn grab_reports_a_missing_file_and_a_bad_crop() -> Result<()> {
        let ws = temp_workspace("grab-errors");
        let missing = grab(&ws, Some(&ws.join("nope.png")), None, None).unwrap_err();
        assert!(format!("{missing:#}").contains("Failed to open image file"));

        let source = ws.join("source.png");
        DynamicImage::new_rgba8(4, 4).save(&source)?;
        assert!(grab(&ws, Some(&source), None, Some("oops")).is_err());
        assert!(list(&ws, "inbox")?.is_empty());
        fs::remove_dir_all(ws)?;
        Ok(())
    }

    #[test]
    fn decode_data_url_rejects_bad_input() {
        assert!(decode_data_url("data:image/png;base64,@@@").is_err());
        assert!(decode_data_url("data:image/png;base64,aGVsbG8=").is_err());
    }

    #[test]
    fn status_of_a_fresh_workspace_is_empty() -> Result<()> {
        let ws = temp_workspace("status");
        ensure_dirs(&ws)?;
        let status = status(&ws)?;
        assert!(status.inbox.is_empty() && status.planche.is_empty() && status.archive.is_empty());
        fs::remove_dir_all(ws)?;
        Ok(())
    }

    #[test]
    fn archives_and_restores_sheet_images_without_overwriting() -> Result<()> {
        let ws = temp_workspace("archive");
        ensure_dirs(&ws)?;
        let sheet = ws.join("planche").join("sam.png");
        let archived = ws.join("planche-archive").join("sam.png");
        DynamicImage::new_rgba8(4, 3).save(&sheet)?;

        move_sheet_image(&ws, "sam.png", false)?;
        assert!(!sheet.exists());
        assert_eq!(list(&ws, "archive")?.len(), 1);
        DynamicImage::new_rgba8(2, 2).save(&sheet)?;
        assert!(move_sheet_image(&ws, "sam.png", true).is_err());
        assert_eq!(image::open(&sheet)?.dimensions(), (2, 2));
        assert_eq!(image::open(&archived)?.dimensions(), (4, 3));
        fs::remove_file(&sheet)?;
        move_sheet_image(&ws, "sam.png", true)?;
        assert_eq!(image::open(&sheet)?.dimensions(), (4, 3));
        assert!(!archived.exists());
        assert!(move_sheet_image(&ws, "../sam.png", false).is_err());
        fs::remove_dir_all(ws)?;
        Ok(())
    }

    #[test]
    fn every_manifest_part_exists() -> Result<()> {
        let root = Path::new(env!("CARGO_MANIFEST_DIR")).join("web/assets/elf");
        let manifest: serde_json::Value =
            serde_json::from_str(&fs::read_to_string(root.join("manifest.json"))?)?;
        for (slot, parts) in manifest["slots"].as_object().context("slots")? {
            for part in parts.as_array().context("parts")? {
                if let Some(file) = part["file"].as_str() {
                    assert!(root.join(file).is_file(), "{slot}: {file}");
                }
            }
        }
        Ok(())
    }
}
