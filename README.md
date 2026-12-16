# 🎄 Elf-Me — printable elf cutouts from any photo

Turn a photo of anyone (you, family, friends, a classmate, your dog) into a Christmas elf sticker you can print and cut out. Faces and hair stay photographic; the body is illustrated and procedurally generated.

Elf-Me is a Rust desktop app ([Tauri](https://tauri.app)) with a small command line. No Python, Node, server or account is needed to use it.

> Ask before printing someone else's face.

![The studio in night theme, showing a randomly generated elf with an empty space for a photo](docs/src/images/studio-night.png)

| Day theme | A4 sheet |
| --- | --- |
| ![The studio in day theme](docs/src/images/studio-day.png) | ![Six random elves laid out on an A4 page](docs/src/images/a4-sheet.png) |

**[Try it in your browser](https://jonelleamio.github.io/elf-me/demo/)** · **[Read the guide](https://jonelleamio.github.io/elf-me/)**

**Contents:** [Install](#install) · [Make an elf](#make-an-elf) · [Dice of Destiny](#dice-of-destiny) · [Agent commands](#agent-commands-elf-me-and-elf-all) · [Image AI](#using-an-image-ai-optional) · [Seeds](#seeds-procedural-elves) · [Command line](#command-line) · [AI agents](#for-ai-agents) · [Your files](#your-files-and-privacy) · [Troubleshooting](#troubleshooting) · [Development](#development)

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

Choose the **[hands-on studio tutorial](docs/src/first-elf.md)** (local, no AI) or
**[Let the AI do it](docs/src/agent-tutorial.md)** (random elves, one fresh worker
per picture).

1. **Add a photo** (PNG, JPEG or WebP): copy any picture and click *Paste from clipboard*, drop a file on the Photos panel, or click *Add a photo file*.
2. **Fit the head:** badly framed photo? Click *Crop photo* and move or zoom the frame until the face and all the hair sit inside the dotted outline. Then drag the head, or focus the preview and use arrow keys, `+` `−` and `[` `]`. Try *Remove background* for plain walls.
3. **Pick an elf:** click *New random elf*, type a seed, or choose parts. Lock a choice to keep it between rolls.
4. **Print:** *Add to sheet*, open *A4 sheet*, choose 4, 6, 8 or 9 per page, then *Print* on A4 at 100% scale.

*Save PNG* and *Copy image* give you a single elf. *Fill a page with random elves* uses the current photo on every elf.

### Keyboard (with the elf preview focused)

| Keys | Action |
| --- | --- |
| Arrow keys (with Shift for bigger steps) | Move the head |
| `+` / `−` | Resize the head |
| `[` / `]` | Tilt the head |

`Tab` moves between controls, arrow keys switch between *Studio*, *A4 sheet* and *Dice of Destiny*, and `Esc` closes dialogs.

## Dice of Destiny

Play a Christmas gift exchange with two or more people and one wrapped gift each.
Open **Dice of Destiny** and enter names in seating order, moving to the right.
The wheel draws who opens next. The first opener skips the die and gets the
first roll in Santa's Last Chance. Pass the real gifts as directed on screen.

See the [host guide](docs/src/dice.md) for all six faces, two-player rules,
undo and how to resume a game. The browser demo saves the game in local site
storage. Reset the game to clear names and history.

## Agent commands: `/elf-me` and `/elf-all`

**One picture, one elf.** Use `/elf-me` with an attached photo or a local file:

```text
/elf-me ./workspace/inbox/sam.png
```

It asks whether you have a seed or want a random elf, then creates one printable
elf in a fresh worker context without earlier faces or conversation history.
No seed? The whole outfit is randomized, with no customization needed. No
lettering is added unless requested; the print background stays white.

**A whole folder, one elf per picture.** Use `/elf-all`:

```text
/elf-all ./workspace/inbox
```

The batch command snapshots PNG, JPEG and WebP files directly inside the selected
local folder, without scanning subfolders or including hidden files and symlinks.
It does not clone a repository. Each photo produces exactly one elf in its own
fresh worker. For group photos, identify which person to use. You can also supply
a studio composite and ask to polish only its photo/drawing joins.

The seed question is asked once per batch, not per worker. Say “randomize all”
to skip customization, give one batch seed for varied repeatable outfits, or
reuse a per-photo seed for matching outfits. Names label outputs; they do not
automatically become seeds or printed text.

Use natural language or any clear mapping. For precision, recommend filenames
like `name=Sam__seed=frost-pine-0421.jpg`, or paste:

```yaml
batch_seed: winter-party-2026
photos:
  - file: sam.jpg
    name: Sam
    seed: frost-pine-0421
  - file: alex.jpg
    name: Alex
```

Sam uses the explicit seed; Alex gets a seed derived from the batch seed and
filename. Without either, the agent picks a random seed. It shows the resolved
mapping and asks about ambiguity instead of guessing. This structure is optional
chat input, not a CLI configuration file. See the [AI tutorial](docs/src/agent-tutorial.md)
for filename-only seeds, arbitrary structured batch seeds and mapping precedence.

Raw-photo creation defaults to a playful, softly shaded and textured illustration
with exaggerated elf proportions, rather than a realistic costume or flat clip
art. You can request a different style. Polishing a studio composite preserves
its existing design instead.

The coordinator sends only the selected input and instructions to each fresh
worker. For a batch of multiple photos it starts one pilot and asks you to review
it before continuing; it then runs up to three workers at a time by default. It
pauses new dispatches if a worker reports a style or print-layout problem or
cannot inspect them.
The main chat stays available: “make the queued elves blue,”
“stop Sam's elf,” or “include this new photo too.” Changes cannot
necessarily stop an image request already running; replacement generations
need your approval.

Workers report back automatically. The coordinator shares the real output files
and reports the final ready/failed/cancelled/blocked counts. Downloaded images can
be dropped on the **A4 sheet**; automatic import is only used when the host can
access the saved results. Imported batch files include the job ID, outfit seed
and name; replacements and composite edits have distinct filenames and recorded
provenance. After a verified result is saved locally, its unchanged source photo
is moved from `workspace/inbox/` to `workspace/inbox/elfed/`; failed jobs and
changed photos stay in the inbox. The pilot source stays until your decision.
Other source folders are not modified without permission. Review each result
before printing: archiving is not approval.

This requires a host with image generation and asynchronous workers/notifications.
Copilot App can use nested child chats; other hosts may offer background subagents
instead. Without those tools, use one new image-AI chat per elf manually.
**These are agent workflows, not rendering CLI commands.** Image AI may use
credits, sends the selected photos to the provider, and can change facial details.
Use the studio's own PNGs when exact photographic identity is essential.
For a local page of variants using **one photo** without AI, use **Fill a page
with random elves** in the studio.

## Using an image AI (optional)

The studio's own PNG is already print-ready and keeps the face pixel for pixel.
`/elf-me` can create an elf directly from a photo; to preserve an existing studio
design instead, use image AI only to smooth the join between photo and drawing.
Either approach may change facial details.

1. Click **Copy image**, open a **new chat**, and paste it.
2. Open *Prompt for an image AI*, click **Copy prompt**, paste and send.
3. Compare the face with your original. If it drifted, start another new chat rather than asking for corrections.
4. Drop the downloaded result on the *A4 sheet*.

One elf per chat keeps earlier faces and outfits from leaking into the next one. The wording lives in `web/js/prompt.js` and follows [OpenAI's image prompting guide](https://developers.openai.com/api/docs/guides/image-prompting): change only one thing, and list what must stay.

## Seeds (procedural elves)

Every procedural studio outfit comes from a short seed such as
`frost-pine-0421` or any number, like `4207`. The same seed gives the same
outfit, and there are over a trillion combinations. Choosing a part, keeping a
locked part through a roll or moving the hat turns the seed into a 24-digit
number that reproduces the customized elf. Hand tone and the photo are not
stored in the seed. Agent workers receive the resolved seeded design, but image
AI does not guarantee identical pixels or perfect adherence to every part.

Each part is chosen independently, so adding new art changes only the seeds that roll the new part. Renaming or removing a part id, or changing the hashing in `web/js/look.js`, changes existing seeds. Customized 24-digit seeds store each part's position in `manifest.json`, so add new parts at the end of their list.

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
- Ready-made `/elf-me` and `/elf-all` entry points: `.claude/commands/`, `.github/prompts/`, `.agents/skills/`.
- Single-photo and asynchronous batch operating instructions live in [`AGENTS.md`](AGENTS.md).
- **Local harness (any tool).** `AGENTS.md` (and `CLAUDE.md`, which imports it)
  tells agents to read the Git-ignored `.local/AGENTS.md`.
  [`.worktreeinclude`](.worktreeinclude) lists ignored paths every new worktree
  needs; [`scripts/worktree-setup.sh`](scripts/worktree-setup.sh) copies them from
  the main checkout without overwriting. It runs:
  - on any `git worktree add` (Codex, Cursor, IDEs, terminal) after a one-time
    `git config core.hooksPath .githooks`;
  - natively in Claude Code, which reads `.worktreeinclude`;
  - on session creation in Copilot App via [`.github/github-app.yml`](.github/github-app.yml)
    (accept the repository configuration once);
  - manually: `sh scripts/worktree-setup.sh` from inside a worktree.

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
| Dice of Destiny names and history | `workspace/.dice/game.json` |
| Archived sheet elves | `workspace/planche-archive/` |
| *Save PNG* | Your Downloads folder |

`workspace/` is ignored by Git. The desktop app sends nothing anywhere. If you
request image-AI processing, the agent sends the selected images to that provider;
the same applies when you paste them into an external AI tool yourself.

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

The browser end-to-end check uses the Playwright version pinned in `package-lock.json`
(npm is test tooling only; the app has no runtime npm dependencies). CI runs it in
Chromium and WebKit:

```bash
npm ci                    # pinned Playwright
npm run e2e:install       # the Chromium and WebKit builds for that version
npm run e2e               # serves web/ on 127.0.0.1 and plays a full game
E2E_BROWSERS=chromium npm run e2e   # one engine only
```

The party die and the elf who spins the wheel use three.js, bundled locally into
`web/vendor/three.min.js` (MIT, licence alongside) so the app works offline and inside the
Tauri CSP. To update it, change the pinned `three` version in `package.json`, then run
`npm ci && npm run vendor:three`.

The elf is `web/assets/party/elf.glb` (300 KB), the CC0 KayKit Adventurers hooded
character by Kay Lousberg with its idle and cheer animations. The spin is posed in
`web/js/elf3d.js`: the elf grips the rim high on the wheel's right and pulls it down, its
arm placed with inverse kinematics. The source and licence are in
`web/assets/party/ELF-LICENSE.txt`. To rebuild it, clone the KayKit pack and run
`npm run build:elf -- <KayKit Characters/gltf folder>`.

The test uses fresh browser contexts and fictional names. Pass a URL
(`node tests/party.e2e.cjs http://127.0.0.1:8734/`) to test an already running server.

`node --test tests/*.test.mjs` also replays `tests/fixtures/dice-parity.json`, which
`cargo test` replays against the Rust engine. After changing game rules, regenerate it with
`node scripts/dice-parity.mjs > tests/fixtures/dice-parity.json`.

## License

GPL-3.0. See [LICENSE](LICENSE).
