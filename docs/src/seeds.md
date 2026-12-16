# Seeds: procedural elves

Like a world seed in a block-building game, a seed is a short text that decides every random part of an elf.

![The seed field with buttons to copy it, go back or roll a new elf](images/step-seed.png)

- The same seed always gives the same elf.
- Type any word or number, such as your name or `4207`, to see its elf.
- **Copy seed** to share an outfit with a friend.
- Choose a part, keep a locked part through a roll or move the hat, and the seed becomes a 24-digit number that reproduces your customized elf.

Your photo and hand tone are not part of the seed.

## Using seeds with an AI agent

`/elf-me` and `/elf-all` ask once whether you have seeds or want random outfits.
You can supply a seed per photo, a batch seed for varied outfits, or one shared
seed for matching outfits. Names and seeds may come from filenames or a mapping.
Follow [the AI tutorial](agent-tutorial.md) for examples and precedence.

The agent uses this generator to resolve the outfit before dispatching workers.
The same effective seed reproduces procedural choices for the same art/generator,
not identical AI pixels or guaranteed facial fidelity. AI rendering may vary.

## How it works

Each part (hat, pose, tights and so on) is chosen on its own, by hashing the seed with the name of every option and taking the highest. So adding new art changes only the elves that pick the new part. Renaming or removing a part changes existing seeds. Customized 24-digit seeds store each part's position in `manifest.json`, so add new parts at the end of their list.
