# Use an image AI (optional)

For the full photo-to-elf workflow, follow [Let the AI do it](agent-tutorial.md):
random outfits by default after one seed question, with optional names and
per-photo or batch seeds. This page also covers polishing existing composites.

You don't need this. The studio's own PNG is print ready and keeps the face pixel for pixel. An image AI can smooth the join between photo and drawing, but may change details.

1. Add a photo, then click **Copy image**.
2. Open a **new chat** in your AI tool and paste the image.
3. Open **Prompt for an image AI**, click **Copy prompt**, paste and send.
4. Compare the face with your original.
5. Drop the result on the [A4 sheet](printing.md).

## One photo with `/elf-me`

Attach one target photo and invoke `/elf-me`, or give a local file:

```text
/elf-me ./workspace/inbox/sam.png
```

It automatically makes exactly one elf in a fresh worker context with only that
photo and the job instructions. No previous faces or conversation are copied.
It first asks whether you have a seed or want a random outfit, unless you
already said so. Without a seed, the full outfit is randomized; no customization
is needed. No lettering is added unless requested. The background stays white.
Raw-photo creation defaults to a playful, softly shaded and textured illustration
with exaggerated elf proportions, not a realistic costume or flat clip art.
You can request a different style. No manual studio work is needed.

## A folder with `/elf-all`

```text
/elf-all ./workspace/inbox
```

The batch coordinator snapshots PNG, JPEG and WebP files directly inside the
selected local folder, excluding hidden files and symlinks and not recursing into
subfolders. One picture means one worker and one elf. It does not clone a
repository or automatically include files added after dispatch.

Identify the subject when a photo contains several people. To preserve an
existing studio design, supply its composite and copied **Prompt for an image AI**
instead of requesting a new design.

The seed question is asked once for the batch. Give names or seeds in filenames,
ordinary language or a mapping; see the [tutorial examples](agent-tutorial.md#3-optionally-add-names-or-a-precise-mapping).

The main chat coordinates fresh workers with only their selected images and job
instructions. For multiple photos it first starts one pilot and asks you to review
it before continuing with up to three active workers by default. It pauses new
dispatches when a worker reports a style or print-layout problem or cannot
inspect them. The chat remains available for adding preferences, stopping jobs
or adding photos.
Updates apply to queued jobs and are forwarded to active workers; an image
request already running may be too late to change. Replacements need approval
and a fresh context.

Workers notify the coordinator automatically. It shares saved outputs, surfaces
failures, and reports final completed/failed/cancelled/blocked counts when all
jobs finish. An idle worker alone does not mean an elf is ready. Download the
results and drop them on the A4 sheet unless the agent confirms it imported them.
Imported batch filenames contain the job ID, seed and name; revisions have
distinct filenames and recorded provenance. After a local result is verified,
its unchanged inbox photo moves to `workspace/inbox/elfed/`; the pilot source
stays until your decision. Failed jobs and changed photos remain in the inbox.
Other source folders require
permission before modification. Review results before printing.

This needs image-generation tools and asynchronous worker notifications.
Copilot App supports nested child chats; other hosts may provide background
subagents instead. If neither is available, use the manual new-chat workflow
above. The CLI does not render elves or manage workers.

Image AI sends selected photos to the provider, may use credits and may alter
faces. For local batches without AI, **Fill a page with random elves** uses the
current photo throughout a page and preserves its photographic pixels.

## What helps

- **One elf per chat.** Earlier faces and outfits can carry over into the next picture.
- **Start again rather than correcting.** If the face drifted, open another new chat.
- **Remember where your photo goes.** Pasting it into an AI tool sends it to that company.
