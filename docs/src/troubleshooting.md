# Troubleshooting

| Problem | Try |
| --- | --- |
| "No image found in the clipboard" | Copy the picture itself rather than the file, or use **Add a photo file**. |
| The photo looks like a square | Keep **Soften photo corners** on, or use **Remove background** on a plain wall. |
| `serve` or port 3333 no longer works | The browser server was replaced by the desktop app. Run `cargo run`. |
| The build fails on a fresh machine | Check the webview tools under [Install](install.md). |
| The image AI changed the face | Start a new chat, or print the studio's own PNG. |
| Copy image fails in the browser demo | Use **Save PNG**, or install the desktop app. |

## Recover a game

If Dice of Destiny can't save a turn, pause the physical exchange. Use **Reload game** to see which action was saved. If you have the game open in several tabs or windows, continue in just one.

- **Desktop.** Check that you can write to the workspace and have free disk space. If the game file is damaged, close the app and make a private backup of `workspace/.dice/game.json`. Restore a known good copy, or move the damaged file aside to start a new game. The file contains player names.
- **Browser demo.** Use the same browser profile and allow site storage. Clearing site data or ending a private browsing session can erase the game. The desktop and browser games are separate.
