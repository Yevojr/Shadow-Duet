# Shadow Duet

Co-op 3D puzzle game for two players, built for UXD Playground II (Hogeschool Rotterdam, CMGT minor). Builds on the Two Sides experiment (live: yevojr.github.io/UXD-3D, code: github.com/Yevojr/UXD-3D) but is its own product.

Owner: Yev (Yevgeny Stephens). He is a CMGT student and wants to understand the code he ships, so keep code readable, name things clearly and explain non-obvious choices in short comments. Explain things to him in English.

## Concept

Two players, one object, two truths. Neither player can finish alone, because the answer is always on the other player's screen.

Design signature: "Ik, als UI/UX-designer en programmeur, wil mensen samenbrengen, zodat ze elkaar beter begrijpen en zich gelijk behandeld voelen, door middel van ontwerp dat voor iedereen werkt."

Design pillars: neither player is more important; nothing is solvable alone; the information gap is the puzzle; communication (talking) is the only way forward.

## Game flow (one level)

1. **Explore:** both players are in the same room, but each has their own section (by player number). They explore independently and each find one half of an object.
2. **Meet and merge:** both walk to the wall where the two halves merge into one object.
3. **Shadow puzzle:** together they rotate the merged object until both shadows are readable (two lights, two walls, as in Two Sides). Each player sees something different.
4. **Doors:** once solved, two shadows appear that mark the correct door. P1's shadow marks the door for P2, and the other way round. Players must tell each other what they see.

## Tech decisions

- Three.js, plain JavaScript modules (carry over the importmap + Live Server setup from Two Sides), hosted on GitHub Pages.
- Splitscreen: two cameras rendered side by side from one scene.
- Input: PS5 controllers (read through the browser Gamepad API). Mouse/keyboard is a Should-have fallback.
- Third-person view with human-ish characters (see MoSCoW for how this is staged).
- Keep game logic (puzzle state, alignment check, door logic) in plain JS modules that do not depend on rendering, so a port to another engine stays cheap.

## Known risk

Shared screen means players can see each other's half. Design puzzles so looking is not enough: players must still interpret and discuss what the other sees. Playtest this early (does anyone peek, and does it matter?). A two-device mode is a Won't unless testing shows it is needed.

## MoSCoW

**Must have (core, one polished level)**
- Splitscreen with two independent cameras
- Third-person character per player (placeholder figure first: capsule or blocky body), moving with PS5 controllers, with simple collisions
- One room with two player sections, each hiding one object half
- Pick up halves, meet at the wall, merge into one object
- Shadow puzzle with solved-state detection (reuse the alignment logic from Two Sides)
- Doors: two shadows mark the correct door (P1's shadow = P2's door, and vice versa), plus a win state
- One complete level playable from start to finish

**Should have (right after the core works)**
- Human-ish character models with idle/walk animation (glTF) replacing the placeholder
- Story frame and atmosphere: warm and cool lighting as in Two Sides, short intro line, closing moment
- Clear instructions UI: on-screen prompts per player
- Mouse/keyboard option

**Could have (only with time left)**
- Sound in the style of In Tune, to make it a duet
- A second puzzle or level
- Extra polish: particles, transitions

**Won't have (this round)**
- Two-device or online mode (unless the peeking test shows it is needed)
- More than one extra level, level editor, mobile support

## Switching away from Three.js

Three.js is a rendering library, not a game engine. Character movement, collisions and animation state are built by hand, so that is where scope risk sits, not rendering.

**Checkpoint:** by Saturday, December 12 2026 these must work in Three.js: splitscreen with two cameras, both controllers move a placeholder character, and a half can be picked up. If not, stop and decide within one day.

Before switching, try the cheaper fixes: simple collisions (raycast or box checks) or a small physics library (for example Rapier) and a ready-made glTF character with animations.

**Fallback 1: Babylon.js (recommended).** Same language and the same concepts as Three.js (scene, cameras, meshes, lights, shadows), so learning time is days. It has built-in gamepad support, shadow generators, physics plugins, per-camera viewports for splitscreen and animation groups for glTF characters.

**Fallback 2: Godot 4 (web export).** Choose this if the real problem is game structure (character controller, collisions, animation state, scenes). Cost: new editor and GDScript. It has a character-body node, SubViewports for splitscreen and gamepad support built in. Use Godot 4.3 or newer for web export and check that the export runs on GitHub Pages before committing.

Not recommended: Unity or Unreal (too heavy for this timeframe).

When switching: keep the plain-JS logic modules, port the scene, and record the reason in the reflection.

## Working rules for Claude Code

- The course requires AI use to be stated per component. Keep a running `AI_USAGE.md`: what Claude helped with (file or feature) and what Yev did himself. Update it whenever you write or change code.
- Prefer small, working steps over big rewrites. Get the Must-have list working in order before touching Should-haves.
- Ask before adding dependencies or changing the stack.
