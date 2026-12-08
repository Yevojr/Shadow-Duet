# AI usage

What Claude helped with, and what Yev did himself. Updated whenever code changes.

| Component | Claude | Yev |
|---|---|---|
| `index.html` (importmap, canvas) | Wrote it, importmap copied from Two Sides | Reviewed |
| `index.html` divider line between the two views (CSS) | Wrote it | Reviewed |
| `main.js` (room, placeholder players, splitscreen with two cameras) | Wrote it | Reviewed |
| `input.js` (PS5 left stick per player, Gamepad API, deadzone) | Wrote it | To test with two controllers |
| `main.js` movement (stick moves capsule, kept inside the walls) | Wrote it | To test with two controllers |
| Sprint toggle on L3 (`input.js` button press check, `main.js` speed) | Wrote it | To test with two controllers |
| Floor grid (1 unit per cell) and room size 20 to 25 (`main.js`) | Wrote it | To test |
| Halves and pickup on Square (`main.js` placeholder blocks, range check, carry above head) | Wrote it | Chose Square as pickup button; to test |
| Jump on Cross (`main.js` gravity, floor-only camera follow) | Wrote it | Chose Cross as jump button; to test |
| Put down on Square, button prompts per player (`main.js`, `index.html`) | Wrote it | Asked for both; to test |
| Button icons in prompts (`main.js` icon list, `index.html` layout); copied PS5 and keyboard/mouse icons into `assets/prompts/` | Wrote the code, picked and copied the icon files | Chose the Kenney pack, downloaded it; to test |
| Longer room (25 x 40), pedestal with collision, placing both halves into one object (`main.js`) | Wrote it | Designed the merge step and asked for the longer room; to test |
| Shadow puzzle base: `puzzle.js` (rotation, solve check, scramble), Two Sides corner wall and lights, floating object, player stations and rings, split controls (`main.js`) | Wrote it, reusing the solve check and light setup from Two Sides | Designed the split controls, float and mechanisms; to test |
| Alignment meter over the split line (`index.html`, `main.js`) | Wrote it, adapted from Two Sides | Asked for it and placed it; made the original meter in Two Sides; to test |
| Shared full-screen view when both players are on their station (`main.js`, `index.html`) | Wrote it | Designed the behaviour from testing; to test |
| Number-shadow object split into two halves (`shape.js`, `main.js`) | Wrote it, shape method from Two Sides | Sketched the idea (halves, numbers), made the original method; to test |
| One-second camera transitions, split screen merging into one view (`main.js`) | Wrote it | Asked for it and chose the length; to test |
| Concept, design pillars, MoSCoW (`CLAUDE.md`) | Nothing | All of it |
| Two Sides (alignment logic, light setup, to be reused) | Nothing | Made it in Playground I |
