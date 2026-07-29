import * as THREE from 'three';
import { getRoadX, getRoadYaw, getRoadHalfWidth } from './Track.js';

function makeNitroMesh() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 0.45, 1.4, 8),
    new THREE.MeshStandardMaterial({
      color: 0x2a6cff,
      emissive: 0x1a44aa,
      emissiveIntensity: 0.8,
      flatShading: true,
      metalness: 0.4,
      roughness: 0.35,
    })
  );
  body.rotation.z = Math.PI / 2;
  body.position.y = 0.7;
  g.add(body);

  const tip = new THREE.Mesh(
    new THREE.SphereGeometry(0.35, 8, 8),
    new THREE.MeshStandardMaterial({
      color: 0x66aaff,
      emissive: 0x4488ff,
      emissiveIntensity: 1.2,
      flatShading: true,
    })
  );
  tip.position.set(0.75, 0.7, 0);
  g.add(tip);

  const glow = new THREE.PointLight(0x4488ff, 1.2, 10);
  glow.position.y = 1;
  g.add(glow);
  return g;
}

function makeRocketPickupMesh() {
  const g = new THREE.Group();
  const crate = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.7, 1.1),
    new THREE.MeshStandardMaterial({
      color: 0xc44a12,
      emissive: 0x662200,
      emissiveIntensity: 0.5,
      flatShading: true,
    })
  );
  crate.position.y = 0.45;
  g.add(crate);

  const missile = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.18, 1.3, 6),
    new THREE.MeshStandardMaterial({
      color: 0xdddddd,
      emissive: 0xff4400,
      emissiveIntensity: 0.35,
      flatShading: true,
      metalness: 0.5,
    })
  );
  missile.rotation.z = Math.PI / 2;
  missile.position.set(0, 1.05, 0);
  g.add(missile);

  const glow = new THREE.PointLight(0xff6622, 1.1, 10);
  glow.position.y = 1;
  g.add(glow);
  return g;
}

/**
 * Rare floating nitro / rocket pickups along the road.
 */
export class PowerUpField {
  constructor(scene, pool = 4) {
    this.scene = scene;
    this.items = [];
    this.spin = 0;
    /** Min gap between pickups along the track (world Z units). */
    this.spacing = 220;

    for (let i = 0; i < pool; i++) {
      const type = i % 2 === 0 ? 'nitro' : 'rockets';
      const mesh = type === 'nitro' ? makeNitroMesh() : makeRocketPickupMesh();
      mesh.visible = false;
      scene.add(mesh);
      this.items.push({
        type,
        mesh,
        z: 0,
        lateral: 0,
        active: false,
        bob: Math.random() * Math.PI * 2,
      });
    }
  }

  reset(playerZ = 0) {
    this.items.forEach((item, i) => {
      // Sparse: first pickup far ahead, then big gaps
      this._respawn(item, playerZ - 120 - i * this.spacing - Math.random() * 80);
    });
  }

  _respawn(item, z) {
    item.z = z;
    item.lateral = (((Math.random() * 3) | 0) - 1) * 2.8;
    item.active = true;
    item.mesh.visible = true;
    if (Math.random() > 0.55) {
      const next = item.type === 'nitro' ? 'rockets' : 'nitro';
      if (next !== item.type) {
        this.scene.remove(item.mesh);
        item.type = next;
        item.mesh = next === 'nitro' ? makeNitroMesh() : makeRocketPickupMesh();
        this.scene.add(item.mesh);
      }
    }
    this._place(item);
  }

  _place(item) {
    const x0 = getRoadX(item.z);
    const yaw = getRoadYaw(item.z);
    const lx = Math.cos(yaw) * item.lateral;
    const lz = Math.sin(yaw) * item.lateral;
    item.mesh.position.set(x0 + lx, 0.2 + Math.sin(item.bob) * 0.15, item.z + lz);
    item.mesh.rotation.y = yaw + this.spin;
  }

  update(dt, playerZ, playerPos, onPickup) {
    this.spin += dt * 1.4;
    const half = getRoadHalfWidth();

    for (const item of this.items) {
      if (!item.active) continue;
      item.bob += dt * 3;
      this._place(item);

      if (item.z > playerZ + 40) {
        this._respawn(item, playerZ - this.spacing - Math.random() * this.spacing);
        continue;
      }
      if (item.z < playerZ - 500) {
        this._respawn(item, playerZ - 160 - Math.random() * this.spacing);
        continue;
      }

      const dx = item.mesh.position.x - playerPos.x;
      const dz = item.mesh.position.z - playerPos.z;
      if (dx * dx + dz * dz < 3.2 * 3.2) {
        item.active = false;
        item.mesh.visible = false;
        onPickup?.(item.type);
        // Next one appears far ahead again
        this._respawn(item, playerZ - this.spacing * 1.2 - Math.random() * this.spacing);
      }

      item.lateral = THREE.MathUtils.clamp(item.lateral, -half + 1.5, half - 1.5);
    }
  }

  dispose() {
    this.items.forEach((i) => this.scene.remove(i.mesh));
    this.items = [];
  }
}
