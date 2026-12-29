# Laser Lock

A dependency-free 2D laser-routing puzzle built with HTML, CSS, and the Canvas 2D API.

The launch screen features an animated particle field, a laser-route illustration, and a transition into the puzzle. Motion effects respect the system reduced-motion preference.

Puzzle rooms render in Canvas 2D with animated ambient lighting, wall consoles, structural details, perspective floor lines, and drifting motes.

## Run

Open `index.html` in a modern browser. If your browser restricts JavaScript modules on local files, serve this folder with any static HTTP server and open the resulting local URL.

## Play

- Move the drone with **WASD** or the **arrow keys**; **Q/E** selects a mirror, **R/Space** rotates it, and **Shift + Arrow** moves it one tile.
- Click or tap open floor to move the drone; click or tap a mirror to rotate it, or drag a mirror onto an open tile to reposition it.
- Press **Esc** or use **Pause** to pause and resume.
- Use **Reset** to restart from the first sector.
- Open **How to play** for animated laser, mirror, receiver, and security-gate tutorials.
- Toggle **SFX** and optional **Music** in the HUD; music starts off, and audio begins after a user interaction.

The game has five sectors, each with pulsing receivers, an animated security gate, movable and rotatable mirrors, and three animated emitter channels. Route the cyan E1 beam to the receiver in the first four sectors; the final Harmonic Convergence sector requires all three assigned receivers to be lit by E1, E2, and E3 simultaneously. Complete each circuit to unlock the next one.
The drone uses smooth, time-based movement with solid room-edge and device collisions; pointer destinations route around blocked cells.
Laser paths use ray/segment intersections and vector reflection at mirrors, terminate at receivers, emitters, obstacles, or room walls, and render their actual impact points. Cold Current adds two continuously moving pylons that collide with the drone and dynamically interrupt laser beams; route E1 to the receiver within 75 seconds. The countdown pauses with the game, flashes as time runs low, and offers a sector retry if it expires.
First Contact is a one-mirror warm-up; later sectors introduce two-, three-, and four-reflection routes, ending with a three-channel synchronization puzzle. Use the **Hint** button or press **H** to cycle through progressive clues for the current sector.
Scores start at 1,000 per sector with three stars at or under par; each extra mirror rotation costs 150 points, with at least one star retained for a completed sector.
Sector victories show an animated score-and-star summary with next-sector and replay actions. The final sector opens a campaign-completion screen with total score and campaign stars; a timed failure offers retry and campaign restart actions.
Sound effects are synthesized with Web Audio for mirror interactions, redirected lasers, receiver locks, gate activation, and victories. A soft looping ambient score can be enabled or muted independently.

## Project structure

```text
index.html       Page structure and accessible controls
css/style.css    Responsive layout and visual styling
js/main.js       App entry point and DOM wiring
js/game.js       Game state, input, and animation loop
js/audio.js      Synthesized sound effects and optional ambient music
js/player.js     Smooth drone movement, pathfinding, and collisions
js/renderer.js   Responsive Canvas 2D drawing
js/levels.js     Level data, grid, and beam tracing
```

To add a sector, add its source, receiver, and mirror layout to `LEVELS` in `js/levels.js`. Mirrors use `slash: true` for `/` and `slash: false` for `\`.
