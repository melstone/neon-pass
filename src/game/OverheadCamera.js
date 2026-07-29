import * as THREE from 'three';

/**
 * Classic top-down camera (early GTA / arcade racers).
 * Orthographic, north-up = travel direction (-Z).
 */
export class OverheadCamera {
  constructor() {
    this.height = 70;
    // Closer zoom — car larger, still room for track ahead
    this.frustum = 78;
    this.camera = new THREE.OrthographicCamera(-20, 20, 20, -20, 0.5, 800);
    this.currentPos = new THREE.Vector3();
    this.look = new THREE.Vector3();
    this.initialized = false;
    this._resize(window.innerWidth, window.innerHeight);
  }

  _resize(w, h) {
    const aspect = w / Math.max(1, h);
    const halfH = this.frustum * 0.5;
    const halfW = halfH * aspect;
    this.camera.left = -halfW;
    this.camera.right = halfW;
    this.camera.top = halfH;
    this.camera.bottom = -halfH;
    this.camera.updateProjectionMatrix();
  }

  reset(target) {
    const roadYaw = target.userData.roadYaw ?? target.rotation.y;
    // Strong forward bias → car near bottom edge
    const ahead = this.frustum * 0.42;
    const cx = target.position.x + Math.sin(roadYaw) * ahead;
    const cz = target.position.z + Math.cos(roadYaw) * ahead;
    this.currentPos.set(cx, this.height, cz);
    this.look.set(cx, 0, cz);
    this.camera.position.copy(this.currentPos);
    this.camera.up.set(0, 0, -1);
    this.camera.lookAt(this.look);
    this.initialized = true;
  }

  update(target, steerInput, speedNorm, dt) {
    if (!this.initialized) this.reset(target);

    const roadYaw = target.userData.roadYaw ?? target.rotation.y;
    const forwardX = Math.sin(roadYaw);
    const forwardZ = Math.cos(roadYaw);

    // Keep car pressed to the bottom; look far ahead up the screen
    const ahead = this.frustum * (0.4 + speedNorm * 0.08);

    const desiredX = target.position.x + forwardX * ahead;
    const desiredZ = target.position.z + forwardZ * ahead;

    const follow = 1 - Math.exp(-4.2 * dt);
    this.currentPos.x += (desiredX - this.currentPos.x) * follow;
    this.currentPos.z += (desiredZ - this.currentPos.z) * follow;
    this.currentPos.y = this.height + speedNorm * 4;

    this.currentPos.x += Math.cos(roadYaw) * steerInput * 0.3;

    this.look.set(this.currentPos.x, 0, this.currentPos.z);
    this.camera.position.copy(this.currentPos);
    this.camera.up.set(0, 0, -1);
    this.camera.lookAt(this.look);
  }

  resize(w, h) {
    this._resize(w, h);
  }
}
