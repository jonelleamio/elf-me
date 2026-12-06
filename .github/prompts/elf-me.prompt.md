---
description: Grab an image into workspace/inbox and launch the Rust Elf-Me Studio web viewer
---

Execute the `elf-me` Rust binary in this workspace:

- If a file path is provided: `cargo run -- grab --file "<path>"`
- Otherwise grab from OS clipboard: `cargo run -- grab`
- Start or keep running the web studio: `cargo run -- serve --port 3333`

Confirm that the new colleague image appears in the web studio (`http://127.0.0.1:3333`) so the user can adjust hair/head/hat, copy the prompt for Gemini/AI, or drop elves into the A4 planche.
