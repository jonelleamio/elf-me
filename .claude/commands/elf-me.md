---
description: Grab a colleague image from the OS clipboard (or file) into workspace/inbox and open the Rust Elf-Me Web Studio
---

Run the Rust `elf-me` CLI from the repository root (`elf-me-rs`):

1. If the user pasted or referenced an image file path, run:
   `cargo run -- grab --file "<path>" --label "<colleague_name>"`
   Otherwise (when the user copied a screenshot/image to clipboard), run:
   `cargo run -- grab --label "<colleague_name>"`
2. Ensure the local Rust web server is running on `http://127.0.0.1:3333`:
   `cargo run -- serve --port 3333` (if already running, do not spawn a duplicate).
3. Tell the user the image is in `workspace/inbox/` and ready in the browser at `http://127.0.0.1:3333` to customize the elf, copy the AI prompt, or add to the A4 sheet.
