(() => {
  "use strict";

  const startScreen = document.getElementById("start-screen");
  const playButton = document.getElementById("play-button");
  const restartButton = document.getElementById("restart-button");
  const timer = document.getElementById("game-timer");
  const boxDelay = document.getElementById("box-delay");
  const canvas = document.getElementById("game-canvas");
  const context = canvas.getContext("2d");
  const pendingMovesElement = document.getElementById("pending-moves");
  const emptyQueueLabel = document.getElementById("move-queue-empty");
  const directionButtons = document.querySelectorAll(".direction-button");
  const SLIDE_DURATION = 220;
  const MAX_QUEUED_MOVES = 8;
  const directions = {
    ArrowLeft: { column: -1, row: 0, arrow: "←", direction: "Left" },
    a: { column: -1, row: 0, arrow: "←", direction: "Left" },
    ArrowRight: { column: 1, row: 0, arrow: "→", direction: "Right" },
    d: { column: 1, row: 0, arrow: "→", direction: "Right" },
    ArrowUp: { column: 0, row: -1, arrow: "↑", direction: "Up" },
    w: { column: 0, row: -1, arrow: "↑", direction: "Up" },
    ArrowDown: { column: 0, row: 1, arrow: "↓", direction: "Down" },
    s: { column: 0, row: 1, arrow: "↓", direction: "Down" }
  };
  let startedAt = null;
  let intervalId = null;
  const startingBox = { column: 2, row: 3 };
  let box = { ...startingBox };
  let slide = null;
  let slideFrame = null;
  let queuedMoves = [];

  function roundedRectPath(x, y, width, height, radius) {
    context.beginPath();
    context.moveTo(x + radius, y);
    context.arcTo(x + width, y, x + width, y + height, radius);
    context.arcTo(x + width, y + height, x, y + height, radius);
    context.arcTo(x, y + height, x, y, radius);
    context.arcTo(x, y, x + width, y, radius);
    context.closePath();
  }

  function drawPuzzleBoard(boxPosition) {
    const columns = 7;
    const rows = 5;
    const tile = 48;
    const gap = 4;
    const gridWidth = columns * tile + (columns - 1) * gap;
    const gridHeight = rows * tile + (rows - 1) * gap;
    const x = (canvas.width - gridWidth) / 2;
    const y = 154;
    const panelX = x - 14;
    const panelY = y - 25;
    const panelWidth = gridWidth + 28;
    const panelHeight = gridHeight + 39;

    context.save();
    context.shadowColor = "rgba(10, 23, 27, .65)";
    context.shadowBlur = 22;
    context.fillStyle = "rgba(17, 38, 40, .78)";
    roundedRectPath(panelX, panelY, panelWidth, panelHeight, 13);
    context.fill();
    context.shadowBlur = 0;
    context.strokeStyle = "rgba(195, 220, 193, .58)";
    context.lineWidth = 1.5;
    context.stroke();

    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillStyle = "#d5dfc2";
    context.font = "10px Consolas, monospace";
    context.letterSpacing = "2px";
    context.fillText("T E R R A C E   G R I D", canvas.width / 2, panelY + 12);

    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        const cellX = x + column * (tile + gap);
        const cellY = y + row * (tile + gap);
        roundedRectPath(cellX, cellY, tile, tile, 5);
        context.fillStyle = (row + column) % 2 === 0
          ? "rgba(106, 142, 99, .66)"
          : "rgba(77, 117, 86, .72)";
        context.fill();
        context.strokeStyle = "rgba(199, 222, 190, .34)";
        context.lineWidth = 1;
        context.stroke();

        context.fillStyle = "rgba(224, 235, 206, .56)";
        context.beginPath();
        context.arc(cellX + 6, cellY + 6, 1.1, 0, Math.PI * 2);
        context.fill();
      }
    }

    drawGoal(x + 5 * (tile + gap), y + 1 * (tile + gap), tile);
    drawCrate(
      x + boxPosition.column * (tile + gap),
      y + boxPosition.row * (tile + gap),
      tile
    );
    context.restore();
  }

  function renderBoard(boxPosition) {
    context.clearRect(0, 0, canvas.width, canvas.height);
    drawPuzzleBoard(boxPosition);
  }

  function renderPendingMoves() {
    pendingMovesElement.replaceChildren(...queuedMoves.map(move => {
      const arrow = document.createElement("li");
      arrow.className = "pending-move";
      arrow.textContent = move.arrow;
      arrow.setAttribute("aria-label", `${move.direction} move`);
      return arrow;
    }));
    emptyQueueLabel.hidden = queuedMoves.length > 0;
  }

  function startSlide(target) {
    slide = { from: { ...box }, to: target, start: performance.now() };
    const activeSlide = slide;
    function animate(timestamp) {
      if (slide !== activeSlide) return;
      const progress = Math.min((timestamp - activeSlide.start) / SLIDE_DURATION, 1);
      const eased = progress * progress * (3 - 2 * progress);
      const position = {
        column: activeSlide.from.column + (activeSlide.to.column - activeSlide.from.column) * eased,
        row: activeSlide.from.row + (activeSlide.to.row - activeSlide.from.row) * eased
      };
      renderBoard(position);

      if (progress < 1) {
        slideFrame = window.requestAnimationFrame(animate);
      } else {
        box = activeSlide.to;
        slide = null;
        slideFrame = null;
        if (queuedMoves.length > 0) {
          const nextMove = queuedMoves.shift();
          renderPendingMoves();
          startSlide(nextMove.target);
        }
      }
    }
    slideFrame = window.requestAnimationFrame(animate);
  }

  function slideBox(columnDelta, rowDelta, arrow, direction) {
    const lastQueuedMove = queuedMoves[queuedMoves.length - 1];
    const position = lastQueuedMove
      ? lastQueuedMove.target
      : slide
        ? slide.to
        : box;
    const target = {
      column: position.column + columnDelta,
      row: position.row + rowDelta
    };
    if (target.column < 0 || target.column >= 7 || target.row < 0 || target.row >= 5) return;

    if (slide) {
      if (queuedMoves.length >= MAX_QUEUED_MOVES) return;
      queuedMoves.push({ target, arrow, direction });
      renderPendingMoves();
    } else {
      startSlide(target);
    }
  }

  function drawGoal(x, y, tile) {
    const centerX = x + tile / 2;
    const centerY = y + tile / 2 - 3;
    const glow = context.createRadialGradient(centerX, centerY, 2, centerX, centerY, 24);
    glow.addColorStop(0, "rgba(245, 220, 151, .35)");
    glow.addColorStop(1, "rgba(245, 220, 151, 0)");
    context.fillStyle = glow;
    context.fillRect(x, y, tile, tile);

    context.strokeStyle = "rgba(242, 213, 143, .78)";
    context.lineWidth = 1.5;
    context.beginPath();
    context.arc(centerX, centerY, 16, 0, Math.PI * 2);
    context.stroke();
    context.beginPath();
    context.arc(centerX, centerY, 11, 0, Math.PI * 2);
    context.stroke();

    context.fillStyle = "#f0d48e";
    context.strokeStyle = "#fff0bc";
    context.lineWidth = 1.5;
    context.beginPath();
    context.moveTo(centerX - 7, centerY + 3);
    context.quadraticCurveTo(centerX - 5, centerY, centerX - 5, centerY - 5);
    context.quadraticCurveTo(centerX - 5, centerY - 11, centerX, centerY - 11);
    context.quadraticCurveTo(centerX + 5, centerY - 11, centerX + 5, centerY - 5);
    context.quadraticCurveTo(centerX + 5, centerY, centerX + 7, centerY + 3);
    context.closePath();
    context.fill();
    context.stroke();
    context.fillRect(centerX - 8, centerY + 4, 16, 2);
    context.fillStyle = "#fff0bc";
    context.beginPath();
    context.arc(centerX, centerY - 13, 1.5, 0, Math.PI * 2);
    context.fill();

    context.fillStyle = "#f4e4b7";
    context.font = "7px Consolas, monospace";
    context.textAlign = "center";
    context.textBaseline = "alphabetic";
    context.fillText("GOAL", centerX, y + tile - 4);
  }

  function drawCrate(x, y, tile) {
    const size = 33;
    const crateX = x + (tile - size) / 2;
    const crateY = y + (tile - size) / 2;
    const centerX = crateX + size / 2;
    const centerY = crateY + size / 2;

    context.fillStyle = "rgba(13, 29, 28, .5)";
    context.beginPath();
    context.ellipse(centerX + 2, crateY + size + 3, 17, 5, 0, 0, Math.PI * 2);
    context.fill();

    const wood = context.createLinearGradient(crateX, crateY, crateX + size, crateY + size);
    wood.addColorStop(0, "#bd8b55");
    wood.addColorStop(1, "#765039");
    roundedRectPath(crateX, crateY, size, size, 4);
    context.fillStyle = wood;
    context.fill();
    context.strokeStyle = "#e0bd7d";
    context.lineWidth = 1.5;
    context.stroke();

    context.strokeStyle = "rgba(68, 46, 34, .78)";
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(crateX + 5, crateY + 5);
    context.lineTo(crateX + size - 5, crateY + size - 5);
    context.moveTo(crateX + size - 5, crateY + 5);
    context.lineTo(crateX + 5, crateY + size - 5);
    context.stroke();

    context.strokeStyle = "rgba(239, 211, 158, .75)";
    context.lineWidth = 1;
    context.strokeRect(crateX + 5, crateY + 5, size - 10, size - 10);
    context.fillStyle = "#f0d49a";
    [[6, 6], [size - 6, 6], [6, size - 6], [size - 6, size - 6]].forEach(([dx, dy]) => {
      context.beginPath();
      context.arc(crateX + dx, crateY + dy, 1.2, 0, Math.PI * 2);
      context.fill();
    });
  }

  function renderTimer(totalSeconds) {
    const minutes = Math.floor(totalSeconds / 60).toString().padStart(2, "0");
    const seconds = (totalSeconds % 60).toString().padStart(2, "0");
    timer.textContent = `${minutes}:${seconds}`;
    timer.dateTime = `PT${totalSeconds}S`;
  }

  function stopTimer() {
    if (intervalId !== null) {
      window.clearInterval(intervalId);
      intervalId = null;
    }
    startedAt = null;
  }

  function beginGame() {
    if (intervalId !== null) return;
    startScreen.hidden = true;
    startedAt = Date.now();
    intervalId = window.setInterval(() => {
      renderTimer(Math.floor((Date.now() - startedAt) / 1000));
    }, 250);
  }

  function returnToStart() {
    stopTimer();
    if (slideFrame !== null) {
      window.cancelAnimationFrame(slideFrame);
      slideFrame = null;
    }
    slide = null;
    queuedMoves = [];
    renderPendingMoves();
    box = { ...startingBox };
    renderBoard(box);
    renderTimer(0);
    startScreen.hidden = false;
    playButton.focus();
  }

  function handleMovement(event) {
    if (intervalId === null) return;
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    const direction = directions[key];
    if (!direction) return;
    event.preventDefault();
    if (event.repeat) return;
    slideBox(direction.column, direction.row, direction.arrow, direction.direction);
  }

  directionButtons.forEach(button => {
    button.addEventListener("click", () => {
      if (intervalId === null) return;
      const direction = directions[button.dataset.direction];
      slideBox(direction.column, direction.row, direction.arrow, direction.direction);
    });
  });

  renderPendingMoves();
  boxDelay.textContent = `${SLIDE_DURATION} ms`;
  renderBoard(box);
  playButton.addEventListener("click", beginGame);
  restartButton.addEventListener("click", returnToStart);
  window.addEventListener("keydown", handleMovement);
})();