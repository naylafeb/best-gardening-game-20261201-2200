// Goldenroot Garden: the garden itself. One fixed step (1/60 s) moves the gardener, drains
// water, grows watered crops and ticks the day; days turn the season calendar, roll the
// weather and may sow weeds. The weather shapes the whole day: rain tops the plots up,
// sun dries the soil out fast, and a storm may sow an extra weed at dawn.
import {
  CROPS, DAY_SECONDS, DAYS_PER_SEASON, GARDEN, PLAYER, SEASONS, START_COINS,
  START_SEEDS, STORM_WEED_CHANCE, TOTAL_DAYS, WATER_DRAIN_SECONDS,
  WEATHER, WEATHER_WEIGHTS, WEED_CHANCE_PER_DAY,
} from './config.js';
import { createMarket, rollMarketDay } from './market.js';

export const EVENT_PLANT = 1;
export const EVENT_WATER = 2;
export const EVENT_HARVEST = 4;
export const EVENT_SELL = 8;
export const EVENT_DAY = 16;
export const EVENT_OVER = 32;
export const EVENT_WEED = 64;
export const EVENT_DENIED = 128;
export const EVENT_BUY = 256;

const PLOT_COUNT = GARDEN.cols * GARDEN.rows;

export function seasonOf(dayIndex) {
  return Math.min(SEASONS.length - 1, Math.floor(dayIndex / DAYS_PER_SEASON));
}

/** Roll one weather index from the weights, using the seeded random. */
export function rollWeather(random) {
  let roll = random();
  for (let i = 0; i < WEATHER_WEIGHTS.length; i += 1) {
    roll -= WEATHER_WEIGHTS[i];
    if (roll <= 0) return i;
  }
  return 0;
}

export function plotRect(index) {
  const col = index % GARDEN.cols;
  const row = Math.floor(index / GARDEN.cols);
  const w = GARDEN.width / GARDEN.cols;
  const h = GARDEN.height / GARDEN.rows;
  return { x: GARDEN.x + col * w + 7, y: GARDEN.y + row * h + 7, width: w - 14, height: h - 14 };
}

export function plotAt(x, y) {
  if (x < GARDEN.x || y < GARDEN.y || x > GARDEN.x + GARDEN.width || y > GARDEN.y + GARDEN.height) return -1;
  const col = Math.min(GARDEN.cols - 1, Math.floor((x - GARDEN.x) / (GARDEN.width / GARDEN.cols)));
  const row = Math.min(GARDEN.rows - 1, Math.floor((y - GARDEN.y) / (GARDEN.height / GARDEN.rows)));
  return row * GARDEN.cols + col;
}

function freshDaySummary() {
  return { planted: 0, watered: 0, harvested: 0, earned: 0 };
}

export function createWorld(random) {
  const state = {
    dayIndex: 0,
    dayTime: 0,
    coins: START_COINS,
    seeds: [...START_SEEDS],
    harvest: CROPS.map(() => 0),
    earned: 0,
    harvestedTotal: 0,
    selected: 0,
    plots: [],
    player: { x: GARDEN.x + GARDEN.width / 2, y: GARDEN.y + GARDEN.height - 60, face: 1, wateringUntil: 0 },
    bees: [],
    time: 0,
    over: false,
    weather: 0, // index into WEATHER; day 0 always starts sunny
    daySummary: freshDaySummary(),
    lastDay: null, // the finished day's summary, shown until the next dawn
    market: null, // market prices, history and panel state (market.js)
  };

  function reset() {
    state.dayIndex = 0;
    state.dayTime = 0;
    state.coins = START_COINS;
    state.seeds = [...START_SEEDS];
    state.harvest = CROPS.map(() => 0);
    state.earned = 0;
    state.harvestedTotal = 0;
    state.selected = 0;
    state.plots = [];
    for (let i = 0; i < PLOT_COUNT; i += 1) state.plots.push({ crop: -1, progress: 0, water: 0, weed: false });
    state.player.x = GARDEN.x + GARDEN.width / 2;
    state.player.y = GARDEN.y + GARDEN.height - 60;
    state.player.face = 1;
    state.player.wateringUntil = 0;
    state.bees = [];
    for (let i = 0; i < 3; i += 1) {
      state.bees.push({ x: GARDEN.x + 120 + i * 260, y: GARDEN.y + 60 + i * 40, phase: random() * Math.PI * 2 });
    }
    state.time = 0;
    state.over = false;
    state.weather = 0;
    state.daySummary = freshDaySummary();
    state.lastDay = null;
    state.market = createMarket(random);
  }

  function growthRate(plot) {
    if (plot.crop < 0 || plot.water <= 0.1) return 0;
    const season = seasonOf(state.dayIndex);
    if (season === 3) return 0; // winter: nothing grows
    const factor = CROPS[plot.crop].season === season ? 1 : 0.5;
    const stormFactor = WEATHER[state.weather].id === 'storm' ? 0.7 : 1;
    return (factor * stormFactor) / (CROPS[plot.crop].days * DAY_SECONDS);
  }

  /** Roll the new day's weather and let it touch the soil before the day starts. */
  function applyWeather() {
    state.weather = rollWeather(random);
    const w = WEATHER[state.weather];
    if (w.rain > 0) {
      for (const plot of state.plots) plot.water = Math.min(1, plot.water + w.rain);
    }
    if (w.id === 'storm' && random() < STORM_WEED_CHANCE) {
      const empties = [];
      for (let i = 0; i < PLOT_COUNT; i += 1) {
        if (state.plots[i].crop === -1 && !state.plots[i].weed) empties.push(i);
      }
      if (empties.length > 0) state.plots[empties[Math.floor(random() * empties.length)]].weed = true;
    }
  }

  function advanceDay() {
    state.dayIndex += 1;
    state.dayTime = 0;
    state.lastDay = { ...state.daySummary };
    state.daySummary = freshDaySummary();
    if (state.dayIndex >= TOTAL_DAYS) {
      state.over = true;
      return EVENT_OVER;
    }
    applyWeather();
    rollMarketDay(state.market, state.dayIndex);
    // Dawn: weeds sprout on empty plots and creep to neighbours.
    let weeds = 0;
    for (const plot of state.plots) if (plot.weed) weeds += 1;
    for (let i = 0; i < PLOT_COUNT; i += 1) {
      const plot = state.plots[i];
      if (plot.crop === -1 && !plot.weed && weeds < 6 && random() < WEED_CHANCE_PER_DAY) {
        plot.weed = true;
        weeds += 1;
      }
    }
    return EVENT_DAY;
  }

  function actOnPlot(index) {
    const plot = state.plots[index];
    if (!plot) return 0;
    if (plot.weed) {
      plot.weed = false;
      return EVENT_WEED;
    }
    if (plot.crop === -1) {
      // A selected seed must name a real crop; an out-of-range pick (no crop
      // favours the current season, say) is denied instead of planting a ghost.
      if (state.selected < 0 || state.selected >= CROPS.length || state.seeds[state.selected] <= 0) return EVENT_DENIED;
      state.seeds[state.selected] -= 1;
      plot.crop = state.selected;
      plot.progress = 0;
      plot.water = 0.5; // freshly planted soil starts damp
      state.daySummary.planted += 1;
      return EVENT_PLANT;
    }
    if (plot.progress >= 1) {
      state.harvest[plot.crop] += 1;
      state.harvestedTotal += 1;
      state.daySummary.harvested += 1;
      plot.crop = -1;
      plot.progress = 0;
      plot.water = 0;
      return EVENT_HARVEST;
    }
    plot.water = 1;
    state.player.wateringUntil = state.time + 0.6;
    state.daySummary.watered += 1;
    return EVENT_WATER;
  }

  function nearestPlot() {
    let best = -1;
    let bestDistance = Infinity;
    for (let i = 0; i < PLOT_COUNT; i += 1) {
      const r = plotRect(i);
      const cx = r.x + r.width / 2;
      const cy = r.y + r.height / 2;
      const dx = cx - state.player.x;
      const dy = cy - state.player.y;
      const d = dx * dx + dy * dy;
      if (d < bestDistance) {
        bestDistance = d;
        best = i;
      }
    }
    return bestDistance < 110 * 110 ? best : -1;
  }

  function step(dt, moveX, moveY, interact) {
    if (state.over) return 0;
    let events = 0;
    state.time += dt;
    // Move the gardener inside the beds.
    const p = state.player;
    if (moveX !== 0) p.face = moveX > 0 ? 1 : -1;
    p.x = Math.min(GARDEN.x + GARDEN.width - 24, Math.max(GARDEN.x + 24, p.x + moveX * PLAYER.speed * dt));
    p.y = Math.min(GARDEN.y + GARDEN.height - 24, Math.max(GARDEN.y + 24, p.y + moveY * PLAYER.speed * dt));
    if (interact) {
      const target = nearestPlot();
      if (target >= 0) events |= actOnPlot(target);
    }
    // Water drains at the weather's pace; watered crops grow.
    const drain = WEATHER[state.weather].drain;
    for (const plot of state.plots) {
      if (plot.water > 0) plot.water = Math.max(0, plot.water - (dt * drain) / WATER_DRAIN_SECONDS);
      if (plot.crop >= 0 && plot.progress < 1) {
        plot.progress = Math.min(1, plot.progress + growthRate(plot) * dt);
      }
    }
    // Bees drift.
    for (const bee of state.bees) {
      bee.x += Math.sin(state.time * 0.7 + bee.phase) * 22 * dt;
      bee.y += Math.cos(state.time * 0.9 + bee.phase) * 14 * dt;
    }
    // The day turns.
    state.dayTime += dt;
    if (state.dayTime >= DAY_SECONDS) events |= advanceDay();
    return events;
  }

  function interactAt(x, y) {
    if (state.over) return 0;
    const index = plotAt(x, y);
    if (index < 0) return 0;
    const r = plotRect(index);
    state.player.x = r.x + r.width / 2;
    state.player.y = r.y + r.height + 26;
    if (state.player.y > GARDEN.y + GARDEN.height - 24) state.player.y = GARDEN.y + GARDEN.height - 24;
    return actOnPlot(index);
  }

  function buySeed(index) {
    const crop = CROPS[index];
    if (!crop || state.coins < crop.seed) return EVENT_DENIED;
    state.coins -= crop.seed;
    state.seeds[index] += 1;
    return EVENT_BUY;
  }

  function sellHarvest() {
    let total = 0;
    for (let i = 0; i < CROPS.length; i += 1) total += state.harvest[i] * CROPS[i].sell;
    if (total <= 0) return EVENT_DENIED;
    state.coins += total;
    state.earned += total;
    state.daySummary.earned += total;
    state.harvest = CROPS.map(() => 0);
    return EVENT_SELL;
  }

  function endDay() {
    if (state.over) return 0;
    return advanceDay();
  }

  reset();
  return {
    state,
    reset,
    step,
    interactAt,
    nearestPlot,
    actOnPlot,
    buySeed,
    sellHarvest,
    endDay,
    seasonOf,
    plotRect,
    plotAt,
    rollWeather,
  };
}
