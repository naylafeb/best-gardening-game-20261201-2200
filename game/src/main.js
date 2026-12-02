// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The game
// moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the garden's weeds, bees and weather. ?shot=start|play|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.
import { BEST_KEY, CROPS, STEP, WEATHER } from './config.js';
import { createRandom } from './random.js';
import {
  createWorld, EVENT_BUY, EVENT_DAY, EVENT_DENIED, EVENT_HARVEST, EVENT_OVER, EVENT_PLANT,
  EVENT_SELL, EVENT_WATER, EVENT_WEED, plotAt,
} from './world.js';
import { ACTION_CONFIRM, ACTION_END_DAY, ACTION_MUTE, ACTION_PAUSE, ACTION_SELL, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, sidebarHitAreas } from './render.js';
import { stageShot } from './shots.js';
import { attachMarketKeys, drawMarket, marketClick } from './market.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;
const SEED_BITS = [32, 64, 128, 256, 512, 1024]; // Digit1..Digit6 pick a seed

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const input = createInput(canvas, renderer.toLogical);
const audio = createAudio();
attachMarketKeys(() => world.state.market);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best haul then lasts this visit only.
  }
}

function playSound(events) {
  if (events & EVENT_PLANT) audio.plant();
  else if (events & EVENT_WATER) audio.water();
  else if (events & EVENT_HARVEST) audio.harvest();
  else if (events & EVENT_SELL) audio.sell();
  else if (events & EVENT_BUY) audio.plant();
  else if (events & EVENT_DENIED) audio.denied();
  else if (events & EVENT_DAY) {
    audio.day();
    if (WEATHER[world.state.weather].rain > 0) audio.rain();
  } else if (events & EVENT_WEED) audio.water();
}

/** The day-change announcement: the new day's weather and what yesterday brought in. */
function dayAnnouncement() {
  const s = world.state;
  const weather = WEATHER[s.weather];
  const last = s.lastDay;
  const yesterday = last
    ? ` Yesterday: ${last.harvested} harvested, ${last.earned} coins earned.`
    : '';
  return `Day ${s.dayIndex + 1} of 28. ${weather.name} — ${weather.rain > 0 ? 'rain waters the beds' : 'the soil dries out'}.${yesterday}`;
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, false, -1);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let screen = SCREEN_TITLE;
  let best = readBest();
  let muted = false;
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each harvest.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Plant seeds, water the beds, harvest when ready.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.earned > best) {
      best = world.state.earned;
      saveBest(best);
    }
    announce(`The year is done. Coins earned ${world.state.earned}. Best ${best}.`);
  }

  function handleClick(point) {
    if (!point) return;
    audio.unlock();
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      startGame();
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    if (world.state.market) {
      const marketResult = marketClick(world.state.market, world.state, point);
      if (marketResult === 'buy') { playSound(EVENT_BUY); return; }
      if (marketResult === 'sell') { playSound(EVENT_SELL); return; }
      if (marketResult === 'denied') { playSound(EVENT_DENIED); return; }
      if (marketResult) return;
    }
    const hits = sidebarHitAreas();
    for (let i = 0; i < hits.buy.length; i += 1) {
      const b = hits.buy[i];
      if (point.x >= b.x && point.x <= b.x + b.width && point.y >= b.y && point.y <= b.y + b.height) {
        playSound(world.buySeed(i));
        return;
      }
    }
    for (let i = 0; i < hits.seedRows.length; i += 1) {
      const r = hits.seedRows[i];
      if (point.x >= r.x && point.x <= r.x + r.width && point.y >= r.y && point.y <= r.y + r.height) {
        world.state.selected = i;
        return;
      }
    }
    const s = hits.sell;
    if (point.x >= s.x && point.x <= s.x + s.width && point.y >= s.y && point.y <= s.y + s.height) {
      playSound(world.sellHarvest());
      return;
    }
    const e = hits.endDay;
    if (point.x >= e.x && point.x <= e.x + e.width && point.y >= e.y && point.y <= e.y + e.height) {
      const events = world.endDay();
      playSound(events);
      if (events & EVENT_OVER) endGame();
      return;
    }
    playSound(world.interactAt(point.x, point.y));
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) muted = audio.toggleMute();
    for (let i = 0; i < SEED_BITS.length; i += 1) {
      if (actions & SEED_BITS[i]) world.state.selected = i;
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    } else if (actions & ACTION_END_DAY && screen === SCREEN_PLAY) {
      const events = world.endDay();
      playSound(events);
      if (events & EVENT_OVER) endGame();
    } else if (actions & ACTION_SELL && screen === SCREEN_PLAY) {
      playSound(world.sellHarvest());
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, 0, 0, false);
      return;
    }
    const dir = input.direction();
    const interact = input.takeInteract();
    const events = world.step(STEP, dir.x, dir.y, interact);
    playSound(events);
    if (events & EVENT_OVER) endGame();
    else if (events & EVENT_HARVEST) announce(`Harvested. Basket holds ${world.state.harvest.reduce((a, b) => a + b, 0)} crops.`);
    else if (events & EVENT_DAY) announce(dayAnnouncement());
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    handleClick(input.takeClick());
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    const mouse = input.mouse();
    const hover = screen === SCREEN_PLAY ? plotAt(mouse.x, mouse.y) : -1;
    renderer.draw(world.state, screen, best, muted, hover);
    if ((screen === SCREEN_PLAY || screen === SCREEN_PAUSED) && world.state.market) {
      drawMarket(canvas.getContext('2d'), world.state.market, world.state);
    }
  }

  // Leaving the tab pauses a running game rather than letting a day run out unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Goldenroot Garden. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
