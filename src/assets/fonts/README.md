# Self-hosted font subsets

All faces are subset to `U+0020-007E, U+00A0-00FF, U+2013-2014, U+2018-201D,
U+2026, U+2039-203A, U+2192, U+2042` (Latin-1 + publishing punctuation + the
arrow → and the asterism ⁂ the design uses) with layout features
`smcp, c2sc, onum, tnum, liga, kern` retained:

```
uvx --with brotli --from fonttools pyftsubset <font> \
  --unicodes="U+0020-007E,U+00A0-00FF,U+2013-2014,U+2018-201D,U+2026,U+2039-203A,U+2192,U+2042" \
  --layout-features+="smcp,c2sc,onum,tnum,liga,kern" \
  --flavor=woff2 --output-file=<out>.woff2
```

The Source Serif 4 variable fonts were additionally instanced before
subsetting (`fonttools varLib.instancer <vf>.ttf wght=400:700 opsz=20`) to
restrict the weight axis to the range the design uses and pin the optical
size at its default (20), keeping the pair inside the font budget.

smcp retention is verified for EB Garamond
(`uvx --with brotli --from fonttools ttx -t GSUB -o - <woff2> | grep -c smcp` ≥ 1) —
the Google Fonts variable build of EB Garamond *lacks* true small caps, which
is why the upstream EBGaramond12 cut is used instead.

## Faces, sources, licenses

| File | Size | Upstream source | License |
|---|---|---|---|
| `EBGaramond-Regular.woff2` | 41 KB | <https://github.com/octaviopardo/EBGaramond12/raw/master/fonts/ttf/EBGaramond-Regular.ttf> | [OFL 1.1](https://github.com/octaviopardo/EBGaramond12/blob/master/OFL.txt) |
| `EBGaramond-Italic.woff2` | 43 KB | <https://github.com/octaviopardo/EBGaramond12/raw/master/fonts/ttf/EBGaramond-Italic.ttf> | OFL 1.1 (same) |
| `SourceSerif4Variable-Roman.woff2` | 40 KB | `source-serif-4.005_Desktop.zip` → `VAR/SourceSerif4Variable-Roman.ttf`, <https://github.com/adobe-fonts/source-serif/releases/tag/4.005R> | [OFL 1.1](https://github.com/adobe-fonts/source-serif/blob/release/LICENSE.md) |
| `SourceSerif4Variable-Italic.woff2` | 33 KB | `source-serif-4.005_Desktop.zip` → `VAR/SourceSerif4Variable-Italic.ttf` (same release) | OFL 1.1 (same) |
| `IBMPlexMono-Regular.woff2` | 14 KB | `ibm-plex-mono.zip` → `fonts/complete/ttf/IBMPlexMono-Regular.ttf`, <https://github.com/IBM/plex/releases/tag/%40ibm%2Fplex-mono%401.1.0> | [OFL 1.1](https://github.com/IBM/plex/blob/master/LICENSE.txt) |
| `IBMPlexMono-Italic.woff2` | 15 KB | `ibm-plex-mono.zip` → `fonts/complete/ttf/IBMPlexMono-Italic.ttf` (same release) | OFL 1.1 (same) |
| `IBMPlexMono-SemiBold.woff2` | 14 KB | `ibm-plex-mono.zip` → `fonts/complete/ttf/IBMPlexMono-SemiBold.ttf` (same release) | OFL 1.1 (same) |

**Total: ~201 KB** (budget ≤ 300 KB).

These files live under `src/assets/` (not `public/`) so Vite emits them with
hashed, base-path-safe URLs; `src/styles/fonts.css` owns the `@font-face`
rules and the `size-adjust` metric fallbacks (method documented there).
