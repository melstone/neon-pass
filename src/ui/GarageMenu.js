import {
  CAR_CATALOG,
  MUSIC_CATALOG,
  TRACK_CATALOG,
  getState,
  setGarageTab,
  setMusic,
  setSelectedCar,
  setTrack,
  setView,
  subscribe,
} from '../state.js';
import { CarPreview } from './CarPreview.js';

const TABS = [
  { id: 'round', label: 'Round' },
  { id: 'atmosphere', label: 'Atmosphere' },
  { id: 'car', label: 'Car' },
  { id: 'track', label: 'Track' },
  { id: 'view', label: 'View' },
];

export class GarageMenu {
  /**
   * @param {HTMLElement} root
   * @param {import('../game/RacingGame.js').RacingGame} [game]
   */
  constructor(root, game) {
    this.root = root;
    this.game = game;
    this.previews = [];
    this._raf = 0;
    this._last = performance.now();

    this.el = document.createElement('div');
    this.el.className = 'garage';
    this.el.innerHTML = this._template();
    root.appendChild(this.el);

    this.nav = this.el.querySelector('.nav-tabs');
    this.panels = this.el.querySelectorAll('.tab-panel');
    this.carousel = this.el.querySelector('.carousel-wrap');

    this._bind();
    this._renderCars();
    this._renderOptions();
    this._sync(getState());
    this.unsubscribe = subscribe((s) => this._sync(s));
    this._loop();
  }

  _template() {
    const tabs = TABS.map(
      (t) => `<button type="button" class="nav-tab" data-tab="${t.id}">${t.label}</button>`
    ).join('');

    return `
      <div class="garage-top">
        <div class="brand panel">NEON PASS</div>
        <nav class="nav-tabs panel">${tabs}</nav>
        <button type="button" class="start-btn" data-action="race">Start Race</button>
      </div>
      <div class="garage-stage" aria-hidden="true"></div>
      <div class="garage-body">
        <div class="tab-panel" data-panel="round">
          <div class="tab-placeholder panel">Choose race format and lap count. Coming soon.</div>
        </div>
        <div class="tab-panel" data-panel="atmosphere">
          <div class="option-hint panel">Music &amp; vibe in garage and during the race. Radio needs internet (SomaFM).</div>
          <div class="option-grid" data-options="music"></div>
        </div>
        <div class="tab-panel" data-panel="car">
          <div class="carousel-wrap"></div>
        </div>
        <div class="tab-panel" data-panel="track">
          <div class="option-hint panel">Race world: lighting, sky, roadside (pines vs palms).</div>
          <div class="option-grid" data-options="track"></div>
        </div>
        <div class="tab-panel" data-panel="view">
          <div class="tab-placeholder panel">Adjust camera distance and chase stiffness. Coming soon — use 3D / Top in race.</div>
        </div>
      </div>
    `;
  }

  _bind() {
    this.el.querySelectorAll('.nav-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        void this.game?.unlockAudio?.();
        setGarageTab(btn.dataset.tab);
      });
    });
    this.el.querySelector('[data-action="race"]').addEventListener('click', () => {
      void this.game?.unlockAudio?.();
      setView('RACE_GAMEPLAY');
    });
  }

  _renderCars() {
    this.carousel = this.el.querySelector('.carousel-wrap');
    this.carousel.innerHTML = '';
    this.previews.forEach((p) => p.dispose());
    this.previews = [];

    CAR_CATALOG.forEach((car) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'car-card';
      card.dataset.carId = car.id;
      card.innerHTML = `
        <div class="car-preview"><canvas></canvas></div>
        <div class="car-label">${car.label}</div>
      `;
      card.addEventListener('click', () => {
        void this.game?.unlockAudio?.();
        setSelectedCar(car.id);
      });
      this.carousel.appendChild(card);

      const canvas = card.querySelector('canvas');
      const preview = new CarPreview(canvas, car.variant);
      this.previews.push(preview);
    });
  }

  _renderOptions() {
    const trackGrid = this.el.querySelector('[data-options="track"]');
    trackGrid.innerHTML = '';
    TRACK_CATALOG.forEach((t) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'option-card';
      btn.dataset.trackId = t.id;
      btn.innerHTML = `<div class="option-title">${t.label}</div><div class="option-blurb">${t.blurb}</div>`;
      btn.addEventListener('click', () => {
        void this.game?.unlockAudio?.();
        setTrack(t.id);
      });
      trackGrid.appendChild(btn);
    });

    const musicGrid = this.el.querySelector('[data-options="music"]');
    musicGrid.innerHTML = '';
    MUSIC_CATALOG.forEach((m) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'option-card';
      btn.dataset.musicId = m.id;
      btn.innerHTML = `<div class="option-title">${m.label}</div><div class="option-blurb">${m.blurb}</div>`;
      btn.addEventListener('click', async () => {
        setMusic(m.id);
        await this.game?.unlockAudio?.();
      });
      musicGrid.appendChild(btn);
    });
  }

  _sync(state) {
    const isGarage = state.view === 'GARAGE_MENU';
    this.el.classList.toggle('hidden', !isGarage);

    this.el.querySelectorAll('.nav-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === state.garageTab);
    });
    this.el.querySelectorAll('.tab-panel').forEach((panel) => {
      panel.classList.toggle('active', panel.dataset.panel === state.garageTab);
    });
    this.el.querySelectorAll('.car-card').forEach((card) => {
      card.classList.toggle('active', card.dataset.carId === state.selectedCarId);
    });
    this.el.querySelectorAll('[data-track-id]').forEach((card) => {
      card.classList.toggle('active', card.dataset.trackId === state.trackId);
    });
    this.el.querySelectorAll('[data-music-id]').forEach((card) => {
      card.classList.toggle('active', card.dataset.musicId === state.musicId);
    });
  }

  _loop() {
    const tick = (now) => {
      this._raf = requestAnimationFrame(tick);
      const dt = Math.min((now - this._last) / 1000, 0.05);
      this._last = now;
      if (!this.el.classList.contains('hidden') && getState().garageTab === 'car') {
        this.previews.forEach((p) => p.update(dt));
      }
    };
    this._raf = requestAnimationFrame(tick);
  }

  dispose() {
    cancelAnimationFrame(this._raf);
    this.unsubscribe?.();
    this.previews.forEach((p) => p.dispose());
  }
}
