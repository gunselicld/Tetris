# TETRIS

A classic, mobile-friendly Tetris game that runs entirely in the browser — no
build step, no dependencies. Colored tetrominoes with the classic
Nintendo-style layout (playfield on the left, score / lines / level / next
panel on the right).

## Play

Once GitHub Pages is enabled, the game is served at:

```
https://<your-username>.github.io/<repo>/
```

## Features

- **Colored tile types** — the seven tetrominoes use the classic Tetris palette
  (I cyan, O yellow, T purple, S green, Z red, J blue, L orange).
- **Classic Nintendo layout** — 10×20 well with a side stats panel and next-piece
  preview.
- **Mobile controls** — on-screen buttons plus board gestures:
  - Tap board → rotate
  - Swipe left / right → move
  - Swipe down → soft drop, long swipe down → hard drop
- **Desktop keyboard** — arrows to move/rotate/soft-drop, space to hard-drop,
  `P` to pause.
- **Ghost piece**, 7-bag randomizer, NES-style scoring, level speed-up, and a
  ghost/hard-drop preview.

## Run locally

It's just static files. Open `index.html` directly, or serve the folder:

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

## Enable GitHub Pages

A workflow (`.github/workflows/pages.yml`) deploys the site automatically.
In the repository: **Settings → Pages → Build and deployment → Source: GitHub
Actions**. Pushes to `main` (and the development branch) then publish the game.

## Files

- `index.html` — markup and layout
- `style.css` — responsive, mobile-first styling
- `game.js` — game logic and rendering (vanilla JS, canvas)
