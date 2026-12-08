---
name: elf-me
description: Add any photo to workspace/inbox and open the Elf-Me desktop studio for custom elf cutouts and A4 printing.
---

Use the Rust `elf-me` CLI (`cargo run -- ...`):

1. Run `cargo run -- grab` (or `--file <path> --label <name>`) to add the photo to `workspace/inbox/`.
2. Open the studio with `cargo run` in the background if it is not already open.
3. Guide the user to fit the head, roll or customize the elf (same seed, same elf), add it to the A4 sheet and print.
