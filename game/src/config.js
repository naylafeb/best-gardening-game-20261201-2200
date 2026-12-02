// Goldenroot Garden: every number that shapes the garden, in one place.
export const VIEW = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const DAY_SECONDS = 40;
export const DAYS_PER_SEASON = 7;
export const SEASONS = [
  { name: 'Spring', color: '#7ec850', dark: '#4c8a2e' },
  { name: 'Summer', color: '#f2c14e', dark: '#b98a1d' },
  { name: 'Autumn', color: '#d97b29', dark: '#9a5518' },
  { name: 'Winter', color: '#a8c8e0', dark: '#6b93b8' },
];
export const TOTAL_DAYS = DAYS_PER_SEASON * SEASONS.length;

// Garden bed grid: 6 columns x 4 rows of plots.
export const GARDEN = { x: 24, y: 132, width: 852, height: 576, cols: 6, rows: 4 };
export const SIDEBAR = { x: 900, y: 68, width: 356, height: 624 };
export const TOPBAR = { height: 64 };

// Crops: days to mature (watered), seed price, sell price, favourite season index.
export const CROPS = [
  { id: 'carrot', name: 'Carrot', seed: 2, sell: 6, days: 2, season: 0, top: '#3f9e4d', fruit: '#e8821e' },
  { id: 'tomato', name: 'Tomato', seed: 4, sell: 12, days: 3, season: 1, top: '#2f8f3a', fruit: '#d9392b' },
  { id: 'pumpkin', name: 'Pumpkin', seed: 7, sell: 20, days: 4, season: 2, top: '#2e7d32', fruit: '#ef7d1a' },
  { id: 'sunflower', name: 'Sunflower', seed: 3, sell: 9, days: 2, season: 1, top: '#2f8f3a', fruit: '#f7c948' },
];
export const STAGES = 5; // 0 seed, 1 sprout, 2 young, 3 growing, 4 ready to harvest
export const WATER_DRAIN_SECONDS = 25; // a full watering lasts this long
export const WEED_CHANCE_PER_DAY = 0.22; // per empty plot, at dawn
export const START_COINS = 20;
export const START_SEEDS = [4, 2, 2, 1]; // carrot, tomato, pumpkin, sunflower
export const BEST_KEY = 'goldenroot-best-coins';
export const PLAYER = { radius: 20, speed: 260 };
