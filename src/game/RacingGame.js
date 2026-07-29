import * as THREE from 'three';
import { createCar } from '../cars/CarFactory.js';
import {
  InfiniteTrack,
  createGarageBackdrop,
  getRoadX,
  getRoadYaw,
  getRoadHalfWidth,
  getTrackTheme,
} from './Track.js';
import { ChaseCamera } from './ChaseCamera.js';
import { OverheadCamera } from './OverheadCamera.js';
import { AITraffic } from './AITraffic.js';
import { PowerUpField } from './PowerUps.js';
import { CombatSystem, createLaunchers } from './Combat.js';
import { getSelectedCar, getSelectedMusic, getState, subscribe } from '../state.js';
import { EngineAudio } from '../audio/EngineAudio.js';
import { RetroMusic } from '../audio/RetroMusic.js';

export class RacingGame {
  constructor(canvas) {
    this.canvas = canvas;
    this.view = getState().view;
    this.audio = new EngineAudio();
    this.music = new RetroMusic();
    this.music.setMuted(this.audio.isMuted());
    this.activeTrackId = null;
    this._musicId = getState().musicId;
    /** @type {'chase' | 'overhead'} */
    this.cameraMode = localStorage.getItem('neon-pass-cam') === 'overhead' ? 'overhead' : 'chase';

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setClearColor(0x241820, 1);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.35;

    this.clock = new THREE.Clock();
    this.chase = null;
    this.overhead = null;
    this.player = null;
    this.traffic = null;
    this.track = null;
    this.garageBackdrop = null;
    this.garageCar = null;
    this.garageSpin = 0;

    this.input = {
      steer: 0,
      throttle: 0,
      brake: 0,
      keys: new Set(),
    };

    this.speed = 0;
    this.baseMaxSpeed = 126;
    this.maxSpeed = this.baseMaxSpeed;
    this.lateral = 0;
    this.z = 0;
    this.gear = 1;
    this.crashed = false;
    this.crashTimer = 0;
    this.steerSmoothed = 0;
    this.yawOffset = 0;
    this.roll = 0;
    this.slip = 0; // arcade drift amount (overhead + light chase)
    this.nitro = 0; // 0..1
    this.rockets = 0; // 0..6
    this.nitroActive = false;
    this.launcher = null;
    this.powerUps = null;
    this.combat = null;
    this.fireCooldown = 0;

    this._onHud = null;
    this._onCameraMode = null;
    this._raf = 0;

    this._buildGarageScene();
    this._buildRaceScene();
    this._bindInput();
    this._onResize = () => this._resize();
    window.addEventListener('resize', this._onResize);

    this.unsubscribe = subscribe((s) => this._onState(s));
    this._applyView(this.view);
  }

  onHudUpdate(fn) {
    this._onHud = fn;
  }

  onCameraModeChange(fn) {
    this._onCameraMode = fn;
  }

  getCameraMode() {
    return this.cameraMode;
  }

  setCameraMode(mode) {
    if (mode !== 'chase' && mode !== 'overhead') return;
    if (this.cameraMode === mode) return;
    this.cameraMode = mode;
    localStorage.setItem('neon-pass-cam', mode);
    if (this.player) {
      if (mode === 'overhead') this.overhead?.reset(this.player);
      else this.chase?.reset(this.player);
    }
    this._onCameraMode?.(mode);
  }

  toggleCameraMode() {
    this.setCameraMode(this.cameraMode === 'chase' ? 'overhead' : 'chase');
    return this.cameraMode;
  }

  _buildGarageScene() {
    this.garageScene = new THREE.Scene();
    this.garageScene.background = new THREE.Color(0x0a0a0e);
    this.garageCamera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
    this.garageCamera.position.set(3.8, 2.1, 7.2);
    this.garageCamera.lookAt(0, 0.7, 0);

    const hemi = new THREE.HemisphereLight(0xc8d4ff, 0x2a2018, 0.95);
    this.garageScene.add(hemi);
    const key = new THREE.DirectionalLight(0xfff0dd, 1.7);
    key.position.set(5, 8, 4);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    this.garageScene.add(key);
    const fill = new THREE.PointLight(0x88aaff, 0.85, 30);
    fill.position.set(-4, 3, 2);
    this.garageScene.add(fill);
    const rim = new THREE.PointLight(0xff8a4a, 0.55, 25);
    rim.position.set(0, 2, -5);
    this.garageScene.add(rim);

    this.garageBackdrop = createGarageBackdrop(this.garageScene);
    this._spawnGarageCar(getSelectedCar().variant);
  }

  _spawnGarageCar(variant) {
    if (this.garageCar) {
      this.garageScene.remove(this.garageCar);
      this.garageCar = null;
    }
    this.garageCar = createCar(variant);
    this.garageCar.position.set(0, 0, 0);
    this.garageScene.add(this.garageCar);
  }

  _buildRaceScene() {
    this.raceScene = new THREE.Scene();
    this.raceScene.background = new THREE.Color(0x241820);
    this.raceScene.fog = new THREE.FogExp2(0x241820, 0.0018);

    this.raceCamera = new THREE.PerspectiveCamera(60, 1, 0.1, 1400);
    this.chase = new ChaseCamera(this.raceCamera);
    this.overhead = new OverheadCamera();

    this.raceHemi = new THREE.HemisphereLight(0xffc09a, 0x1a1420, 0.75);
    this.raceScene.add(this.raceHemi);

    this.sun = new THREE.DirectionalLight(0xffb07a, 1.05);
    this.sun.position.set(-40, 30, 20);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.near = 1;
    this.sun.shadow.camera.far = 200;
    this.sun.shadow.camera.left = -60;
    this.sun.shadow.camera.right = 60;
    this.sun.shadow.camera.top = 60;
    this.sun.shadow.camera.bottom = -60;
    this.raceScene.add(this.sun);

    this.raceAmbient = new THREE.AmbientLight(0x4a3a48, 0.48);
    this.raceScene.add(this.raceAmbient);

    this.raceFill = new THREE.DirectionalLight(0x8899cc, 0.35);
    this.raceFill.position.set(30, 20, -10);
    this.raceScene.add(this.raceFill);

    this._applyTrackTheme(getState().trackId, true);
    this.powerUps = new PowerUpField(this.raceScene);
    this.combat = new CombatSystem(this.raceScene);
  }

  /**
   * Rebuild track environment + lighting for Track tab selection.
   * @param {string} trackId
   * @param {boolean} [force]
   */
  _applyTrackTheme(trackId, force = false) {
    if (!force && this.activeTrackId === trackId && this.track) return;
    const theme = getTrackTheme(trackId);
    this.activeTrackId = trackId;

    this.raceScene.background.setHex(theme.fog);
    if (this.raceScene.fog) {
      this.raceScene.fog.color.setHex(theme.fog);
      this.raceScene.fog.density = theme.fogDensity;
    }
    this.renderer.setClearColor(theme.fog, 1);
    this.renderer.toneMappingExposure = theme.exposure;

    this.raceHemi.color.setHex(theme.hemiSky);
    this.raceHemi.groundColor.setHex(theme.hemiGround);
    this.raceHemi.intensity = theme.hemiIntensity;
    this.sun.color.setHex(theme.sunColor);
    this.sun.intensity = theme.sunIntensity;
    this.sun.position.set(theme.celestial === 'sun' ? 50 : -40, theme.celestial === 'sun' ? 55 : 30, 20);
    this.raceAmbient.color.setHex(theme.ambient);
    this.raceAmbient.intensity = theme.ambientIntensity;
    this.raceFill.color.setHex(theme.fill);
    this.raceFill.intensity = theme.fillIntensity;

    this.track?.dispose();
    this.track = new InfiniteTrack(this.raceScene, trackId);
  }

  _spawnPlayer(variant) {
    if (this.player) {
      this.raceScene.remove(this.player);
      this.player = null;
      this.launcher = null;
    }
    this.player = createCar(variant, { headlights: true });
    this.launcher = createLaunchers();
    this.player.add(this.launcher);
    this.raceScene.add(this.player);
  }

  _onState(s) {
    if (s.view !== this.view) {
      this.view = s.view;
      this._applyView(s.view);
    }
    if (s.view === 'GARAGE_MENU') {
      const car = getSelectedCar();
      if (!this.garageCar || this.garageCar.userData.variant !== car.variant) {
        this._spawnGarageCar(car.variant);
      }
    }
    // Music selection can change in garage without leaving the view
    if (s.musicId !== this._musicId) {
      this._musicId = s.musicId;
      if (this.music?._wantPlay) {
        void this.music.applySelection(getSelectedMusic());
      }
    }
    this.music?.setIntensity(s.view === 'RACE_GAMEPLAY' ? 0.38 : 0.55);
  }

  _applyView(view) {
    if (view === 'RACE_GAMEPLAY') {
      this._startRace();
    } else {
      this._endRace();
    }
  }

  async unlockAudio() {
    await this.audio.ensure();
    await this.music.ensure();
    this.music.setMuted(this.audio.isMuted());
    // Always (re)start so radio/synth picks up the latest Atmosphere selection
    // on the same user gesture that unlocked audio.
    await this.music.start();
  }

  _startRace() {
    const car = getSelectedCar();
    this._applyTrackTheme(getState().trackId);
    this._spawnPlayer(car.variant);
    if (this.traffic) this.traffic.dispose();
    this.traffic = new AITraffic(this.raceScene, 4);

    this.speed = 18;
    this.lateral = 0;
    this.z = 0;
    this.gear = 2;
    this.crashed = false;
    this.crashTimer = 0;
    this.steerSmoothed = 0;
    this.yawOffset = 0;
    this.roll = 0;
    this.slip = 0;
    this.nitro = 0;
    this.rockets = 0;
    this.nitroActive = false;
    this.fireCooldown = 0;
    this.maxSpeed = this.baseMaxSpeed;
    this.track?.reset();
    this.powerUps?.reset(this.z);
    this.combat?.dispose();
    this.combat = new CombatSystem(this.raceScene);
    this.combat.setLauncherVisible(this.launcher, false);
    this._placePlayer(1 / 60);
    this.chase.reset(this.player);
    this.overhead.reset(this.player);
    this.traffic.reset(this.z);
    this.clock.getDelta();
    this.audio.start();
    this.music.setIntensity(0.38);
    void this.music.start();
  }

  _endRace() {
    this.audio.stop();
    this.music.setIntensity(0.55);
    void this.music.start();
    this.combat?.dispose();
    this.combat = new CombatSystem(this.raceScene);
    if (this.traffic) {
      this.traffic.dispose();
      this.traffic = null;
    }
    if (this.player) {
      this.raceScene.remove(this.player);
      this.player = null;
      this.launcher = null;
    }
  }

  toggleMute() {
    const muted = this.audio.toggleMute();
    this.music.setMuted(muted);
    return muted;
  }

  isMuted() {
    return this.audio.isMuted();
  }

  /** Race pace: strong pull, top end near ~280 mph (+ nitro). */
  _integrateSpeed(dt, scale = 1) {
    const throttle = this.input.throttle;
    const brake = this.input.brake;
    const boost = this.nitroActive ? 1.25 : 1;
    const engine = 38 * throttle * boost;
    const brakes = 32 * brake;
    const drag = 0.7 + 0.00215 * this.speed * this.speed;
    const rolling = 0.6;
    const a = (engine - brakes - drag - rolling) * scale;
    const cap = this.baseMaxSpeed * boost;
    this.maxSpeed = cap;
    this.speed = THREE.MathUtils.clamp(this.speed + a * dt, 0, cap);
  }

  _placePlayer(dt = 1 / 60) {
    const xCenter = getRoadX(this.z);
    const roadYaw = getRoadYaw(this.z);
    const lx = Math.cos(roadYaw) * this.lateral;
    const lz = Math.sin(roadYaw) * this.lateral;
    this.player.position.set(xCenter + lx, 0, this.z + lz);

    const speedNorm = this.speed / this.maxSpeed;
    const overhead = this.cameraMode === 'overhead';

    if (overhead) {
      // Top-down: readable rotation + lingering slip (arcade drift / GTA feel)
      const targetYaw = -this.steerSmoothed * (0.55 + speedNorm * 0.45) - this.slip * 0.65;
      this.yawOffset = THREE.MathUtils.damp(this.yawOffset, targetYaw, 6, dt);
      const targetRoll = 0;
      this.roll = THREE.MathUtils.damp(this.roll, targetRoll, 8, dt);
    } else {
      const targetYaw = -this.steerSmoothed * (0.12 + speedNorm * 0.1);
      this.yawOffset = THREE.MathUtils.damp(this.yawOffset, targetYaw, 5, dt);
      const targetRoll = this.steerSmoothed * (0.05 + speedNorm * 0.06);
      this.roll = THREE.MathUtils.damp(this.roll, targetRoll, 5.5, dt);
    }

    this.player.rotation.order = 'YXZ';
    this.player.rotation.y = roadYaw + Math.PI + this.yawOffset;
    this.player.rotation.z = this.roll;
    this.player.rotation.x = 0;
    this.player.userData.roadYaw = roadYaw + Math.PI;
  }

  _bindInput() {
    const down = (e) => {
      this.input.keys.add(e.code);
      if (
        [
          'ArrowLeft',
          'ArrowRight',
          'ArrowUp',
          'ArrowDown',
          'KeyA',
          'KeyD',
          'KeyW',
          'KeyS',
          'Space',
          'KeyF',
          'KeyQ',
          'KeyE',
          'ShiftLeft',
          'ShiftRight',
          'KeyN',
        ].includes(e.code)
      ) {
        e.preventDefault();
      }
      if ((e.code === 'KeyQ' || e.code === 'KeyE') && !e.repeat) {
        this.tryFire(e.code === 'KeyQ' ? 'left' : 'right');
      }
    };
    const up = (e) => this.input.keys.delete(e.code);
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    this._keyDown = down;
    this._keyUp = up;
  }

  setTouchSteer(v) {
    this.input.touchSteer = v;
  }

  setTouchThrottle(v) {
    this.input.touchThrottle = v;
  }

  setTouchBrake(v) {
    this.input.touchBrake = v;
  }

  setTouchNitro(v) {
    this.input.touchNitro = !!v;
  }

  setTouchFire(side) {
    this.tryFire(side === 'left' || side === -1 ? 'left' : 'right');
  }

  setTouchAim(_dir) {
    /* aim removed — Q/E fire left/right pods */
  }

  tryFire(side = 'right') {
    if (this.view !== 'RACE_GAMEPLAY') return;
    if (this.fireCooldown > 0) return;
    if (this.rockets <= 0 || !this.combat || !this.player) return;
    this.combat.fire(this.player, side, this.speed);
    this.rockets -= 1;
    this.fireCooldown = 0.28;
    this.combat.setLauncherVisible(this.launcher, this.rockets > 0);
  }

  _onPickup(type) {
    if (type === 'nitro') {
      this.nitro = Math.min(1, this.nitro + 0.45);
    } else if (type === 'rockets') {
      this.rockets = Math.min(6, this.rockets + 6);
      this.combat?.setLauncherVisible(this.launcher, true);
    }
  }

  _readControls() {
    const k = this.input.keys;
    let steer = 0;
    if (k.has('ArrowLeft') || k.has('KeyA')) steer -= 1;
    if (k.has('ArrowRight') || k.has('KeyD')) steer += 1;
    if (typeof this.input.touchSteer === 'number') steer = this.input.touchSteer;

    let throttle = k.has('ArrowUp') || k.has('KeyW') ? 1 : 0;
    let brake = k.has('ArrowDown') || k.has('KeyS') || k.has('Space') ? 1 : 0;
    if (this.input.touchThrottle) throttle = 1;
    if (this.input.touchBrake) brake = 1;

    if (!throttle && !brake && !this.input.touchThrottle && !this.input.touchBrake) {
      throttle = 0.4;
    }

    const wantNitro =
      k.has('ShiftLeft') || k.has('ShiftRight') || k.has('KeyN') || this.input.touchNitro;

    this.input.steer = steer;
    this.input.throttle = throttle;
    this.input.brake = brake;
    this.input.wantNitro = wantNitro;
  }

  _updateRace(dt) {
    if (!this.player) return;
    this._readControls();

    // Soft steer — no instant snaps
    this.steerSmoothed = THREE.MathUtils.damp(this.steerSmoothed, this.input.steer, 3.2, dt);

    // Nitro: hold Shift/N — +25% accel & top speed while bar lasts
    this.nitroActive = !!(this.input.wantNitro && this.nitro > 0.001);
    if (this.nitroActive) {
      this.nitro = Math.max(0, this.nitro - dt * 0.22);
      if (this.nitro <= 0) this.nitroActive = false;
    }

    if (this.fireCooldown > 0) this.fireCooldown -= dt;

    if (this.crashed) {
      this.crashTimer -= dt;
      if (this.crashTimer <= 0) this.crashed = false;
      this._integrateSpeed(dt, 0.85);
    } else {
      this._integrateSpeed(dt, 1);
    }

    const half = getRoadHalfWidth() - 1.5;
    const speedNormPre = this.speed / this.maxSpeed;
    const overhead = this.cameraMode === 'overhead';

    // Arcade slip: builds while steering at speed, decays slowly → drift out of corners
    const slipTarget = this.steerSmoothed * speedNormPre * (overhead ? 1.15 : 0.35);
    const slipRate = Math.abs(this.steerSmoothed) > 0.15 ? (overhead ? 3.5 : 5) : overhead ? 1.4 : 4;
    this.slip = THREE.MathUtils.damp(this.slip, slipTarget, slipRate, dt);

    const steerPower = overhead
      ? 4.2 + this.speed * 0.035
      : 5.2 + this.speed * 0.045;
    const driftPush = overhead ? this.slip * (7 + this.speed * 0.04) : this.slip * 2.2;
    this.lateral += (this.steerSmoothed * steerPower + driftPush) * dt;
    this.lateral = THREE.MathUtils.clamp(this.lateral, -half, half);

    // move along road (negative Z)
    this.z -= this.speed * dt;
    this._placePlayer(dt);

    if (this.traffic) {
      this.traffic.update(dt, this.z);
      const resolved = this.traffic.resolvePlayerCollision(
        this.player.position,
        this.lateral,
        this.z,
        3.15
      );
      if (resolved.hit) {
        this.lateral = resolved.lateral;
        this.z = resolved.z;
        this.slip *= 0.5;
        this._placePlayer(dt);
        if (!this.crashed) {
          this.crashed = true;
          this.crashTimer = 0.18;
          this.speed *= 0.96;
        }
      }
    }

    this.track?.update(this.z);

    this.powerUps?.update(dt, this.z, this.player.position, (type) => this._onPickup(type));

    if (this.combat && this.traffic) {
      const hit = this.combat.update(dt, this.traffic.cars);
      if (hit) this.traffic.explode(hit, this.z, 1.7);
    }

    if (this.sun) {
      const x0 = getRoadX(this.z);
      this.sun.position.set(x0 - 40, 30, this.z + 20);
      this.sun.target.position.set(x0, 0, this.z - 30);
      this.sun.target.updateMatrixWorld();
      if (!this.sun.target.parent) this.raceScene.add(this.sun.target);
    }

    const speedNorm = this.speed / this.maxSpeed;
    if (overhead) {
      this.overhead.update(this.player, this.steerSmoothed, speedNorm, dt);
    } else {
      this.chase.update(this.player, this.steerSmoothed, speedNorm, dt);
    }

    // gears for HUD
    const mph = this.speed * 2.23694;
    if (mph < 35) this.gear = 1;
    else if (mph < 70) this.gear = 2;
    else if (mph < 110) this.gear = 3;
    else if (mph < 155) this.gear = 4;
    else if (mph < 210) this.gear = 5;
    else if (mph < 250) this.gear = 6;
    else this.gear = 7;

    if (this._onHud) {
      this._onHud({
        mph: Math.round(mph),
        gear: this.gear,
        speedNorm,
        nitro: this.nitro,
        nitroActive: this.nitroActive,
        rockets: this.rockets,
      });
    }

    this.audio.update({
      speedNorm,
      throttle: this.input.throttle,
      brake: this.input.brake,
      gear: this.gear,
    });
  }

  _updateGarage(dt) {
    if (this.garageCar) {
      this.garageSpin += dt * 0.55;
      this.garageCar.rotation.y = this.garageSpin;
      this.garageCar.position.y = Math.sin(this.garageSpin * 1.4) * 0.04;
    }
  }

  _resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h);
    this.garageCamera.aspect = w / h;
    this.garageCamera.updateProjectionMatrix();
    this.raceCamera.aspect = w / h;
    this.raceCamera.updateProjectionMatrix();
    this.overhead?.resize(w, h);
  }

  start() {
    this._resize();
    const loop = () => {
      this._raf = requestAnimationFrame(loop);
      const dt = Math.min(this.clock.getDelta(), 0.05);
      if (this.view === 'RACE_GAMEPLAY') {
        this._updateRace(dt);
        const cam =
          this.cameraMode === 'overhead' ? this.overhead.camera : this.raceCamera;
        this.renderer.render(this.raceScene, cam);
      } else {
        this._updateGarage(dt);
        this.renderer.render(this.garageScene, this.garageCamera);
      }
    };
    loop();
  }

  dispose() {
    cancelAnimationFrame(this._raf);
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('keydown', this._keyDown);
    window.removeEventListener('keyup', this._keyUp);
    this.unsubscribe?.();
    this.track?.dispose();
    this.music?.dispose();
    this.audio?.dispose();
    this.renderer.dispose();
  }
}
