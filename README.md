# 🎄 Elf-Me — printable elf cutouts from any photo

Turn a photo of anyone (you, family, friends, a classmate, your dog) into a Christmas elf sticker you can print and cut out. Faces and hair stay photographic; the body is illustrated and procedurally generated.

Elf-Me is a Rust desktop app ([Tauri](https://tauri.app)) with a small command line. No Python, Node, server or account is needed to use it.

> Ask before printing someone else's face.

## Install

1. Install Rust from [rustup.rs](https://rustup.rs/).
2. Install your system's webview tools:
   - **macOS:** `xcode-select --install`
   - **Windows:** Microsoft C++ Build Tools (WebView2 ships with Windows 11)
   - **Linux:** see [Tauri prerequisites](https://tauri.app/start/prerequisites/)
3. From this folder:

```bash
cargo run
```

The first build takes a few minutes.

## Make an elf

1. **Add a photo:** copy any picture and click *Paste from clipboard*, drop a file on the Photos panel, or click *Add a photo file*.
2. **Fit the head:** drag it, or focus the preview and use arrow keys, `+` `−` and `[` `]`. Try *Remove background* for plain walls.
3. **Pick an elf:** click *New random elf*, type a seed, or choose parts. Lock a choice to keep it between rolls.
4. **Print:** *Add to sheet*, open *A4 sheet*, choose 4, 6, 8 or 9 per page, then *Print*.

## Using an image AI (optional)

The studio's own PNG is already print-ready and keeps the face pixel for pixel. An image AI can only smooth the join between photo and drawing, and may still change details.

1. Click **Copy image**, open a **new chat**, and paste it.
2. Open *Prompt for an image AI*, click **Copy prompt**, paste and send.
3. Compare the face with your original. If it drifted, start another new chat rather than asking for corrections.
4. Drop the downloaded result on the *A4 sheet*.

One elf per chat keeps earlier faces and outfits from leaking into the next one. The wording lives in `web/js/prompt.js` and follows [OpenAI's image prompting guide](https://developers.openai.com/api/docs/guides/image-prompting): change only one thing, and list what must stay.

## Seeds (procedural elves)

Every elf comes from a short text seed such as `frost-pine-0421`. The same seed gives the same elf, and there are over a trillion combinations. Manual changes, locks, hand tone and the photo are not stored in the seed.

Each part is chosen independently, so adding new art changes only the seeds that roll the new part. Renaming or removing a part id, or changing the hashing in `web/js/look.js`, changes existing seeds.

## Command line

```bash
cargo run -- grab --label "sam"                      # photo from the clipboard
cargo run -- grab --file ./photo.png --label "sam"   # photo from a file
cargo run -- grab --file ./p.png --crop 40,10,300    # x,y,size crop
cargo run -- status                                  # JSON list of photos and elves
cargo run                                            # open the studio
```

Add `--workspace <folder>` to any command to use another folder.

## For AI agents

- Run commands from the repository root.
- `grab` prints the saved path and exits. `status` prints JSON.
- `cargo run` opens a window and blocks, so run it in the background. Do not open a second one; an open studio picks up new photos within a few seconds.
- There is no HTTP server or port.
- Ready-made commands: `.claude/commands/elf-me.md`, `.github/prompts/elf-me.prompt.md`, `.agents/skills/elf-me/SKILL.md`.

## Add your own art

1. Add an SVG to `web/assets/elf/<slot>/`, using the same `viewBox` as its neighbours.
2. Add an entry to that slot in `web/assets/elf/manifest.json` with `id`, `en`, `fr` and `file`.
3. Rebuild with `cargo run`.

Colors are written as `style="fill:var(--primary,#d62828)"`. Available names: `primary`, `secondary`, `accent`, `skin`, `sleeve-left`, `sleeve-right`, `tights-a`, `tights-b`.

## Accessibility

The studio aims for WCAG 2.2 AA: contrast-checked glass themes (day and night), full keyboard use, visible focus, labelled controls, single-pointer alternatives to dragging, and a *Calm mode* that stops animation and removes transparency. It also follows the system's reduced-motion, reduced-transparency, increased-contrast and forced-colors settings where the webview reports them. It has not yet had a screen-reader audit, so reports are welcome.

## Privacy

Photos stay on your computer in `workspace/` (ignored by Git). The app sends nothing anywhere. *Save PNG* writes to your Downloads folder.

## Project layout

| Path | What it holds |
| --- | --- |
| `src/` | CLI, file handling and Tauri commands |
| `web/` | The UI: HTML, CSS and plain JavaScript modules |
| `web/assets/elf/` | Elf parts (SVG) and `manifest.json` |
| `tests/` | UI logic and contrast tests |

```bash
cargo test
node --test tests/*.test.mjs   # optional, needs Node
```

## License

See [LICENSE](LICENSE).
