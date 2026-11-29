// Emberfist — the renderer. Everything on screen is drawn with canvas
// vector shapes: no image assets, no fonts to load. Fighters are built
// from jointed limbs whose pose follows the fighter's state, so a jab
// reads as a jab and a block reads as a block even at contact-sheet size.

import { VIEW_W, VIEW_H, FLOOR_Y, STAGE } from './config.js';

function limb(ctx, x1, y1, x2, y2, w, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

// Joint positions for a fighter in facing space (x+ is forward, y- is up
// from the feet). Every joint the drawing needs, for the current state.
function posePoints(f, frame) {
  const h = f.height;
  const leg = h * 0.48;
  const torso = h * 0.34;
  const headR = h * 0.085;
  const t = frame;
  const P = {
    hip: [0, -leg], shoulder: [4, -leg - torso], head: [7, -leg - torso - headR * 1.5],
    footF: [16, 0], footB: [-16, 0], kneeF: [10, -leg * 0.5], kneeB: [-10, -leg * 0.5],
    handF: [26, -leg - torso * 0.55], handB: [12, -leg - torso * 0.5],
    elbowF: [18, -leg - torso * 0.75], elbowB: [6, -leg - torso * 0.7],
    lean: 0, crouch: 0,
  };
  switch (f.state) {
    case 'idle': {
      const bob = Math.sin(t * 0.09 + (f.name === 'KESTREL' ? 0 : 2)) * 2;
      P.hip[1] += bob; P.shoulder[1] += bob; P.head[1] += bob;
      P.handF = [24, -leg - torso * 0.55 + bob];
      P.handB = [10, -leg - torso * 0.45 + bob];
      break;
    }
    case 'walk': {
      const s = Math.sin(f.walkCycle * 0.32) * 18;
      P.footF = [s, -Math.max(0, Math.cos(f.walkCycle * 0.32)) * 7];
      P.footB = [-s, -Math.max(0, -Math.cos(f.walkCycle * 0.32)) * 7];
      P.kneeF = [s * 0.6, -leg * 0.55];
      P.kneeB = [-s * 0.6, -leg * 0.55];
      P.lean = 6;
      break;
    }
    case 'jump': {
      P.footF = [10, -34]; P.footB = [-12, -24];
      P.kneeF = [16, -leg * 0.6]; P.kneeB = [-4, -leg * 0.6];
      P.handF = [30, -leg - torso * 0.8]; P.handB = [-6, -leg - torso * 0.7];
      break;
    }
    case 'block':
    case 'blockstun': {
      P.crouch = 10;
      P.hip[1] += 10; P.shoulder[1] += 10; P.head[1] += 10;
      P.footF = [22, 0]; P.footB = [-20, 0];
      P.handF = [30, -leg - torso * 0.62 + 10]; P.handB = [24, -leg - torso * 0.42 + 10];
      P.elbowF = [16, -leg - torso * 0.8 + 10]; P.elbowB = [8, -leg - torso * 0.75 + 10];
      P.lean = f.state === 'blockstun' ? -8 : 2;
      break;
    }
    case 'attack': {
      const m = f.def.moves[f.move];
      const fr = f.stateFrame;
      const windup = Math.min(1, fr / Math.max(1, m.startup));
      if (f.move === 'jab') {
        P.handF = [26 + windup * 52, -leg - torso * 0.62];
        P.elbowF = [20 + windup * 26, -leg - torso * 0.7];
        P.lean = 4 + windup * 8;
      } else if (f.move === 'kick') {
        P.footF = [20 + windup * 82, -leg * 0.55];
        P.kneeF = [30 + windup * 40, -leg * 0.62];
        P.footB = [-18, 0]; P.kneeB = [-10, -leg * 0.5];
        P.lean = -8 - windup * 4;
        P.handF = [18, -leg - torso * 0.5]; P.handB = [-4, -leg - torso * 0.6];
      } else if (f.move === 'special' && f.def.id === 'kestrel') {
        P.lean = 10 + windup * 12;
        P.handF = [30 + windup * 46, -leg - torso * 0.7];
        P.handB = [24 + windup * 40, -leg - torso * 0.45];
        P.footF = [34, 0]; P.footB = [-30, 0];
        P.kneeF = [20, -leg * 0.5]; P.kneeB = [-18, -leg * 0.5];
      } else if (f.move === 'special') {
        // Bison's Quake Slam: arms rise, then crash down.
        if (fr < m.startup) {
          P.handF = [16, -leg - torso - headR * 2.6];
          P.handB = [-2, -leg - torso - headR * 2.4];
          P.crouch = -6;
        } else {
          P.crouch = 30;
          P.hip[1] += 30; P.shoulder[1] += 30; P.head[1] += 30;
          P.handF = [30, -leg * 0.35 + 30]; P.handB = [18, -leg * 0.3 + 30];
          P.footF = [26, 0]; P.footB = [-24, 0];
        }
      }
      break;
    }
    case 'hitstun': {
      P.lean = -16;
      P.head[0] -= 8;
      P.handF = [8, -leg - torso * 0.95]; P.handB = [-10, -leg - torso * 0.85];
      P.footF = [20, 0]; P.footB = [-14, 0];
      break;
    }
    case 'win': {
      const b = Math.abs(Math.sin(t * 0.12)) * 6;
      P.handF = [10, -leg - torso - headR * 2.6 - b];
      P.handB = [-8, -leg - torso - headR * 2.4 - b];
      P.lean = -4;
      break;
    }
    default: break;
  }
  return P;
}

function drawFighter(ctx, f, frame) {
  const P = posePoints(f, frame);
  const d = f.def;
  const dir = f.facing;
  const leanRad = (P.lean * Math.PI) / 180;
  const toScreen = ([px, py]) => {
    const x = px * dir;
    const y = py;
    // Lean rotates the upper body around the hip.
    const dx = x - P.hip[0];
    const dy = y - P.hip[1];
    const rx = dx * Math.cos(leanRad) - dy * Math.sin(leanRad);
    const ry = dx * Math.sin(leanRad) + dy * Math.cos(leanRad);
    return [f.x + P.hip[0] + rx, f.y + P.hip[1] + ry];
  };
  const ground = f.y;
  const shadowW = f.state === 'ko' ? d.width * 1.4 : d.width;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(f.x, FLOOR_Y + 8, shadowW * 0.7, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  if (f.state === 'ko') {
    // Lying flat on the roof, facing up.
    const c = d.color;
    ctx.save();
    ctx.translate(f.x, ground - 14);
    ctx.rotate(dir * 0.06);
    ctx.fillStyle = d.dark;
    ctx.fillRect(-d.height * 0.42, -16, d.height * 0.84, 30);
    ctx.fillStyle = c;
    ctx.fillRect(-d.height * 0.42, -16, d.height * 0.5, 30);
    ctx.fillStyle = d.skin;
    ctx.beginPath();
    ctx.arc(dir * d.height * 0.48, -2, d.height * 0.075, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  const hip = toScreen(P.hip);
  const shoulder = toScreen(P.shoulder);
  const head = toScreen(P.head);
  const footF = [f.x + P.footF[0] * dir, ground + P.footF[1]];
  const footB = [f.x + P.footB[0] * dir, ground + P.footB[1]];
  const kneeF = toScreen(P.kneeF);
  const kneeB = toScreen(P.kneeB);
  const handF = toScreen(P.handF);
  const handB = toScreen(P.handB);
  const elbowF = toScreen(P.elbowF);
  const elbowB = toScreen(P.elbowB);

  // Back limbs first, then torso, then front limbs, then head.
  limb(ctx, hip[0], hip[1], kneeB[0], kneeB[1], 9, d.dark);
  limb(ctx, kneeB[0], kneeB[1], footB[0], footB[1], 8, d.dark);
  limb(ctx, shoulder[0], shoulder[1], elbowB[0], elbowB[1], 8, d.dark);
  limb(ctx, elbowB[0], elbowB[1], handB[0], handB[1], 7, d.dark);
  // Torso: a broad sash of the fighter's colour.
  limb(ctx, hip[0], hip[1], shoulder[0], shoulder[1], d.width * 0.62, d.color);
  ctx.fillStyle = d.dark;
  ctx.fillRect(Math.min(hip[0], shoulder[0]) - 4, hip[1] - 6, Math.abs(shoulder[0] - hip[0]) + 8, 12);
  // Front leg and arm.
  limb(ctx, hip[0], hip[1], kneeF[0], kneeF[1], 10, d.color);
  limb(ctx, kneeF[0], kneeF[1], footF[0], footF[1], 9, d.color);
  limb(ctx, shoulder[0], shoulder[1], elbowF[0], elbowF[1], 9, d.color);
  limb(ctx, elbowF[0], elbowF[1], handF[0], handF[1], 8, d.skin);
  // Gloves / fists.
  ctx.fillStyle = d.accent;
  ctx.beginPath(); ctx.arc(handF[0], handF[1], 9, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(handB[0], handB[1], 8, 0, Math.PI * 2); ctx.fill();
  // Head: skin circle, then the fighter's mark.
  ctx.fillStyle = d.skin;
  ctx.beginPath(); ctx.arc(head[0], head[1], d.height * 0.085, 0, Math.PI * 2); ctx.fill();
  if (d.id === 'kestrel') {
    // Crane plume: two swept feathers behind the headband.
    ctx.strokeStyle = d.color;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(head[0] - dir * 6, head[1] - 8);
    ctx.quadraticCurveTo(head[0] - dir * 34, head[1] - 26, head[0] - dir * 52, head[1] - 14);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(head[0] - dir * 6, head[1] - 4);
    ctx.quadraticCurveTo(head[0] - dir * 30, head[1] - 12, head[0] - dir * 44, head[1] - 2);
    ctx.stroke();
    ctx.fillStyle = d.accent;
    ctx.fillRect(head[0] - 10, head[1] - 12, 20, 5);
  } else {
    // Ox helmet: horned helm with a nose guard.
    ctx.fillStyle = d.dark;
    ctx.beginPath(); ctx.arc(head[0], head[1], d.height * 0.095, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#f5e6c8';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(head[0] - dir * 4, head[1] - 10);
    ctx.quadraticCurveTo(head[0] - dir * 26, head[1] - 26, head[0] - dir * 34, head[1] - 8);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(head[0] + dir * 8, head[1] - 10);
    ctx.quadraticCurveTo(head[0] + dir * 28, head[1] - 26, head[0] + dir * 36, head[1] - 6);
    ctx.stroke();
    ctx.fillStyle = d.accent;
    ctx.fillRect(head[0] - 3, head[1] - 4, 6, 12);
  }
  // Guard flash while blocking: a pale shield arc in front.
  if (f.state === 'block' || f.state === 'blockstun') {
    ctx.strokeStyle = 'rgba(159,216,255,0.85)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(f.x + dir * (d.width / 2 + 14), f.y - d.height * 0.55, 34, -Math.PI / 2.4, Math.PI / 2.4);
    ctx.stroke();
  }
}

function drawStage(ctx, frame) {
  // Dusk sky.
  const sky = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
  sky.addColorStop(0, STAGE.skyTop);
  sky.addColorStop(0.45, STAGE.skyMid);
  sky.addColorStop(1, STAGE.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, FLOOR_Y + 4);
  // Low sun with a warm halo.
  const sunX = 960, sunY = 430;
  const halo = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 180);
  halo.addColorStop(0, 'rgba(255,209,102,0.9)');
  halo.addColorStop(1, 'rgba(255,209,102,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 180, sunY - 180, 360, 360);
  ctx.fillStyle = STAGE.sun;
  ctx.beginPath(); ctx.arc(sunX, sunY, 46, 0, Math.PI * 2); ctx.fill();
  // Far skyline (slow parallax) and near skyline.
  ctx.fillStyle = STAGE.far;
  const farTops = [0.42, 0.36, 0.48, 0.33, 0.44, 0.38, 0.5, 0.35, 0.46, 0.4];
  let bx = 0;
  for (let i = 0; i < farTops.length; i++) {
    const w = VIEW_W / farTops.length;
    const h = FLOOR_Y * farTops[i];
    ctx.fillRect(bx, FLOOR_Y - h, w - 6, h);
    bx += w;
  }
  ctx.fillStyle = STAGE.near;
  const nearTops = [0.3, 0.24, 0.33, 0.26, 0.31, 0.22];
  bx = -20;
  for (let i = 0; i < nearTops.length; i++) {
    const w = VIEW_W / nearTops.length + 20;
    const h = FLOOR_Y * nearTops[i];
    ctx.fillRect(bx, FLOOR_Y - h, w - 10, h);
    bx += w;
  }
  // Water tower on the right roof edge.
  ctx.fillStyle = '#241a33';
  ctx.fillRect(1120, FLOOR_Y - 190, 10, 60);
  ctx.fillRect(1180, FLOOR_Y - 190, 10, 60);
  ctx.beginPath();
  ctx.ellipse(1155, FLOOR_Y - 200, 52, 34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(1103, FLOOR_Y - 200, 104, 8);
  // Paper lanterns strung across the roof, swaying gently. The string hangs
  // below the HUD (health bars and meters end at y=140), so nothing overlaps.
  const sway = Math.sin(frame * 0.02) * 3;
  ctx.strokeStyle = '#1d1428';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(60, 152);
  ctx.quadraticCurveTo(640, 224, 1220, 142);
  ctx.stroke();
  for (let i = 0; i < 7; i++) {
    const lx = 140 + i * 170;
    const ly = 152 + Math.sin((lx / 1220) * Math.PI) * 58 + sway * (i % 2 === 0 ? 1 : -1);
    ctx.strokeStyle = '#1d1428';
    ctx.beginPath(); ctx.moveTo(lx, ly - 26); ctx.lineTo(lx, ly - 12); ctx.stroke();
    ctx.fillStyle = STAGE.lantern;
    ctx.beginPath(); ctx.ellipse(lx, ly, 15, 19, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(lx - 15, ly - 3, 30, 5);
  }
  // The roof itself: warm tiles with a darker edge.
  ctx.fillStyle = STAGE.roof;
  ctx.fillRect(0, FLOOR_Y, VIEW_W, VIEW_H - FLOOR_Y);
  ctx.fillStyle = STAGE.roofTop;
  ctx.fillRect(0, FLOOR_Y, VIEW_W, 10);
  ctx.fillStyle = STAGE.tile;
  for (let x = 0; x < VIEW_W; x += 64) {
    ctx.fillRect(x, FLOOR_Y + 34, 56, 4);
    ctx.fillRect(x + 32, FLOOR_Y + 66, 56, 4);
  }
  // Roof edge glow from the sunset.
  ctx.fillStyle = 'rgba(255,140,60,0.25)';
  ctx.fillRect(0, FLOOR_Y, VIEW_W, 4);
}

function drawEffects(ctx, match) {
  for (const w of match.waves) {
    // Rolling shockwave: a dust crest with a bright core.
    ctx.fillStyle = 'rgba(255,209,102,0.9)';
    ctx.beginPath(); ctx.ellipse(w.x, FLOOR_Y - 18, 30, 16, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(201,160,106,0.7)';
    ctx.beginPath(); ctx.ellipse(w.x, FLOOR_Y - 6, 40, 10, 0, 0, Math.PI * 2); ctx.fill();
  }
  for (const e of match.effects) {
    const a = Math.max(0, e.life / e.maxLife);
    if (e.type === 'spark') {
      ctx.globalAlpha = a;
      ctx.fillStyle = e.color;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.size * a + 1, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    } else if (e.type === 'ring') {
      ctx.globalAlpha = a;
      ctx.strokeStyle = e.color;
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.size + (e.maxLife - e.life) * 4, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
    } else if (e.type === 'dust') {
      ctx.globalAlpha = a * 0.7;
      ctx.fillStyle = e.color;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.size, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
}

function healthBar(ctx, x, y, w, h, pct, flip, color) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = '#3a0d0d';
  ctx.fillRect(x, y, w, h);
  const fw = Math.max(0, w * pct);
  ctx.fillStyle = pct > 0.3 ? color : '#ff5a4e';
  if (flip) ctx.fillRect(x + w - fw, y, fw, h);
  else ctx.fillRect(x, y, fw, h);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(x, y, w, 3);
}

function meterBar(ctx, x, y, w, h, pct, flip, color) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = '#10233a';
  ctx.fillRect(x, y, w, h);
  const fw = Math.max(0, w * pct);
  ctx.fillStyle = pct >= 1 ? '#ffe066' : color;
  if (flip) ctx.fillRect(x + w - fw, y, fw, h);
  else ctx.fillRect(x, y, fw, h);
}

function drawHUD(ctx, match) {
  const { p1, p2 } = match;
  // Names.
  ctx.font = 'bold 20px sans-serif';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = p1.def.color;
  ctx.textAlign = 'left';
  ctx.fillText(p1.name, 40, 48);
  ctx.fillStyle = p2.def.color;
  ctx.textAlign = 'right';
  ctx.fillText(p2.name, VIEW_W - 40, 48);
  // Health bars.
  healthBar(ctx, 40, 58, 480, 22, p1.health / 100, false, p1.def.color);
  healthBar(ctx, VIEW_W - 520, 58, 480, 22, p2.health / 100, true, p2.def.color);
  // Timer in the middle.
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(VIEW_W / 2 - 44, 44, 88, 52);
  ctx.fillStyle = '#f5ead6';
  ctx.font = 'bold 44px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.max(0, match.timer)), VIEW_W / 2, 88);
  // Round pips under each health bar.
  for (let i = 0; i < 2; i++) {
    ctx.fillStyle = p1.wins > i ? p1.def.accent : 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.arc(56 + i * 26, 96, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = p2.wins > i ? p2.def.accent : 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.arc(VIEW_W - 56 - i * 26, 96, 8, 0, Math.PI * 2); ctx.fill();
  }
  // Special meters.
  ctx.font = 'bold 13px sans-serif';
  ctx.fillStyle = '#cfe3ef';
  ctx.textAlign = 'left';
  ctx.fillText(p1.def.moves.special.name, 40, 124);
  ctx.textAlign = 'right';
  ctx.fillText(p2.def.moves.special.name, VIEW_W - 40, 124);
  meterBar(ctx, 40, 130, 300, 10, p1.meter / 100, false, p1.def.color);
  meterBar(ctx, VIEW_W - 340, 130, 300, 10, p2.meter / 100, true, p2.def.color);
  // Round label.
  ctx.fillStyle = '#f5ead6';
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`ROUND ${match.round}`, VIEW_W / 2, 118);
}

function banner(ctx, big, small, color) {
  ctx.fillStyle = 'rgba(10,6,20,0.72)';
  ctx.fillRect(0, 250, VIEW_W, 150);
  ctx.fillStyle = color;
  ctx.font = 'bold 84px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(big, VIEW_W / 2, 330);
  if (small) {
    ctx.fillStyle = '#f5ead6';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(small, VIEW_W / 2, 372);
  }
}

export function drawMenu(ctx, hover, frame) {
  drawStage(ctx, frame);
  // Title block.
  ctx.fillStyle = 'rgba(10,6,20,0.55)';
  ctx.fillRect(0, 130, VIEW_W, 240);
  ctx.fillStyle = '#ffe066';
  ctx.font = 'bold 96px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('EMBERFIST', VIEW_W / 2, 220);
  ctx.fillStyle = '#f5ead6';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText('— DUEL AT DUSK —', VIEW_W / 2, 268);
  ctx.fillStyle = '#cfe3ef';
  ctx.font = '20px sans-serif';
  ctx.fillText('Two fighters. One rooftop. Best of three.', VIEW_W / 2, 308);
  ctx.fillText('KESTREL, the crane striker  ·  BISON, the ox brawler', VIEW_W / 2, 340);
  // Buttons.
  const buttons = [];
  const defs = [
    { id: 'versus', label: '2 PLAYERS', sub: 'P1 vs P2 — same keyboard', y: 420 },
    { id: 'cpu', label: 'VS CPU', sub: 'P1 vs the machine', y: 500 },
  ];
  for (const b of defs) {
    const w = 420, h = 56, x = VIEW_W / 2 - w / 2;
    const hot = hover && hover.x >= x && hover.x <= x + w && hover.y >= b.y && hover.y <= b.y + h;
    ctx.fillStyle = hot ? '#ffe066' : 'rgba(255,224,102,0.16)';
    ctx.fillRect(x, b.y, w, h);
    ctx.strokeStyle = '#ffe066';
    ctx.lineWidth = 3;
    ctx.strokeRect(x, b.y, w, h);
    ctx.fillStyle = hot ? '#14101f' : '#ffe066';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText(b.label, VIEW_W / 2, b.y + 30);
    ctx.fillStyle = '#cfe3ef';
    ctx.font = '16px sans-serif';
    ctx.fillText(b.sub, VIEW_W / 2, b.y + 52);
    buttons.push({ ...b, x, w, h });
  }
  ctx.fillStyle = '#9fb3c8';
  ctx.font = '15px sans-serif';
  ctx.fillText('P1: A/D move · W jump · S block · F jab · G kick · H special', VIEW_W / 2, 600);
  ctx.fillText('P2: ←/→ move · ↑ jump · ↓ block · , jab · . kick · / special', VIEW_W / 2, 624);
  ctx.fillText('C toggles CPU for P2 mid-match · R rematch · Esc menu', VIEW_W / 2, 648);
  return buttons;
}

export function drawGame(ctx, match, frame) {
  ctx.save();
  if (match.shake > 0.5) {
    ctx.translate((Math.random() - 0.5) * match.shake, (Math.random() - 0.5) * match.shake);
  }
  drawStage(ctx, frame);
  drawFighter(ctx, match.p1, frame);
  drawFighter(ctx, match.p2, frame);
  drawEffects(ctx, match);
  ctx.restore();
  drawHUD(ctx, match);
  if (match.phase === 'intro') {
    const n = match.phaseFrame;
    if (n < 55) banner(ctx, `ROUND ${match.round}`, 'First to two rounds takes the roof', '#f5ead6');
    else banner(ctx, 'FIGHT!', '', '#ffe066');
  } else if (match.phase === 'roundEnd') {
    if (match.roundWinner) banner(ctx, 'K.O.', `${match.roundWinner.name} takes round ${match.round}`, '#ff5a4e');
    else banner(ctx, 'DRAW', 'The round is replayed', '#f5ead6');
  } else if (match.phase === 'matchEnd') {
    banner(ctx, `${match.winner.name} WINS`, 'Champion of the rooftop', '#ffe066');
  }
}
