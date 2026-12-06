# Elf-Me (`$elf-me` / `/elf-me`) — Rust Edition

This repository provides a **Python-free Rust CLI + Axum Web Studio** for creating desk elf cutouts of colleagues.

## Workflow
1. Copy a colleague's photo/screenshot to clipboard (or pass `--file <path>`).
2. Run `cargo run -- grab --label "<name>"` to save into `workspace/inbox/`.
3. Run `cargo run -- serve --port 3333` to open the web studio (`http://127.0.0.1:3333`).
4. In the browser:
   - Drag the head/hair over the elf body so hair stays natural (no oval mask).
   - Randomize or customize tunic, hat, tights, accessory, and hat tilt.
   - Click **Copy Image + Prompt** to paste into Gemini/another image AI, or click **Ajouter à ma planche**.
   - In **2. Planche A4**, drag-and-drop generated elves for automatic A4 page layout and printing.
