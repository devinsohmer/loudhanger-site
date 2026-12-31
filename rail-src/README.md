# The Loud Rail (source)
Not published (see `.assetsignore`). The site loads the built files in `assets/rail/`.

- `rail.js`: 3D scene and movement. Build: `npm i three@0.188.0 esbuild@0.28.2`, then
  `esbuild rail.js --bundle --minify --format=esm --target=es2020 --legal-comments=eof --outfile=../assets/rail/rail.js`
- `art/`: how the clothes were made. `garments.py` sews and hangs each item (Blender 5.3 as a Python module), `tex.js` + `texpost.py` + `plaster.py` draw prints, stitching and wall, `export.py` packs `rail.bin`.
- `?rail=force` on the page address runs the rail even without a graphics chip (for tests).
- Browsers without a graphics chip, or too slow, keep the still picture or stop the motion. Tags always work.

## Savings section art (`assets/bill`)
- `art/bill.py bill 40 .9` and `art/bill.py label 32 .7` (Blender `bpy`) render the hanger with its receipt, and one blank woven label.
- `art/post.py` tints the six labels and makes the canvas and pink wall tiles.
- The receipt is one picture cut in three with `border-image`, so the paper grows with its text.

## Watch and How it works art (`assets/make`)
- `art/curtain.py curtain|rod|frame` renders the fitting room curtain, brass rod and mirror frame. It reuses the setup at the top of `bill.py`.
- `art/sheet.js` draws the pattern paper and tape measure textures. `art/table.py 1..4` renders the shirt at each step.
- `art/post2.py` turns the renders into the files in `assets/make`.

## Pricing and Full System art (`assets/box`)
- `art/goods.py thumb-tee|...` then `art/cardart.py` make the five draft cards. `art/goods.py cards|shop|box-back|box-goods|box-front|tag-sky|tag-marigold` render the rest, using the same garments as the rail.
- `art/post3.py` turns the renders into the files in `assets/box`.
