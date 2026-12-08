# Elf-Me

Elf-Me turns photos into printable elf cutouts. See `README.md` for the full guide.

## Use the app

1. Copy a photo to the clipboard, or provide an image file.
2. From the repository root, add it to the workspace:
   - Clipboard: `cargo run -- grab --label "<name>"`
   - File: `cargo run -- grab --file "<path>" --label "<name>"`
3. If the studio is not already open, run `cargo run` in the background. It opens a desktop window; there is no server or port.
4. In the studio, fit the head so the hair stays natural, roll or customize the elf, add it to the A4 sheet, and print.
