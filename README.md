# Neon Pass — 3D Racing Game

Interactive low-poly racing game built with **Three.js** + **Vite**.

## Run

```bash
cd 3d-racing-game
npm install
npm run dev
```

Open the URL Vite prints (default `http://localhost:5174`).

## Controls

| Input | Action |
|--------|--------|
| `A` / `←` | Steer left |
| `D` / `→` | Steer right |
| `W` / `↑` | Gas |
| `S` / `↓` / `Space` | Brake |
| On-screen buttons | Touch / mobile steering & pedals |

## App states

- **GARAGE_MENU** — tabbed garage, car carousel with live 3D previews, prompt bar
- **RACE_GAMEPLAY** — mountain-pass race with chase camera, AI traffic, speedometer HUD

All car and scenery meshes are built from Three.js primitives (no external 3D assets).
