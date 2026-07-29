/** @typedef {'GARAGE_MENU' | 'RACE_GAMEPLAY'} AppView */
/** @typedef {'atmosphere' | 'car' | 'track'} GarageTab */

/** @type {{ view: AppView, garageTab: GarageTab, selectedCarId: string, trackId: string, musicId: string, listeners: Set<Function> }} */
const state = {
  view: 'GARAGE_MENU',
  garageTab: 'car',
  selectedCarId: 'military-green',
  trackId: localStorage.getItem('neon-pass-track') || 'dusk',
  musicId: localStorage.getItem('neon-pass-music') || 'u80s',
  listeners: new Set(),
};

export const CAR_CATALOG = [
  {
    id: 'military-green',
    label: 'СЕРЫЙ',
    variant: 'military',
  },
  {
    id: 'silver-coupe',
    label: 'КУПЕ',
    variant: 'silver',
  },
  {
    id: 'red-racing',
    label: 'КРАСНЫЙ',
    variant: 'red',
  },
  {
    id: 'blue-drift',
    label: 'ГРУЗОВИК',
    variant: 'blue',
  },
  {
    id: 'grocery',
    label: 'БАКАЛЕЯ',
    variant: 'grocery',
  },
];

/** Visual race environments (Track tab). */
export const TRACK_CATALOG = [
  {
    id: 'dusk',
    label: 'НЕОН ПАСС',
    blurb: 'Горные сумерки, сосны, тёплый туман',
  },
  {
    id: 'miami',
    label: 'МАЙАМИ',
    blurb: 'Солнечный берег, пальмы, пастельная дымка',
  },
];

/**
 * Music / vibe (Atmosphere tab).
 * Radio uses SomaFM listener-supported streams (needs network).
 */
export const MUSIC_CATALOG = [
  {
    id: 'off',
    label: 'БЕЗ МУЗЫКИ',
    blurb: 'Только звук мотора в гонке',
    mode: 'off',
  },
  {
    id: 'synth',
    label: 'СИНТВЕЙВ',
    blurb: 'Встроенный ретро-бит без интернета',
    mode: 'synth',
  },
  {
    id: 'vapor',
    label: 'VAPOR РАДИО',
    blurb: 'SomaFM Vaporwaves (нужен интернет)',
    mode: 'radio',
    streamUrls: [
      'https://ice6.somafm.com/vaporwaves-128-mp3',
      'https://ice2.somafm.com/vaporwaves-128-mp3',
      'https://ice5.somafm.com/vaporwaves-128-mp3',
      'https://ice4.somafm.com/vaporwaves-128-mp3',
      'https://ice1.somafm.com/vaporwaves-128-mp3',
    ],
  },
  {
    id: 'u80s',
    label: 'РАДИО 80-х',
    blurb: 'SomaFM Underground 80s (нужен интернет)',
    mode: 'radio',
    streamUrls: [
      'https://ice6.somafm.com/u80s-128-mp3',
      'https://ice2.somafm.com/u80s-128-mp3',
      'https://ice5.somafm.com/u80s-128-mp3',
      'https://ice4.somafm.com/u80s-128-mp3',
      'https://ice1.somafm.com/u80s-128-mp3',
    ],
  },
];

export function getState() {
  return state;
}

export function subscribe(fn) {
  state.listeners.add(fn);
  return () => state.listeners.delete(fn);
}

function notify() {
  state.listeners.forEach((fn) => fn(state));
}

export function setView(view) {
  if (state.view === view) return;
  state.view = view;
  notify();
}

export function setGarageTab(tab) {
  if (tab !== 'atmosphere' && tab !== 'car' && tab !== 'track') return;
  if (state.garageTab === tab) return;
  state.garageTab = tab;
  notify();
}

export function setSelectedCar(id) {
  if (state.selectedCarId === id) return;
  state.selectedCarId = id;
  notify();
}

export function setTrack(id) {
  if (!TRACK_CATALOG.some((t) => t.id === id)) return;
  if (state.trackId === id) return;
  state.trackId = id;
  localStorage.setItem('neon-pass-track', id);
  notify();
}

export function setMusic(id) {
  if (!MUSIC_CATALOG.some((m) => m.id === id)) return;
  if (state.musicId === id) return;
  state.musicId = id;
  localStorage.setItem('neon-pass-music', id);
  notify();
}

export function getSelectedCar() {
  return CAR_CATALOG.find((c) => c.id === state.selectedCarId) ?? CAR_CATALOG[0];
}

export function getSelectedTrack() {
  return TRACK_CATALOG.find((t) => t.id === state.trackId) ?? TRACK_CATALOG[0];
}

export function getSelectedMusic() {
  return MUSIC_CATALOG.find((m) => m.id === state.musicId) ?? MUSIC_CATALOG[1];
}
