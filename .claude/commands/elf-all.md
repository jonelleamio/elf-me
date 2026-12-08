---
description: Elf a whole local photo folder with one fresh asynchronous worker per picture
---

Follow `/elf-all <folder>` in the repository-root `AGENTS.md`.
Keep this chat as coordinator. Snapshot the selected folder's photos and launch
one fresh single-elf worker per picture, using the worker contract directly.
Before dispatch, ask once about seeds/randomness unless already stated. Accept
flexible name/seed mappings; recommend the shared structured format, show the
resolved assignments and randomize full outfits wherever no seed is supplied.
Return control after bounded asynchronous dispatch so the user can steer.
Report real outputs and notify the user when all jobs finish, including failures.
Do not assume nested-session or image-generation tools are available.

User input: $ARGUMENTS
