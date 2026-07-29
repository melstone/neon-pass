import * as THREE from 'three';
import { createPreviewCar } from '../cars/CarFactory.js';

/** Lightweight rotating preview inside a card canvas. */
export class CarPreview {
  constructor(canvas, variant) {
    this.canvas = canvas;
    this.variant = variant;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'low-power',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(35, 1, 0.1, 50);
    this.camera.position.set(3.2, 1.6, 5.2);
    this.camera.lookAt(0, 0.7, 0);

    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x222222, 0.9));
    const key = new THREE.DirectionalLight(0xffffff, 1.1);
    key.position.set(3, 5, 2);
    this.scene.add(key);

    this.car = createPreviewCar(variant);
    this.scene.add(this.car);

    this.spin = Math.random() * Math.PI * 2;
    this.active = true;
    this._resize();
  }

  _resize() {
    const rect = this.canvas.parentElement?.getBoundingClientRect();
    const w = Math.max(1, Math.floor(rect?.width || this.canvas.clientWidth || 200));
    const h = Math.max(1, Math.floor(rect?.height || this.canvas.clientHeight || 150));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  update(dt) {
    if (!this.active) return;
    this.spin += dt * 0.7;
    this.car.rotation.y = this.spin;
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.active = false;
    this.renderer.dispose();
  }
}
