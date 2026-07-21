/* ============================================================
   TETRIS — mobile browser, classic Nintendo-style layout
   Colored tetrominoes (Tetris Guideline palette)
   ============================================================ */
(function () {
  "use strict";

  // ---- Grid constants ----
  var COLS = 10;
  var ROWS = 20;

  // Canvases
  var boardCanvas = document.getElementById("board");
  var bctx = boardCanvas.getContext("2d");
  var nextCanvas = document.getElementById("next");
  var nctx = nextCanvas.getContext("2d");

  var CELL = boardCanvas.width / COLS; // 20px logical cells

  // ---- Tetromino definitions ----
  // Each shape defined by its rotation states as 4x4-ish matrices.
  // Colors use the classic modern-Tetris coloring so tile types are colored.
  var COLORS = {
    I: "#31c7ef", // cyan
    O: "#f7d308", // yellow
    T: "#ad4d9c", // purple
    S: "#42b642", // green
    Z: "#ef2029", // red
    J: "#5a65ad", // blue
    L: "#ef7921"  // orange
  };

  // Rotation states as arrays of [x,y] filled cell offsets within a 4x4 box.
  var SHAPES = {
    I: [
      [[0,1],[1,1],[2,1],[3,1]],
      [[2,0],[2,1],[2,2],[2,3]],
      [[0,2],[1,2],[2,2],[3,2]],
      [[1,0],[1,1],[1,2],[1,3]]
    ],
    O: [
      [[1,0],[2,0],[1,1],[2,1]],
      [[1,0],[2,0],[1,1],[2,1]],
      [[1,0],[2,0],[1,1],[2,1]],
      [[1,0],[2,0],[1,1],[2,1]]
    ],
    T: [
      [[1,0],[0,1],[1,1],[2,1]],
      [[1,0],[1,1],[2,1],[1,2]],
      [[0,1],[1,1],[2,1],[1,2]],
      [[1,0],[0,1],[1,1],[1,2]]
    ],
    S: [
      [[1,0],[2,0],[0,1],[1,1]],
      [[1,0],[1,1],[2,1],[2,2]],
      [[1,1],[2,1],[0,2],[1,2]],
      [[0,0],[0,1],[1,1],[1,2]]
    ],
    Z: [
      [[0,0],[1,0],[1,1],[2,1]],
      [[2,0],[1,1],[2,1],[1,2]],
      [[0,1],[1,1],[1,2],[2,2]],
      [[1,0],[0,1],[1,1],[0,2]]
    ],
    J: [
      [[0,0],[0,1],[1,1],[2,1]],
      [[1,0],[2,0],[1,1],[1,2]],
      [[0,1],[1,1],[2,1],[2,2]],
      [[1,0],[1,1],[0,2],[1,2]]
    ],
    L: [
      [[2,0],[0,1],[1,1],[2,1]],
      [[1,0],[1,1],[1,2],[2,2]],
      [[0,1],[1,1],[2,1],[0,2]],
      [[0,0],[1,0],[1,1],[1,2]]
    ]
  };

  var TYPES = ["I", "O", "T", "S", "Z", "J", "L"];

  // ---- Game state ----
  var grid, current, next, bag;
  var score, lines, level;
  var dropTimer, dropInterval, lastTime;
  var running = false;
  var paused = false;
  var over = false;
  var rafId = null;

  // NES-ish gravity table (ms per cell) by level.
  function gravityFor(lvl) {
    var table = [800, 720, 630, 550, 470, 380, 300, 220, 130, 100,
                 90, 85, 80, 70, 65, 60, 55, 50, 45, 40];
    return lvl < table.length ? table[lvl] : 30;
  }

  function emptyGrid() {
    var g = [];
    for (var y = 0; y < ROWS; y++) {
      g.push(new Array(COLS).fill(null));
    }
    return g;
  }

  // 7-bag randomizer for fair distribution
  function refillBag() {
    bag = TYPES.slice();
    for (var i = bag.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = bag[i]; bag[i] = bag[j]; bag[j] = t;
    }
  }
  function nextType() {
    if (!bag || bag.length === 0) refillBag();
    return bag.pop();
  }

  function spawn(type) {
    return {
      type: type,
      rot: 0,
      x: 3,
      y: -1 // start slightly above so pieces enter smoothly
    };
  }

  function cellsOf(piece) {
    var shape = SHAPES[piece.type][piece.rot];
    var out = [];
    for (var i = 0; i < shape.length; i++) {
      out.push([piece.x + shape[i][0], piece.y + shape[i][1]]);
    }
    return out;
  }

  function collides(piece) {
    var cells = cellsOf(piece);
    for (var i = 0; i < cells.length; i++) {
      var cx = cells[i][0], cy = cells[i][1];
      if (cx < 0 || cx >= COLS || cy >= ROWS) return true;
      if (cy >= 0 && grid[cy][cx]) return true;
    }
    return false;
  }

  function lockPiece() {
    var cells = cellsOf(current);
    for (var i = 0; i < cells.length; i++) {
      var cx = cells[i][0], cy = cells[i][1];
      if (cy < 0) {
        // Locked above the top → game over
        gameOver();
        return;
      }
      grid[cy][cx] = current.type;
    }
    clearLines();
    // Next piece
    current = spawn(next);
    next = nextType();
    drawNext();
    if (collides(current)) {
      gameOver();
    }
  }

  function clearLines() {
    var cleared = 0;
    for (var y = ROWS - 1; y >= 0; y--) {
      var full = true;
      for (var x = 0; x < COLS; x++) {
        if (!grid[y][x]) { full = false; break; }
      }
      if (full) {
        grid.splice(y, 1);
        grid.unshift(new Array(COLS).fill(null));
        cleared++;
        y++; // re-check same row index after shift
      }
    }
    if (cleared > 0) {
      // Classic NES line scoring
      var pts = [0, 40, 100, 300, 1200][cleared] * (level + 1);
      score += pts;
      lines += cleared;
      var newLevel = Math.floor(lines / 10);
      if (newLevel !== level) {
        level = newLevel;
        dropInterval = gravityFor(level);
      }
      updateStats();
    }
  }

  // ---- Movement ----
  function move(dx) {
    if (!running || paused || over) return;
    var test = { type: current.type, rot: current.rot, x: current.x + dx, y: current.y };
    if (!collides(test)) { current.x += dx; draw(); }
  }

  function rotate() {
    if (!running || paused || over) return;
    var newRot = (current.rot + 1) % 4;
    var test = { type: current.type, rot: newRot, x: current.x, y: current.y };
    // Simple wall-kick attempts
    var kicks = [0, -1, 1, -2, 2];
    for (var i = 0; i < kicks.length; i++) {
      test.x = current.x + kicks[i];
      if (!collides(test)) {
        current.rot = newRot;
        current.x = test.x;
        draw();
        return;
      }
    }
  }

  function softDrop() {
    if (!running || paused || over) return;
    var test = { type: current.type, rot: current.rot, x: current.x, y: current.y + 1 };
    if (!collides(test)) {
      current.y += 1;
      score += 1; // soft-drop bonus
      updateStats();
      draw();
    } else {
      lockPiece();
      draw();
    }
    dropTimer = 0;
  }

  function hardDrop() {
    if (!running || paused || over) return;
    var dist = 0;
    while (true) {
      var test = { type: current.type, rot: current.rot, x: current.x, y: current.y + 1 };
      if (collides(test)) break;
      current.y += 1;
      dist++;
    }
    score += dist * 2; // hard-drop bonus
    updateStats();
    lockPiece();
    draw();
    dropTimer = 0;
  }

  function ghostY() {
    var gy = current.y;
    while (true) {
      var test = { type: current.type, rot: current.rot, x: current.x, y: gy + 1 };
      if (collides(test)) break;
      gy++;
    }
    return gy;
  }

  // ---- Rendering ----
  function drawCell(ctx, x, y, cell, size, alpha) {
    var color = COLORS[cell];
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.fillStyle = color;
    ctx.fillRect(x * size, y * size, size, size);
    // bevel highlight
    ctx.globalAlpha = (alpha == null ? 1 : alpha) * 0.9;
    ctx.fillStyle = "rgba(255,255,255,0.28)";
    ctx.fillRect(x * size, y * size, size, size * 0.16);
    ctx.fillRect(x * size, y * size, size * 0.16, size);
    ctx.fillStyle = "rgba(0,0,0,0.28)";
    ctx.fillRect(x * size, y * size + size * 0.84, size, size * 0.16);
    ctx.fillRect(x * size + size * 0.84, y * size, size * 0.16, size);
    ctx.globalAlpha = 1;
  }

  function draw() {
    // Background
    bctx.fillStyle = "#05060f";
    bctx.fillRect(0, 0, boardCanvas.width, boardCanvas.height);

    // Grid lines
    bctx.strokeStyle = "rgba(255,255,255,0.05)";
    bctx.lineWidth = 1;
    for (var x = 1; x < COLS; x++) {
      bctx.beginPath();
      bctx.moveTo(x * CELL + 0.5, 0);
      bctx.lineTo(x * CELL + 0.5, boardCanvas.height);
      bctx.stroke();
    }
    for (var y = 1; y < ROWS; y++) {
      bctx.beginPath();
      bctx.moveTo(0, y * CELL + 0.5);
      bctx.lineTo(boardCanvas.width, y * CELL + 0.5);
      bctx.stroke();
    }

    // Settled blocks
    for (var gy = 0; gy < ROWS; gy++) {
      for (var gx = 0; gx < COLS; gx++) {
        if (grid[gy][gx]) drawCell(bctx, gx, gy, grid[gy][gx], CELL);
      }
    }

    // Ghost piece
    if (current && running && !over) {
      var gy2 = ghostY();
      var gcells = cellsOf({ type: current.type, rot: current.rot, x: current.x, y: gy2 });
      for (var i = 0; i < gcells.length; i++) {
        var cx = gcells[i][0], cy = gcells[i][1];
        if (cy >= 0) drawCell(bctx, cx, cy, current.type, CELL, 0.22);
      }
    }

    // Active piece
    if (current) {
      var cells = cellsOf(current);
      for (var j = 0; j < cells.length; j++) {
        var px = cells[j][0], py = cells[j][1];
        if (py >= 0) drawCell(bctx, px, py, current.type, CELL);
      }
    }
  }

  function drawNext() {
    nctx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
    if (!next) return;
    var size = nextCanvas.width / 4;
    var shape = SHAPES[next][0];
    // center it
    var minX = 4, maxX = 0, minY = 4, maxY = 0;
    for (var i = 0; i < shape.length; i++) {
      minX = Math.min(minX, shape[i][0]); maxX = Math.max(maxX, shape[i][0]);
      minY = Math.min(minY, shape[i][1]); maxY = Math.max(maxY, shape[i][1]);
    }
    var offX = (4 - (maxX - minX + 1)) / 2 - minX;
    var offY = (4 - (maxY - minY + 1)) / 2 - minY;
    for (var k = 0; k < shape.length; k++) {
      drawCell(nctx, shape[k][0] + offX, shape[k][1] + offY, next, size);
    }
  }

  // ---- Stats / UI ----
  var el = {
    score: document.getElementById("score"),
    lines: document.getElementById("lines"),
    level: document.getElementById("level"),
    overlay: document.getElementById("overlay"),
    overlayTitle: document.getElementById("overlay-title"),
    overlayMsg: document.getElementById("overlay-msg"),
    startBtn: document.getElementById("start-btn"),
    pauseBtn: document.getElementById("pause-btn")
  };

  function updateStats() {
    el.score.textContent = score;
    el.lines.textContent = lines;
    el.level.textContent = level;
  }

  function showOverlay(title, msg, btn) {
    el.overlayTitle.textContent = title;
    el.overlayMsg.textContent = msg;
    el.startBtn.textContent = btn;
    el.overlay.classList.remove("hidden");
  }
  function hideOverlay() {
    el.overlay.classList.add("hidden");
  }

  // ---- Game flow ----
  function reset() {
    grid = emptyGrid();
    score = 0; lines = 0; level = 0;
    dropInterval = gravityFor(0);
    refillBag();
    current = spawn(nextType());
    next = nextType();
    over = false;
    paused = false;
    dropTimer = 0;
    updateStats();
    drawNext();
    draw();
  }

  function startGame() {
    reset();
    running = true;
    hideOverlay();
    lastTime = performance.now();
    if (rafId) cancelAnimationFrame(rafId);
    loop(lastTime);
  }

  function gameOver() {
    over = true;
    running = false;
    showOverlay("GAME OVER", "Score " + score + " · Lines " + lines, "PLAY AGAIN");
  }

  function togglePause() {
    if (!running || over) return;
    paused = !paused;
    if (paused) {
      showOverlay("PAUSED", "Take a breath.", "RESUME");
    } else {
      hideOverlay();
      lastTime = performance.now();
    }
  }

  function loop(time) {
    rafId = requestAnimationFrame(loop);
    if (!running || paused || over) { lastTime = time; return; }
    var delta = time - lastTime;
    lastTime = time;
    dropTimer += delta;
    if (dropTimer >= dropInterval) {
      dropTimer = 0;
      var test = { type: current.type, rot: current.rot, x: current.x, y: current.y + 1 };
      if (!collides(test)) {
        current.y += 1;
      } else {
        lockPiece();
      }
      draw();
    }
  }

  // ---- Input: buttons ----
  var actions = {
    left: function () { move(-1); },
    right: function () { move(1); },
    rotate: rotate,
    softdrop: softDrop,
    harddrop: hardDrop
  };

  document.querySelectorAll(".ctrl").forEach(function (btn) {
    var action = btn.getAttribute("data-action");
    var fn = actions[action];
    var repeatId = null;
    function fire(e) {
      e.preventDefault();
      fn();
      // auto-repeat for movement/soft drop while held
      if (action === "left" || action === "right" || action === "softdrop") {
        clearInterval(repeatId);
        repeatId = setInterval(fn, 90);
      }
    }
    function stop() { clearInterval(repeatId); repeatId = null; }
    btn.addEventListener("touchstart", fire, { passive: false });
    btn.addEventListener("touchend", stop);
    btn.addEventListener("touchcancel", stop);
    btn.addEventListener("mousedown", fire);
    btn.addEventListener("mouseup", stop);
    btn.addEventListener("mouseleave", stop);
  });

  el.startBtn.addEventListener("click", function () {
    if (paused && !over) { togglePause(); } else { startGame(); }
  });
  el.pauseBtn.addEventListener("click", togglePause);

  // ---- Input: keyboard (desktop) ----
  document.addEventListener("keydown", function (e) {
    if (e.repeat && (e.key === " " || e.key === "ArrowUp")) return;
    switch (e.key) {
      case "ArrowLeft": move(-1); e.preventDefault(); break;
      case "ArrowRight": move(1); e.preventDefault(); break;
      case "ArrowDown": softDrop(); e.preventDefault(); break;
      case "ArrowUp": case "x": case "X": rotate(); e.preventDefault(); break;
      case " ": hardDrop(); e.preventDefault(); break;
      case "p": case "P": togglePause(); break;
      case "Enter": if (!running) startGame(); break;
    }
  });

  // ---- Input: swipe gestures on the board ----
  var sx = 0, sy = 0, st = 0, moved = false;
  var SWIPE = 24;
  boardCanvas.addEventListener("touchstart", function (e) {
    var t = e.touches[0];
    sx = t.clientX; sy = t.clientY; st = Date.now(); moved = false;
  }, { passive: true });
  boardCanvas.addEventListener("touchmove", function (e) {
    if (!running || paused || over) return;
    var t = e.touches[0];
    var dx = t.clientX - sx;
    var dy = t.clientY - sy;
    if (Math.abs(dx) > Math.abs(dy)) {
      while (Math.abs(dx) >= SWIPE) {
        move(dx > 0 ? 1 : -1);
        dx += dx > 0 ? -SWIPE : SWIPE;
        sx = t.clientX - dx;
        moved = true;
      }
    } else if (dy >= SWIPE) {
      softDrop();
      sy = t.clientY;
      moved = true;
    }
  }, { passive: true });
  boardCanvas.addEventListener("touchend", function (e) {
    var dt = Date.now() - st;
    if (moved) return;
    var t = e.changedTouches[0];
    var dy = t.clientY - sy;
    if (dt < 250 && Math.abs(dy) < SWIPE) {
      rotate(); // tap = rotate
    } else if (dy > SWIPE * 3) {
      hardDrop(); // long down swipe = hard drop
    }
  });

  // Prevent context menu / scroll on the board
  boardCanvas.addEventListener("contextmenu", function (e) { e.preventDefault(); });

  // ---- Init ----
  reset();
  showOverlay("TETRIS", "Colored classic. Line 'em up.", "PLAY");
})();
