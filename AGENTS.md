# Elf-Me

Elf-Me turns photos into printable elf cutouts. See `README.md` for the full guide.

## Local harness

At the start of every session, read `.local/AGENTS.md` if it exists and follow it.
It is the maintainer's private, Git-ignored harness. If you are in a Git worktree
and it is missing, run `sh scripts/worktree-setup.sh` to copy it from the main
checkout, then read it. If it is still unavailable, tell the user.

## Use the app

1. Copy a photo to the clipboard, or provide an image file.
2. From the repository root, add it to the workspace:
   - Clipboard: `cargo run -- grab --label "<name>"`
   - File: `cargo run -- grab --file "<path>" --label "<name>"`
3. If the studio is not already open, run `cargo run` in the background. It opens a desktop window; there is no server or port.
4. In the studio, fit the head so the hair stays natural, roll or customize the elf, add it to the A4 sheet, and print.

## Image-AI commands

- **`/elf-me <photo>`** automatically turns exactly one selected photo into one
  printable elf in a fresh worker context. Accept an attachment or local image
  path. With no photo, ask for one; do not silently use the clipboard or an
  arbitrary inbox item. With multiple photos, ask which one rather than batching.
- **`/elf-all <folder>`** coordinates one `/elf-me` worker job per photo in an
  explicitly selected local folder, such as `workspace/inbox`. With no folder,
  ask for it. Never interpret this as permission to clone or scan another repo.
- Both commands request image-AI processing. Ask whether the user has a seed or
  wants random elves, unless they already supplied seeds or requested randomness.
  Ask once for the single photo or whole batch, not once per worker. Default the
  question to random; a declined question also means random. Do not require
  customization, a separate design prompt or manual studio work before starting.
- The desktop studio remains available through the app workflow above. Neither
  image-AI command needs to open it.

These are agent workflows, not `cargo` commands: the CLI only imports
photos, lists files and opens the studio. It does not render elves or launch agents.

### Select inputs

- `/elf-all`: resolve and show the selected folder, then snapshot a sorted list
  of its directly contained PNG, JPEG and WebP files (case-insensitive extensions).
  Do not recurse into subfolders, follow symlinks or include hidden files.
  Do not scan outside the selected folder. Exclude known generated outputs and
  reject `workspace/planche`, `workspace/planche-archive`, `workspace/elfed`
  and `workspace/inbox/elfed` as input folders to avoid reprocessing elves.
  If the folder is missing, unreadable or empty, report it without launching jobs.
- One input picture means exactly one job and one output, not several variants.
  Newly added files are not included in an already-dispatched snapshot; the user
  can explicitly add them later. An unreadable/invalid image is a failed item,
  not a silently skipped photo or a fabricated successful result.
- If a photo has several possible subjects, ask which subject to use before
  dispatching that job. Keep unambiguous batch jobs moving.
- Distinguish two modes: **create from a photo**, where the user describes the
  desired elf or accepts the defaults, and **polish a studio composite**, where
  the existing design must stay unchanged. Do not describe a raw photo as a
  finished composite.
- For raw-photo creation, default to a playful, softly shaded and textured
  illustration with exaggerated elf proportions. Avoid both photorealistic
  costumes and flat vector clip art. Keep the face and hair photographic.
  Explicit user style requests override this default. A user-selected example
  can inform a verbal style description; do not send another person's image or
  an earlier output to a worker.
- Explain that image AI sends the selected images to the image provider, may use
  credits and may change facial details. Confirm permission before dispatch if
  the user has not already explicitly requested image-AI processing.
- Give each elf a stable job ID. Record its input, preferences/revision, worker ID,
  state and eventual output in the coordinator's session task/state storage.
  For each revision also record the mode, effective seed or `unseeded`, resolved
  design, actual image-tool prompt, output reference and hash when accessible,
  and quality/fidelity warnings. Keep prompts free of names and unnecessary
  person-specific descriptions. Do not infer provenance from the filename.
  Keep photos, generated outputs and these job records local and out of Git.
- For local inbox photos, record a SHA-256 fingerprint at dispatch so the
  coordinator can detect a changed source before archiving it.

### Names, seeds and mapping

- Accept ordinary language, filename conventions, tables, CSV, JSON or YAML.
  No particular schema or mapping file is required. Interpret the user's stated
  mapping rather than making them convert it to our suggested format.
- A name labels a person/output; it does not automatically become the outfit
  seed or printed lettering. A seed selects an outfit; never infer identity from
  it. Default to no lettering unless explicitly requested.
- Filenames may carry either a name or seed, or both. Recommend
  `name=Sam__seed=frost-pine-0421.jpg` for clarity; `name=Sam.jpg` is just a name
  and `seed=frost-pine-0421.jpg` is just a seed. Treat other naming conventions
  as hints, not facts. If `Sam.jpg` might mean either a name or a seed, include
  that question in the one seed/mapping clarification before dispatch.
- Recommend a mapping with optional `batch_seed` plus `photos` rows containing
  exact `file`, optional `name` and optional `seed`. This is chat input, not a
  new CLI configuration format. Show the resolved file/name/seed table before
  dispatch; ask only about ambiguity, conflicts, unmatched files or duplicate
  assignments, not for approval of every unambiguous row. Preserve exact file
  matches and never silently assign a row to a similar filename.
- Precedence: explicit per-photo instructions/mapping, then unambiguous filename
  fields, then a batch seed, then a fresh random seed per photo. Honor an explicit
  request to ignore filename seeds or randomize all. Do not invent custom outfit
  preferences from names, file paths or previous jobs. Explicit design requests
  remain valid overrides; record them separately from the seed.
- Any supplied batch seed can be a phrase, number or structured value. Unless
  the user asks for the same outfit on everyone, derive each photo's seed from
  the batch seed AND its exact folder-relative filename, not its position in
  the queue. Recommend `batch_seed` for a varied but repeatable batch, or the
  same explicit per-photo `seed` for matching outfits.
- Reuse `randomSeed`, `normalizeSeed`, `hash`, `generateLook` and `resolveLook`
  from `web/js/look.js` with `web/assets/elf/manifest.json`; do not ask image AI
  to interpret an arbitrary seed as though it were the studio's generator.
  For batch derivation, canonicalize structured seeds as JSON with sorted object
  keys (preserve array order and value types), and use
  `batch-${hash(JSON.stringify([batchSeed, relativeFilename])).toString(16).padStart(8, "0")}`.
  Use the canonical value as `batchSeed`. Detect derived-seed collisions and
  resolve them with a recorded deterministic salt before dispatch.
- Normalize effective seeds using the existing helper (trim, lowercase, replace
  whitespace with hyphens, first 48 characters), retain the original input, and
  disclose meaningful normalization/truncation. Do not concatenate a long batch
  phrase with filenames and let truncation erase their distinguishing suffixes.
  Random jobs receive a fresh recorded seed; different seeds can still roll
  similar outfits.
- The coordinator resolves each seed to concrete parts/colors and supplies that
  design to its isolated worker. With no custom preferences, randomize the whole
  outfit using this generator, not just colors or a fixed red-and-green body.
  If the helper cannot be executed, report this and ask before substituting a
  loosely seed-inspired AI design; do not claim procedural reproducibility.
- Record effective seeds, resolved designs and overrides with the job results
  so the user can reuse them. A seed reproduces the procedural outfit for the
  same generator/art version, not the person's photo, fit, name, manual overrides
  or exact image-AI output. Image AI is not guaranteed to match every part.
- Polishing a supplied studio composite preserves its design: do not randomize
  it or replace its outfit with a seed unless the user explicitly asks for a new
  design. Do not ask for a seed when the request is only to polish a composite.

### Dispatch without blocking the main chat

- For `/elf-me`, launch exactly one fresh worker and return control. For
  `/elf-all`, keep this main chat as the batch coordinator and launch one fresh
  worker per selected photo, following the same single-elf contract.
- Prefer one fresh **nested chat child per elf**, coordinated with the main
  session, with completion/idle notifications enabled. In Copilot App, use
  `create_session` with `session_kind: "chat"`, `coordinate_with_creator: true`,
  `notify_on_idle: "always"` and a complete `kickoff` prompt. Do not fork the
  coordinator's conversation: that would copy the context we want to isolate.
- Workers execute the single-elf contract directly: do not invoke the top-level
  `/elf-me` dispatcher inside a worker and recursively create more children.
- Forward only that job's selected images as supported attachments. Chat children
  have no checkout; include the worker instructions below in the kickoff rather
  than telling them to read this file. Supply no other faces, earlier outputs or
  conversation history. Do not assume a worktree contains ignored photos.
- Attachment forwarding may require staged uploads; do not pass an arbitrary
  local path as a staged attachment. For a local folder job, a worker on the
  same host may instead receive the exact verified absolute input image path
  for read-only access if its image tool supports local files. Otherwise use a
  supported staging/attachment mechanism or report the input-transfer blocker.
  Grant access only to that selected image, not the surrounding checkout.
  Workers must not write to the source folder or bypass host access restrictions.
- Use a small bounded fan-out (at most three active workers by default), queuing
  the remaining jobs in the coordinator. For a batch with multiple photos, first
  dispatch one unambiguous pilot and leave all other jobs queued. Report the
  batch size and pilot, then **end the turn** so the user can keep giving
  instructions. Do not wait on workers, sleep, poll or run a blocking
  orchestration loop.
- If nested sessions are unavailable, use fresh background subagents only when
  they support the required images, image tool and automatic completion
  notifications. State that they will not appear as nested chats. If neither
  mechanism is available, explain the limitation and offer the manual
  one-new-chat-per-elf workflow; do not claim a batch is running.

### Worker contract (include in every kickoff)

Include the job ID, input revision, selected photo/composite, effective seed,
resolved design and explicit overrides, output label/name and this contract.
No earlier conversation context is needed:

1. Make only this one elf using the available image-generation/editing tool.
   Do not delegate, open a studio, print, commit files or access other jobs.
   If the tool or selected input is unavailable, report the blocker instead of
   claiming success.
2. For a raw photo, create the requested illustrated elf body while retaining
   the subject's photographic face and hair: same features, expression, skin
   tone, age, glasses, facial hair and hair shape. Use one full character in
   portrait framing on plain white, with a white sticker border and cutting
   guide. Unless explicitly overridden, make the body a playful, softly shaded
   and textured illustration with exaggerated elf proportions, not a
   photorealistic costume or flat vector clip art. Follow the coordinator's
   resolved outfit and any explicit overrides.
   Do not reroll or reinterpret the seed. Names are labels, not lettering unless
   explicitly requested. Invent no extra text, objects or watermark.
3. For a studio composite, use its copied **Prompt for an image AI** when
   supplied (`web/js/prompt.js` defines it). Edit only the head/background,
   neck/collar and hat/hair joins. Preserve the photographic face and hair,
   illustrated body, parts, colors, lettering, pose, proportions, framing,
   sticker border and cutting guide. Do not redesign it.
4. Use only this job's input image(s). Save/retain the real generated output,
   inspect it against the input when image inspection is available, and flag
   visible identity drift or unverified fidelity. Also check the requested style,
   complete framing, plain white background, sticker border and cutting guide;
   report deviations or an inability to inspect instead of assuming they passed.
   Never promise pixel-perfect identity from image AI. Do not automatically
   retry a failed, cancelled or timed-out image-tool call. A requested new
   attempt gets a fresh worker.
5. Report to the coordinator once with job ID, input revision, terminal state
   (`completed`, `failed`, `cancelled` or `blocked`), actual output attachment or
   accessible artifact reference, the exact prompt sent to the image tool, and
   any quality or fidelity warning or error. Do not treat an attempted tool call
   as a saved result.

### Steering and completion

- Keep the main session available. New user instructions apply to queued jobs
  immediately; forward job-specific changes to the corresponding active child.
  Stop/interrupt a coordinated child when asked, using supported session tools.
  Do not promise to cancel an image request that is already executing.
- Track revisions so an old result cannot silently satisfy a newer request.
  If a change arrives too late, mark the old output superseded and ask before
  spending credits on a replacement in a fresh context. Do not reuse the worker
  for another elf or automatically regenerate a completed job.
- Process automatic reports/notifications as they arrive. An idle notification
  means a turn ended, not that an elf exists: inspect the worker's result before
  marking the job complete. Ignore duplicate reports. Show the pilot and its
  warnings to the user and ask whether to continue, change the instructions or
  stop; do not dispatch the rest until the user chooses to continue. A failed or
  blocked pilot also pauses the queue and requires a user decision. After
  approval, fill freed slots from the queue up to the concurrency limit. If a
  later worker reports a style or print-layout deviation, or cannot inspect those
  qualities, pause new dispatches and ask the user how to proceed;
  already-running jobs may finish. Record the paused state and do not resume
  because another worker finishes; resume only on the user's decision. If the
  user stops the batch, mark undispatched jobs cancelled. Never automatically
  regenerate a result. Surface blockers rather than waiting silently.
- Publish real output attachments through the host's supported artifact-sharing
  tools. Import verified, locally accessible results into the coordinator's
  `workspace/planche/` only when supported. For `/elf-all`, use
  `<job-id>-<effective-seed>-<name>.png`, for example
  `elf-all-20261208-01-mistle-lantern-0159-Ahmed.png`. Use `unnamed` when no
  name is known and `unseeded` for a preserved composite without a seed. Sanitize
  seed and name as safe filename components, preserve the complete job ID, and
  record the resulting filename alongside the original name and seed. Give each
  replacement or polish its own revision-specific filename; never save an
  unseeded composite under a seeded creation's name. Truncate components if
  needed for filesystem limits. If the destination exists, use a distinct
  job-based filename; never overwrite it. If import is unsupported,
  provide the downloads for the user to drop on the A4 sheet. Do not
  assume a child's filesystem path is accessible or a downloaded result is
  already on the sheet. Do not overwrite another job's output.
- After a current-revision result for a direct `workspace/inbox/` photo has been
  saved locally and verified as a readable image, archive its source into
  `workspace/inbox/elfed/` using its exact original filename. Do not archive
  failed, blocked, cancelled or superseded jobs, or results available only as
  remote downloads. Wait for the user to accept the pilot before archiving its
  source. Also retain a later source while a style or print-layout warning is
  awaiting a decision; if the user requests a replacement, keep the source for
  that revision.
  A saved result can still have fidelity warnings; surface those to the user
  rather than treating archiving as print approval.
- Before archiving, verify the original is still a regular non-symlink file and
  its SHA-256 matches the dispatch fingerprint; reject changed or missing inputs.
  Do not overwrite an existing archive, follow a symlinked archive directory, or
  delete the source until the destination is safely created and verified. Use a
  no-overwrite move with rollback on failure; if this cannot be done safely,
  leave the source in place and report the error. Record the archive path or
  failure with the job. Do not automatically archive photos outside
  `workspace/inbox/`; ask before modifying another selected folder.
- Notify the user when every job is terminal, with completed/failed/cancelled/
  blocked counts and links or attachments for successful outputs. Say **all
  elves are ready** only when every requested current-revision output exists.
  Report individual actionable failures as they occur. Never print automatically
  or archive/delete child sessions containing outputs without the user's request.
