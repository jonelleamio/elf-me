# 🎄 Elf-Me — printable elf cutouts from any photo

Turn a photo of anyone (you, family, friends, a classmate, your dog) into a Christmas elf sticker you can print and cut out. Faces and hair stay photographic; the body is illustrated and procedurally generated.

Elf-Me is a Rust desktop app ([Tauri](https://tauri.app)) with a small command line. No Python, Node, server or account is needed to use it.

> Ask before printing someone else's face.

![The studio in night theme, showing a randomly generated elf with an empty space for a photo](docs/src/images/studio-night.png)

| Day theme | A4 sheet |
| --- | --- |
| ![The studio in day theme](docs/src/images/studio-day.png) | ![Six random elves laid out on an A4 page](docs/src/images/a4-sheet.png) |

**[Try it in your browser](https://jonelleamio.github.io/elf-me/demo/)** · **[Read the guide](https://jonelleamio.github.io/elf-me/)**

**Contents:** [Install](#install) · [Make an elf](#make-an-elf) · [Image AI](#using-an-image-ai-optional) · [Seeds](#seeds-procedural-elves) · [Command line](#command-line) · [AI agents](#for-ai-agents) · [Your files](#your-files-and-privacy) · [Troubleshooting](#troubleshooting) · [Development](#development)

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

The first build takes a few minutes. To update later, run `git pull` and then `cargo run`.

## Make an elf

1. **Add a photo** (PNG, JPEG or WebP): copy any picture and click *Paste from clipboard*, drop a file on the Photos panel, or click *Add a photo file*.
2. **Fit the head:** drag it, or focus the preview and use arrow keys, `+` `−` and `[` `]`. Try *Remove background* for plain walls.
3. **Pick an elf:** click *New random elf*, type a seed, or choose parts. Lock a choice to keep it between rolls.
4. **Print:** *Add to sheet*, open *A4 sheet*, choose 4, 6, 8 or 9 per page, then *Print* on A4 at 100% scale.

*Save PNG* and *Copy image* give you a single elf. *Fill a page with random elves* uses the current photo on every elf.

### Keyboard (with the elf preview focused)

| Keys | Action |
| --- | --- |
| Arrow keys (with Shift for bigger steps) | Move the head |
| `+` / `−` | Resize the head |
| `[` / `]` | Tilt the head |

`Tab` moves between controls, arrow keys switch between the *Studio* and *A4 sheet* tabs, and `Esc` closes dialogs.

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

## Your files and privacy

| What | Where |
| --- | --- |
| Photos you add | `workspace/inbox/` |
| Elves on the A4 sheet | `workspace/planche/` |
| *Save PNG* | Your Downloads folder |

`workspace/` is ignored by Git. The app sends nothing anywhere; an image leaves your computer only if you paste it into another tool yourself.

## Troubleshooting

| Problem | Try |
| --- | --- |
| "No image found in the clipboard" | Copy the picture itself rather than the file, or use *Add a photo file*. |
| The photo looks like a square | Keep *Soften photo corners* on, or use *Remove background* on a plain wall. |
| `serve` or port 3333 no longer works | The browser server was replaced by the desktop app. Run `cargo run`. |
| The build fails on a fresh machine | Check the webview tools under [Install](#install). |
| The image AI changed the face | Start a new chat, or skip the AI and print the studio's own PNG. |

## Development

### Project layout

| Path | What it holds |
| --- | --- |
| `src/` | CLI, file handling and Tauri commands |
| `web/` | The UI: HTML, CSS and plain JavaScript modules |
| `web/assets/elf/` | Elf parts (SVG) and `manifest.json` |
| `tests/` | UI logic and contrast tests, plus CLI integration tests |
| `docs/` | The guide website (mdBook) |

```bash
cargo test
cargo clippy --all-targets
node --test tests/*.test.mjs   # optional, needs Node
```

Opening `web/` through any static file server gives a browser preview for UI work. It keeps photos in memory only, and some desktop features are unavailable.

## License

GPL-3.0. See [LICENSE](LICENSE).
