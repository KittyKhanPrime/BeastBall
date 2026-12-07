import { SERVER_URL } from "./config.js";
import { draw, drawPreview } from "./art.js";
import { enableSound, playSounds } from "./sound.js";

const $ = id => document.getElementById(id);
const canvas = $("arena");
const nameField = $("player-name");
const codeField = $("room-code");
const query = new URL(location.href).searchParams;
const validCode = /^[A-Z2-9]{6}$/;
const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const TELEPORT_EFFECT_MS = 380;

let socket;
let self;
let roomCode;
let lobby;
let targetState;
let displayState;
let cursor;
let marker;
let teleportEffects = [];
let previousFrame = performance.now();

try { nameField.value = localStorage.getItem("beast-ball-name") ?? ""; } catch {}
if (validCode.test(query.get("room") ?? "")) codeField.value = query.get("room");
drawPreview($("preview"));

function show(screen) {
  for (const id of ["home", "lobby", "match"]) $(id).hidden = id !== screen;
}

function setConnecting(connecting) {
  $("create").disabled = $("join").disabled = connecting;
  $("connection-label").textContent = connecting
    ? "CONNECTING"
    : roomCode ? "ROOM " + roomCode : "ONLINE MULTIPLAYER";
  $("leave-room").hidden = !roomCode;
}

function send(message) {
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
}

function leave(message = "") {
  const previous = socket;
  socket = self = roomCode = lobby = targetState = displayState = cursor = marker = null;
  previous?.close();
  setConnecting(false);
  $("notice").textContent = message;
  show("home");
}

function connect(create) {
  if (socket || !nameField.reportValidity()) return;
  const name = nameField.value.trim();
  if (!name) {
    $("notice").textContent = "Enter a player name.";
    nameField.focus();
    return;
  }
  const code = create
    ? Array.from(crypto.getRandomValues(new Uint8Array(6)), value => alphabet[value % alphabet.length]).join("")
    : codeField.value.trim().toUpperCase();
  if (!validCode.test(code)) {
    $("notice").textContent = "Enter the six-character room code.";
    codeField.focus();
    return;
  }
  if (!SERVER_URL && location.hostname.endsWith(".github.io")) {
    $("notice").textContent = "The multiplayer server URL has not been configured.";
    return;
  }
  try { localStorage.setItem("beast-ball-name", name); } catch {}
  const url = new URL("/room/" + code, SERVER_URL || location.origin);
  url.protocol = url.protocol === "https:" || url.protocol === "wss:" ? "wss:" : "ws:";
  url.searchParams.set("name", name);
  if (create) url.searchParams.set("create", "1");
  $("notice").textContent = "";
  setConnecting(true);
  const connection = new WebSocket(url);
  socket = connection;
  const timeout = setTimeout(() => {
    if (socket === connection && !self) leave("The server took too long to respond. Try again.");
  }, 9000);
  connection.addEventListener("message", event => {
    if (socket !== connection) return;
    const message = JSON.parse(event.data);
    if (message.type === "joined") {
      clearTimeout(timeout);
      self = message.id;
      roomCode = message.code;
      setConnecting(false);
      $("lobby-code").textContent = roomCode;
    } else if (message.type === "error") {
      clearTimeout(timeout);
      leave(message.message);
    } else if (message.type === "lobby") {
      targetState = displayState = cursor = marker = null;
      updateLobby(message);
    } else if (message.type === "arena") {
      updateArena(message);
    }
  });
  connection.addEventListener("close", () => {
    clearTimeout(timeout);
    if (socket === connection) {
      leave(self ? "You disconnected from the lobby." : "Could not reach the multiplayer server.");
    }
  });
}

function updateLobby(message) {
  lobby = message;
  const { players, host } = message;
  const me = players.find(player => player.id === self);
  const everyoneReady = players.length >= 2 && players.every(player => player.ready);
  $("seat-count").textContent = players.length + " / 8";
  const entries = players.map(player => {
    const row = document.createElement("li");
    const dot = document.createElement("span");
    const label = document.createElement("strong");
    const state = document.createElement("span");
    dot.className = "player-dot";
    dot.style.background = player.color;
    label.className = "player-name";
    label.textContent = player.name + (player.id === self ? " (you)" : "");
    state.className = "player-state" + (player.ready ? " is-ready" : "");
    state.textContent = (player.id === host ? "Host · " : "") + (player.ready ? "Ready" : "Waiting");
    row.append(dot, label, state);
    return row;
  });
  $("players").replaceChildren(...entries);
  $("starting-lives").value = message.startingLives;
  $("starting-lives").disabled = self !== host;
  $("ready").textContent = me?.ready ? "Cancel ready" : "Ready up";
  $("start").hidden = self !== host;
  $("start").disabled = !everyoneReady;
  if (players.length < 2) $("lobby-note").textContent = "Invite at least one friend to start.";
  else if (!everyoneReady) $("lobby-note").textContent = "Waiting for everyone to ready up.";
  else $("lobby-note").textContent = self === host ? "Everyone is ready." : "Waiting for the host to start.";
  show("lobby");
}

function updateScoreboard(players, previousPlayers) {
  if (previousPlayers?.length === players.length && players.every((player, index) => {
    const previous = previousPlayers[index];
    return player.id === previous.id && player.lives === previous.lives && player.alive === previous.alive;
  })) return;

  const rows = players.map(player => {
    const row = document.createElement("tr");
    row.classList.toggle("is-out", !player.alive);
    const playerCell = document.createElement("th");
    playerCell.scope = "row";
    const label = document.createElement("span");
    label.className = "scoreboard-player";
    const dot = document.createElement("span");
    dot.className = "player-dot";
    dot.style.backgroundColor = player.color;
    const name = document.createElement("span");
    name.textContent = player.name + (player.id === self ? " (you)" : "");
    label.append(dot, name);
    playerCell.append(label);
    const livesCell = document.createElement("td");
    livesCell.textContent = player.lives;
    row.append(playerCell, livesCell);
    return row;
  });
  $("scoreboard-players").replaceChildren(...rows);
}

function updateArena({ host, state, sounds = [] }) {
  if ($("match").hidden) {
    displayState = null;
    teleportEffects = [];
    show("match");
  }
  if (targetState) {
    for (const player of state.players) {
      const previous = targetState.players.find(candidate => candidate.id === player.id);
      if (player.alive && player.teleport && player.teleport.warp !== previous?.teleport?.warp) {
        teleportEffects.push({ ...player.teleport, color: player.color, start: performance.now() });
      }
    }
  }
  updateScoreboard(state.players, targetState?.players);
  targetState = state;
  playSounds(sounds);
  const selfPlayer = state.players.find(player => player.id === self);
  const cooldown = $("teleport-cooldown");
  cooldown.max = state.teleportCooldown;
  cooldown.value = selfPlayer?.alive ? cooldown.max - selfPlayer.teleportRemaining : 0;
  $("teleport-status").textContent = !selfPlayer?.alive
    ? "Out"
    : selfPlayer.teleportRemaining > 0 ? (Math.ceil(selfPlayer.teleportRemaining * 10) / 10).toFixed(1) + "s" : "Ready";
  $("countdown").hidden = state.phase !== "countdown" || state.paused;
  if (state.phase === "countdown") {
    $("round-label").textContent = "Round " + state.round;
    $("countdown-number").textContent = Math.ceil(state.countdown - 0.000001);
  }
  const finished = state.phase === "finished";
  $("paused-overlay").hidden = !state.paused;
  $("result").hidden = !finished;
  if (finished) {
    $("winner").textContent = state.winner ? state.winner + " wins!" : "Match ended";
    $("rematch").hidden = self !== host;
    $("rematch-note").textContent = self === host ? "" : "Waiting for the host to reopen the lobby.";
  }
}

function worldPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * canvas.width / rect.width - canvas.width / 2,
    y: (event.clientY - rect.top) * canvas.height / rect.height - canvas.height / 2
  };
}

function canMove() {
  return targetState && !targetState.paused &&
    (targetState.phase === "countdown" || targetState.phase === "spawn-delay" || targetState.phase === "play") &&
    targetState.players.some(player => player.id === self && player.alive);
}

window.addEventListener("pointermove", event => {
  if (canMove()) cursor = worldPoint(event);
});
window.addEventListener("pointerdown", enableSound);
window.addEventListener("keydown", enableSound);
$("arena-wrap").addEventListener("contextmenu", event => {
  if (event.target.closest(".result")) return;
  event.preventDefault();
  if (!canMove()) return;
  cursor = worldPoint(event);
  const recipient = displayState?.players.find(player => player.id !== self && player.alive &&
    Math.hypot(cursor.x - player.x, cursor.y - player.y) <= 25);
  if (recipient && targetState.holder === self) {
    send({ type: "pass", target: recipient.id });
  } else {
    send({ type: "move", ...cursor });
    marker = { ...cursor, until: performance.now() + 450 };
  }
});
window.addEventListener("keydown", event => {
  if (event.code !== "Space" || !canMove() || targetState.phase === "spawn-delay" || !cursor ||
      event.target.closest?.("input, button, summary, textarea, select")) return;
  event.preventDefault();
  const selfPlayer = targetState.players.find(player => player.id === self);
  if (!event.repeat && selfPlayer.teleportRemaining === 0) {
    send({ type: "teleport", ...cursor });
    marker = null;
  }
});

function ease(previous, current, blend) {
  if (!previous || !current) return current;
  return { ...current, x: previous.x + (current.x - previous.x) * blend,
    y: previous.y + (current.y - previous.y) * blend };
}

function render(now) {
  const blend = 1 - Math.exp(-24 * Math.min(0.1, (now - previousFrame) / 1000));
  previousFrame = now;
  if (targetState) {
    const tracked = displayState?.players ?? [];
    const positionBlend = targetState.paused ? 1 : blend;
    displayState = {
      ...targetState,
      players: targetState.players.map(player => {
        const previous = tracked.find(candidate => candidate.id === player.id && candidate.warp === player.warp);
        return ease(previous, player, positionBlend);
      }),
      beast: ease(displayState?.beast, targetState.beast, positionBlend),
      ball: ease(displayState?.ball, targetState.ball, positionBlend)
    };
    teleportEffects = teleportEffects.filter(effect => (now - effect.start) < TELEPORT_EFFECT_MS);
    const effects = teleportEffects.map(effect => ({
      ...effect, progress: Math.max(0, (now - effect.start) / TELEPORT_EFFECT_MS)
    }));
    draw(canvas, displayState, self, marker?.until > now ? marker : null, effects);
  }
  requestAnimationFrame(render);
}

$("entry-form").addEventListener("submit", event => {
  event.preventDefault();
  connect(false);
});
$("create").addEventListener("click", () => connect(true));
$("ready").addEventListener("click", () => {
  send({ type: "ready", ready: !lobby?.players.find(player => player.id === self)?.ready });
});
$("starting-lives").addEventListener("change", event => {
  send({ type: "lives", lives: Number(event.target.value) });
});
$("start").addEventListener("click", () => send({ type: "start" }));
$("rematch").addEventListener("click", () => send({ type: "lobby" }));
$("leave-room").addEventListener("click", () => leave());
$("copy").addEventListener("click", async () => {
  const invite = new URL(location.href);
  invite.searchParams.set("room", roomCode);
  try {
    await navigator.clipboard.writeText(invite.href);
    $("lobby-note").textContent = "Invite link copied.";
  } catch {
    $("lobby-note").textContent = "Share the room code " + roomCode + ".";
  }
});
requestAnimationFrame(render);

