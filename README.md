# Elf-Me (Rust, Zero Python)

A cross-IDE (`Claude Code`, `VS Code Copilot`, `IntelliJ Copilot`, `Codex`) workflow and local web viewer written in **Rust** (`axum`, `arboard`, `image`, `clap`, `tokio`).

## Quick Start

```bash
cd elf-me-rs
cargo run -- grab --label "camille"
cargo run -- serve --port 3333
```

## Slash / Skill Commands Included
- **Claude Code:** `.claude/commands/elf-me.md` (`/elf-me`)
- **VS Code & IntelliJ Copilot:** `.github/prompts/elf-me.prompt.md` (`/elf-me`)
- **Codex / Agent Skills:** `.agents/skills/elf-me/SKILL.md` & `AGENTS.md` (`$elf-me`)
