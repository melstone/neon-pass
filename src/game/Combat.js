import * as THREE from 'three';

function makeSideLauncher(side) {
  const sign = side === 'left' ? -1 : 1;
  const root = new THREE.Group();
  root.name = side === 'left' ? 'launcherL' : 'launcherR';

  const mount = new THREE.Mesh(
    new THREE.BoxGeometry(0.35, 0.25, 0.55),
    new THREE.MeshStandardMaterial({ color: 0x222226, flatShading: true, metalness: 0.5 })
  );
  mount.position.set(sign * 1.15, 0.85, 0.1);
  root.add(mount);

  const tube = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.16, 1.35, 8),
    new THREE.MeshStandardMaterial({
      color: 0x3a3a40,
      emissive: 0x331100,
      emissiveIntensity: 0.2,
      flatShading: true,
      metalness: 0.55,
    })
  );
  // Point tube forward (local +Z = car nose)
  tube.rotation.x = Math.PI / 2;
  tube.position.set(sign * 1.15, 0.95, 0.75);
  root.add(tube);

  const tip = new THREE.Mesh(
    new THREE.ConeGeometry(0.16, 0.32, 8),
    new THREE.MeshStandardMaterial({
      color: 0xff5522,
      emissive: 0xff2200,
      emissiveIntensity: 0.5,
      flatShading: true,
    })
  );
  tip.rotation.x = -Math.PI / 2;
  tip.position.set(sign * 1.15, 0.95, 1.5);
  root.add(tip);

  root.visible = false;
  return root;
}

/** Pair of fixed side launchers — Q left, E right. */
export function createLaunchers() {
  const group = new THREE.Group();
  group.name = 'launchers';
  const left = makeSideLauncher('left');
  const right = makeSideLauncher('right');
  group.add(left, right);
  group.userData.left = left;
  group.userData.right = right;
  group.visible = false;
  return group;
}

/** @deprecated use createLaunchers */
export function createLauncher() {
  return createLaunchers();
}

function makeRocketMesh() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.16, 1.4, 7),
    new THREE.MeshStandardMaterial({
      color: 0xe8e8e8,
      emissive: 0xff3300,
      emissiveIntensity: 0.45,
      flatShading: true,
      metalness: 0.4,
    })
  );
  body.rotation.z = Math.PI / 2;
  g.add(body);

  const nose = new THREE.Mesh(
    new THREE.ConeGeometry(0.14, 0.4, 7),
    new THREE.MeshStandardMaterial({
      color: 0xff4400,
      emissive: 0xff2200,
      emissiveIntensity: 0.7,
      flatShading: true,
    })
  );
  nose.rotation.z = -Math.PI / 2;
  nose.position.x = 0.85;
  g.add(nose);

  const flame = new THREE.PointLight(0xff6622, 2.5, 12);
  flame.position.x = -0.7;
  g.add(flame);
  return g;
}

function makeExplosion(scene, pos) {
  const burst = new THREE.Mesh(
    new THREE.SphereGeometry(1.2, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0xff8844, transparent: true, opacity: 0.9 })
  );
  burst.position.copy(pos);
  burst.position.y = 1;
  scene.add(burst);

  const light = new THREE.PointLight(0xff6622, 8, 28);
  light.position.copy(burst.position);
  scene.add(light);

  const start = performance.now();
  const tick = () => {
    const t = (performance.now() - start) / 450;
    if (t >= 1) {
      scene.remove(burst);
      scene.remove(light);
      burst.geometry.dispose();
      burst.material.dispose();
      return;
    }
    burst.scale.setScalar(1 + t * 3.5);
    burst.material.opacity = 1 - t;
    light.intensity = 8 * (1 - t);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/**
 * Rockets fly forward in the car's facing direction from left/right pod.
 */
export class CombatSystem {
  constructor(scene) {
    this.scene = scene;
    this.rockets = [];
  }

  setLauncherVisible(launchers, visible) {
    if (!launchers) return;
    launchers.visible = !!visible;
    if (launchers.userData.left) launchers.userData.left.visible = !!visible;
    if (launchers.userData.right) launchers.userData.right.visible = !!visible;
  }

  /**
   * @param {'left'|'right'} side
   * @param {number} [carSpeed=0] player speed so rocket always outruns the car
   */
  fire(player, side = 'right', carSpeed = 0) {
    if (!player) return null;

    const sign = side === 'left' ? -1 : 1;
    const origin = new THREE.Vector3(sign * 1.15, 1.0, 1.4);
    player.localToWorld(origin);

    const forward = new THREE.Vector3(0, 0, 1);
    forward.applyQuaternion(player.quaternion);
    forward.normalize();

    const rocket = makeRocketMesh();
    rocket.position.copy(origin);
    rocket.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), forward);
    this.scene.add(rocket);

    const rocketSpeed = Math.max(220, carSpeed + 110);
    const proj = {
      mesh: rocket,
      vel: forward.multiplyScalar(rocketSpeed),
      life: 2.4,
      alive: true,
    };
    this.rockets.push(proj);
    return proj;
  }

  update(dt, aiCars) {
    let hitCar = null;

    for (const r of this.rockets) {
      if (!r.alive) continue;
      r.life -= dt;
      r.mesh.position.addScaledVector(r.vel, dt);

      if (r.life <= 0) {
        r.alive = false;
        this.scene.remove(r.mesh);
        continue;
      }

      for (const car of aiCars) {
        if (car.dead || !car.mesh.visible) continue;
        const dx = r.mesh.position.x - car.mesh.position.x;
        const dy = r.mesh.position.y - (car.mesh.position.y + 0.6);
        const dz = r.mesh.position.z - car.mesh.position.z;
        if (dx * dx + dy * dy * 0.5 + dz * dz < 3.6) {
          r.alive = false;
          this.scene.remove(r.mesh);
          makeExplosion(this.scene, car.mesh.position.clone());
          hitCar = car;
          break;
        }
      }
    }

    this.rockets = this.rockets.filter((r) => r.alive);
    return hitCar;
  }

  dispose() {
    this.rockets.forEach((r) => this.scene.remove(r.mesh));
    this.rockets = [];
  }
}
