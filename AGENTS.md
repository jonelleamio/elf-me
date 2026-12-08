# Elf-Me (`$elf-me` / `/elf-me`) — Rust Edition

A **Python-free Rust CLI + Tauri desktop studio** that turns any photo into a printable elf cutout. See `README.md` for the full guide.

## Workflow
1. Copy a photo/screenshot to the clipboard (or pass `--file <path>`).
2. Run `cargo run -- grab --label "<name>"` to save into `workspace/inbox/`.
3. Run `cargo run` in the background to open the studio, unless it is already open. There is no server or port.
4. In the studio the user drags the head so hair stays natural (no oval mask), rolls or customizes the elf, then adds it to the A4 sheet and prints.

## Development
- UI is plain HTML/CSS/ES modules in `web/` (no Node build step); it is embedded at compile time.
- Elf art is SVG in `web/assets/elf/`, listed in `manifest.json`. Do not rename part ids: seeds depend on them.
- Keep English and French strings in step (`web/js/i18n.js`).
- Before finishing: `cargo test`, `cargo clippy`, `node --test tests/*.test.mjs` (contrast checks for the glass theme).
