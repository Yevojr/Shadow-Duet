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
| Concept, design pillars, MoSCoW (`CLAUDE.md`) | Nothing | All of it |
| Two Sides (alignment logic, light setup, to be reused) | Nothing | Made it in Playground I |
