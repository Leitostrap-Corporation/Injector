const scene = document.getElementById("scene");
const titleEl = document.getElementById("title");
const descEl = document.getElementById("desc");
const fillEl = document.getElementById("fill");

let rawTitle = "Installing...";
let hasPercent = false;
let targetPercent = 0;
let shownPercent = 0;
let isClosing = false;

function send(message) {
  if (window.chrome && window.chrome.webview) {
    window.chrome.webview.postMessage(message);
  }
}

function render() {
  const rounded = Math.round(shownPercent);
  titleEl.textContent = hasPercent && !rawTitle.includes("%")
    ? rawTitle + " " + rounded + "%"
    : rawTitle;
  fillEl.style.width = shownPercent.toFixed(2) + "%";
}

function applyProgress(message) {
  rawTitle = typeof message.title === "string" ? message.title : "";
  descEl.textContent = typeof message.description === "string" && message.description
    ? message.description
    : "This may take a moment. Please don't close this window.";
  hasPercent = typeof message.percent === "number" && isFinite(message.percent);
  if (hasPercent) {
    targetPercent = Math.max(0, Math.min(100, message.percent));
  } else {
    targetPercent = 78;
  }
  render();
}

function tick() {
  const goal = isClosing ? 100 : targetPercent;
  const speed = isClosing ? 0.22 : targetPercent >= 100 ? 0.14 : hasPercent ? 0.055 : 0.014;
  const diff = goal - shownPercent;
  if (Math.abs(diff) > 0.12) {
    shownPercent += diff * speed;
    render();
  } else if (shownPercent !== goal) {
    shownPercent = goal;
    render();
  }
  requestAnimationFrame(tick);
}

if (window.chrome && window.chrome.webview) {
  window.chrome.webview.addEventListener("message", (event) => {
    const message = event.data;
    if (!message || typeof message.type !== "string") return;
    if (message.type === "progress") applyProgress(message);
    if (message.type === "closing") {
      isClosing = true;
      targetPercent = 100;
      scene.classList.add("leaving");
    }
  });
}

document.getElementById("capMin").addEventListener("click", () => send({ type: "minimize" }));
document.getElementById("capClose").addEventListener("click", () => send({ type: "close" }));
document.getElementById("capDiscord").addEventListener("click", () => send({ type: "discord" }));
document.getElementById("cancel").addEventListener("click", () => send({ type: "cancel" }));

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    event.preventDefault();
    send({ type: "cancel" });
  }
});

document.addEventListener("pointerdown", (event) => {
  if (event.button !== 0) return;
  if (event.target.closest("button")) return;
  send({ type: "drag" });
});

requestAnimationFrame(tick);
send({ type: "ready" });
