---
name: elf-all
description: Turn every photo in a selected local folder into one elf each, coordinating fresh asynchronous workers while the main chat stays available for steering.
---

Follow `/elf-all <folder>` in the repository-root `AGENTS.md`, the source of truth.
Resolve the folder from the user's request before reading it. Snapshot only its
direct PNG, JPEG and WebP files, sorted by exact folder-relative filename, and
exclude hidden files, symlinks and generated outputs. Coordinate one fresh
single-elf worker per picture. Ask once about seeds or randomness unless already
stated; accept flexible name/seed mappings and recommend the shared structured
format for precision. Resolve each full outfit from its effective seed before dispatch.
Include only that picture and its resolved instructions in each worker.
Use bounded asynchronous dispatch and automatic completion notifications; return
control to the user after dispatch. Track steering, failures and real outputs,
then notify the user when all jobs are terminal. Do not invoke the `/elf-me`
dispatcher recursively inside workers or assume unavailable host tools.
