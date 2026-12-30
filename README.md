# JETLINE for Mac (26 December 2026, M1 Pro, 14 GPU cores)

A Mac app that runs the game's own flight code without a browser and draws with Metal. Open `app/build/JETLINE.app`.
The earlier drawing-only test is in `results/FIRST-TEST.md`.

## How it is built
| Part | What |
|---|---|
| `web/` | snapshot of the game's working copy (v2.0 in progress, newest KNO); only the KUL-KNO route was added |
| `app/js/browser/`, `canvas/`, `webgl/`, `shaders/`, `sound/` | stand in for the browser: page and storage, 2D drawing, recording of the 3D commands, shader translation to Metal, sound nodes |
| `app/js/app/`, `ui/`, `menu/`, `pages/` | the Mac's own part: frames and Saver, HUD cards, the tab Free Flight, sending the menu pages to the web view |
| `app/js/patches/` | small changes to the game's own files, one file each; `js/build.mjs` bundles everything |
| `app/page/` | runs inside the web view: shows the game's menu pages |
| `app/Sources/App/` | Swift: window, keys, frame timing, power, menu pages |
| `app/Sources/Script/` | the script engine and the functions the game's script may call, one file per subject |
| `app/Sources/Graphics/`, `Canvas/`, `Sound/`, `Video/` | Metal drawing, 2D drawing by changed tiles, sound mixer and music, the replay's video |
| `app/Sources/Tests/` | `--test`, `--windowtest`, `--cputest` |
| `web/tools/music/` | the nine original pieces (`web/assets/music_*.m4a`): every note and sound is made here |
| `app/tests/` | tests that run without a window: `./t.sh flight`, `pace`, `pipe`, `parked`, `keys` ... |

    cd app && ./build.sh            # build everything (about 10 s)
    ./t.sh flight                   # KUL to KNO on autopilot, pictures in out/flight
    ./build/Jetline --windowtest    # the window code, nothing shown on screen

**After every change in the web game:** `python3 sync.py` in `app/` (`--check` only lists the differences; about 75 s, reads the project only). It copies the project,
adds the KUL-KNO route from `app/kul-kno/`, builds, flies KUL-KNO, and puts the old app back if something fails. "patch not found" = the web source changed at a place
that a file in `js/patches/` changes: update the patch. The new app replaces the old one only at the end; quit and open it again to use it.

## Only in the Mac app
Original music for each part of the flight, the menu and the results, none for take-off and landing (N = music off, all sound off, all on), O = autopilot between the last SID point and the first STAR point when flying yourself,
the tab Free Flight (any route, any aircraft, career untouched), the option "Autopilot flies the whole flight", saves as files in `~/Library/Application Support/JetlineNative/saves`,
Saver graphics on the start screen (30 fps, 0.65 of the resolution, clouds with 270 lines instead of 360 to 540),
time acceleration (Z) in every phase while the autopilot flies, 4x MSAA, full Retina, 60 fps, no pixelation with height, smooth cloud edges.

Engine, wind, gear, flap, touchdown and warning sounds are the web game's own code (`web/src/audio.js`) on a small sound engine (`Sources/Sound/`, `js/sound/`), about 2 % of one core;
loudness per pitch band is within 1 dB of the browser's (`tests/sound.js`, `tests/sound-analyse.js`).
A flight starts clean (`clean start`, `same weather on Try again` in `js/patches/`): the web game keeps the old warnings and draws new clouds. Not fixed in the web game.

After dark, windows are lit on the houses round the airports (`src/windows.js` of the web game: two houses in three, half their windows), and the aircraft's own lights
(light dots, beams, floodlights on fuselage and fin, parked aircraft too) are half as bright. In the web game too since 26 December 2026; pictures: `tests/houselights.js`.

## Processor use (26 December), % of one core, `./build/Jetline --cputest --short`
| | First version | Before this round | Now | Saver |
|---|---|---|---|---|
| Start screen, plus 2 to 3 for the page | 48 | 10 to 14 | 5 to 7 | |
| Taxi at KUL, Cloudy | 151 | 77 to 87 | 51 to 52 | 29 to 36 |
| Climb, 3,000 ft | not measured | 54 to 58 | 34 to 36 | 30 to 34 |

- Pictures a second (`js/app/`): 60; steady climb, cruise and descent above 5,000 ft (with the autopilot above 1,000 ft) and the result pages 30; paused 2; start screen 10. A key, button or stick, or a bank over 7 degrees, brings 60 back at once.
- The thrust panel is drawn in the same picture as the flight (flush mode 2), never less than 30 times a second while flying (`tests/power.js`).
- "Pause when switch to other window" (on by default). Off: the flight goes on, and nothing is drawn while the window cannot be seen.
- "Saver by itself when hot or on battery" (on by default), also in low power mode; looked at every 5 s.
- 2D pictures: a first pass finds which 64 x 32 tiles changed, only those are drawn again, 1 to 4 % (`Sources/Canvas/TilePlanner.swift`; `tests/tiles-check.js --checktiles` compares with a full drawing: at most 2 of 255 apart; `--wholepictures` turns it off).
- Parked aircraft are in the scene only near the camera: 12,782 objects became 1,800. Draw calls at KUL 349 to 323.
- PAPI and parked aircraft 15 times a second, airport lights 30. In the air airports are half as bright, taxiway lights a quarter (`__air`, 2.5 s change).
- Flight and taxi calculations take 0.11 ms of a picture: left as they are.
- Older: the 25 MB uniform block is given to the script engine once; text is kept as ready pictures; map at 30 a second. Calls with numbers that are not finite are left out, as browsers do.

## Measured, KUL take-off, Cloudy, first 60 s
| | Web as shipped | Web at Retina size | Mac app |
|---|---|---|---|
| Picture | 1265 x 720, no MSAA | 3024 x 1720, no MSAA | 3024 x 1720, 4x MSAA |
| One frame, CPU + GPU one after the other, median (p99, worst), ms | 10.0 (58, 108) | 41 (77, 139) | 20.1 (35, 147) |
| Frames slower than 33 ms | 43 of 1,800 | 900 of 900 | 47 of 3,600 |
| Free running, CPU and GPU side by side | not measured | not measured | 88 a second; 145 of 2,400 over 16.7 ms, 3 over 33 ms |
| Start to menu | about 26 s | | about 18 s |
| Memory | 3.3 GB at the stand (first test) | | 3.2 GB at most in this run |

- The web at Retina size also draws its clouds finer (up to 860 lines against 360 to 540 in the app, which lowers cloud detail when the graphics chip is busy), so part of that gap is cloud detail.
- Under a wide cloud layer the app needs about 15 ms of GPU time, the heaviest case found.
- Web clock: 1 ms steps. All runs were off screen: not yet seen in a real window or heard through speakers.
- App size 70 MB. The web page is 63 MB plus 60 MB of music and pictures.
- Bali in detail (27 December 2026, as in the web game's `CHANGELOG.md`) adds 1.6 MB. A picture there takes the GPU 3 to 7 ms by day and by night (`tests/bali.js`, 19 places).

## Menus
The start screen, scenarios, pilot career, livery designer, route map, results with replay, pause, crash and help are the web game's own pages. The game changes its page in the
script engine; `js/pages/` sends what changed to the web view, `client.js` shows it and sends clicks, keys, dragging and scrolling back. Pictures drawn by the game (maps, height
profiles) go over as drawing commands. So a menu change in the web game arrives by `sync.py` alone. In flight the web view is hidden and does nothing.
The view may load only files from the app's own `assets` folder and keeps no data of its own. Spoken callouts use the Mac's own voice, recorded while a flight loads and mixed into the game's sound, so they start at once (`tests/callouts.js`, `callouts.py`).
As in the web game, liveries repaint only the 787-8; the other models keep their own paint.

The app icon is drawn by code: change `app/icon/draw.swift`, run `app/icon/make.sh`, then `app/build.sh`.

The landing replay's video is written by `Sources/Video/VideoFile.swift` (up to 1920 wide, H.264, one picture a screen refresh) to Movies/JETLINE; test: `LIMIT=150 ./t.sh replay`.

## Every route flown (26 December)
The autopilot flew all 96 routes gate to gate (first procedure of each): 94 landed with grade S. PKU-PEN and PEN-PKU flew towards Bali,
because Bali's deleted TEPUS hid the one near Penang. Corrected in the web game's data (Bali now has ISKAL), and the Mac app takes it from there; all four Penang flights land with grade S. KNO-PKU, SIN-PKU and PEN-PKU lose points for
"Left the pavement" at PKU. The other second and third procedures were checked for far-off waypoints only (`tests/odd-routes.js`), not flown.

## Memory
Nine flights in a row between two airports: script memory level at 781 to 784 MB. Three rounds over 25 departure airports: level at about 3.4 GB after the first.
A place costs a few MB the first time it is visited. Tests that skip drawing must call `__frame`, not `g.frame`, or they pile up waiting frames (this looked like a leak).

## Notes
Career, miles and settings are kept in the app's own files, apart from the web version's.
KUL-KNO is a made-up route (through a made-up use of PUGER) and exists only here. Signed for this Mac only; other Macs would warn.
It uses one private clean-up call of the script engine, which the App Store would refuse.
