(() => {
  "use strict";

  const startScreen = document.getElementById("start-screen");
  const playButton = document.getElementById("play-button");
  const restartButton = document.getElementById("restart-button");
  const timer = document.getElementById("game-timer");
  let startedAt = null;
  let intervalId = null;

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
    renderTimer(0);
    startScreen.hidden = false;
    playButton.focus();
  }

  playButton.addEventListener("click", beginGame);
  restartButton.addEventListener("click", returnToStart);
})();