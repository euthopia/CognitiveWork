# Logo source

The mark, wordmark and lockups are drawn by code, so a change is a reviewed diff and every file
regenerates the same way:

```bash
out=$(mktemp -d) && cp cw/brand/source/*.py "$out"/
python3 "$out/symbol.py" "$out"     # symbol.svg, symbol-small.svg
python3 "$out/compose.py" "$out"    # lockups, app icons, symbol-green.svg
```

`symbol.py` builds the "Done" mark from solid shapes, and `wordmark.py` draws the custom
"cognitivework" letters. `compose.py` lays out the lockups and app-icon tiles in the brand
colours. Copy the results into `cw/brand/assets/svg/`, then render the PNG and `.icns` files as
described in `cw/brand/README.md`.
