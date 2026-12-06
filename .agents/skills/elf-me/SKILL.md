---
name: elf-me
description: Grab a colleague image into workspace/inbox and launch the Rust Elf-Me web studio for custom elf cutouts and A4 auto-layout.
---

Use the Rust `elf-me` CLI (`cargo run -- ...`):

1. Run `cargo run -- grab` (or `--file <path> --label <name>`) to ingest the image into `workspace/inbox/`.
2. Start the web UI with `cargo run -- serve --port 3333` if not already running.
3. Guide the user to `http://127.0.0.1:3333` to customize the elf, copy the prompt for external image generation, and drag-and-drop finished elves into the A4 sheet.
