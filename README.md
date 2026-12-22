# מעמקי ה-VLAN (VLAN Depths)

Metroidvania for Tikshuv 11th grade, units 9-10 (lessons 30-35). Design: `../specs/vlan-depths/00_DESIGN.md`.

## Campaign

The lobby leads to seven connected chapters, three hidden rooms and a bonus challenge. The original save format is preserved. At the far end of the colour keeper's arena use E to enter chapter 3. A new chapter records an entrance checkpoint. Press E at a crystal to move it and refill health. After lesson 31 the pause menu offers fast travel to the entrance of any visited main floor. The ten-minute return to the lobby stops once all lessons are complete.

| Area | Main objective | Lesson |
| --- | --- | --- |
| 1 | Wake the sleeping network, reach the terminal and unlock the paint ability | 30 |
| 2 | Use colour sockets to cross barriers and break the keeper's three shields | Review |
| 3 | Ride the rails with E, then climb the hanging walls | 31 |
| 4 | Match each portal's source VLAN and cross two routing walls | 32 |
| 5 | Descend through three damaged port banks and restart each interface | 33 |
| 6 | Ping near the waveform ledges to make them solid, then shoot above the storm | 34 |
| 7 | Ride two updrafts, scale the tower and light the beacon after the last fight | 35 |
| Bonus | Shoot all three stars using their matching VLANs, then use the exit | Available after the beacon |

Each lesson has a guided section, an eight-question quiz and three challenge levels. Passing the quiz and winning the first challenge opens the lesson gate. Higher levels are optional. Chapters 3 through 7 have a second collection quest. Consult the journal for the five letters, unlock the twin dash with all five, and return to the beacon to see the additional epilogue.

## Run
`npm install`, `npm run dev` (http://localhost:5215/), `npm run build`.
Use test hooks in an isolated profile because they write to the current save. `?floor=f2&cheat` starts on a floor with lesson 30 done. Optional `x` and `y` are tile coordinates. `window.__vd` is the live scene.
Keys: arrows/WASD, Space jump, J ping, K dash, E use, M map, Esc menu.

## Art, movement and combat

The courier, Keshet, beetles, moths, prism medusae and colour keeper are original Blender models. Their transparent sprite frames are included under `public/sprites/`. Blender is only needed to regenerate them. From this directory, run `blender -b --factory-startup -P art/guardians.py` with Blender 5.2. The game draws the layered city, terrain, lights and vegetation at runtime.

Hold Space for a higher jump. K dashes, and holding J repeats the close-range ping. Three charges from bits, enemy disconnections or absorbed orbs turn the next ping into a radial burst. Jump on beetles and moths to bounce. Match a medusa's VLAN to absorb its shots and disconnect it. The colour keeper changes shields at six and three remaining health points.

Eight knowledge cards unlock permanent abilities. The lobby grants another jump, the gray floor grants an offensive dash that refreshes on a hit, and the pink vault grants healing on a charged ping. Chapters 3–7 add full energy on a kill, faster upward shots, longer invulnerability, extended ping reach and an extra heart, respectively.

## Browser checks

With Vite running, run `python tests/smoke.py` using Python Playwright with Chromium. Set `GAME_URL` to a local preview URL to test a production build. Checks use an isolated browser profile and the existing floor hooks. They include keyboard input at three frame rates, the upper route without wings, the spike platforms, colour commands, all three boss shields, the lesson entry point and save reload.

## Exploration, the workshop and combos

L or the on-screen upward shot button fires a projectile. It hits enemies, incoming shots and ceiling stars, and stops on solid tiles. A star opens a passage in each of the first three areas. Enter using E. The pause journal contains clues, discovered memories and progress toward a one-hit shield. Each side room has a return portal by the entrance as well as one at the far end.

- **Wing Observatory** teaches wall slides and alternating wall jumps. Hold toward a wall while airborne to slow down, then press jump on contact with each wall.
- **Echo Archive** requires three direct shots from different elevations.
- **Prism Garden** requires the shot to carry the same VLAN as each star.

Press E at a striped stall to buy permanent upgrades with bits. The magnet costs 6, the faster dash 14, an extra heart 18, the fan shot 24, and the combo upgrade 28. Existing saves support the new powers and memories.

Use J during a dash for an immediate pulse. Hits within 2.6 seconds build a combo. Every third hit gives 3 bits and refreshes the dash. Taking damage resets the streak. The combo upgrade extends the window to four seconds and restores one heart on every third hit.

Run `python tests/campaign.py` to play from the entrance of chapter 3 through the bonus ending. It uses keyboard events, simulated time steps, lesson controls and the saved game in an isolated browser. It then starts the five optional paths individually to check that they work without wings.

The smoke checks also exercise hidden passages, wall jumping without wings, blocking geometry, both switch puzzles, memory rewards, the workshop and combos. The checks use the floor hook for individual challenge sections.