# Accessibility and privacy

## Accessibility

The studio aims for WCAG 2.2 AA:

- Day and night themes whose contrast is tested, including through the glass panels.
- Full keyboard use, visible focus and labelled controls.
- Sliders as an alternative to dragging.
- **Calm mode**, which stops animation and removes transparency.
- Follows system settings for reduced motion, transparency, contrast and forced colors where the webview reports them.

It has not had a screen-reader audit yet. [Reports are welcome](https://github.com/jonelleamio/elf-me/issues).

## Privacy

| What | Desktop app | Browser demo |
| --- | --- | --- |
| Photos you add | `workspace/inbox/` | Memory, gone when the tab closes |
| Elves on the sheet | `workspace/planche/` | Memory, gone when the tab closes |
| Game names and history | `workspace/.dice/game.json` | Site storage (IndexedDB) |
| Save PNG | Downloads folder | Browser download |

Neither uploads your images. They leave your computer only if you paste them into another tool yourself.
