use anyhow::{bail, Context, Result};
use arboard::Clipboard;
use axum::{
    extract::{Path as AxumPath, State},
    http::StatusCode,
    response::{Html, IntoResponse},
    routing::{get, post},
    Json, Router,
};
use clap::{Parser, Subcommand};
use image::{DynamicImage, GenericImageView, ImageBuffer, Rgba};
use serde::{Deserialize, Serialize};
use std::{
    fs,
    net::SocketAddr,
    path::{Path, PathBuf},
    sync::Arc,
    time::{SystemTime, UNIX_EPOCH},
};
use tokio::net::TcpListener;
use tower_http::{cors::CorsLayer, services::ServeDir};

#[derive(Parser)]
#[command(name = "elf-me", version, about = "Zero-Python Rust CLI & Web Studio for /elf-me")]
struct Cli {
    #[command(subcommand)]
    command: Commands,
}

#[derive(Subcommand)]
enum Commands {
    /// Grab an image from OS clipboard (or an existing file) into workspace/inbox
    Grab {
        /// Optional path to an existing image file instead of reading clipboard
        #[arg(long)]
        file: Option<PathBuf>,
        /// Optional label/name for the colleague
        #[arg(long)]
        label: Option<String>,
        /// Optional square crop box around the head/hair: x,y,size (in pixels)
        #[arg(long)]
        crop: Option<String>,
        /// Workspace root directory (defaults to ./workspace)
        #[arg(long, default_value = "workspace")]
        workspace: PathBuf,
    },
    /// Start the local web viewer & customizer server
    Serve {
        /// Port to bind on localhost
        #[arg(short, long, default_value_t = 3333)]
        port: u16,
        /// Workspace root directory (defaults to ./workspace)
        #[arg(long, default_value = "workspace")]
        workspace: PathBuf,
        /// Do not auto-open browser
        #[arg(long)]
        no_open: bool,
    },
    /// List inbox and planche items as JSON
    Status {
        #[arg(long, default_value = "workspace")]
        workspace: PathBuf,
    },
}

#[derive(Clone)]
struct AppState {
    workspace: PathBuf,
    web_dir: PathBuf,
}

#[derive(Serialize)]
struct MediaItem {
    filename: String,
    url: String,
    width: u32,
    height: u32,
    modified_ms: u128,
}

#[derive(Serialize)]
struct StatusResponse {
    inbox: Vec<MediaItem>,
    planche: Vec<MediaItem>,
}

#[derive(Deserialize)]
struct SavePlancheRequest {
    filename: String,
    data_url_png: String,
}

#[tokio::main]
async fn main() -> Result<()> {
    let cli = Cli::parse();
    let repo_root = resolve_repo_root();

    match cli.command {
        Commands::Grab {
            file,
            label,
            crop,
            workspace,
        } => {
            let ws = resolve_ws_path(&repo_root, workspace);
            let out_path = grab_image(&ws, file, label, crop)?;
            println!("{}", out_path.display());
        }
        Commands::Serve {
            port,
            workspace,
            no_open,
        } => {
            let ws = resolve_ws_path(&repo_root, workspace);
            let web_dir = repo_root.join("web");
            ensure_dirs(&ws)?;

            let state = Arc::new(AppState {
                workspace: ws,
                web_dir: web_dir.clone(),
            });

            let app = Router::new()
                .route("/", get(index_handler))
                .route("/api/status", get(status_handler))
                .route("/api/grab-clipboard", post(grab_clipboard_handler))
                .route("/api/planche/save", post(save_planche_handler))
                .route("/api/inbox/:name", axum::routing::delete(delete_inbox_handler))
                .nest_service("/workspace", ServeDir::new(&state.workspace))
                .nest_service("/static", ServeDir::new(&web_dir))
                .layer(CorsLayer::permissive())
                .with_state(state);

            let addr = SocketAddr::from(([127, 0, 0, 1], port));
            let listener = TcpListener::bind(addr)
                .await
                .with_context(|| format!("Failed to bind to http://{}", addr))?;

            let url = format!("http://127.0.0.1:{}", port);
            eprintln!("Elf-Me Rust Studio running at {}", url);

            if !no_open {
                let _ = open::that(&url);
            }

            axum::serve(listener, app).await?;
        }
        Commands::Status { workspace } => {
            let ws = resolve_ws_path(&repo_root, workspace);
            ensure_dirs(&ws)?;
            let payload = collect_status(&ws)?;
            println!("{}", serde_json::to_string_pretty(&payload)?);
        }
    }

    Ok(())
}

fn resolve_repo_root() -> PathBuf {
    if let Ok(manifest_dir) = std::env::var("CARGO_MANIFEST_DIR") {
        let p = PathBuf::from(manifest_dir);
        if p.join("web").exists() {
            return p;
        }
    }
    if let Ok(cwd) = std::env::current_dir() {
        if cwd.join("web").exists() {
            return cwd;
        }
        if let Some(parent) = cwd.parent() {
            if parent.join("web").exists() {
                return parent.to_path_buf();
            }
        }
    }
    PathBuf::from(".")
}

fn resolve_ws_path(repo_root: &Path, ws: PathBuf) -> PathBuf {
    if ws.is_absolute() {
        ws
    } else if ws.starts_with("workspace") && !repo_root.join(&ws).exists() {
        repo_root.join(&ws)
    } else {
        ws
    }
}

fn ensure_dirs(ws: &Path) -> Result<()> {
    fs::create_dir_all(ws.join("inbox"))?;
    fs::create_dir_all(ws.join("planche"))?;
    Ok(())
}

fn now_millis() -> u128 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis()
}

fn sanitize_slug(s: &str) -> String {
    let cleaned: String = s
        .to_lowercase()
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() { c } else { '-' })
        .collect();
    let trimmed = cleaned.trim_matches('-');
    if trimmed.is_empty() {
        "colleague".to_string()
    } else {
        trimmed.chars().take(32).collect()
    }
}

fn parse_crop(spec: &str) -> Result<(u32, u32, u32)> {
    let parts: Vec<&str> = spec.split(',').map(|p| p.trim()).collect();
    if parts.len() != 3 {
        bail!("Invalid --crop format '{}'. Expected x,y,size", spec);
    }
    let x: u32 = parts[0].parse()?;
    let y: u32 = parts[1].parse()?;
    let size: u32 = parts[2].parse()?;
    if size == 0 {
        bail!("Crop size must be greater than 0");
    }
    Ok((x, y, size))
}

fn apply_optional_crop(img: DynamicImage, crop_spec: Option<String>) -> Result<DynamicImage> {
    let Some(spec) = crop_spec else {
        return Ok(img);
    };
    let (cx, cy, csize) = parse_crop(&spec)?;
    let (w, h) = img.dimensions();
    if w == 0 || h == 0 {
        bail!("Empty image dimensions");
    }
    let x = cx.min(w.saturating_sub(1));
    let y = cy.min(h.saturating_sub(1));
    let cw = csize.min(w - x).max(1);
    let ch = csize.min(h - y).max(1);
    Ok(img.crop_imm(x, y, cw, ch))
}

fn grab_image(
    ws: &Path,
    file: Option<PathBuf>,
    label: Option<String>,
    crop: Option<String>,
) -> Result<PathBuf> {
    ensure_dirs(ws)?;

    let raw_img: DynamicImage = if let Some(path) = file {
        image::open(&path)
            .with_context(|| format!("Failed to open image file {}", path.display()))?
    } else {
        let mut cb = Clipboard::new().context("Failed to access system clipboard")?;
        let cb_img = cb
            .get_image()
            .context("No image found in clipboard. Copy a screenshot or image first.")?;
        let width = u32::try_from(cb_img.width)?;
        let height = u32::try_from(cb_img.height)?;
        let rgba_buf: ImageBuffer<Rgba<u8>, Vec<u8>> =
            ImageBuffer::from_raw(width, height, cb_img.bytes.into_owned())
                .context("Invalid RGBA dimensions from clipboard")?;
        DynamicImage::ImageRgba8(rgba_buf)
    };

    let processed = apply_optional_crop(raw_img, crop)?;
    let slug = sanitize_slug(label.as_deref().unwrap_or("colleague"));
    let filename = format!("{}-{}.png", slug, now_millis());
    let out_path = ws.join("inbox").join(filename);
    processed.save(&out_path)?;
    Ok(out_path)
}

fn list_media_dir(dir: &Path, prefix_url: &str) -> Result<Vec<MediaItem>> {
    if !dir.exists() {
        return Ok(Vec::new());
    }
    let mut items = Vec::new();
    for entry in fs::read_dir(dir)? {
        let entry = entry?;
        let path = entry.path();
        if !path.is_file() {
            continue;
        }
        let ext = path
            .extension()
            .and_then(|e| e.to_str())
            .map(|e| e.to_lowercase())
            .unwrap_or_default();
        if !matches!(ext.as_str(), "png" | "jpg" | "jpeg" | "webp") {
            continue;
        }
        let Ok((width, height)) = image::image_dimensions(&path) else {
            continue;
        };
        let modified_ms = entry
            .metadata()
            .ok()
            .and_then(|m| m.modified().ok())
            .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
            .map(|d| d.as_millis())
            .unwrap_or(0);

        let filename = entry.file_name().to_string_lossy().into_owned();
        items.push(MediaItem {
            url: format!("{}/{}", prefix_url, filename),
            filename,
            width,
            height,
            modified_ms,
        });
    }
    items.sort_by(|a, b| b.modified_ms.cmp(&a.modified_ms));
    Ok(items)
}

fn collect_status(ws: &Path) -> Result<StatusResponse> {
    Ok(StatusResponse {
        inbox: list_media_dir(&ws.join("inbox"), "/workspace/inbox")?,
        planche: list_media_dir(&ws.join("planche"), "/workspace/planche")?,
    })
}

async fn index_handler(State(state): State<Arc<AppState>>) -> impl IntoResponse {
    let html_path = state.web_dir.join("index.html");
    match fs::read_to_string(&html_path) {
        Ok(html) => Html(html).into_response(),
        Err(err) => (
            StatusCode::INTERNAL_SERVER_ERROR,
            format!("Failed to read {}: {}", html_path.display(), err),
        )
            .into_response(),
    }
}

async fn status_handler(State(state): State<Arc<AppState>>) -> impl IntoResponse {
    match collect_status(&state.workspace) {
        Ok(data) => Json(data).into_response(),
        Err(err) => (StatusCode::INTERNAL_SERVER_ERROR, err.to_string()).into_response(),
    }
}

#[derive(Deserialize)]
struct GrabClipboardRequest {
    label: Option<String>,
    crop: Option<String>,
}

async fn grab_clipboard_handler(
    State(state): State<Arc<AppState>>,
    Json(req): Json<GrabClipboardRequest>,
) -> impl IntoResponse {
    match grab_image(&state.workspace, None, req.label, req.crop) {
        Ok(path) => {
            let filename = path
                .file_name()
                .map(|n| n.to_string_lossy().into_owned())
                .unwrap_or_default();
            (StatusCode::CREATED, Json(serde_json::json!({ "saved": filename }))).into_response()
        }
        Err(err) => (StatusCode::BAD_REQUEST, err.to_string()).into_response(),
    }
}

async fn save_planche_handler(
    State(state): State<Arc<AppState>>,
    Json(req): Json<SavePlancheRequest>,
) -> impl IntoResponse {
    let base64_part = req
        .data_url_png
        .split_once(',')
        .map(|(_, b64)| b64)
        .unwrap_or(&req.data_url_png);

    let clean_b64: String = base64_part.chars().filter(|c| !c.is_whitespace()).collect();
    let Ok(bytes) = decode_base64_standard(&clean_b64) else {
        return (StatusCode::BAD_REQUEST, "Invalid base64 PNG data").into_response();
    };

    if image::load_from_memory(&bytes).is_err() {
        return (StatusCode::BAD_REQUEST, "Decoded bytes are not a valid image").into_response();
    }

    if let Err(err) = ensure_dirs(&state.workspace) {
        return (StatusCode::INTERNAL_SERVER_ERROR, err.to_string()).into_response();
    }

    let safe_name = if req.filename.trim().is_empty() {
        format!("elf-{}.png", now_millis())
    } else {
        let mut s = sanitize_slug(req.filename.trim_end_matches(".png"));
        if s.is_empty() {
            s = format!("elf-{}", now_millis());
        }
        format!("{}.png", s)
    };

    let out_path = state.workspace.join("planche").join(&safe_name);
    if let Err(err) = fs::write(&out_path, bytes) {
        return (StatusCode::INTERNAL_SERVER_ERROR, err.to_string()).into_response();
    }

    (
        StatusCode::CREATED,
        Json(serde_json::json!({
            "filename": safe_name,
            "url": format!("/workspace/planche/{}", safe_name)
        })),
    )
        .into_response()
}

async fn delete_inbox_handler(
    State(state): State<Arc<AppState>>,
    AxumPath(name): AxumPath<String>,
) -> impl IntoResponse {
    if name.contains('/') || name.contains('\\') || name.contains("..") {
        return (StatusCode::BAD_REQUEST, "Invalid filename").into_response();
    }
    let target = state.workspace.join("inbox").join(&name);
    if !target.exists() {
        return StatusCode::NOT_FOUND.into_response();
    }
    match fs::remove_file(&target) {
        Ok(_) => StatusCode::NO_CONTENT.into_response(),
        Err(err) => (StatusCode::INTERNAL_SERVER_ERROR, err.to_string()).into_response(),
    }
}

fn decode_base64_standard(input: &str) -> Result<Vec<u8>> {
    let mut out = Vec::with_capacity(input.len() * 3 / 4);
    let mut buf: u32 = 0;
    let mut bits: u8 = 0;

    for b in input.bytes() {
        if b == b'=' {
            break;
        }
        let val: u32 = match b {
            b'A'..=b'Z' => (b - b'A') as u32,
            b'a'..=b'z' => (b - b'a' + 26) as u32,
            b'0'..=b'9' => (b - b'0' + 52) as u32,
            b'+' => 62,
            b'/' => 63,
            _ => bail!("Unexpected base64 character"),
        };
        buf = (buf << 6) | val;
        bits += 6;
        if bits >= 8 {
            bits -= 8;
            out.push(((buf >> bits) & 0xFF) as u8);
        }
    }
    Ok(out)
}
