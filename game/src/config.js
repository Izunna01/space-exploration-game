// config.js — the fixed numbers of the Veyla Reach and the bodies in it.
// Every body is hand-placed: the Reach is the same every run, so a route is
// a decision you can plan, and a screenshot stages the same sky twice.
export const WORLD_W = 6000;
export const WORLD_H = 6000;
export const MISSION_SECONDS = 480; // 8:00 survey window
export const FUEL_MAX = 100;
export const HULL_MAX = 100;
export const ORE_CAP = 40;
export const SCAN_RANGE = 260; // beyond a body's scan radius
export const SCAN_SECONDS = 2.0; // hold scan to survey a body
export const MINE_RANGE = 170;
export const DOCK_RANGE = 300;
export const THRUST_ACCEL = 230;
export const TURN_RATE = 3.4;
export const BRAKE_ACCEL = 320;
export const DRAG = 0.22;
export const MAX_SPEED = 430;
export const ORE_PRICE = 8;
export const RESCUE_COST = 10;
export const START_CREDITS = 150;
export const START_FUEL = 80;

// A body's scanRadius is the point you scan from; drawRadius is how big the
// rock cloud of a field looks. Fields survey from a beacon at their centre.
export const BODIES = [
  { id: 'cinder', name: 'Cinder', kind: 'rocky', x: 2350, y: 2400, radius: 46, color: '#b5563a', color2: '#7a3b28', value: 120, trait: 'Ferric dunes', discovery: 'Cinder: ferric dunes, old riverbeds — a world that once ran wet.' },
  { id: 'tethys', name: 'Tethys', kind: 'ocean', x: 3900, y: 2100, radius: 58, color: '#2e7f9e', color2: '#17495e', value: 180, trait: 'Shallow seas', discovery: 'Tethys: shallow seas, algal blooms — the Reach\'s best water.' },
  { id: 'pale', name: 'Pale', kind: 'moon', x: 4080, y: 2350, radius: 22, color: '#c9cdd6', color2: '#8a8f9a', value: 160, trait: 'Ocean vents', discovery: 'Pale: subsurface ocean vents, warm enough to swim in.' },
  { id: 'karg', name: 'Karg', kind: 'desert', x: 1600, y: 3600, radius: 52, color: '#c99a4a', color2: '#8a6528', value: 200, trait: 'Buried relay', discovery: 'Karg: a buried relay, still warm. Its logs mention a signal from the far dark.', reveal: 'anomaly' },
  { id: 'halcyon', name: 'Halcyon', kind: 'ice', x: 2380, y: 1080, radius: 34, color: '#a8d8e8', color2: '#5f93a8', value: 220, trait: 'Water ice', discovery: 'Halcyon: water ice, thick and pure — worth a fortune back home.' },
  { id: 'brumal', name: 'Brumal', kind: 'gas', x: 2100, y: 900, radius: 110, color: '#c98a4a', color2: '#8a5a28', value: 150, trait: 'Scoopable hydrogen', discovery: 'Brumal: scoopable hydrogen. Hold E in its shadow to refuel for free.' },
  { id: 'aurelia', name: 'Aurelia', kind: 'ringed', x: 4200, y: 3900, radius: 70, color: '#9e7fd1', color2: '#5e3f8a', value: 260, trait: 'Crystalline rings', discovery: 'Aurelia: crystalline rings, singing in the solar wind.' },
  { id: 'shatter', name: 'The Shatter', kind: 'field', x: 900, y: 4300, radius: 420, scanRadius: 40, color: '#8a7a66', color2: '#5e5346', value: 100, trait: 'Mineable ore', discovery: 'The Shatter: a broken world, rich in ore. Hold E on a rock to mine it.' },
  { id: 'giants', name: 'Grave of Giants', kind: 'field', x: 4900, y: 4700, radius: 380, scanRadius: 40, color: '#7a6a8a', color2: '#4e435e', value: 140, trait: 'Rich ore', discovery: 'Grave of Giants: the richest ore in the Reach, and the sharpest rocks.' },
  { id: 'meridian', name: 'SS Meridian', kind: 'derelict', x: 1500, y: 1200, radius: 40, color: '#9aa4b0', color2: '#5e6874', value: 300, trait: 'Derelict freighter', discovery: 'SS Meridian: a derelict freighter, cache intact — and a star chart to the far dark.', reveal: 'anomaly' },
  { id: 'anomaly', name: 'The Anomaly', kind: 'anomaly', x: 5500, y: 5400, radius: 46, color: '#3ae0c8', color2: '#1a7a6e', value: 400, trait: 'Broadcasting', discovery: 'The Anomaly: something is broadcasting, and it knows your name. It points to Ember.', reveal: 'veil', hidden: true },
  { id: 'veil', name: 'Veil', kind: 'veil', x: 5450, y: 1250, radius: 40, color: '#2a2a3e', color2: '#12121e', value: 350, trait: 'A world that drinks light', discovery: 'Veil: a world that drinks light. The Reach\'s last secret, surveyed.', hidden: true },
];

export const STATIONS = [
  { id: 'harbor', name: 'Harbor Station', x: 3000, y: 1700, radius: 60, refuel: 0.5, repair: 2, note: 'Home base — cheapest fuel in the Reach.' },
  { id: 'farlight', name: 'Farlight Depot', x: 4700, y: 2000, radius: 60, refuel: 0.7, repair: 3, note: 'Remote premium — fuel costs more out here.' },
];

export const STARS = [
  { id: 'prime', name: 'Veyla Prime', x: 3000, y: 3000, radius: 220, color: '#ffd98a', color2: '#ff9a3a' },
  { id: 'ember', name: 'Ember', x: 5200, y: 900, radius: 90, color: '#ff7a5a', color2: '#a83a2a' },
];
