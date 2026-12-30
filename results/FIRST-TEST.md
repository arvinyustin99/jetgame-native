# JETLINE native test (2026-12-25, M1 Pro, 14 GPU cores)

Question: how much faster is a Metal renderer than the web game on the same KUL scene? Nothing here is part of the game.
The folders `scenes/` and `metal/` were removed on 26 December 2026; this page keeps the results.
`web/` is a snapshot of the working copy (v2.0 in progress), with test switches added to `web/src/main.js` only.

| Folder | What |
|---|---|
| `web/` | game copy; `?lines=1440&aa=4&rev=1&fps=60&pix=0` = 1440p, 4x MSAA, reversed depth, 60 fps, no pixelation |
| `harness/` | `webrun`: runs the game in Apple's web view without a window; scripts in `harness/run/` |
| `scenes/` | the exported KUL scene (about 960 MB, can be made again) |
| `metal/` | the Metal renderer (Swift), draws off screen |
| `results/` | pictures, differences, raw numbers |

## Same objects, drawing only, 1440p with 4x MSAA (ms a frame, median)
| View | Web, log depth | Web, reversed depth | Metal |
|---|---|---|---|
| Stand (0.68 M triangles) | 7.3 | 7.25 | 1.5 |
| Air, 90 m up (2.9 M triangles) | 11.9 (best 9.6) | 13.5 (best 9.1) | 3.7 |

2160p, 4x: web about 9 to 17, Metal 1.9 (stand) and 4.3 (air). CPU part: web 3.3-3.9, Metal 0.1-0.2.
Air web numbers are noisy: another session's Chrome used the GPU at times.

## Whole game in the web view (stand, 1 ms clock)
720p as shipped 11; 1440p 16; 1440p 4x 16; 1440p 4x reversed depth 12.
Take-off, 3,000 frames: as shipped mean 12.5, p99 23, worst 60; 1440p 4x reversed mean 13.1, p99 26, worst 44; over 16.7 ms: 384 and 407 frames (first frame 653 / 281 ms).

## Loading and memory
Metal, loading the scene again on another thread while drawing: worst frame 4.9-5.8 ms in three runs. The geometry was already built.
Memory: web 2,964 + 320 MB for the whole game; Metal 1,100-1,170 MB for this scene only, uncompressed. Not like for like.

## Picture difference, web against Metal
Mean 0.5 (stand) and 1.1 (air) of 255; 0.3 % and 0.5 % of pixels differ by more than 40.

## Not in the Metal slice
Game logic, clouds, light points, sprites, fence lines, HUD, menus, sound, terrain building, showing on a display. Fair weather by day only.
Reversed depth in the web copy has not been adapted to Cloudy weather.

## Run again
    cd web && node build.mjs && cd ..
    swiftc -O harness/webrun.swift -o harness/webrun && swiftc -O metal/*.swift -o metal/jetmetal
    ./harness/webrun web/dist/index.html harness/run/export.js 1280 720 scenes
    ./harness/webrun web/dist/index.html harness/run/matched.js 1280 720 results
    ./metal/jetmetal scenes stand results        (LOAD=1 for the loading test)
