# Command line and AI agents

Run these from the project folder.

```bash
cargo run -- grab --label "sam"                      # photo from the clipboard
cargo run -- grab --file ./photo.png --label "sam"   # photo from a file
cargo run -- grab --file ./p.png --crop 40,10,300    # x,y,size crop
cargo run -- status                                  # JSON list of photos and elves
cargo run                                            # open the studio
```

Add `--workspace <folder>` to use another folder.

## Notes for AI agents

- `grab` prints the saved path and exits. `status` prints JSON.
- `cargo run` opens a window and blocks, so run it in the background, and don't open a second one.
- An open studio picks up new photos within a few seconds.
- There is no HTTP server or port.

The repository includes `/elf-me` (one photo) and `/elf-all` (a local folder)
commands for Claude Code and GitHub Copilot, plus matching agent skills.
Their shared operating instructions are in the repository-root `AGENTS.md`.

For [batch image-AI work](image-ai.md#a-folder-with-elf-all), use
`/elf-all ./workspace/inbox`: one picture, one elf in a fresh asynchronous worker,
with the main chat coordinating. `/elf-me ./photo.png` handles just one photo.
This requires the host's image and worker tools; it is not a `cargo` subcommand.
`grab` imports a photo but does not generate an elf.
