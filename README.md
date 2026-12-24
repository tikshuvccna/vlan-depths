# מעמקי ה-VLAN (VLAN Depths)

Metroidvania for Tikshuv 11th grade, units 9-10 (lessons 30-35). Design: `../specs/vlan-depths/00_DESIGN.md`.

## Campaign

The lobby leads to seven connected chapters, each with its own guardian, three hidden rooms, five wave trials, a bonus challenge and an endless room. The original save format is preserved. At the far end of the colour keeper's arena use E to enter chapter 3. A new chapter records an entrance checkpoint. Press E at a crystal to move it and refill health. After lesson 31 the pause menu offers fast travel to the entrance of any visited main floor. The ten-minute return to the lobby stops once all lessons are complete.

| Area | Main objective | Lesson |
| --- | --- | --- |
| 1 | Wake the sleeping network, unlock the paint ability at the terminal and calm the Echo Flood | 30 |
| 2 | Use colour sockets to cross barriers and break the keeper's three shields | Review |
| 3 | Ride the rails with E, then climb the hanging walls | 31 |
| 4 | Match each portal's source VLAN and cross two routing walls | 32 |
| 5 | Descend through three damaged port banks and restart each interface | 33 |
| 6 | Swing near the waveform ledges to make them solid, then strike above the storm | 34 |
| 7 | Ride two updrafts, scale the tower and light the beacon after the last fight | 35 |
| Bonus | Strike all three stars with their matching VLANs, then use the exit | Available after the beacon |

Each lesson has six to eight steps with an explanation and a check, most with an interactive picture or a command exercise, then a quiz of eight questions drawn from a larger pool, and a mini-game with three levels. Passing the quiz and winning the first challenge opens the lesson gate. Higher levels are optional. Chapters 3 through 7 have a second collection quest. Consult the journal for the five letters, unlock the twin dash with all five, and return to the beacon to see the additional epilogue.

## Lessons and mini-games

The text is in `src/learn/content.ts` (30) and `src/learn/chapters.ts` (31-35), the question pools in `src/learn/bank.ts`, the pictures in `src/learn/sims.ts` and the games in `src/learn/play/`. Facts follow "שער לרשת" 2.3 pages 94-124, curriculum units 17, 18, 20, 21 and 22, and the quiz-games lessons with the same numbers.

| Lesson | Mini-game | What it practises |
| --- | --- | --- |
| 30 VLAN | Paint the floor | Create VLANs and assign ports |
| 31 Trunk, DTP, VTP | Frame train | Tag, native and allowed list, in both directions |
| 32 Inter-VLAN routing | Ping detective | Read real command output, find one or two faults, fix them |
| 33 Port Security | Switch room shift | Protect ports in real time while attackers flood the MAC table |
| 34 Wireless | Wave planners | Channels without overlap, then two bands and old clients |
| 35 Home router | Street technician | Set up a router page from a family's needs, then test the home |

`python tests/lessons.py l31` plays a whole lesson: every picture, the quiz (failed and passed), the three levels and a lost game. `SHOTS=1` saves pictures to `tmp/`, `SIZE=740x360` tests a phone. `python tests/lab_balance.py 1.8` checks that the live game of lesson 33 is fair for a player who needs 1.8 seconds per action (dev server only).

## Second wings, faults and trials (2026-12-23)

Every chapter from 3 to 7 has a second wing between the climb and the arena: trams (3), VLAN beams (4), presses (5), radio decks on channels 1, 6 and 11 (6), and wind, trams and beams together (7). Floor 1 continues past the lesson gate to its own guardian, the Echo Flood. Machines live in `src/game/machines.ts` and are placed in `src/data/floors.ts`.

Fifteen kinds of faults live in `src/game/foes.ts`, including the firewall guard (blocks from the front, answers with a counter-strike) and the broadcast bomb (bat it into others). Speed grows with the floor (`tier`), and calm mode slows everything. The album in the pause menu explains the network idea behind each fault.

A star next to the wing's save crystal opens a trial (`src/game/trial.ts`) with three to five waves. Each trial gives a lamp chip: stronger upward and downward cuts, reflected orbs, a pulse when hurt, an echo of every swing, or one revival per floor. The first star of the bonus floor opens the endless room, which saves the best wave. Every sixth disconnection drops a heart if the courier is hurt.

## Run
`npm install`, `npm run dev` (http://localhost:5215/), `npm run build`.
Use test hooks in an isolated profile because they write to the current save. `?floor=f2&cheat` starts on a floor with lesson 30 done. Optional `x` and `y` are tile coordinates. `window.__vd` is the live scene.
Keys: arrows/AD run, Space jump, J or Z swing the sword (with Up or, in the air, Down), L or C light (tap a full lamp to burst, hold on the ground to heal), K dash, E use, M map, Esc menu. All but Esc can be changed under Settings (`src/game/input.ts`).
Manager mode (Settings) opens every lesson gate, skips typed commands and the power cut, and unlocks travel to all floors. Its easy code is `ADMIN_CODE` in `src/game/save.ts`; the source is public, so it is a convenience and not a lock.

## Art, movement and combat

The courier, Keshet, beetles, moths, prism medusae and colour keeper are original Blender models. Their transparent sprite frames are included under `public/sprites/`. Blender is only needed to regenerate them. From this directory, run `blender -b --factory-startup -P art/guardians.py` with Blender 5.2. The newer faults, machines and street props come from `art/depths.py`; both use `art/kit.py`. The game draws the layered city, terrain, lights and vegetation at runtime.

Hold Space for a higher jump. The sword (`src/game/sword.ts`) cuts forward, up and down. A cut downward bounces the courier off faults, orbs, lanterns and spikes. Every swing also wakes sleepers and shows hidden bridges. Hits fill the lamp: a full one bursts or mends a heart. Match a medusa's VLAN to disconnect it. There is no shooting.

The bit magnet is temporary: 60 seconds in a new game, 45 from a pickup, 90 from the workshop.

## Guardians and the ending

`src/game/bosses.ts` holds seven guardians with 21 attacks. Every attack has a wind-up pose and a short opening, never repeats twice in a row, and stronger ones join at each phase. Enough hits in a row knock the guardian down. The Interpreter splits in two, and the Eclipse has a fourth phase. Sprites come from `art/bosses.py`. Upgrades count for less against guardians, so they stay hard.

The hall in the lobby (`src/game/hall.ts`) offers timed rematches, all seven in a row, and the Path of Thorns, a lantern-bouncing course with a permanent heart. The beacon on the roof starts the ending (`src/game/ending.ts`).

Eight knowledge cards unlock permanent abilities. The lobby grants another jump, the gray floor grants an offensive dash that refreshes on a hit, and the pink vault grants healing on a light burst. Chapters 3–7 add full energy on a kill, a faster upward cut, longer invulnerability, a longer blade and an extra heart, respectively.

## Light and lurkers

`src/game/atmos.ts` draws darkness with light cut out of it, lamp halos, twinkling stars, drifting motes that react to the courier, pooled sparks, hit flashes and foreground silhouettes. It turns itself down below about 26 frames a second, and Settings can switch it off.

`art/lurkers.py` renders the loop spider (climbs any surface), the sniffer bat (hangs and dives), the false bit and the net worm (moves under the floor). `haunt` in `src/data/floors.ts` places them from the map alone. On floor 1 most small faults sleep until a swing or a close step wakes them.

## Browser checks

`tests/bosses.py` runs every attack of every guardian, `tests/thorns.py` crosses the Path of Thorns and plays the hall, and `tests/saves.py` loads a save from the shooting era. `tests/options.py` covers the blade directions, key changes, the workshop and manager mode. `tests/lurkers.py` covers the four newcomers. Run at most four browser checks at once.

With Vite running, run `python tests/smoke.py` using Python Playwright with Chromium. Set `GAME_URL` to a local preview URL to test a production build. Checks use an isolated browser profile and the existing floor hooks. They include keyboard input at three frame rates, the upper route without wings, the spike platforms, colour commands, all three boss shields, the lesson entry point and save reload.

`tests/campaign.py` accepts `CHAPTER` and `LAST` so chapters can run side by side. It shields the courier and clears ordinary faults, so it checks routes and not difficulty. `tests/rooms.py` covers floor 1's new wing and all five trials. `tests/fighter.py` is a mortal bot for comparing the difficulty of guardians and trials.

## Exploration, the workshop and combos

Jump and swing upward to strike a star. A star opens a passage in each of the first three areas. Enter using E. The pause journal contains clues, discovered memories and progress toward a one-hit shield. Each side room has a return portal by the entrance as well as one at the far end.

- **Wing Observatory** teaches wall slides and alternating wall jumps. Hold toward a wall while airborne to slow down, then press jump on contact with each wall.
- **Echo Archive** requires three direct strikes from different elevations.
- **Prism Garden** requires the blade to carry the same VLAN as each star.

Press E at a striped stall to buy permanent upgrades with bits. There are 14 upgrades in 22 tiers (`src/game/workshop.ts`), 6,730 bits in total, and the temporary magnet. Existing saves support the new powers and memories.

A swing during a dash reaches further and hits harder. Hits within 2.6 seconds build a combo. Every third hit gives 3 bits and refreshes the dash. Taking damage resets the streak. The combo upgrade extends the window to four seconds and restores one heart on every third hit.

Run `python tests/campaign.py` to play from the entrance of chapter 3 through the bonus ending. It uses keyboard events, simulated time steps, lesson controls and the saved game in an isolated browser. It then starts the five optional paths individually to check that they work without wings.

The smoke checks also exercise hidden passages, wall jumping without wings, blocking geometry, both switch puzzles, memory rewards, the workshop and combos. The checks use the floor hook for individual challenge sections.