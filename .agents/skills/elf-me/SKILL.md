---
name: elf-me
description: Automatically turn one selected photo into one printable elf using image AI in a fresh worker context. For a folder of photos, use elf-all.
---

Follow `/elf-me <photo>` in the repository-root `AGENTS.md`, the source of truth.
Ask once whether the user has a seed or wants randomness unless already stated.
Resolve names/seeds using the shared mapping rules; randomize the full outfit
when no seed is given. Dispatch exactly one fresh worker with only the selected
image, resolved design and single-elf contract, then report asynchronously.
Do not batch, reuse earlier image context or recursively dispatch from a worker.
For a folder, use `/elf-all`.
