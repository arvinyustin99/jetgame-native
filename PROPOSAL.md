# JETLINE for Mac: bringing over the whole map, all routes and all aircraft
26 December 2026. **Plan A was chosen and is built** (what it became: README.md). Plan B and C have not been started. The text below is the draft as it was, with two corrections marked.

## In short
The map, the routes and the aircraft are **already inside the Mac app**, because it runs the web game's own code with a new Mac graphics engine.
What is missing is mostly the **screens** to reach them. I suggest finishing those first (**plan A, about 3 to 4 hours**), then moving only the
heaviest parts to Swift if you still want lower processor use (**plan B, about 6 to 10 hours more**). I advise against a full rewrite (plan C).

## What was checked today
| Part | In the web game | Works in the Mac app | Can be chosen on the Mac start screen |
|---|---|---|---|
| Airports you can depart from | 24 | 24 of 24 load, plus KUL | all 25 |
| Routes | 94 | one started from each airport; 1 flown gate to gate | all, plus KUL-KNO and KNO-KUL |
| Aircraft | 14 | 14 of 14 load | 5 |
| Liveries | 6 | not checked | none |

"Load" means: the flight starts, is drawn, and gives no errors. Not every route was flown to its end, and I did not judge every picture.

## What is missing
1. Start screen: the other 9 aircraft, the liveries. (*Corrected: the draft said KUL routes were missing. The web game has none; KUL-KNO and KNO-KUL exist only on the Mac.*)
2. Full menu: scenario form, pilot career with departure board, hangar with the turning aircraft.
3. Route map screen, with the list, the details and the height profile.
4. Replay, and choosing where a career starts.
5. Spoken callouts (the Mac's own voice can do this).
6. Memory: visiting 13 airports in one session raised it from 2.8 to 4.1 GB. It should level off. (*Corrected: airports were already let go. Finished 2D pictures were not, and only in tests, which lack the window's event loop.*)

## Three ways
| | A. Finish the present app | B. A, plus the heavy parts in Swift | C. Rewrite everything in Swift |
|---|---|---|---|
| What | the missing screens; the game code stays shared | ground, clouds, HUD and map (about 5,900 of 24,200 lines) | all 24,200 lines |
| My time | 3 to 4 hours | 6 to 10 hours more | 40 to 80 hours |
| Gain | everything the web game has | perhaps a third to a half less processor use; fewer stutters when ground loads | a little more than B |
| Web changes reach the Mac | by one command | by one command, except the moved parts: those are done twice | every change is done twice |
| Risk | low | medium: two versions of the ground and clouds can drift apart | high: months of tuning to repeat |

The times are estimates of my own working time, tests included. A is based on what the work so far took; B and C are rough and could be off by
a factor of two. Your time for looking and deciding comes on top.

## Plan A in steps
| Step | Result | Time |
|---|---|---|
| 1 | All 14 aircraft, all routes, 6 liveries on the start screen | 15 min |
| 2 | Menu: scenarios, pilot career, departure board, hangar | 60 to 80 min |
| 3 | Route map screen | 30 to 40 min |
| 4 | Replay, results and saved careers | 20 to 30 min |
| 5 | Spoken callouts | 10 min |
| 6 | Memory limit after many airports | 15 to 30 min |
| 7 | Every route flown gate to gate by the autopilot, with a list of what fails | 30 min, plus repairs |

You could play after each step. Step 1 alone already opens the full set of routes and aircraft.

## Plan B, if wanted later
In this order, measuring after each one and stopping when the gain is too small:
1. HUD and map: about 20 points of the 82 % of one core used while taxiing.
2. Clouds: placing and sorting them, on the graphics chip.
3. Ground: building the terrain on spare processor cores, against stutters.

Each moved part gets a test that compares it with the web version, so a later web change that is not yet on the Mac is noticed.

## Keeping both versions the same
`python3 app/sync.py` copies the web game, rebuilds the app and flies KUL to KNO. If anything fails, the old app stays. This works fully with A,
partly with B and hardly with C.

## Decisions for you
1. Plan A, or only step 1 first?
2. Should the Mac menu look like the web menu, or be a simpler one? Simpler saves about 30 minutes in step 2.
3. Career miles: separate from the web version, as now, or carried over once from the web?
4. Only for your Mac, or for others too? Others need an Apple developer account, and the App Store would refuse one clean-up call the app uses.
