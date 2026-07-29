import * as THREE from 'three';

export class ChaseCamera {
  constructor(camera) {
    this.camera = camera;
    this.offset = new THREE.Vector3(0, 4.2, 9.5);
    this.currentPos = new THREE.Vector3();
    this.currentLook = new THREE.Vector3();
    this.lean = 0;
    this.followYaw = 0;
    this.initialized = false;
  }

  /** Car local +Z forward → world forward from rotation.y */
  _forwardFromYaw(yaw, out = new THREE.Vector3()) {
    return out.set(Math.sin(yaw), 0, Math.cos(yaw));
  }

  reset(target) {
    this.followYaw = target.rotation.y;
    const forward = this._forwardFromYaw(this.followYaw);
    // Sit behind the car (opposite of nose), look ahead down the road
    this.currentPos.copy(target.position).addScaledVector(forward, -this.offset.z);
    this.currentPos.y = target.position.y + this.offset.y;
    this.currentLook.copy(target.position).addScaledVector(forward, 8).setY(target.position.y + 1.2);
    this.camera.position.copy(this.currentPos);
    this.camera.up.set(0, 1, 0);
    this.camera.lookAt(this.currentLook);
    this.initialized = true;
    this.lean = 0;
  }

  update(target, steerInput, speedNorm, dt) {
    if (!this.initialized) this.reset(target);

    // Follow road heading — ignore body yaw flare so camera doesn't over-turn
    const roadYaw = target.userData.roadYaw ?? target.rotation.y;
    const desiredYaw = roadYaw + steerInput * 0.06;
    this.followYaw = THREE.MathUtils.damp(this.followYaw, desiredYaw, 4, dt);

    const forward = this._forwardFromYaw(this.followYaw);
    const right = new THREE.Vector3(Math.cos(this.followYaw), 0, -Math.sin(this.followYaw));

    const desiredLean = -steerInput * 0.08 * (0.35 + speedNorm);
    this.lean = THREE.MathUtils.damp(this.lean, desiredLean, 5, dt);

    const dist = this.offset.z + speedNorm * 1.8;
    const height = this.offset.y + speedNorm * 0.4;

    const desiredPos = target.position
      .clone()
      .addScaledVector(forward, -dist)
      .addScaledVector(right, this.lean * 2.2);
    desiredPos.y = target.position.y + height;

    const desiredLook = target.position
      .clone()
      .add(new THREE.Vector3(0, 1.15, 0))
      .addScaledVector(forward, 10)
      .addScaledVector(right, -this.lean * 1.0);

    const follow = 1 - Math.exp(-5.2 * dt);
    this.currentPos.lerp(desiredPos, follow);
    this.currentLook.lerp(desiredLook, follow);

    this.camera.position.copy(this.currentPos);
    this.camera.up.set(Math.sin(this.lean) * 0.45, 1, 0).normalize();
    this.camera.lookAt(this.currentLook);
  }
}
