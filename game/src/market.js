// Goldenroot Garden: the market. Every dawn the town re-prices each crop, so the
// same harvest can be worth a little or a lot; once a season the town holds a
// Market Day (sell prices jump) and one seed goes on special offer. The panel
// opens with B or the Market button in the top bar and never opens on its own,
// so the staged screenshots stay exactly as they were.
import { CROPS, DAYS_PER_SEASON } from './config.js';

/** How far a day's prices may wander from the crop's base price. */
const LOW = 0.7;
const HIGH = 1.5;
const HISTORY_DAYS = 7;
const MARKET_DAY_BONUS = 1.5; // sell multiplier on a Market Day
const DEAL_DISCOUNT = 0.5; // the deal crop's seed price is halved

/** Forecast: tomorrow's guess may drift this far from today's multiplier. */
const FORECAST_DRIFT = 0.3;
const FORECAST_CONFIDENT = 0.1; // within this of today, the forecast is confident

/** The Market button in the top bar (drawn and hit-tested here, in one place). */
const BUTTON = { x: 1060, y: 10, width: 180, height: 44 };
const PANEL = { x: 140, y: 80, width: 1000, height: 560 };
const ROW_TOP = 180;
const ROW_HEIGHT = 64;

function roundPrice(value) {
  return Math.max(1, Math.round(value));
}

/** Roll one crop's multiplier from the seeded random. */
function rollMultiplier(random) {
  return LOW + random() * (HIGH - LOW);
}

/** Guess tomorrow's multiplier for each crop from today's, with a confidence note. */
export function rollForecast(market) {
  market.forecast = CROPS.map((crop, i) => {
    const today = market.prices[i] ? market.prices[i].mult : 1;
    const drift = (market.random() * 2 - 1) * FORECAST_DRIFT;
    const mult = Math.min(HIGH, Math.max(LOW, today + drift));
    const confident = Math.abs(mult - today) <= FORECAST_CONFIDENT;
    const dir = mult > today + 0.02 ? 'up' : mult < today - 0.02 ? 'down' : 'flat';
    return { mult, dir, confident };
  });
}

/** Write today's market-news line from the forecast's biggest mover. */
export function rollMarketNews(market) {
  let best = -1;
  let bestMove = 0;
  for (let i = 0; i < CROPS.length; i += 1) {
    const move = (market.forecast[i] ? market.forecast[i].mult : 1) - (market.prices[i] ? market.prices[i].mult : 1);
    if (Math.abs(move) > Math.abs(bestMove)) {
      bestMove = move;
      best = i;
    }
  }
  if (best < 0) {
    market.news = 'The market is quiet today — no crop is moving.';
    return;
  }
  const crop = CROPS[best];
  const mult = market.forecast[best].mult.toFixed(2);
  market.news = bestMove > 0
    ? `${crop.name} looks dear tomorrow — forecast ×${mult}.`
    : `${crop.name} looks soft tomorrow — forecast ×${mult}.`;
}

export function createMarket(random) {
  const market = {
    random,
    open: false,
    day: 0,
    marketDay: false,
    deal: -1, // index into CROPS, or -1 when nothing is on offer
    prices: [], // per crop { buy, sell, mult }
    history: CROPS.map(() => []), // per crop, the last sell multipliers
    forecast: [], // per crop { mult, dir, confident } for tomorrow
    news: '', // today's market-news line, rolled each dawn
  };
  rollMarketDay(market, 0);
  return market;
}

/** Re-price every crop for a new day and remember the sell multipliers. */
export function rollMarketDay(market, dayIndex) {
  market.day = dayIndex;
  market.marketDay = dayIndex % DAYS_PER_SEASON === 3;
  market.deal = Math.floor(market.random() * CROPS.length);
  market.prices = CROPS.map((crop, i) => {
    const mult = rollMultiplier(market.random);
    const sell = roundPrice(crop.sell * mult * (market.marketDay ? MARKET_DAY_BONUS : 1));
    let buy = roundPrice(crop.seed * mult);
    if (i === market.deal) buy = Math.max(1, Math.round(buy * DEAL_DISCOUNT));
    market.history[i].push(mult);
    if (market.history[i].length > HISTORY_DAYS) market.history[i].shift();
    return { buy, sell, mult };
  });
  rollForecast(market);
  rollMarketNews(market);
}

/** Today's buy price for a seed, or -1 for a bad index. */
export function seedPrice(market, index) {
  const p = market.prices[index];
  return p ? p.buy : -1;
}

/** Today's sell price for a harvested crop, or -1 for a bad index. */
export function cropPrice(market, index) {
  const p = market.prices[index];
  return p ? p.sell : -1;
}

/** Buy one seed at today's market price. Returns true when the sale went through. */
export function buySeedAt(market, state, index) {
  const price = seedPrice(market, index);
  if (price < 0 || state.coins < price) return false;
  state.coins -= price;
  state.seeds[index] += 1;
  return true;
}

/** Sell one crop's whole basket at today's market price. Returns coins earned. */
export function sellCropAt(market, state, index) {
  if (index < 0 || index >= CROPS.length || state.harvest[index] <= 0) return 0;
  const earned = state.harvest[index] * cropPrice(market, index);
  state.harvest[index] = 0;
  state.coins += earned;
  state.earned += earned;
  state.daySummary.earned += earned;
  return earned;
}

/** Sell everything in the basket at today's market prices. Returns coins earned. */
export function sellAllAt(market, state) {
  let earned = 0;
  for (let i = 0; i < CROPS.length; i += 1) earned += state.harvest[i] * cropPrice(market, i);
  if (earned <= 0) return 0;
  state.coins += earned;
  state.earned += earned;
  state.daySummary.earned += earned;
  state.harvest = CROPS.map(() => 0);
  return earned;
}

function inside(point, rect) {
  return point.x >= rect.x && point.x <= rect.x + rect.width
    && point.y >= rect.y && point.y <= rect.y + rect.height;
}

function rowRect(i) {
  return { x: PANEL.x + 24, y: ROW_TOP + i * ROW_HEIGHT, width: PANEL.width - 48, height: ROW_HEIGHT - 10 };
}

function buyRect(i) {
  const r = rowRect(i);
  return { x: 880, y: r.y + 8, width: 90, height: 38 };
}

function sellRect(i) {
  const r = rowRect(i);
  return { x: 980, y: r.y + 8, width: 90, height: 38 };
}

function closeRect() {
  return { x: PANEL.x + PANEL.width - 52, y: PANEL.y + 14, width: 36, height: 36 };
}

function sellAllRect() {
  return { x: PANEL.x + 24, y: PANEL.y + PANEL.height - 56, width: 200, height: 40 };
}

/**
 * Handle a click for the market. Returns 'buy', 'sell', 'denied' or 'toggle'
 * when the market consumed the click, or null when the click was not the market's.
 */
export function marketClick(market, state, point) {
  if (inside(point, BUTTON)) {
    market.open = !market.open;
    return 'toggle';
  }
  if (!market.open) return null;
  if (inside(point, closeRect())) {
    market.open = false;
    return 'toggle';
  }
  for (let i = 0; i < CROPS.length; i += 1) {
    if (inside(point, buyRect(i))) return buySeedAt(market, state, i) ? 'buy' : 'denied';
    if (inside(point, sellRect(i))) return sellCropAt(market, state, i) > 0 ? 'sell' : 'denied';
  }
  if (inside(point, sellAllRect())) return sellAllAt(market, state) > 0 ? 'sell' : 'denied';
  // Clicks inside the panel are swallowed; a click outside closes it.
  if (!inside(point, PANEL)) market.open = false;
  return 'toggle';
}

/** B toggles the market panel; the market never opens on its own. */
export function attachMarketKeys(getMarket) {
  window.addEventListener('keydown', (event) => {
    if (event.key !== 'b' && event.key !== 'B') return;
    const market = getMarket();
    if (market) market.open = !market.open;
  });
}

function drawButton(ctx, text, rect, enabled) {
  ctx.fillStyle = enabled ? '#a06a35' : '#b9a488';
  ctx.strokeStyle = '#5d3a17';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.width, rect.height, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fff8e6';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, rect.x + rect.width / 2, rect.y + rect.height / 2 + 1);
}

function drawRow(ctx, market, state, i) {
  const crop = CROPS[i];
  const r = rowRect(i);
  const price = market.prices[i];
  ctx.fillStyle = i % 2 === 0 ? '#f7ecd2' : '#fff6dd';
  ctx.beginPath();
  ctx.roundRect(r.x, r.y, r.width, r.height, 8);
  ctx.fill();
  ctx.fillStyle = crop.fruit;
  ctx.beginPath();
  ctx.arc(r.x + 24, r.y + r.height / 2, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = crop.top;
  ctx.beginPath();
  ctx.arc(r.x + 24, r.y + r.height / 2 - 10, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3d2c12';
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(crop.name, r.x + 48, r.y + r.height / 2);
  if (i === market.deal) {
    ctx.fillStyle = '#b3261e';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('DEAL', r.x + 48, r.y + r.height / 2 + 18);
  }
  ctx.fillStyle = '#3d2c12';
  ctx.font = '16px sans-serif';
  ctx.fillText(`Buy ${price.buy}`, 560, r.y + r.height / 2);
  ctx.fillText(`Sell ${price.sell}`, 660, r.y + r.height / 2);
  // Last-week sell multipliers as a sparkline; higher bars mean a better day to sell.
  const hist = market.history[i];
  for (let k = 0; k < hist.length; k += 1) {
    const h = Math.max(4, Math.round(((hist[k] - LOW) / (HIGH - LOW)) * 30));
    ctx.fillStyle = hist[k] >= 1 ? '#2f8f3a' : '#b98a1d';
    ctx.fillRect(770 + k * 13, r.y + r.height - 8 - h, 9, h);
  }
  drawButton(ctx, `Buy ${price.buy}`, buyRect(i), state.coins >= price.buy);
  drawButton(ctx, `Sell ${price.sell}`, sellRect(i), state.harvest[i] > 0);
}

/** One-line market news and tomorrow's forecast, along the panel's foot. */
function drawForecastStrip(ctx, market) {
  const arrows = market.forecast.map((f, i) => {
    const arrow = f.dir === 'up' ? '↑' : f.dir === 'down' ? '↓' : '→';
    return `${CROPS[i].name} ${arrow}×${f.mult.toFixed(2)}${f.confident ? '' : '?'}`;
  }).join('   ');
  ctx.save();
  ctx.fillStyle = '#7a5a30';
  ctx.font = '13px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(market.news, PANEL.x + 24, PANEL.y + PANEL.height - 14);
  ctx.textAlign = 'right';
  ctx.fillText(arrows, PANEL.x + PANEL.width - 24, PANEL.y + PANEL.height - 14);
  ctx.restore();
}

function drawPanel(ctx, market, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(20, 12, 4, 0.45)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = '#fff6dd';
  ctx.strokeStyle = '#5d3a17';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(PANEL.x, PANEL.y, PANEL.width, PANEL.height, 12);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#5d3a17';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  const title = market.marketDay ? 'Market Day — sell prices ×1.5!' : `Market — Day ${market.day + 1}`;
  ctx.fillText(title, PANEL.x + 24, PANEL.y + 44);
  ctx.font = '16px sans-serif';
  ctx.fillStyle = '#7a5a30';
  ctx.fillText(`Coins: ${state.coins}   •   M or click outside to close`, PANEL.x + 24, PANEL.y + 74);
  ctx.font = 'bold 15px sans-serif';
  ctx.fillStyle = '#5d3a17';
  ctx.fillText('Crop', PANEL.x + 24, PANEL.y + 112);
  ctx.fillText('Buy', 560, PANEL.y + 112);
  ctx.fillText('Sell', 660, PANEL.y + 112);
  ctx.fillText('Last 7 days', 770, PANEL.y + 112);
  for (let i = 0; i < CROPS.length; i += 1) drawRow(ctx, market, state, i);
  drawButton(ctx, 'Sell all harvest', sellAllRect(), state.harvest.some((n) => n > 0));
  ctx.fillStyle = '#5d3a17';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('×', PANEL.x + PANEL.width - 34, PANEL.y + 32);
  drawForecastStrip(ctx, market);
  ctx.restore();
}

/** Draw the Market button every frame and the panel while it is open. */
export function drawMarket(ctx, market, state) {
  ctx.save();
  ctx.fillStyle = market.open ? '#8a5a2b' : '#a06a35';
  ctx.strokeStyle = '#5d3a17';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(BUTTON.x, BUTTON.y, BUTTON.width, BUTTON.height, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fff8e6';
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const label = market.marketDay ? 'Market Day! (M)' : 'Market (M)';
  ctx.fillText(label, BUTTON.x + BUTTON.width / 2, BUTTON.y + BUTTON.height / 2 + 1);
  ctx.restore();
  if (market.open) drawPanel(ctx, market, state);
}
