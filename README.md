# מעמקי ה-VLAN (VLAN Depths)

Metroidvania for Tikshuv 11th grade, units 9-10 (lessons 30-35). Design: `../specs/vlan-depths/00_DESIGN.md`.

## State (2026-12-21): first vertical slice
Lobby, floor 1 (gray, flat network), floor 2 (colours, boss "מנהל הצבעים"), lesson 30 (6 steps, 8-question quiz, mini-game "צובעים את הקומה" with 3 levels), console at colour sockets, 10-minute rule, map, save, settings, touch controls. Floors 3-7 and lessons 31-35 are next.

## Run
`npm install`, `npm run dev` (http://localhost:5215/), `npm run build`.
Test hooks: `?floor=f2&cheat` starts on a floor with lesson 30 done. `window.__vd` is the live scene.
Keys: arrows/WASD, Space jump, J ping, K dash, E use, M map, Esc menu.
