---
description: Add a photo and open the Elf-Me desktop studio
---

Execute the `elf-me` Rust binary in this workspace:

- If a file path is provided: `cargo run -- grab --file "<path>"`
- Otherwise grab from the OS clipboard: `cargo run -- grab`
- Open the studio with `cargo run` (in the background), unless it is already open.

Confirm that the new photo appears in the studio so the user can adjust the head and hat, roll an elf, and print the A4 sheet.
