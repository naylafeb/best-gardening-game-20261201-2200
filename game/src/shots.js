// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules forward from
// a fresh garden for a fixed number of days, steered by a simple autopilot (plant a few beds a
// day with the season's favourite crop, keep the soil wet, harvest what is ready, sell the
// basket), so the frame is what a real game looks like and the same seed always gives the
// same frame. Beds end up at several stages of growth at once because planting is staggered.
import { CROPS, DAY_SECONDS, GARDEN, STEP } from './config.js';
import { seasonOf } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_DAYS = 9;
const PLAY_DAYS = 14;
const PLOT_COUNT = 24;

/** One day of the autopilot: plant a few beds, keep the soil wet, harvest, sell. With six
 *  crops the garden is denser, so the autopilot plants up to eight beds a day. When
 *  `keepHarvest` is false the day's ripe crops stay standing and the basket stays full,
 *  so the frame shows ready beds and a harvest to sell. */
function autopilotDay(world, keepHarvest = true) {
  const s = world.state;
  const season = seasonOf(s.dayIndex);
  const inSeason = CROPS.map((c, i) => i).filter((i) => CROPS[i].season === season);
  let planted = 0;
  for (let i = 0; i < PLOT_COUNT && planted < 8; i += 1) {
    const plot = s.plots[i];
    if (plot.crop !== -1 || plot.weed) continue;
    const choice = inSeason.length > 0 ? inSeason[(s.dayIndex + planted) % inSeason.length] : 0;
    if (s.seeds[choice] <= 0) {
      if (s.coins < CROPS[choice].seed) continue;
      world.buySeed(choice);
    }
    s.selected = choice;
    world.actOnPlot(i);
    planted += 1;
  }
  const steps = Math.floor(DAY_SECONDS / STEP);
  for (let k = 0; k < steps; k += 1) {
    if (k % 300 === 0) {
      for (let i = 0; i < PLOT_COUNT; i += 1) {
        const plot = s.plots[i];
        if (plot.crop < 0) continue;
        if (plot.progress >= 1) {
          if (keepHarvest) world.actOnPlot(i);
        } else if (plot.water < 0.5) {
          world.actOnPlot(i);
        }
      }
    }
    world.step(STEP, 0, 0, false);
    if (s.over) break;
  }
  if (keepHarvest) {
    for (let i = 0; i < PLOT_COUNT; i += 1) {
      if (s.plots[i].crop >= 0 && s.plots[i].progress >= 1) world.actOnPlot(i);
    }
    const value = s.harvest.reduce((sum, n, i) => sum + n * CROPS[i].sell, 0);
    if (value >= 40) world.sellHarvest();
  }
}

/** Stand the gardener by a growing bed with the can tipped, so the frame shows the can in hand. */
function poseGardener(world) {
  const s = world.state;
  for (let i = 0; i < PLOT_COUNT; i += 1) {
    const plot = s.plots[i];
    if (plot.crop >= 0 && plot.progress > 0.2 && plot.progress < 1) {
      const r = world.plotRect(i);
      s.player.x = r.x + r.width / 2;
      s.player.y = Math.min(r.y + r.height + 26, GARDEN.y + GARDEN.height - 24);
      s.player.face = 1;
      s.player.wateringUntil = s.time + 5;
      return;
    }
  }
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and return the
 * screen to draw over it and the best haul to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let d = 0; d < START_DAYS; d += 1) {
      autopilotDay(world);
      if (world.state.over) break;
    }
    poseGardener(world);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    for (let d = 0; d < PLAY_DAYS; d += 1) {
      // The last day keeps its ripe crops standing and its basket full for the frame.
      autopilotDay(world, d < PLAY_DAYS - 1);
      if (world.state.over) break;
    }
    poseGardener(world);
    return { screen: SCREEN_PLAY, best: world.state.earned };
  }
  for (let d = 0; d < 28; d += 1) {
    autopilotDay(world);
    if (world.state.over) break;
  }
  return { screen: SCREEN_OVER, best: world.state.earned };
}
