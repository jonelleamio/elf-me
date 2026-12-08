---
description: Elf a whole local photo folder with one fresh asynchronous worker per picture
---

Follow `/elf-all <folder>` in the repository-root `AGENTS.md`.
Keep this chat as coordinator. Snapshot the selected folder's photos and launch
one fresh nested chat per picture, using the single-elf worker contract directly.
Before dispatch, ask once about seeds/randomness unless already stated. Accept
flexible name/seed mappings; recommend the shared structured format, show the
resolved assignments and randomize full outfits wherever no seed is supplied.
Enable completion notifications and return control after bounded dispatch so
the user can steer. Report real outputs and final counts when all jobs finish.
Do not assume unavailable tools or a CLI renderer.

User input: $ARGUMENTS
