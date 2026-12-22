(() => {
  "use strict";

  const startScreen = document.getElementById("start-screen");
  const playButton = document.getElementById("play-button");
  const pauseButton = document.getElementById("pause-button");
  const muteButton = document.getElementById("mute-button");
  const resultScreen = document.getElementById("result-screen");
  const resultKicker = document.getElementById("result-kicker");
  const resultTitle = document.getElementById("result-title");
  const resultCopy = document.getElementById("result-copy");
  const retryButton = document.getElementById("retry-button");
  const nextLevelButton = document.getElementById("next-level-button");
  const restartButton = document.getElementById("restart-button");
  const timer = document.getElementById("game-timer");
  const moveCountDisplay = document.getElementById("move-count");
  const scoreDisplay = document.getElementById("score-count");
  const levelTitle = document.getElementById("level-title");
  const levelIndicator = document.getElementById("level-indicator");
  const locationLabel = document.getElementById("location-label");
  const tutorialTitle = document.getElementById("tutorial-title");
  const tutorialSteps = document.getElementById("tutorial-steps");
  const amberDelay = document.getElementById("amber-delay");
  const tealDelay = document.getElementById("teal-delay");
  const canvas = document.getElementById("game-canvas");
  const context = canvas.getContext("2d");
  const statusMessage = document.getElementById("status-message");
  const pendingMovesElement = document.getElementById("pending-moves");
  const emptyQueueLabel = document.getElementById("move-queue-empty");
  const directionButtons = document.querySelectorAll(".direction-button");
  const COLUMNS = 7;
  const ROWS = 5;
  const TILE_SIZE = 48;
  const TILE_GAP = 4;
  const GRID_WIDTH = COLUMNS * TILE_SIZE + (COLUMNS - 1) * TILE_GAP;
  const GRID_X = (canvas.width - GRID_WIDTH) / 2;
  const GRID_Y = 154;
  const TIME_LIMIT_SECONDS = 120;
  const TIME_SCORE_WEIGHT = 100;
  const MOVE_SCORE_PENALTY = 10;
  const HAZARD_STUN_DURATION = 1400;
  const BOX_TYPES = [
    {
      id: "amber",
      name: "Amber",
      delay: 220,
      crateStart: "#bd8b55",
      crateEnd: "#765039",
      crateEdge: "#e0bd7d",
      crateDetail: "rgba(68, 46, 34, .78)",
      crateHighlight: "rgba(239, 211, 158, .75)",
      goalGlow: "rgba(245, 220, 151, .35)",
      goalActiveGlow: "rgba(255, 226, 137, .68)",
      goalEdge: "rgba(242, 213, 143, .78)",
      goalActiveEdge: "#fff0bc",
      goalFill: "#f0d48e",
      goalHighlight: "#fff0bc"
    },
    {
      id: "teal",
      name: "Teal",
      delay: 440,
      crateStart: "#6f9e91",
      crateEnd: "#375e5a",
      crateEdge: "#b6e0c8",
      crateDetail: "rgba(24, 54, 51, .82)",
      crateHighlight: "rgba(204, 239, 214, .76)",
      goalGlow: "rgba(151, 226, 199, .3)",
      goalActiveGlow: "rgba(167, 244, 208, .66)",
      goalEdge: "rgba(182, 224, 200, .82)",
      goalActiveEdge: "#e0f4dc",
      goalFill: "#9fd2ba",
      goalHighlight: "#e0f4dc"
    }
  ];
  const LEVELS = [
    {
      title: "The Drowned Courtyard",
      location: "THE SUNKEN GARDEN",
      gridTitle: "T E R R A C E   G R I D",
      hazard: null,
      walls: new Set(["3,0", "3,1", "3,2", "3,3", "3,4", "1,2", "5,2"]),
      boxes: {
        amber: { start: { column: 1, row: 4 }, goal: { column: 1, row: 0 } },
        teal: { start: { column: 5, row: 4 }, goal: { column: 5, row: 0 } }
      },
      tutorial: [
        "Click or tap a box to select it; each color moves at its own pace.",
        "Route each box around its stone wall using the controls or queued arrows.",
        "Reach the matching bell on the same side of the divider."
      ]
    },
    {
      title: "The Bell-Tower of Mists",
      location: "THE VEILED BELL-TOWER",
      gridTitle: "T H E   B E L L - T O W E R",
      hazard: {
        from: { column: 3, row: 0 },
        to: { column: 3, row: 4 },
        period: 4200
      },
      walls: new Set(["3,0", "3,1", "3,2", "3,3", "3,4", "1,1", "2,2", "5,1", "4,2"]),
      boxes: {
        amber: { start: { column: 1, row: 0 }, goal: { column: 1, row: 4 } },
        teal: { start: { column: 5, row: 0 }, goal: { column: 5, row: 4 } }
      },
      tutorial: [
        "Select each box; amber slides in 220 ms and teal in 440 ms.",
        "The wisp follows the faint line; the outer lanes stay clear.",
        "Bring both boxes to their matching bells, then press Enter."
      ]
    }
  ];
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
  let elapsedMilliseconds = 0;
  let paused = false;
  let statusBeforePause = "";
  let remainingSeconds = TIME_LIMIT_SECONDS;
  let moveCount = 0;
  let levelIndex = 0;
  let boxes = createBoxes(levelIndex);
  let selectedBoxIndex = 0;
  let slide = null;
  let slideFrame = null;
  let slideAnimator = null;
  let hazardFrame = null;
  let hazardPausedAt = null;
  let hazardPausedDuration = 0;
  let hazardStunnedDuration = 0;
  let hazardStunStart = null;
  let hazardStunEnd = null;
  let queuedMoves = [];
  let audioContext = null;
  let masterGain = null;
  let muted = false;

  function createBoxes(index) {
    return BOX_TYPES.map(type => {
      const layout = LEVELS[index].boxes[type.id];
      return {
        ...type,
        goal: layout.goal,
        column: layout.start.column,
        row: layout.start.row
      };
    });
  }

  function updateLevelDetails() {
    const level = LEVELS[levelIndex];
    levelTitle.textContent = level.title;
    levelIndicator.innerHTML = `LEVEL 0${levelIndex + 1} <span>/ 02</span>`;
    locationLabel.textContent = level.location;
    tutorialTitle.textContent = `LEVEL ${levelIndex + 1} TUTORIAL`;
    tutorialSteps.replaceChildren(...level.tutorial.map(text => {
      const step = document.createElement("li");
      step.textContent = text;
      return step;
    }));
  }

  function calculateScore() {
    return Math.max(0, remainingSeconds * TIME_SCORE_WEIGHT - moveCount * MOVE_SCORE_PENALTY);
  }

  function renderScore() {
    moveCountDisplay.textContent = String(moveCount);
    scoreDisplay.textContent = calculateScore().toLocaleString("en-US");
  }

  function ensureAudioContext() {
    if (!window.AudioContext) return null;
    if (audioContext === null) {
      try {
        audioContext = new window.AudioContext();
        masterGain = audioContext.createGain();
        masterGain.gain.value = 0.22;
        masterGain.connect(audioContext.destination);
      } catch (error) {
        console.error("Unable to initialize game audio.", error);
        audioContext = null;
        masterGain = null;
        return null;
      }
    }
    if (audioContext.state === "suspended") {
      audioContext.resume().catch(error => {
        console.error("Unable to resume game audio.", error);
      });
    }
    return audioContext;
  }

  function playTone(frequency, duration, peak, offset = 0, type = "sine") {
    if (muted) return;
    const audio = ensureAudioContext();
    if (!audio || !masterGain) return;

    const start = audio.currentTime + offset;
    const oscillator = audio.createOscillator();
    const envelope = audio.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.exponentialRampToValueAtTime(peak, start + 0.015);
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(envelope);
    envelope.connect(masterGain);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.02);
  }

  function playMoveSound() {
    playTone(420, 0.11, 0.42, 0, "triangle");
  }

  function playWinSound() {
    [523, 659, 784, 1047].forEach((frequency, index) => {
      playTone(frequency, 0.3, 0.34, index * 0.12);
    });
  }

  function playLoseSound() {
    [392, 330, 262].forEach((frequency, index) => {
      playTone(frequency, 0.24, 0.36, index * 0.18, "triangle");
    });
  }

  function updateMuteButton() {
    muteButton.textContent = muted ? "Unmute" : "Mute";
    muteButton.setAttribute("aria-label", muted ? "Unmute sounds" : "Mute sounds");
    muteButton.setAttribute("aria-pressed", String(muted));
  }

  function toggleMute() {
    muted = !muted;
    updateMuteButton();
    if (muted) {
      if (masterGain && audioContext) {
        masterGain.gain.setTargetAtTime(0, audioContext.currentTime, 0.015);
      }
    } else {
      const audio = ensureAudioContext();
      if (audio && masterGain) {
        masterGain.gain.setTargetAtTime(0.22, audio.currentTime, 0.015);
      }
    }
  }

  function refreshCountdown() {
    const elapsed = elapsedMilliseconds + (startedAt === null ? 0 : Date.now() - startedAt);
    remainingSeconds = Math.max(0, TIME_LIMIT_SECONDS - Math.floor(elapsed / 1000));
    renderTimer(remainingSeconds);
    renderScore();
  }

  function handleTimeExpired() {
    if (intervalId === null) return;
    stopTimer();
    stopHazardAnimation();
    if (slideFrame !== null) {
      window.cancelAnimationFrame(slideFrame);
      slideFrame = null;
    }
    slide = null;
    slideAnimator = null;
    queuedMoves = [];
    renderPendingMoves();
    renderBoard();
    statusMessage.textContent = `Time is up. Final score: ${scoreDisplay.textContent}. Retry to try again.`;
    showResult("lose");
  }

  function showResult(result) {
    if (result === "lose") {
      playLoseSound();
    } else {
      playWinSound();
    }
    const hasNextLevel = result === "level-complete" && levelIndex < LEVELS.length - 1;
    nextLevelButton.hidden = !hasNextLevel;
    if (result === "lose") {
      resultKicker.textContent = "THE RAIN OUTLASTED YOU";
      resultTitle.textContent = "Time has run out";
      resultCopy.textContent = `Final score: ${scoreDisplay.textContent}. Retry this level to try again.`;
    } else if (hasNextLevel) {
      resultKicker.textContent = `LEVEL 0${levelIndex + 1} COMPLETE`;
      resultTitle.textContent = "The bells answer";
      resultCopy.textContent = `Score: ${scoreDisplay.textContent}. Continue to ${LEVELS[levelIndex + 1].title}, or retry this level.`;
    } else {
      resultKicker.textContent = "THE CARILLON SINGS";
      resultTitle.textContent = "Journey complete";
      resultCopy.textContent = `Both levels are complete. Final score: ${scoreDisplay.textContent}.`;
    }
    resultScreen.hidden = false;
    (hasNextLevel ? nextLevelButton : retryButton).focus();
  }

  function roundedRectPath(x, y, width, height, radius) {
    context.beginPath();
    context.moveTo(x + radius, y);
    context.arcTo(x + width, y, x + width, y + height, radius);
    context.arcTo(x + width, y + height, x, y + height, radius);
    context.arcTo(x, y + height, x, y, radius);
    context.arcTo(x, y, x + width, y, radius);
    context.closePath();
  }

  function isWall(column, row) {
    return LEVELS[levelIndex].walls.has(`${column},${row}`);
  }

  function drawPuzzleBoard(boxPositions) {
    const gridHeight = ROWS * TILE_SIZE + (ROWS - 1) * TILE_GAP;
    const x = GRID_X;
    const y = GRID_Y;
    const panelX = x - 14;
    const panelY = y - 25;
    const panelWidth = GRID_WIDTH + 28;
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
    context.fillText(LEVELS[levelIndex].gridTitle, canvas.width / 2, panelY + 12);

    for (let row = 0; row < ROWS; row += 1) {
      for (let column = 0; column < COLUMNS; column += 1) {
        const cellX = x + column * (TILE_SIZE + TILE_GAP);
        const cellY = y + row * (TILE_SIZE + TILE_GAP);
        if (isWall(column, row)) {
          drawWall(cellX, cellY);
          continue;
        }
        roundedRectPath(cellX, cellY, TILE_SIZE, TILE_SIZE, 5);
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

    const hazard = LEVELS[levelIndex].hazard;
    if (hazard) {
      drawHazardPath(hazard);
      drawHazard(hazard);
    }

    boxes.forEach((box, index) => {
      const type = BOX_TYPES[index];
      const occupied = box.column === box.goal.column && box.row === box.goal.row;
      drawGoal(
        x + box.goal.column * (TILE_SIZE + TILE_GAP),
        y + box.goal.row * (TILE_SIZE + TILE_GAP),
        TILE_SIZE,
        type,
        occupied
      );
    });
    boxPositions.forEach((position, index) => {
      drawCrate(
        x + position.column * (TILE_SIZE + TILE_GAP),
        y + position.row * (TILE_SIZE + TILE_GAP),
        TILE_SIZE,
        BOX_TYPES[index],
        index === selectedBoxIndex
      );
    });
    context.restore();
  }

  function drawWall(x, y) {
    roundedRectPath(x + 2, y + 2, TILE_SIZE - 4, TILE_SIZE - 4, 5);
    context.fillStyle = "#52625a";
    context.fill();
    context.strokeStyle = "rgba(218, 210, 174, .74)";
    context.lineWidth = 1.5;
    context.stroke();

    context.strokeStyle = "rgba(35, 54, 48, .68)";
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(x + 5, y + 19);
    context.lineTo(x + TILE_SIZE - 5, y + 19);
    context.moveTo(x + 15, y + 4);
    context.lineTo(x + 15, y + 19);
    context.moveTo(x + 34, y + 20);
    context.lineTo(x + 34, y + TILE_SIZE - 5);
    context.moveTo(x + 5, y + 34);
    context.lineTo(x + 34, y + 34);
    context.stroke();

    context.fillStyle = "rgba(164, 194, 131, .72)";
    context.beginPath();
    context.ellipse(x + 13, y + 5, 7, 2, -.2, 0, Math.PI * 2);
    context.fill();
  }

  function drawHazardPath(hazard) {
    const centerX = GRID_X + hazard.from.column * (TILE_SIZE + TILE_GAP) + TILE_SIZE / 2;
    const startY = GRID_Y + hazard.from.row * (TILE_SIZE + TILE_GAP) + TILE_SIZE / 2;
    const endY = GRID_Y + hazard.to.row * (TILE_SIZE + TILE_GAP) + TILE_SIZE / 2;
    context.save();
    context.strokeStyle = "rgba(204, 175, 229, .32)";
    context.lineWidth = 2;
    context.setLineDash([3, 6]);
    context.beginPath();
    context.moveTo(centerX, startY);
    context.lineTo(centerX, endY);
    context.stroke();
    context.setLineDash([]);
    context.fillStyle = "rgba(204, 175, 229, .5)";
    [startY, endY].forEach(y => {
      context.beginPath();
      context.arc(centerX, y, 3, 0, Math.PI * 2);
      context.fill();
    });
    context.restore();
  }

  function drawHazard(hazard) {
    const now = performance.now();
    const activeTime = getHazardActiveTime(now);
    updateHazardStun(activeTime);
    const currentStunDuration = hazardStunStart === null
      ? 0
      : Math.min(activeTime - hazardStunStart, hazardStunEnd - hazardStunStart);
    const hazardTime = activeTime - hazardStunnedDuration - currentStunDuration;
    const stunned = hazardStunStart !== null;
    const phase = (hazardTime % hazard.period) / hazard.period;
    const progress = (1 - Math.cos(phase * Math.PI * 2)) / 2;
    const column = hazard.from.column + (hazard.to.column - hazard.from.column) * progress;
    const row = hazard.from.row + (hazard.to.row - hazard.from.row) * progress;
    const x = GRID_X + column * (TILE_SIZE + TILE_GAP) + TILE_SIZE / 2;
    const y = GRID_Y + row * (TILE_SIZE + TILE_GAP) + TILE_SIZE / 2;
    context.save();
    context.translate(x, y);
    context.shadowColor = stunned ? "#fff0bc" : "#d3a5ed";
    context.shadowBlur = stunned ? 20 : 14;
    context.fillStyle = stunned ? "#f0d48e" : "#b982d1";
    context.beginPath();
    context.arc(0, -2, 9, Math.PI, 0);
    context.quadraticCurveTo(11, 10, 6, 10);
    context.lineTo(1, 7);
    context.lineTo(-4, 11);
    context.lineTo(-8, 8);
    context.quadraticCurveTo(-12, 7, -9, -2);
    context.fill();
    context.shadowBlur = 0;
    context.fillStyle = "#283344";
    context.beginPath();
    context.arc(-3, -1, 1.2, 0, Math.PI * 2);
    context.arc(3, -1, 1.2, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function getHazardActiveTime(now = performance.now()) {
    const currentPauseDuration = hazardPausedAt === null ? 0 : now - hazardPausedAt;
    return now - hazardPausedDuration - currentPauseDuration;
  }

  function updateHazardStun(activeTime) {
    if (hazardStunStart !== null && activeTime >= hazardStunEnd) {
      hazardStunnedDuration += hazardStunEnd - hazardStunStart;
      hazardStunStart = null;
      hazardStunEnd = null;
    }
  }

  function triggerRainPulse() {
    if (!LEVELS[levelIndex].hazard) {
      statusMessage.textContent = "The rain pulse ripples across the courtyard; no storm wisp is nearby.";
      return;
    }

    const activeTime = getHazardActiveTime();
    updateHazardStun(activeTime);
    if (hazardStunStart === null) hazardStunStart = activeTime;
    hazardStunEnd = activeTime + HAZARD_STUN_DURATION;
    statusMessage.textContent = "Rain pulse! The storm wisp is stunned briefly.";
    renderBoard();
  }

  function getBoxPositions() {
    const positions = boxes.map(item => ({ column: item.column, row: item.row }));
    if (!slide) return positions;

    const elapsed = slide.elapsed + (slide.start === null ? 0 : performance.now() - slide.start);
    const progress = Math.min(elapsed / slide.duration, 1);
    const eased = progress * progress * (3 - 2 * progress);
    positions[slide.boxIndex] = {
      column: slide.from.column + (slide.to.column - slide.from.column) * eased,
      row: slide.from.row + (slide.to.row - slide.from.row) * eased
    };
    return positions;
  }

  function renderBoard(boxPositions = getBoxPositions()) {
    context.clearRect(0, 0, canvas.width, canvas.height);
    drawPuzzleBoard(boxPositions);
  }

  function renderPendingMoves() {
    pendingMovesElement.replaceChildren(...queuedMoves.map(move => {
      const arrow = document.createElement("li");
      arrow.className = `pending-move ${boxes[move.boxIndex].id}`;
      arrow.textContent = move.arrow;
      arrow.setAttribute("aria-label", `${boxes[move.boxIndex].name} box: ${move.direction} move`);
      return arrow;
    }));
    emptyQueueLabel.hidden = queuedMoves.length > 0;
  }

  function startSlide(boxIndex, target) {
    const movingBox = boxes[boxIndex];
    slide = {
      boxIndex,
      from: { column: movingBox.column, row: movingBox.row },
      to: target,
      start: performance.now(),
      elapsed: 0,
      duration: movingBox.delay
    };
    const activeSlide = slide;
    function animate(timestamp) {
      if (slide !== activeSlide) return;
      const elapsed = activeSlide.elapsed + timestamp - activeSlide.start;
      const progress = Math.min(elapsed / activeSlide.duration, 1);
      const eased = progress * progress * (3 - 2 * progress);
      const positions = getBoxPositions();
      positions[activeSlide.boxIndex] = {
        column: activeSlide.from.column + (activeSlide.to.column - activeSlide.from.column) * eased,
        row: activeSlide.from.row + (activeSlide.to.row - activeSlide.from.row) * eased
      };
      renderBoard(positions);

      if (progress < 1) {
        slideFrame = window.requestAnimationFrame(animate);
      } else {
        movingBox.column = activeSlide.to.column;
        movingBox.row = activeSlide.to.row;
        slide = null;
        slideFrame = null;
        slideAnimator = null;
        renderBoard();
        updatePuzzleStatus();
        if (queuedMoves.length > 0) {
          const nextMove = queuedMoves.shift();
          renderPendingMoves();
          startSlide(nextMove.boxIndex, nextMove.target);
        }
      }
    }
    slideAnimator = animate;
    slideFrame = window.requestAnimationFrame(animate);
    playMoveSound();
  }

  function slideBox(columnDelta, rowDelta, arrow, direction) {
    if (intervalId === null || paused) return;
    refreshCountdown();
    if (remainingSeconds === 0) {
      handleTimeExpired();
      return;
    }

    const boxIndex = selectedBoxIndex;
    const selectedBox = boxes[boxIndex];
    const lastQueuedMove = queuedMoves.slice().reverse().find(move => move.boxIndex === boxIndex);
    const position = lastQueuedMove
      ? lastQueuedMove.target
      : slide && slide.boxIndex === boxIndex
        ? slide.to
        : selectedBox;
    const target = {
      column: position.column + columnDelta,
      row: position.row + rowDelta
    };
    if (target.column < 0 || target.column >= COLUMNS || target.row < 0 || target.row >= ROWS) return;
    if (isWall(target.column, target.row)) {
      statusMessage.textContent = `${selectedBox.name} box is blocked by a stone wall.`;
      return;
    }

    if (slide) {
      if (queuedMoves.length >= MAX_QUEUED_MOVES) return;
      queuedMoves.push({ boxIndex, target, arrow, direction });
      renderPendingMoves();
    } else {
      startSlide(boxIndex, target);
    }
    moveCount += 1;
    renderScore();
  }

  function updatePuzzleStatus() {
    const completedBoxes = boxes.filter(box => box.column === box.goal.column && box.row === box.goal.row);
    if (completedBoxes.length === boxes.length) {
      if (slide || queuedMoves.length > 0) {
        statusMessage.textContent = "Both boxes are home. Let queued moves finish, then press Enter.";
      } else if (levelIndex < LEVELS.length - 1) {
        statusMessage.textContent = `Level ${levelIndex + 1} solved! Press Enter to continue.`;
        showResult("level-complete");
      } else {
        refreshCountdown();
        if (remainingSeconds === 0) {
          handleTimeExpired();
        } else {
          stopTimer();
          stopHazardAnimation();
          statusMessage.textContent = `Both boxes reached their matching bells. Final score: ${scoreDisplay.textContent}.`;
          showResult("game-complete");
        }
      }
    } else if (completedBoxes.length > 0) {
      const remainingBox = boxes.find(box => box.column !== box.goal.column || box.row !== box.goal.row);
      statusMessage.textContent = `${completedBoxes[0].name} box is home. Guide the ${remainingBox.name.toLowerCase()} box to its bell.`;
    } else {
      statusMessage.textContent = "Guide each box around the stone wall to its matching bell.";
    }
  }

  function isPuzzleSolved() {
    return boxes.every(box => box.column === box.goal.column && box.row === box.goal.row);
  }

  function advanceLevel() {
    if (paused || levelIndex >= LEVELS.length - 1 || !isPuzzleSolved() || slide || queuedMoves.length > 0) return;
    refreshCountdown();
    if (remainingSeconds === 0) {
      handleTimeExpired();
      return;
    }
    levelIndex += 1;
    resultScreen.hidden = true;
    boxes = createBoxes(levelIndex);
    selectedBoxIndex = 0;
    queuedMoves = [];
    renderPendingMoves();
    updateLevelDetails();
    renderBoard();
    statusMessage.textContent = "Level 2: Guide each box through the outer lane to its matching bell.";
    startHazardAnimation();
  }

  function animateHazard() {
    if (intervalId === null || paused || !LEVELS[levelIndex].hazard) {
      hazardFrame = null;
      return;
    }
    renderBoard();
    hazardFrame = window.requestAnimationFrame(animateHazard);
  }

  function startHazardAnimation() {
    if (hazardFrame === null && !paused && intervalId !== null && LEVELS[levelIndex].hazard) {
      hazardFrame = window.requestAnimationFrame(animateHazard);
    }
  }

  function stopHazardAnimation() {
    if (hazardFrame !== null) {
      window.cancelAnimationFrame(hazardFrame);
      hazardFrame = null;
    }
  }

  function drawGoal(x, y, tile, type, occupied) {
    const centerX = x + tile / 2;
    const centerY = y + tile / 2 - 3;
    const glow = context.createRadialGradient(centerX, centerY, 2, centerX, centerY, occupied ? 34 : 24);
    glow.addColorStop(0, occupied ? type.goalActiveGlow : type.goalGlow);
    glow.addColorStop(1, "rgba(245, 220, 151, 0)");
    context.fillStyle = glow;
    context.fillRect(x, y, tile, tile);

    if (occupied) {
      context.shadowColor = type.goalFill;
      context.shadowBlur = 16;
    }
    context.strokeStyle = occupied ? type.goalActiveEdge : type.goalEdge;
    context.lineWidth = occupied ? 2.5 : 1.5;
    context.beginPath();
    context.arc(centerX, centerY, occupied ? 20 : 16, 0, Math.PI * 2);
    context.stroke();
    context.shadowBlur = 0;
    if (occupied) {
      context.setLineDash([2, 3]);
      context.beginPath();
      context.arc(centerX, centerY, 23, 0, Math.PI * 2);
      context.stroke();
      context.setLineDash([]);
    }
    context.beginPath();
    context.arc(centerX, centerY, 11, 0, Math.PI * 2);
    context.stroke();

    context.fillStyle = type.goalFill;
    context.strokeStyle = type.goalHighlight;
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
    context.fillStyle = type.goalHighlight;
    context.beginPath();
    context.arc(centerX, centerY - 13, 1.5, 0, Math.PI * 2);
    context.fill();

    context.fillStyle = type.goalHighlight;
    context.font = "7px Consolas, monospace";
    context.textAlign = "center";
    context.textBaseline = "alphabetic";
    context.fillText(type.name.toUpperCase(), centerX, y + tile - 4);
  }

  function drawCrate(x, y, tile, type, selected) {
    const size = 33;
    const crateX = x + (tile - size) / 2;
    const crateY = y + (tile - size) / 2;
    const centerX = crateX + size / 2;
    const centerY = crateY + size / 2;

    if (selected) {
      context.shadowColor = type.crateEdge;
      context.shadowBlur = 12;
    }
    context.fillStyle = "rgba(13, 29, 28, .5)";
    context.beginPath();
    context.ellipse(centerX + 2, crateY + size + 3, 17, 5, 0, 0, Math.PI * 2);
    context.fill();

    const wood = context.createLinearGradient(crateX, crateY, crateX + size, crateY + size);
    wood.addColorStop(0, type.crateStart);
    wood.addColorStop(1, type.crateEnd);
    roundedRectPath(crateX, crateY, size, size, 4);
    context.fillStyle = wood;
    context.fill();
    context.strokeStyle = type.crateEdge;
    context.lineWidth = 1.5;
    context.stroke();
    context.shadowBlur = 0;

    if (selected) {
      roundedRectPath(crateX - 3, crateY - 3, size + 6, size + 6, 6);
      context.strokeStyle = "#fff0bc";
      context.lineWidth = 1.5;
      context.stroke();
    }

    context.strokeStyle = type.crateDetail;
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(crateX + 5, crateY + 5);
    context.lineTo(crateX + size - 5, crateY + size - 5);
    context.moveTo(crateX + size - 5, crateY + 5);
    context.lineTo(crateX + 5, crateY + size - 5);
    context.stroke();

    context.strokeStyle = type.crateHighlight;
    context.lineWidth = 1;
    context.strokeRect(crateX + 5, crateY + 5, size - 10, size - 10);
    context.fillStyle = type.crateHighlight;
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
    paused = false;
    pauseButton.hidden = true;
    pauseButton.textContent = "Pause";
    pauseButton.setAttribute("aria-label", "Pause game");
    pauseButton.setAttribute("aria-pressed", "false");
    nextLevelButton.disabled = false;
  }

  function startTimerInterval() {
    intervalId = window.setInterval(() => {
      refreshCountdown();
      if (remainingSeconds === 0) handleTimeExpired();
    }, 250);
  }

  function togglePause() {
    if (intervalId === null) return;

    if (!paused) {
      refreshCountdown();
      if (remainingSeconds === 0) {
        handleTimeExpired();
        return;
      }
      statusBeforePause = statusMessage.textContent;
      elapsedMilliseconds += Date.now() - startedAt;
      startedAt = null;
      window.clearInterval(intervalId);
      paused = true;
      if (slide && slide.start !== null) {
        const now = performance.now();
        slide.elapsed += now - slide.start;
        slide.start = null;
      }
      if (slideFrame !== null) {
        window.cancelAnimationFrame(slideFrame);
        slideFrame = null;
      }
      hazardPausedAt = performance.now();
      stopHazardAnimation();
      nextLevelButton.disabled = true;
      pauseButton.textContent = "Resume";
      pauseButton.setAttribute("aria-label", "Resume game");
      pauseButton.setAttribute("aria-pressed", "true");
      statusMessage.textContent = "Paused. Resume when you are ready.";
      renderBoard();
      return;
    }

    const now = performance.now();
    if (hazardPausedAt !== null) {
      hazardPausedDuration += now - hazardPausedAt;
      hazardPausedAt = null;
    }
    paused = false;
    startedAt = Date.now();
    startTimerInterval();
    if (slide && slideAnimator) {
      slide.start = performance.now();
      slideFrame = window.requestAnimationFrame(slideAnimator);
    }
    nextLevelButton.disabled = false;
    pauseButton.textContent = "Pause";
    pauseButton.setAttribute("aria-label", "Pause game");
    pauseButton.setAttribute("aria-pressed", "false");
    statusMessage.textContent = statusBeforePause;
    startHazardAnimation();
  }

  function beginGame() {
    if (intervalId !== null) return;
    if (!muted) ensureAudioContext();
    startScreen.hidden = true;
    resultScreen.hidden = true;
    elapsedMilliseconds = 0;
    paused = false;
    remainingSeconds = TIME_LIMIT_SECONDS;
    moveCount = 0;
    renderTimer(remainingSeconds);
    renderScore();
    statusMessage.textContent = `Select a box, then guide it around the walls in ${LEVELS[levelIndex].title}.`;
    startedAt = Date.now();
    pauseButton.hidden = false;
    pauseButton.textContent = "Pause";
    pauseButton.setAttribute("aria-label", "Pause game");
    pauseButton.setAttribute("aria-pressed", "false");
    startTimerInterval();
    startHazardAnimation();
  }

  function returnToStart() {
    stopTimer();
    stopHazardAnimation();
    if (slideFrame !== null) {
      window.cancelAnimationFrame(slideFrame);
      slideFrame = null;
    }
    slide = null;
    slideAnimator = null;
    queuedMoves = [];
    renderPendingMoves();
    boxes = createBoxes(levelIndex);
    selectedBoxIndex = 0;
    updateLevelDetails();
    renderBoard();
    remainingSeconds = TIME_LIMIT_SECONDS;
    moveCount = 0;
    renderTimer(remainingSeconds);
    renderScore();
    elapsedMilliseconds = 0;
    hazardPausedAt = null;
    hazardPausedDuration = 0;
    hazardStunnedDuration = 0;
    hazardStunStart = null;
    hazardStunEnd = null;
    statusMessage.textContent = `Select a box, then guide it around the walls in ${LEVELS[levelIndex].title}.`;
    resultScreen.hidden = true;
    startScreen.hidden = false;
    playButton.focus();
  }

  function selectBoxAtPointer(event) {
    if (intervalId === null || paused || !resultScreen.hidden) return;
    const bounds = canvas.getBoundingClientRect();
    const x = (event.clientX - bounds.left) * canvas.width / bounds.width;
    const y = (event.clientY - bounds.top) * canvas.height / bounds.height;
    const positions = getBoxPositions();
    const boxIndex = positions.findIndex(position => {
      const centerX = GRID_X + position.column * (TILE_SIZE + TILE_GAP) + TILE_SIZE / 2;
      const centerY = GRID_Y + position.row * (TILE_SIZE + TILE_GAP) + TILE_SIZE / 2;
      return Math.hypot(centerX - x, centerY - y) < TILE_SIZE / 2;
    });
    if (boxIndex < 0) return;
    selectedBoxIndex = boxIndex;
    renderBoard(positions);
    statusMessage.textContent = `${boxes[boxIndex].name} box selected. It moves in ${boxes[boxIndex].delay} ms per cell.`;
  }

  function handleMovement(event) {
    if (intervalId === null || paused) return;
    if (event.key === "Enter") {
      if (event.repeat || !isPuzzleSolved() || levelIndex >= LEVELS.length - 1 || slide || queuedMoves.length > 0) return;
      event.preventDefault();
      advanceLevel();
      return;
    }
    if (!resultScreen.hidden) return;
    if (event.code === "Space") {
      event.preventDefault();
      if (!event.repeat) triggerRainPulse();
      return;
    }
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    const direction = directions[key];
    if (!direction) return;
    event.preventDefault();
    if (event.repeat) return;
    slideBox(direction.column, direction.row, direction.arrow, direction.direction);
  }

  directionButtons.forEach(button => {
    button.addEventListener("click", () => {
      if (intervalId === null || paused || !resultScreen.hidden) return;
      const direction = directions[button.dataset.direction];
      slideBox(direction.column, direction.row, direction.arrow, direction.direction);
    });
  });

  pauseButton.addEventListener("click", togglePause);
  muteButton.addEventListener("click", toggleMute);
  retryButton.addEventListener("click", () => {
    returnToStart();
    beginGame();
  });
  nextLevelButton.addEventListener("click", advanceLevel);
  renderPendingMoves();
  amberDelay.textContent = `${BOX_TYPES[0].delay} ms`;
  tealDelay.textContent = `${BOX_TYPES[1].delay} ms`;
  updateLevelDetails();
  renderBoard();
  playButton.addEventListener("click", beginGame);
  restartButton.addEventListener("click", returnToStart);
  canvas.addEventListener("click", selectBoxAtPointer);
  window.addEventListener("keydown", handleMovement);
})();