# Seeds: procedural elves

Like a world seed in a block-building game, a seed is a short text that decides every random part of an elf.

![The seed field with buttons to copy it, go back or roll a new elf](images/step-seed.png)

- The same seed always gives the same elf.
- Type any word, such as your name, to see its elf.
- **Copy seed** to share an outfit with a friend.

Your photo, hand tone, locked parts and manual changes are not part of the seed.

## How it works

Each part (hat, pose, tights and so on) is chosen on its own, by hashing the seed with the name of every option and taking the highest. So adding new art changes only the elves that pick the new part. Renaming or removing a part changes existing seeds.
