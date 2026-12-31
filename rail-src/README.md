# The Loud Rail (source)
Not published (see `.assetsignore`). The site loads the built files in `assets/rail/`.

- `rail.js`: 3D scene and movement. Build: `npm i three@0.188.0 esbuild@0.28.2`, then
  `esbuild rail.js --bundle --minify --format=esm --target=es2020 --legal-comments=eof --outfile=../assets/rail/rail.js`
- `art/`: how the clothes were made. `garments.py` sews and hangs each item (Blender 5.3 as a Python module), `tex.js` + `texpost.py` + `plaster.py` draw prints, stitching and wall, `export.py` packs `rail.bin`.
- `?rail=force` on the page address runs the rail even without a graphics chip (for tests).
- Browsers without a graphics chip, or too slow, keep the still picture or stop the motion. Tags always work.
