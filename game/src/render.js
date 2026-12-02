// Goldenroot Garden: everything the eye sees. One logical stage, 1280x720, letterboxed to the
// window: beds with crops at every stage of growth, the gardener with a watering can in hand,
// the seed and harvest inventory, the season calendar, and the day's weather on screen.
//
// The sidebar is laid out once by sidebarLayout(): the painter and the click hit-areas read
// the same numbers, so a button is always where it looks. The sidebar itself is painted by
// four small helpers — seed pouch, harvest basket, day controls, day summary — instead of one
// long function.
import { CROPS, DAY_SECONDS, DAYS_PER_SEASON, GARDEN, SEASONS, SIDEBAR, TOPBAR, TOTAL_DAYS, VIEW, WEATHER } from './config.js';
import { plotAt, plotRect, seasonOf } from './world.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;

// Sidebar geometry: six seed rows and six harvest rows have to fit under the top bar.
const SEED_ROW_H = 40;
const HARVEST_ROW_H = 20;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function leaf(ctx, x, y, size, angle, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(0, 0, size, size * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCrop(ctx, crop, stage, cx, cy, size, time) {
  const top = crop.top;
  const fruit = crop.fruit;
  if (stage === 0) {
    ctx.fillStyle = '#5a3d22';
    for (const [dx, dy] of [[-8, 4], [0, -2], [8, 5]]) {
      ctx.beginPath();
      ctx.arc(cx + dx, cy + dy, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  const tall = crop.id === 'sunflower' || crop.id === 'corn' ? 1.45 : 1;
  const h = size * (0.35 + stage * 0.22) * tall;
  ctx.strokeStyle = top;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx, cy + 6);
  ctx.lineTo(cx, cy + 6 - h);
  ctx.stroke();
  if (stage >= 1) {
    leaf(ctx, cx - 6, cy - h * 0.45, size * 0.22, -0.7, top);
    leaf(ctx, cx + 6, cy - h * 0.6, size * 0.22, 0.7, top);
  }
  if (stage >= 2) {
    leaf(ctx, cx - 8, cy - h * 0.2, size * 0.26, -0.9, top);
    leaf(ctx, cx + 8, cy - h * 0.35, size * 0.26, 0.9, top);
  }
  if (stage === 3) {
    ctx.fillStyle = fruit;
    ctx.globalAlpha = 0.75;
    ctx.beginPath();
    ctx.arc(cx - 6, cy - h - 2, 4, 0, Math.PI * 2);
    ctx.arc(cx + 7, cy - h + 2, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  if (stage >= 4) {
    if (crop.id === 'pumpkin') {
      ctx.fillStyle = fruit;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 2, size * 0.42, size * 0.32, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#c85f0e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy - size * 0.28);
      ctx.lineTo(cx, cy + size * 0.28);
      ctx.stroke();
    } else if (crop.id === 'sunflower') {
      ctx.fillStyle = fruit;
      ctx.beginPath();
      ctx.arc(cx, cy - h - 4, size * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#6b4e12';
      ctx.beginPath();
      ctx.arc(cx, cy - h - 4, size * 0.17, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (crop.id === 'lettuce') {
      // A leafy head: overlapping green discs, lighter in the middle.
      ctx.fillStyle = fruit;
      for (const [dx, dy, r] of [[-9, 2, 9], [9, 2, 9], [0, -4, 10], [0, 4, 8]]) {
        ctx.beginPath();
        ctx.arc(cx + dx, cy + dy, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#e8f5b0';
      ctx.beginPath();
      ctx.arc(cx, cy + 1, 5, 0, Math.PI * 2);
      ctx.fill();
    } else if (crop.id === 'corn') {
      // A golden cob in its husk at the top of the tall stalk.
      ctx.fillStyle = fruit;
      ctx.beginPath();
      ctx.ellipse(cx, cy - h - 2, 7, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = top;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx - 7, cy - h - 8);
      ctx.lineTo(cx - 13, cy - h + 8);
      ctx.moveTo(cx + 7, cy - h - 8);
      ctx.lineTo(cx + 13, cy - h + 8);
      ctx.stroke();
    } else {
      const fruits = crop.id === 'carrot'
        ? [[-10, 2, 5], [2, 4, 5], [10, 0, 5]]
        : [[-9, -4, 6], [8, -6, 6], [0, 2, 6]];
      ctx.fillStyle = fruit;
      for (const [dx, dy, r] of fruits) {
        ctx.beginPath();
        ctx.arc(cx + dx, cy + dy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Ready sparkle.
    const tw = 0.6 + 0.4 * Math.sin(time * 5);
    ctx.fillStyle = `rgba(255, 215, 0, ${tw})`;
    ctx.beginPath();
    ctx.arc(cx + size * 0.42, cy - size * 0.42, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWeed(ctx, cx, cy, size) {
  ctx.strokeStyle = '#2c6b1e';
  ctx.lineWidth = 3;
  for (const angle of [-0.9, -0.3, 0.3, 0.9]) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + 8);
    ctx.lineTo(cx + Math.sin(angle) * size * 0.4, cy - size * 0.4);
    ctx.stroke();
  }
  ctx.fillStyle = '#2c6b1e';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('!', cx, cy - size * 0.5);
}

function drawGardener(ctx, player, time, watering) {
  const { x, y, face } = player;
  const bob = Math.sin(time * 6) * 1.5;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(x, y + 16, 18, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body: blue overalls.
  ctx.fillStyle = '#3a6fd8';
  roundRect(ctx, x - 11, y - 8 + bob, 22, 22, 7);
  ctx.fill();
  // Head and straw hat.
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath();
  ctx.arc(x, y - 16 + bob, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8c15a';
  ctx.beginPath();
  ctx.ellipse(x, y - 22 + bob, 17, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(x - 9, y - 30 + bob, 18, 7);
  // The watering can, always in hand.
  const canX = x + face * 16;
  const canY = y - 2 + bob;
  const tilt = watering ? -0.5 : -0.15;
  ctx.save();
  ctx.translate(canX, canY);
  ctx.rotate(tilt * face);
  ctx.fillStyle = '#7d8a99';
  roundRect(ctx, -9, -7, 18, 14, 4);
  ctx.fill();
  ctx.strokeStyle = '#5d6b7a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(9, -3);
  ctx.lineTo(17, -8);
  ctx.stroke();
  ctx.restore();
  if (watering) {
    ctx.fillStyle = 'rgba(90,160,255,0.85)';
    for (let i = 0; i < 5; i += 1) {
      const dx = face * (24 + i * 6);
      const dy = 4 + ((time * 90 + i * 13) % 26);
      ctx.beginPath();
      ctx.arc(canX + dx, canY + dy, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** Every sidebar rect, computed once: the painter and the click areas share these numbers. */
export function sidebarLayout() {
  const x = SIDEBAR.x;
  const w = SIDEBAR.width;
  const seedY = SIDEBAR.y + 44;
  const buy = [];
  const seedRows = [];
  for (let i = 0; i < CROPS.length; i += 1) {
    buy.push({ x: x + w - 78, y: seedY + i * SEED_ROW_H + 3, width: 62, height: 32 });
    seedRows.push({ x: x + 10, y: seedY + i * SEED_ROW_H, width: w - 20, height: SEED_ROW_H - 2 });
  }
  const harvestTitleY = seedY + CROPS.length * SEED_ROW_H + 12;
  const harvestRowsY = harvestTitleY + 28;
  const sellY = harvestRowsY + CROPS.length * HARVEST_ROW_H + 12;
  const endDayY = sellY + 44 + 10;
  const progressY = endDayY + 44 + 12;
  return {
    buy,
    seedRows,
    sell: { x: x + 16, y: sellY, width: w - 32, height: 44 },
    endDay: { x: x + 16, y: endDayY, width: w - 32, height: 44 },
    seedY,
    harvestTitleY,
    harvestRowsY,
    progressY,
    summaryY: progressY + 30,
    hintY: progressY + 48,
  };
}

export function sidebarHitAreas() {
  return sidebarLayout();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    scale = Math.min(w / VIEW.width, h / VIEW.height) * dpr;
    offsetX = (canvas.width - VIEW.width * scale) / 2;
    offsetY = (canvas.height - VIEW.height * scale) / 2;
  }

  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const px = (clientX - rect.left) * dpr;
    const py = (clientY - rect.top) * dpr;
    return { x: (px - offsetX) / scale, y: (py - offsetY) / scale };
  }

  function drawTopBar(state) {
    const season = SEASONS[seasonOf(state.dayIndex)];
    const weather = WEATHER[state.weather];
    ctx.fillStyle = '#2f5233';
    ctx.fillRect(0, 0, VIEW.width, TOPBAR.height);
    ctx.fillStyle = '#f5eeda';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('GOLDENROOT GARDEN', 24, TOPBAR.height / 2);
    ctx.textAlign = 'center';
    ctx.fillStyle = season.color;
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText(`${season.name}  ·  Day ${state.dayIndex + 1} of ${TOTAL_DAYS}`, VIEW.width / 2, TOPBAR.height / 2);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#dcefff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(`${weather.icon} ${weather.name}`, VIEW.width - 340, TOPBAR.height / 2);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(`🪙 ${state.coins}`, VIEW.width - 24, TOPBAR.height / 2);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }

  function drawCalendar(state) {
    const x0 = GARDEN.x;
    const y0 = 72;
    const cellW = GARDEN.width / TOTAL_DAYS;
    const cellH = 34;
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (let d = 0; d < TOTAL_DAYS; d += 1) {
      const s = SEASONS[seasonOf(d)];
      ctx.fillStyle = d === state.dayIndex ? s.dark : s.color;
      ctx.fillRect(x0 + d * cellW + 1, y0, cellW - 2, cellH);
      if (d === state.dayIndex) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.strokeRect(x0 + d * cellW + 1, y0, cellW - 2, cellH);
      }
      ctx.fillStyle = d === state.dayIndex ? '#ffffff' : 'rgba(0,0,0,0.55)';
      ctx.fillText(String(d + 1), x0 + d * cellW + cellW / 2, y0 + 22);
    }
    ctx.fillStyle = '#33402a';
    ctx.font = 'bold 13px system-ui, sans-serif';
    for (let s = 0; s < SEASONS.length; s += 1) {
      const cx = x0 + (s * DAYS_PER_SEASON + DAYS_PER_SEASON / 2) * cellW;
      ctx.fillText(SEASONS[s].name, cx, y0 + cellH + 15);
    }
    ctx.textAlign = 'left';
  }

  function drawRain(state, time) {
    const w = WEATHER[state.weather];
    if (w.rain <= 0) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(GARDEN.x, GARDEN.y, GARDEN.width, GARDEN.height);
    ctx.clip();
    ctx.strokeStyle = w.id === 'storm' ? 'rgba(120,170,255,0.65)' : 'rgba(120,170,255,0.45)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 36; i += 1) {
      const x = GARDEN.x + ((i * 173 + time * 160) % (GARDEN.width + 40)) - 20;
      const y = GARDEN.y + ((i * 251 + time * 300) % (GARDEN.height + 40)) - 20;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 4, y + 14);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawGarden(state, time, hover) {
    ctx.fillStyle = '#9ccb6a';
    ctx.fillRect(GARDEN.x - 8, GARDEN.y - 8, GARDEN.width + 16, GARDEN.height + 16);
    for (let i = 0; i < state.plots.length; i += 1) {
      const plot = state.plots[i];
      const r = plotRect(i);
      const moist = plot.water;
      const soilR = Math.round(138 - 52 * moist);
      const soilG = Math.round(107 - 42 * moist);
      const soilB = Math.round(72 - 28 * moist);
      ctx.fillStyle = `rgb(${soilR},${soilG},${soilB})`;
      roundRect(ctx, r.x, r.y, r.width, r.height, 10);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.15)';
      ctx.lineWidth = 2;
      ctx.stroke();
      const cx = r.x + r.width / 2;
      const cy = r.y + r.height / 2;
      if (plot.weed) drawWeed(ctx, cx, cy, 26);
      else if (plot.crop >= 0) {
        const stage = plot.progress >= 1 ? 4 : Math.floor(plot.progress * 4);
        drawCrop(ctx, CROPS[plot.crop], stage, cx, cy + 6, 38, time);
        if (plot.progress >= 1) {
          ctx.strokeStyle = `rgba(255,215,0,${0.6 + 0.4 * Math.sin(time * 5)})`;
          ctx.lineWidth = 3;
          roundRect(ctx, r.x + 2, r.y + 2, r.width - 4, r.height - 4, 9);
          ctx.stroke();
        }
      }
      if (hover === i) {
        ctx.strokeStyle = 'rgba(255,255,255,0.9)';
        ctx.lineWidth = 2;
        roundRect(ctx, r.x + 1, r.y + 1, r.width - 2, r.height - 2, 9);
        ctx.stroke();
      }
    }
    drawRain(state, time);
    for (const bee of state.bees) {
      ctx.fillStyle = '#f7c948';
      ctx.beginPath();
      ctx.arc(bee.x, bee.y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.beginPath();
      ctx.ellipse(bee.x - 3, bee.y - 4, 4, 2.5, -0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawSeedPouch(state, layout) {
    const x = SIDEBAR.x;
    const w = SIDEBAR.width;
    ctx.fillStyle = '#33402a';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Seed Pouch  (1-6 to pick)', x + 16, SIDEBAR.y + 32);
    for (let i = 0; i < CROPS.length; i += 1) {
      const crop = CROPS[i];
      const rowY = layout.seedY + i * SEED_ROW_H;
      if (state.selected === i) {
        ctx.fillStyle = '#e6f2d5';
        roundRect(ctx, x + 10, rowY, w - 20, SEED_ROW_H - 2, 8);
        ctx.fill();
      }
      ctx.fillStyle = crop.fruit;
      ctx.beginPath();
      ctx.arc(x + 32, rowY + 19, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#33402a';
      ctx.font = 'bold 16px system-ui, sans-serif';
      ctx.fillText(crop.name, x + 50, rowY + 24);
      ctx.font = '14px system-ui, sans-serif';
      ctx.fillStyle = '#5a6b4a';
      ctx.fillText(`own ${state.seeds[i]}  ·  buy ${crop.seed}🪙`, x + 150, rowY + 24);
      ctx.fillStyle = '#2f5233';
      roundRect(ctx, x + w - 78, rowY + 3, 62, 32, 7);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('+ Buy', x + w - 47, rowY + 24);
      ctx.textAlign = 'left';
    }
  }

  function drawHarvestBasket(state, layout) {
    const x = SIDEBAR.x;
    const w = SIDEBAR.width;
    ctx.fillStyle = '#33402a';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Harvest Basket', x + 16, layout.harvestTitleY + 18);
    for (let i = 0; i < CROPS.length; i += 1) {
      const rowY = layout.harvestRowsY + i * HARVEST_ROW_H;
      ctx.fillStyle = CROPS[i].fruit;
      ctx.beginPath();
      ctx.arc(x + 32, rowY + 8, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#33402a';
      ctx.font = '15px system-ui, sans-serif';
      ctx.fillText(`${CROPS[i].name}: ${state.harvest[i]}  (sells ${CROPS[i].sell}🪙 each)`, x + 50, rowY + 13);
    }
  }

  function drawDayControls(state, layout) {
    const x = SIDEBAR.x;
    const w = SIDEBAR.width;
    const totalValue = state.harvest.reduce((sum, n, i) => sum + n * CROPS[i].sell, 0);
    ctx.fillStyle = totalValue > 0 ? '#2f5233' : '#9aa58e';
    roundRect(ctx, x + 16, layout.sell.y, w - 32, 44, 9);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`Sell Harvest  (H)  ·  ${totalValue}🪙`, x + w / 2, layout.sell.y + 29);
    ctx.fillStyle = '#b98a1d';
    roundRect(ctx, x + 16, layout.endDay.y, w - 32, 44, 9);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText('End Day  (Enter)', x + w / 2, layout.endDay.y + 29);
    ctx.textAlign = 'left';
    const dayProgress = state.dayTime / DAY_SECONDS;
    ctx.fillStyle = '#dfe8d2';
    roundRect(ctx, x + 16, layout.progressY, w - 32, 12, 6);
    ctx.fill();
    ctx.fillStyle = SEASONS[seasonOf(state.dayIndex)].color;
    roundRect(ctx, x + 16, layout.progressY, (w - 32) * dayProgress, 12, 6);
    ctx.fill();
  }

  function drawDaySummary(state, layout) {
    const x = SIDEBAR.x;
    ctx.fillStyle = '#5a6b4a';
    ctx.font = '14px system-ui, sans-serif';
    ctx.textAlign = 'left';
    const last = state.lastDay;
    const weather = WEATHER[state.weather];
    if (last) {
      ctx.fillText(
        `Yesterday: +${last.harvested} harvested · +${last.earned}🪙 · ${last.planted} planted`,
        x + 16, layout.summaryY,
      );
    } else {
      ctx.fillText(`First day — plant something!`, x + 16, layout.summaryY);
    }
    ctx.fillText(
      `${weather.name}: ${weather.rain > 0 ? 'rain waters the beds' : 'soil dries fast'}. Winter: no growth.`,
      x + 16, layout.hintY,
    );
  }

  function drawSidebar(state) {
    const x = SIDEBAR.x;
    const w = SIDEBAR.width;
    const layout = sidebarLayout();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#fdf8ea';
    roundRect(ctx, x, SIDEBAR.y, w, SIDEBAR.height, 12);
    ctx.fill();
    ctx.strokeStyle = '#d8cba6';
    ctx.lineWidth = 2;
    ctx.stroke();
    drawSeedPouch(state, layout);
    drawHarvestBasket(state, layout);
    drawDayControls(state, layout);
    drawDaySummary(state, layout);
  }

  function drawPanel(title, lines, foot) {
    ctx.fillStyle = 'rgba(20,32,18,0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const w = 620;
    const h = 130 + lines.length * 30;
    const x = (VIEW.width - w) / 2;
    const y = (VIEW.height - h) / 2;
    ctx.fillStyle = '#fdf8ea';
    roundRect(ctx, x, y, w, h, 14);
    ctx.fill();
    ctx.strokeStyle = '#d8cba6';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#2f5233';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(title, VIEW.width / 2, y + 56);
    ctx.fillStyle = '#33402a';
    ctx.font = '18px system-ui, sans-serif';
    lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, y + 100 + i * 30));
    if (foot) {
      ctx.fillStyle = '#5a6b4a';
      ctx.font = 'bold 18px system-ui, sans-serif';
      ctx.fillText(foot, VIEW.width / 2, y + h - 26);
    }
    ctx.textAlign = 'left';
  }

  function draw(state, screen, best, muted, hover) {
    ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
    ctx.fillStyle = '#e8f3d8';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    drawTopBar(state);
    drawCalendar(state);
    drawGarden(state, state.time, hover);
    drawSidebar(state);
    const watering = state.time < state.player.wateringUntil;
    drawGardener(ctx, state.player, state.time, watering);
    if (muted) {
      ctx.fillStyle = '#5a6b4a';
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.fillText('🔇 muted (M)', VIEW.width - 150, VIEW.height - 12);
    }
    if (screen === SCREEN_TITLE) {
      drawPanel('GOLDENROOT GARDEN', [
        'Plant seeds, water the beds, harvest at the right moment.',
        'Six crops, four seasons, and weather that changes the day.',
        'WASD or arrows walk · Space works a bed · Click a bed, too.',
        '1-6 pick a seed · H sells the harvest · Enter ends the day.',
        best > 0 ? `Best haul so far: ${best} coins.` : 'A full year is 28 days. Make it golden.',
      ], 'Press Space or click to start');
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The garden waits. Water does not drain while paused.'], 'Press P to keep gardening');
    } else if (screen === SCREEN_OVER) {
      drawPanel('The year is done!', [
        `Coins earned: ${state.earned}  ·  Crops harvested: ${state.harvestedTotal}`,
        `Final purse: ${state.coins} coins.`,
        best > 0 ? `Best haul: ${best} coins.` : 'A quiet first year — the soil remembers.',
      ], 'Press Space to plant a new year');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, resize, toLogical };
}
