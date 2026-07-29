import { getState, setView, subscribe } from '../state.js';

const ICON_ON = `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M3 10v4h4l5 5V5L7 10H3zm13.5 2a3.5 3.5 0 0 0-1.8-3.05v6.1A3.5 3.5 0 0 0 16.5 12zM14 4.23v2.06a5.5 5.5 0 0 1 0 11.42v2.06A7.5 7.5 0 0 0 14 4.23z"/></svg>`;
const ICON_OFF = `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M16.5 12a3.5 3.5 0 0 0-1.8-3.05v2.24l1.78 1.78c.01-.12.02-.24.02-.37zM19 12c0 .94-.2 1.82-.54 2.64l1.51 1.51A8.8 8.8 0 0 0 21 12c0-3.53-2.04-6.55-5-7.96v2.06A5.5 5.5 0 0 1 19 12zM4.27 3 3 4.27 7.73 9H3v4h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06a8.9 8.9 0 0 0 3.69-1.81L19.73 21 21 19.73 4.27 3zM12 4 9.91 6.09 12 8.18V4z"/></svg>`;

export class RaceHUD {
  /**
   * @param {HTMLElement} root
   * @param {import('../game/RacingGame.js').RacingGame} game
   */
  constructor(root, game) {
    this.root = root;
    this.game = game;

    this.el = document.createElement('div');
    this.el.className = 'race-ui hidden';
    this.el.innerHTML = `
      <div class="hud-top">
        <button type="button" class="hud-back" data-action="garage">← Гараж</button>
        <div class="cam-switch panel" role="group" aria-label="Камера">
          <button type="button" class="cam-btn" data-cam="chase">3D</button>
          <button type="button" class="cam-btn" data-cam="overhead">Сверху</button>
        </div>
        <button type="button" class="hud-sound" data-action="mute" aria-label="Звук" title="Звук">
          ${ICON_ON}
        </button>
      </div>

      <div class="power-hud panel">
        <div class="power-row nitro-row">
          <span class="power-label">НИТРО</span>
          <div class="nitro-track"><div class="nitro-fill"></div></div>
          <span class="power-hint">Shift</span>
        </div>
        <div class="power-row rocket-row">
          <span class="power-label">РАКЕТЫ</span>
          <div class="rocket-pips" aria-live="polite"></div>
          <span class="rocket-count">0/6</span>
          <span class="power-hint">Q влево · E вправо</span>
        </div>
      </div>

      <div class="speedo">
        <svg class="speedo-svg" viewBox="0 0 120 120" aria-hidden="true">
          <path class="speedo-track" d="M16 96 A52 52 0 1 1 104 96" fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="8" stroke-linecap="round"/>
          <path class="speedo-arc" d="M16 96 A52 52 0 1 1 104 96" fill="none" stroke="#ff8a3d" stroke-width="8" stroke-linecap="round" stroke-dasharray="220" stroke-dashoffset="220"/>
        </svg>
        <div class="speedo-readout">
          <div class="gear">1</div>
          <div class="speed-value">0</div>
          <div class="speed-unit">миль/ч</div>
        </div>
      </div>
      <div class="touch-controls">
        <div class="ctrl-group">
          <button type="button" class="ctrl-btn steer" data-steer="-1" aria-label="Влево">&lt;</button>
          <button type="button" class="ctrl-btn steer" data-steer="1" aria-label="Вправо">&gt;</button>
        </div>
        <div class="ctrl-group ctrl-weapons">
          <button type="button" class="ctrl-btn action fire" data-fire="left">Q ←</button>
          <button type="button" class="ctrl-btn action fire" data-fire="right">E →</button>
          <button type="button" class="ctrl-btn action nitro" data-nitro="1">Нитро</button>
        </div>
        <div class="ctrl-group">
          <button type="button" class="ctrl-btn action brake" data-brake="1">Тормоз</button>
          <button type="button" class="ctrl-btn action gas" data-gas="1">Газ</button>
        </div>
      </div>
    `;
    root.appendChild(this.el);

    this.arc = this.el.querySelector('.speedo-arc');
    this.speedValue = this.el.querySelector('.speed-value');
    this.gearEl = this.el.querySelector('.gear');
    this.soundBtn = this.el.querySelector('[data-action="mute"]');
    this.camBtns = this.el.querySelectorAll('.cam-btn');
    this.nitroFill = this.el.querySelector('.nitro-fill');
    this.nitroRow = this.el.querySelector('.nitro-row');
    this.rocketPips = this.el.querySelector('.rocket-pips');
    this.rocketCount = this.el.querySelector('.rocket-count');
    this.arcLen = 220;

    this._buildRocketPips();
    this._bindControls();
    this._renderMuteIcon();
    this._renderCamMode();
    this.unsubscribe = subscribe((s) => this._sync(s));
    this._sync(getState());

    game.onHudUpdate((data) => this._updateHud(data));
    game.onCameraModeChange(() => this._renderCamMode());
  }

  _buildRocketPips() {
    this.rocketPips.innerHTML = '';
    for (let i = 0; i < 6; i++) {
      const pip = document.createElement('span');
      pip.className = 'rocket-pip';
      this.rocketPips.appendChild(pip);
    }
    this.pips = this.rocketPips.querySelectorAll('.rocket-pip');
  }

  _renderMuteIcon() {
    const muted = this.game.isMuted();
    this.soundBtn.classList.toggle('is-muted', muted);
    this.soundBtn.innerHTML = muted ? ICON_OFF : ICON_ON;
    this.soundBtn.title = muted ? 'Включить звук' : 'Выключить звук';
    this.soundBtn.setAttribute('aria-label', muted ? 'Включить звук' : 'Выключить звук');
  }

  _renderCamMode() {
    const mode = this.game.getCameraMode();
    this.camBtns.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.cam === mode);
    });
  }

  _sync(state) {
    const racing = state.view === 'RACE_GAMEPLAY';
    this.el.classList.toggle('hidden', !racing);
    if (racing) {
      this._renderMuteIcon();
      this._renderCamMode();
    }
  }

  _updateHud({ mph, gear, speedNorm, nitro = 0, nitroActive = false, rockets = 0 }) {
    this.speedValue.textContent = String(mph);
    this.gearEl.textContent = String(gear);
    const offset = this.arcLen * (1 - Math.min(1, speedNorm));
    this.arc.style.strokeDashoffset = String(offset);

    this.nitroFill.style.width = `${Math.round(nitro * 100)}%`;
    this.nitroRow.classList.toggle('is-active', !!nitroActive);

    this.rocketCount.textContent = `${rockets}/6`;
    this.pips.forEach((pip, i) => {
      pip.classList.toggle('filled', i < rockets);
    });
  }

  _bindControls() {
    this.el.querySelector('[data-action="garage"]').addEventListener('click', () => {
      setView('GARAGE_MENU');
    });

    this.soundBtn.addEventListener('click', async () => {
      await this.game.audio?.ensure?.();
      this.game.toggleMute();
      this._renderMuteIcon();
    });

    this.camBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        this.game.setCameraMode(btn.dataset.cam);
        this._renderCamMode();
      });
    });

    const bindPress = (btn, on, off) => {
      const start = (e) => {
        e.preventDefault();
        btn.classList.add('pressed');
        on();
      };
      const end = (e) => {
        e.preventDefault();
        btn.classList.remove('pressed');
        off();
      };
      btn.addEventListener('pointerdown', start);
      btn.addEventListener('pointerup', end);
      btn.addEventListener('pointerleave', end);
      btn.addEventListener('pointercancel', end);
    };

    this.el.querySelectorAll('[data-steer]').forEach((btn) => {
      const v = Number(btn.dataset.steer);
      bindPress(
        btn,
        () => this.game.setTouchSteer(v),
        () => this.game.setTouchSteer(null)
      );
    });

    bindPress(
      this.el.querySelector('[data-brake]'),
      () => this.game.setTouchBrake(true),
      () => this.game.setTouchBrake(false)
    );

    bindPress(
      this.el.querySelector('[data-gas]'),
      () => this.game.setTouchThrottle(true),
      () => this.game.setTouchThrottle(false)
    );

    bindPress(
      this.el.querySelector('[data-nitro]'),
      () => this.game.setTouchNitro(true),
      () => this.game.setTouchNitro(false)
    );

    this.el.querySelectorAll('[data-fire]').forEach((btn) => {
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.game.setTouchFire(btn.dataset.fire);
      });
    });
  }

  dispose() {
    this.unsubscribe?.();
  }
}
