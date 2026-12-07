const RADIUS = 430;

function circle(ctx, x, y, radius, fill, stroke, width = 1) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke();
  }
}

function makeFloor() {
  const floor = document.createElement("canvas");
  floor.width = floor.height = 980;
  const ctx = floor.getContext("2d");
  ctx.translate(490, 490);
  ctx.shadowColor = "#62e8e84d";
  ctx.shadowBlur = 25;
  circle(ctx, 0, 0, RADIUS, "#102a35", "#4c848f", 2);
  ctx.shadowBlur = 0;
  ctx.save();
  circle(ctx, 0, 0, RADIUS - 1);
  ctx.clip();
  const ice = ctx.createRadialGradient(-130, -130, 15, 0, 0, RADIUS * 1.07);
  ice.addColorStop(0, "#264551");
  ice.addColorStop(0.65, "#142f3a");
  ice.addColorStop(1, "#0b1d26");
  ctx.fillStyle = ice;
  ctx.fillRect(-RADIUS, -RADIUS, RADIUS * 2, RADIUS * 2);
  let seed = 37;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 1300; i++) {
    const x = (random() * 2 - 1) * RADIUS;
    const y = (random() * 2 - 1) * RADIUS;
    const size = random() * 2;
    ctx.fillStyle = i % 4 === 0 ? "#9adce328" : "#091c254a";
    ctx.fillRect(x, y, size * 3, size);
  }
  for (let i = 0; i < 105; i++) {
    const x = (random() * 2 - 1) * RADIUS;
    const y = (random() * 2 - 1) * RADIUS;
    const extent = random() * 90 + 15;
    ctx.strokeStyle = i % 3 === 0 ? "#b8edf122" : "#7cc1cc11";
    ctx.lineWidth = .8;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + extent * .43, y - extent * .31);
    ctx.lineTo(x + extent, y - extent * .44);
    ctx.stroke();
  }
  for (const radius of [86, 172, 258, 344, 407]) {
    circle(ctx, 0, 0, radius, null, "#80e1df23");
  }
  for (let i = 0; i < 24; i++) {
    ctx.save();
    ctx.rotate(i * Math.PI / 12);
    ctx.fillStyle = i % 6 === 0 ? "#8ce5de99" : "#5ea49e66";
    ctx.fillRect(-1, -422, 2, i % 6 === 0 ? 19 : 8);
    ctx.restore();
  }
  ctx.restore();
  return floor;
}

const floor = makeFloor();

function drawBeast(ctx, beast) {
  ctx.save();
  ctx.translate(beast.x, beast.y);
  ctx.rotate(beast.angle);
  ctx.shadowColor = "#fa744d88";
  ctx.shadowBlur = 20;
  ctx.fillStyle = "#a63d3b";
  ctx.strokeStyle = "#ffc29d";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(29, 0);
  ctx.lineTo(14, 13);
  ctx.lineTo(-4, 18);
  ctx.lineTo(-23, 26);
  ctx.lineTo(-18, 6);
  ctx.lineTo(-28, 0);
  ctx.lineTo(-18, -6);
  ctx.lineTo(-23, -26);
  ctx.lineTo(-4, -18);
  ctx.lineTo(14, -13);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#ffe1ab";
  ctx.fillRect(7, -9, 9, 3);
  ctx.fillRect(7, 6, 9, 3);
  ctx.restore();
}

function drawTeleport(ctx, effect) {
  const { x, y, fromX, fromY, color, progress } = effect;
  const fade = 1 - progress;
  ctx.save();
  ctx.globalAlpha = fade * 0.42;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 11]);
  ctx.beginPath();
  ctx.moveTo(fromX, fromY);
  ctx.lineTo(x, y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = fade * 0.8;
  ctx.shadowColor = color;
  ctx.shadowBlur = 15;
  circle(ctx, fromX, fromY, 12 + 24 * progress, null, color, 2);
  circle(ctx, x, y, 10 + 34 * progress, null, color, 3);
  ctx.globalAlpha = fade * 0.28;
  circle(ctx, x, y, 17 + 14 * progress, color);
  ctx.restore();
}

function drawDeath(ctx, death) {
  const { x, y, color, progress } = death;
  const fade = 1 - progress;
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = fade;
  ctx.shadowColor = color;
  ctx.shadowBlur = 14 * fade;
  circle(ctx, 0, 0, 11 + 55 * progress, null, color, 2);
  if (progress < 0.25) {
    ctx.globalAlpha = (1 - 4 * progress) * 0.75;
    circle(ctx, 0, 0, 11 + 40 * progress, "#f4ffff");
  }
  ctx.globalAlpha = fade * 0.8;
  ctx.fillStyle = color;
  for (let i = 0; i < 10; i++) {
    const angle = i * Math.PI / 5 + progress * 0.2;
    const distance = 12 + progress * (48 + (i % 3) * 16);
    ctx.save();
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(distance + 7 * fade, 0);
    ctx.lineTo(distance, 3 * fade);
    ctx.lineTo(distance - 8 * fade, -2 * fade);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

export function draw(canvas, state, self, marker, teleportEffects = []) {
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, 980, 980);
  ctx.drawImage(floor, 0, 0);
  ctx.save();
  ctx.translate(490, 490);
  if (marker) {
    circle(ctx, marker.x, marker.y, 9, null, "#54eacbba", 2);
  }
  for (const effect of teleportEffects) drawTeleport(ctx, effect);
  if (state.beast) drawBeast(ctx, state.beast);
  for (const player of state.players) {
    if (!player.alive || state.death?.id === player.id) continue;
    const tagged = state.holder === player.id;
    ctx.shadowColor = tagged ? "#ffe287" : player.color;
    ctx.shadowBlur = tagged ? 26 : 12;
    if (tagged || player.id === self) {
      circle(ctx, player.x, player.y, 22, null, tagged ? "#ffe287" : "#e5ffff", 2);
    }
    circle(ctx, player.x, player.y, 14, "#12232c", player.color, 3);
    circle(ctx, player.x, player.y, 6, player.color);
    ctx.shadowBlur = 0;
    if (tagged && state.castProgress != null) {
      ctx.beginPath();
      ctx.arc(player.x, player.y, 28, -Math.PI / 2, (state.castProgress * 2 - .5) * Math.PI);
      ctx.strokeStyle = "#ffe287";
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    if (player.name) {
      const label = player.name + " · " + player.lives;
      ctx.font = "600 16px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.lineWidth = 4;
      ctx.strokeStyle = "#0a151d";
      ctx.strokeText(label, player.x, player.y + 37);
      ctx.fillStyle = "#edf9fb";
      ctx.fillText(label, player.x, player.y + 37);
    }
  }
  const holder = state.players.find(player => player.id === state.holder);
  const ball = state.ball ?? (holder && { x: holder.x + 14, y: holder.y - 14 });
  if (ball) {
    ctx.shadowColor = "#ffe287";
    ctx.shadowBlur = 24;
    circle(ctx, ball.x, ball.y, 8, "#fff0b0", "#ffc64a", 2);
  }
  if (state.death) drawDeath(ctx, state.death);
  ctx.restore();
}

export function drawPreview(canvas) {
  const ctx = canvas.getContext("2d");
  draw(canvas, {
    beast: { x: -57, y: 55, angle: -.65 },
    holder: null,
    ball: { x: 101, y: -84 },
    players: [
      { x: 205, y: -160, alive: true, color: "#54eacb" },
      { x: -263, y: -126, alive: true, color: "#73b9ff" },
      { x: 188, y: 158, alive: true, color: "#c39aff" },
      { x: -114, y: 253, alive: true, color: "#ffbe69" }
    ]
  });
  ctx.save();
  ctx.translate(490, 490);
  ctx.lineWidth = 2.5;
  ctx.setLineDash([7, 11]);
  ctx.strokeStyle = "#ffe28784";
  ctx.beginPath();
  ctx.moveTo(-22, 14);
  ctx.quadraticCurveTo(47, -104, 190, -153);
  ctx.stroke();
  ctx.restore();
}

