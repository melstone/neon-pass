import * as THREE from 'three';
import { createCar } from '../cars/CarFactory.js';
import { getRoadX, getRoadYaw, getRoadHalfWidth } from './Track.js';

const AI_VARIANTS = ['silver', 'red', 'blue', 'grocery', 'military'];
const SEPARATION = 3.1;

export class AITraffic {
  constructor(scene, count = 4) {
    this.scene = scene;
    this.cars = [];
    this.half = getRoadHalfWidth() - 1.4;

    for (let i = 0; i < count; i++) {
      const variant = AI_VARIANTS[i % AI_VARIANTS.length];
      const mesh = createCar(variant);
      mesh.scale.setScalar(1);
      const lane = (i % 3) - 1;
      const z = -40 - i * 55 - Math.random() * 20;
      const car = {
        mesh,
        lane,
        targetLane: lane,
        laneTimer: 2 + Math.random() * 4,
        speed: 48 + Math.random() * 28,
        z,
        lateral: lane * 3.2,
        dead: false,
        respawnIn: 0,
      };
      this._place(car);
      scene.add(mesh);
      this.cars.push(car);
    }
  }

  _place(car) {
    if (car.dead) return;
    const xCenter = getRoadX(car.z);
    const yaw = getRoadYaw(car.z);
    const lateralWorldX = Math.cos(yaw) * car.lateral;
    const lateralWorldZ = Math.sin(yaw) * car.lateral;
    car.mesh.position.set(xCenter + lateralWorldX, 0, car.z + lateralWorldZ);
    car.mesh.rotation.y = yaw + Math.PI;
  }

  reset(playerZ = 0) {
    this.cars.forEach((car, i) => {
      car.dead = false;
      car.respawnIn = 0;
      car.mesh.visible = true;
      car.z = playerZ - 45 - i * 60 - Math.random() * 25;
      car.lane = (i % 3) - 1;
      car.targetLane = car.lane;
      car.lateral = car.lane * 3.2;
      car.laneTimer = 1.5 + Math.random() * 3;
      car.speed = 52 + Math.random() * 30;
      this._place(car);
    });
  }

  /** Blow up AI; respawn behind player after delay. */
  explode(car, playerZ, delay = 1.6) {
    if (!car || car.dead) return;
    car.dead = true;
    car.respawnIn = delay;
    car.mesh.visible = false;
    car._respawnPlayerZ = playerZ;
  }

  update(dt, playerZ) {
    for (const car of this.cars) {
      if (car.dead) {
        car.respawnIn -= dt;
        if (car.respawnIn <= 0) {
          car.dead = false;
          car.mesh.visible = true;
          car.z = playerZ + 18 + Math.random() * 25; // behind player (higher z)
          car.lateral = (((Math.random() * 3) | 0) - 1) * 3.2;
          car.targetLane = Math.round(car.lateral / 3.2);
          car.speed = 45 + Math.random() * 25;
          car.laneTimer = 2 + Math.random() * 2;
          this._place(car);
        }
        continue;
      }

      car.z -= car.speed * dt;
      car.laneTimer -= dt;

      if (car.laneTimer <= 0) {
        car.targetLane = Math.max(-1, Math.min(1, car.lane + (Math.random() > 0.5 ? 1 : -1)));
        if (Math.random() > 0.7) car.targetLane = ((Math.random() * 3) | 0) - 1;
        car.targetLane = THREE.MathUtils.clamp(Math.round(car.targetLane), -1, 1);
        car.laneTimer = 2.5 + Math.random() * 4.5;
      }

      const desiredLateral = car.targetLane * 3.2;
      car.lateral = THREE.MathUtils.damp(car.lateral, desiredLateral, 2.2, dt);
      car.lane = Math.round(car.lateral / 3.2);

      if (car.z > playerZ + 25) {
        car.z = playerZ - 90 - Math.random() * 80;
        car.speed = 55 + Math.random() * 35;
        car.targetLane = ((Math.random() * 3) | 0) - 1;
      }
      if (car.z < playerZ - 220) {
        car.z = playerZ - 50 - Math.random() * 70;
      }

      this._place(car);
    }
  }

  resolvePlayerCollision(playerPos, playerLateral, playerZ, radius = SEPARATION) {
    let hit = false;
    let lateral = playerLateral;
    let z = playerZ;
    const yaw = getRoadYaw(playerZ);
    const rightX = Math.cos(yaw);
    const rightZ = Math.sin(yaw);

    for (const car of this.cars) {
      if (car.dead) continue;
      const dx = playerPos.x - car.mesh.position.x;
      const dz = playerPos.z - car.mesh.position.z;
      const distSq = dx * dx + dz * dz;
      if (distSq >= radius * radius || distSq < 1e-6) continue;

      hit = true;
      const dist = Math.sqrt(distSq);
      const overlap = radius - dist;
      const nx = dx / dist;
      const nz = dz / dist;

      const alongLateral = nx * rightX + nz * rightZ;
      lateral += alongLateral * overlap * 1.15;

      const alongTrack = -(nx * Math.sin(yaw) + nz * Math.cos(yaw));
      if (alongTrack > 0.25) {
        z += overlap * 0.55;
      }
    }

    const half = getRoadHalfWidth() - 1.5;
    lateral = THREE.MathUtils.clamp(lateral, -half, half);
    return { hit, lateral, z };
  }

  dispose() {
    this.cars.forEach((c) => this.scene.remove(c.mesh));
    this.cars = [];
  }
}
