---
description: Add a photo from the clipboard (or a file) and open the Elf-Me desktop studio
---

Run the `elf-me` CLI from the repository root:

1. If the user referenced an image file, run:
   `cargo run -- grab --file "<path>" --label "<name>"`
   Otherwise (the user copied an image to the clipboard), run:
   `cargo run -- grab --label "<name>"`
2. Open the studio with `cargo run` in the background. If it is already open, do not start another.
3. Tell the user the photo is in `workspace/inbox/` and appears in the studio, where they can fit the head, roll an elf and print the A4 sheet.
