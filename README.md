# Mecha Mayhem

A fast 3D mech action game that runs in the browser, built with [Three.js](https://threejs.org/).

## Play

The game loads Three.js from a CDN through an import map, so you just need a local web server:

```bash
cd mecha-mayhem
python -m http.server 8000
```

Then open **http://localhost:8000** in Chrome, Edge or Firefox.

## Features

- Third-person 3D mech movement, aiming and combat
- Abilities with cooldowns in a neon HUD
- Multiple enemy waves and a boss fight
- Procedural arena, lighting, particles and screen feedback
- No build step ? pure HTML + ES modules

## Controls

| Input | Action |
| --- | --- |
| `W` `A` `S` `D` | Move |
| Mouse | Aim |
| Left click | Fire |
| `Q` / `E` / `Space` | Abilities / dash |
| `Shift` | Boost |

See `index.html` for the HUD and `game.js` for the full game loop.

## Tech

`JavaScript` ? `Three.js r160` ? `WebGL` ? `HTML/CSS`
