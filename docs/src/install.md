# Install

You can [try the browser demo](demo/index.html) first. The desktop app also pastes from the clipboard and keeps your photos and sheet.

1. Install Rust from [rustup.rs](https://rustup.rs/), then reopen your terminal.
2. Install your system's webview tools:
   - **macOS:** `xcode-select --install`
   - **Windows:** Microsoft C++ Build Tools (WebView2 ships with Windows 11)
   - **Linux:** see the [Tauri prerequisites](https://tauri.app/start/prerequisites/)
3. Download and run:

```bash
git clone https://github.com/jonelleamio/elf-me.git
cd elf-me
cargo run
```

The first build takes a few minutes. To update later, run `git pull` and then `cargo run`.

> Elf-Me has been tried on macOS. Windows and Linux are not yet verified.
