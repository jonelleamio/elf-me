# Let the AI do it

Want the least effort? Give the agent your photos, answer the seed question, and
let it make one elf per picture. No outfit customization is required.
For the local, no-AI route, use [the studio tutorial](first-elf.md) instead.

## 1. Give it one photo or a folder

Attach one picture and run `/elf-me`, or give its path:

```text
/elf-me ./workspace/inbox/sam.jpg
```

For a whole local folder:

```text
/elf-all ./workspace/inbox
```

The batch uses PNG, JPEG and WebP files directly inside that folder, without
subfolders, hidden files or symlinks. One picture means one elf. If several
people appear in a picture, tell the agent which person to use.

These are agent commands, not `cargo` commands. Your host needs image-generation
tools, fresh asynchronous workers and completion notifications. Selected photos
go to the image provider; generation may use credits and change facial details.

## 2. Answer one seed question

The agent asks whether you have a seed or want random elves. If you already said
either, it does not ask again. For the easiest route:

```text
No seed, randomize all the outfits. No customization.
```

It chooses and records a random seed for each photo, randomizing the full outfit
and colors. You do not have to choose hats, poses or accessories. No names are
printed on the elves unless you ask.

Have a seed? Give a word, number or phrase. For a batch, “use winter party 2026
as the batch seed” produces varied outfits derived from that seed and each exact
filename. Adding another file does not shift the existing assignments. To share
one outfit, say “use the same seed frost-pine-0421 for everyone.”

Seeds reproduce the studio's procedural outfit with the same generator/art,
not the face, fitting, name or exact AI-rendered image. The agent resolves seeds
using the app's generator, then gives the design to each worker. AI may still
miss details. Keep [the studio](first-elf.md) for exact photographic pixels.

## 3. Optionally add names or a precise mapping

Use your own words, a table, CSV, JSON or YAML. For example:

```text
IMG_1234.jpg is Sam. Use frost-pine-0421 for that photo.
IMG_5678.jpg is Alex; random outfit.
```

A name labels the person and output; it is not automatically a seed or jersey
text. A seed selects an outfit, not a person. Filenames can carry either:

| Filename | Meaning |
| --- | --- |
| `name=Sam.jpg` | Name Sam; seed still random unless supplied elsewhere |
| `seed=frost-pine-0421.jpg` | Outfit seed; no person name supplied |
| `name=Sam__seed=frost-pine-0421.jpg` | Both name and seed |

Other conventions work too: tell the agent “all these filenames are seeds” or
“filenames are people's names.” It asks when the meaning is ambiguous.

For maximum precision, paste a mapping like this into the chat:

```yaml
batch_seed: winter-party-2026
photos:
  - file: IMG_1234.jpg
    name: Sam
    seed: frost-pine-0421
  - file: IMG_5678.jpg
    name: Alex
  - file: IMG_9012.jpg
    name: Jo
```

Sam gets the explicit seed; Alex and Jo get separate seeds derived from the
batch seed and their filenames. Omit `batch_seed` for random outfits wherever
no per-photo seed exists. Use exact filenames, including extensions.
This is a recommended chat structure, **not a required file or CLI format**.
Structured batch seeds are also welcome:

```yaml
batch_seed:
  event: winter-party
  year: 2026
  group: north
```

The seed is a stable input to the generator, not an instruction to draw an event,
year or group label. The agent can interpret other mapping structures; it shows
the resolved file/name/seed table before launching and asks about conflicts or
unmatched files rather than guessing.

Explicit per-photo mappings override filename fields, then the batch seed, then
random generation. “Ignore filename seeds and randomize everyone” overrides those
defaults. Seeds are normalized like the studio: trimmed, lowercased, whitespace
changed to hyphens and limited to 48 characters; the agent reports meaningful
changes. Batch derivation uses a hash so long phrases do not erase file identity.

## 4. Keep chatting while workers run

Each elf gets a fresh context containing only its photo and resolved design.
Raw-photo creation defaults to a playful, softly shaded and textured illustration
with exaggerated elf proportions, not a realistic costume or flat clip art.
You can request another style. For multiple photos, the main chat starts one
pilot and asks you to review it before continuing with up to three workers at a
time. It pauses new dispatches if a worker reports a style or print-layout
problem or cannot inspect them, and stays available while workers run.
You can add a photo, change queued instructions or stop a job. A generation
already running may be too late to change; replacements need approval.

The coordinator shares real files and their effective seeds as they finish,
then notifies you when all jobs are completed, failed, cancelled or blocked.
Imported batch filenames contain the job ID, seed and name; revisions have
distinct filenames and recorded provenance. Once a result is saved and verified
locally, its unchanged source photo is moved from
`workspace/inbox/` to `workspace/inbox/elfed/`. Failed jobs, changed photos and
remote-only results stay in the inbox, as does the pilot source until your
decision; other source folders require permission before modification. Archiving
does not mean the result is approved for print.

## 5. Print when ready

Download the results and drop them on the studio's [A4 sheet](printing.md), unless
the agent confirms it already imported them. Check the faces before printing.
Printing is never automatic.

Already have a finished studio composite? Ask only to polish its photo/drawing
join and include the copied **Prompt for an image AI**. Its existing outfit is
preserved instead of randomized; see [image AI](image-ai.md).
