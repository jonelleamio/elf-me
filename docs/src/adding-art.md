# Add your own art

Every part of an elf is an SVG file in `web/assets/elf/<slot>/`.

1. Add your SVG to a slot folder, using the same `viewBox` as the files beside it.
2. Add it to that slot in `web/assets/elf/manifest.json` with `id`, `en`, `fr` and `file`.
3. Run `cargo run`.

Write colors as variables so your part follows the chosen palette:

```xml
<path d="..." style="fill:var(--primary,#d62828)"/>
```

Available names: `primary`, `secondary`, `accent`, `skin`, `sleeve-left`, `sleeve-right`, `tights-a`, `tights-b`.

Check your work with `cargo test` and, if you have Node, `node --test tests/*.test.mjs`.
