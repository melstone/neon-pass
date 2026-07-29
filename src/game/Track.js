import * as THREE from 'three';

const ROAD_HALF = 7.5;
const SEGMENT_LEN = 14;
const POOL_COUNT = 48;
const LOOKAHEAD = 28;
const LOOKBEHIND = 8;

/** Visual presets for Track tab. */
export const TRACK_THEMES = {
  dusk: {
    id: 'dusk',
    fog: 0x241820,
    fogDensity: 0.0018,
    exposure: 1.35,
    asphalt: 0x3a3e46,
    shoulder: 0x3a3c40,
    ground: 0x2a2420,
    mountain: [0x1a1520, 0x161218, 0x1e1824],
    skyHorizon: 0xc44a12,
    skyMid: 0x3a1a28,
    skyZenith: 0x050508,
    celestial: 'moon',
    foliage: 'pine',
    lampBulb: 0xffe6a8,
    lampPoint: 0xffcc88,
    lampSpot: 0xffe0a8,
    hemiSky: 0xffc09a,
    hemiGround: 0x1a1420,
    hemiIntensity: 0.75,
    sunColor: 0xffb07a,
    sunIntensity: 1.05,
    ambient: 0x4a3a48,
    ambientIntensity: 0.48,
    fill: 0x8899cc,
    fillIntensity: 0.35,
  },
  miami: {
    id: 'miami',
    fog: 0x8ec8e8,
    fogDensity: 0.00085,
    exposure: 1.58,
    asphalt: 0x4a5568,
    shoulder: 0xd4c4a8,
    ground: 0xc9b896,
    mountain: [0x3d7a88, 0x6a5a88, 0x2f6b7a, 0x885a78],
    skyHorizon: 0xffb38a,
    skyMid: 0x5ec8d8,
    skyZenith: 0x2a7ab8,
    celestial: 'sun',
    foliage: 'palm',
    lampBulb: 0xff66cc,
    lampPoint: 0xff55aa,
    lampSpot: 0x66ffe0,
    hemiSky: 0xffe8c8,
    hemiGround: 0x88a090,
    hemiIntensity: 1.05,
    sunColor: 0xfff2c8,
    sunIntensity: 1.6,
    ambient: 0xa8c8e8,
    ambientIntensity: 0.65,
    fill: 0xff88cc,
    fillIntensity: 0.42,
  },
};

export function getTrackTheme(id) {
  return TRACK_THEMES[id] || TRACK_THEMES.dusk;
}

/**
 * Gentler mountain road: long straights / soft arcs,
 * with occasional paired bends (two turns close together).
 */
function roadXAt(z) {
  const main = Math.sin(z * 0.0042) * 16;
  const pair = Math.sin(z * 0.0095) * 7 * Math.max(0, Math.sin(z * 0.0021));
  const kink = Math.sin(z * 0.018) * 3.5 * Math.max(0, Math.sin(z * 0.0013 + 1.2));
  return main + pair + kink;
}

function roadYawAt(z) {
  const eps = 0.35;
  const dx = (roadXAt(z - eps) - roadXAt(z + eps)) / (2 * eps);
  return Math.atan2(dx, 1);
}

export function getRoadX(z) {
  return roadXAt(z);
}

export function getRoadYaw(z) {
  return roadYawAt(z);
}

export function getRoadHalfWidth() {
  return ROAD_HALF;
}

function makePine(height = 8) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.25, 0.35, height * 0.28, 5),
    new THREE.MeshStandardMaterial({ color: 0x4a3020, flatShading: true, roughness: 0.9 })
  );
  trunk.position.y = height * 0.14;
  g.add(trunk);

  for (let i = 0; i < 3; i++) {
    const t = i / 2;
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(2.2 - t * 0.9, height * 0.38, 6),
      new THREE.MeshStandardMaterial({
        color: i % 2 === 0 ? 0x1a3d28 : 0x143524,
        flatShading: true,
        roughness: 0.85,
      })
    );
    cone.position.y = height * 0.32 + i * height * 0.22;
    g.add(cone);
  }
  return g;
}

function makePalm(height = 9) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.32, height * 0.72, 6),
    new THREE.MeshStandardMaterial({ color: 0x8a6a40, flatShading: true, roughness: 0.88 })
  );
  trunk.position.y = height * 0.36;
  trunk.rotation.z = 0.06;
  g.add(trunk);

  const frondColors = [0x2d8a4a, 0x1f6e3a, 0x3aa05a];
  for (let i = 0; i < 6; i++) {
    const frond = new THREE.Mesh(
      new THREE.ConeGeometry(0.35, height * 0.42, 4),
      new THREE.MeshStandardMaterial({
        color: frondColors[i % frondColors.length],
        flatShading: true,
        roughness: 0.8,
      })
    );
    const a = (i / 6) * Math.PI * 2;
    frond.position.set(Math.cos(a) * 0.2, height * 0.72, Math.sin(a) * 0.2);
    frond.rotation.z = Math.cos(a) * 1.05;
    frond.rotation.x = Math.sin(a) * 1.05;
    g.add(frond);
  }

  const crown = new THREE.Mesh(
    new THREE.SphereGeometry(0.55, 6, 6),
    new THREE.MeshStandardMaterial({ color: 0x247844, flatShading: true, roughness: 0.85 })
  );
  crown.position.y = height * 0.72;
  g.add(crown);
  return g;
}

function makeTree(theme) {
  return theme.foliage === 'palm' ? makePalm(8 + Math.random() * 2) : makePine(7);
}

function makeMountain(width, height, depth, color) {
  const geo = new THREE.ConeGeometry(width * 0.55, height, 5);
  const mat = new THREE.MeshStandardMaterial({
    color,
    flatShading: true,
    roughness: 1,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.scale.set(1, 1, depth / width);
  return mesh;
}

function makeLamp(theme) {
  const g = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({
    color: theme.foliage === 'palm' ? 0x3a3a48 : 0x2a2a30,
    flatShading: true,
    metalness: 0.4,
    roughness: 0.6,
  });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 5.2, 5), poleMat);
  pole.position.y = 2.6;
  g.add(pole);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.1, 0.1), poleMat);
  arm.position.set(0.65, 5.1, 0);
  g.add(arm);

  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 8, 8),
    new THREE.MeshBasicMaterial({ color: theme.lampBulb, fog: false })
  );
  bulb.position.set(1.35, 4.95, 0);
  g.add(bulb);

  const point = new THREE.PointLight(theme.lampPoint, theme.foliage === 'palm' ? 4.2 : 3.2, 22, 2);
  point.position.copy(bulb.position);
  point.name = 'lampLight';
  point.visible = false;
  g.add(point);

  const spot = new THREE.SpotLight(theme.lampSpot, theme.foliage === 'palm' ? 8 : 7, 20, Math.PI / 4, 0.7, 1.4);
  spot.position.copy(bulb.position);
  spot.target.position.set(-1.8, -4.5, 0);
  spot.name = 'lampSpot';
  spot.visible = false;
  g.add(spot);
  g.add(spot.target);

  return g;
}

function createSky(theme) {
  const geo = new THREE.SphereGeometry(600, 32, 16);
  const colors = [];
  const pos = geo.attributes.position;
  const cHorizon = new THREE.Color(theme.skyHorizon);
  const cMid = new THREE.Color(theme.skyMid);
  const cZenith = new THREE.Color(theme.skyZenith);

  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = THREE.MathUtils.clamp((y + 200) / 500, 0, 1);
    const col = new THREE.Color();
    if (t < 0.35) col.copy(cHorizon).lerp(cMid, t / 0.35);
    else col.copy(cMid).lerp(cZenith, (t - 0.35) / 0.65);
    colors.push(col.r, col.g, col.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const mat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  return new THREE.Mesh(geo, mat);
}

function createCelestial(theme) {
  const group = new THREE.Group();
  const isSun = theme.celestial === 'sun';

  const disk = new THREE.Mesh(
    new THREE.SphereGeometry(isSun ? 6.5 : 4.5, 16, 16),
    new THREE.MeshBasicMaterial({
      color: isSun ? 0xfff0a8 : 0xfff3d6,
      fog: false,
      depthTest: false,
      depthWrite: false,
    })
  );
  disk.position.set(isSun ? 90 : 70, isSun ? 48 : 38, -260);
  disk.renderOrder = 10;
  disk.name = 'celestialDisk';
  group.add(disk);

  const glow = new THREE.Mesh(
    new THREE.SphereGeometry(isSun ? 11 : 7, 12, 12),
    new THREE.MeshBasicMaterial({
      color: isSun ? 0xffd080 : 0xffd9a0,
      transparent: true,
      opacity: isSun ? 0.28 : 0.2,
      fog: false,
      depthTest: false,
      depthWrite: false,
    })
  );
  glow.position.copy(disk.position);
  glow.renderOrder = 9;
  group.add(glow);

  const light = new THREE.DirectionalLight(isSun ? 0xffe8c0 : 0xc4d4ff, isSun ? 0.45 : 0.28);
  light.position.set(isSun ? 70 : 55, isSun ? 55 : 40, -80);
  light.name = 'celestialLight';
  group.add(light);

  return group;
}

function createSegmentMeshes(theme, asphaltMat, shoulderMat) {
  const group = new THREE.Group();

  const road = new THREE.Mesh(
    new THREE.BoxGeometry(ROAD_HALF * 2, 0.12, SEGMENT_LEN + 1.2),
    asphaltMat
  );
  road.position.y = 0.02;
  road.receiveShadow = true;
  group.add(road);

  const left = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.1, SEGMENT_LEN + 0.3), shoulderMat);
  left.position.set(-(ROAD_HALF + 0.5), 0.03, 0);
  group.add(left);

  const right = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.1, SEGMENT_LEN + 0.3), shoulderMat);
  right.position.set(ROAD_HALF + 0.5, 0.03, 0);
  group.add(right);

  for (const side of [-1, 1]) {
    const tree = makeTree(theme);
    tree.name = side < 0 ? 'treeL' : 'treeR';
    tree.position.set(side * (ROAD_HALF + 12), 0, 0);
    group.add(tree);
  }

  const lamp = makeLamp(theme);
  lamp.name = 'lamp';
  lamp.visible = false;
  group.add(lamp);

  group.userData.index = 0;
  return group;
}

function placeSegment(group, index) {
  const zMid = -(index + 0.5) * SEGMENT_LEN;
  const xMid = roadXAt(zMid);
  const yaw = roadYawAt(zMid);

  group.position.set(xMid, 0, zMid);
  group.rotation.y = yaw;
  group.userData.index = index;
  group.visible = true;

  const seed = (index * 1103515245 + 12345) >>> 0;
  const treeDist = ROAD_HALF + 10 + (seed % 9);

  const treeL = group.getObjectByName('treeL');
  const treeR = group.getObjectByName('treeR');
  if (treeL) {
    treeL.visible = seed % 4 !== 0;
    treeL.position.set(-treeDist, 0, ((seed % 5) - 2) * 0.6);
    treeL.scale.setScalar(0.9 + (seed % 30) / 100);
  }
  if (treeR) {
    treeR.visible = (seed >> 3) % 4 !== 0;
    treeR.position.set(treeDist + ((seed >> 2) % 5), 0, (((seed >> 4) % 5) - 2) * 0.6);
    treeR.scale.setScalar(0.9 + ((seed >> 5) % 30) / 100);
  }

  const lamp = group.getObjectByName('lamp');
  if (lamp) {
    const on = index % 3 === 0;
    lamp.visible = on;
    lamp.userData.activeLamp = on;
    const side = index % 6 === 0 ? -1 : 1;
    lamp.position.set(side * (ROAD_HALF + 1.4), 0, 0);
    lamp.rotation.y = side < 0 ? 0 : Math.PI;
    const point = lamp.getObjectByName('lampLight');
    const spot = lamp.getObjectByName('lampSpot');
    if (point) point.visible = false;
    if (spot) spot.visible = false;
  }
}

/**
 * Dense world-space road paint that follows the curve point-by-point,
 * so edges stay one continuous line instead of broken segment boxes.
 */
class RoadMarkings {
  constructor(parent) {
    this.root = new THREE.Group();
    this.root.name = 'road-markings';
    parent.add(this.root);

    this.step = 2.4;
    this.count = 160;
    this.minStepIndex = 0;

    const edgeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const dashMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

    this.left = [];
    this.right = [];
    this.dashes = [];

    const edgeGeo = new THREE.BoxGeometry(0.18, 0.05, this.step + 0.35);
    const dashGeo = new THREE.BoxGeometry(0.2, 0.05, 3.2);

    for (let i = 0; i < this.count; i++) {
      const L = new THREE.Mesh(edgeGeo, edgeMat);
      const R = new THREE.Mesh(edgeGeo, edgeMat);
      const D = new THREE.Mesh(dashGeo, dashMat);
      this.root.add(L, R, D);
      this.left.push(L);
      this.right.push(R);
      this.dashes.push(D);
    }

    this._relayout(0);
  }

  _placePiece(mesh, z, lateral) {
    const x = roadXAt(z);
    const yaw = roadYawAt(z);
    const rx = Math.cos(yaw) * lateral;
    const rz = Math.sin(yaw) * lateral;
    mesh.position.set(x + rx, 0.12, z + rz);
    mesh.rotation.y = yaw;
  }

  _relayout(playerZ) {
    const startIndex = Math.floor((-playerZ - 40) / this.step) - 5;
    this.minStepIndex = startIndex;

    for (let i = 0; i < this.count; i++) {
      const stepIndex = startIndex + i;
      const z = -(stepIndex + 0.5) * this.step;
      this._placePiece(this.left[i], z, -(ROAD_HALF - 0.35));
      this._placePiece(this.right[i], z, ROAD_HALF - 0.35);

      const dashOn = stepIndex % 3 === 0;
      this.dashes[i].visible = dashOn;
      if (dashOn) this._placePiece(this.dashes[i], z, 0);
    }
  }

  update(playerZ) {
    const startIndex = Math.floor((-playerZ - 40) / this.step) - 5;
    if (startIndex !== this.minStepIndex) this._relayout(playerZ);
  }

  dispose() {
    this.root.parent?.remove(this.root);
  }
}

export class InfiniteTrack {
  /**
   * @param {THREE.Scene} scene
   * @param {string} [themeId]
   */
  constructor(scene, themeId = 'dusk') {
    this.scene = scene;
    this.theme = getTrackTheme(themeId);
    this.root = new THREE.Group();
    this.root.name = 'track-env';
    this.segments = [];
    this.mountains = [];
    this.minIndex = 0;
    this.maxIndex = -1;

    const asphaltMat = new THREE.MeshStandardMaterial({
      color: this.theme.asphalt,
      flatShading: true,
      roughness: 0.92,
      metalness: 0.05,
    });
    const shoulderMat = new THREE.MeshStandardMaterial({
      color: this.theme.shoulder,
      flatShading: true,
      roughness: 0.95,
    });

    for (let i = 0; i < POOL_COUNT; i++) {
      const seg = createSegmentMeshes(this.theme, asphaltMat, shoulderMat);
      this.root.add(seg);
      this.segments.push(seg);
      placeSegment(seg, i - LOOKBEHIND);
    }
    this.minIndex = -LOOKBEHIND;
    this.maxIndex = -LOOKBEHIND + POOL_COUNT - 1;

    this.markings = new RoadMarkings(this.root);

    this.ground = new THREE.Mesh(
      new THREE.PlaneGeometry(500, 900),
      new THREE.MeshStandardMaterial({ color: this.theme.ground, flatShading: true, roughness: 1 })
    );
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.position.y = -0.08;
    this.ground.receiveShadow = true;
    this.root.add(this.ground);

    const mtColors = this.theme.mountain;
    for (let i = 0; i < 16; i++) {
      const m = makeMountain(40 + (i % 5) * 10, 40 + (i % 4) * 12, 35, mtColors[i % mtColors.length]);
      this.mountains.push(m);
      this.root.add(m);
    }

    this.sky = createSky(this.theme);
    this.celestial = createCelestial(this.theme);
    scene.add(this.sky);
    scene.add(this.celestial);
    scene.add(this.root);

    this._layoutMountains(0);
  }

  _layoutMountains(playerZ) {
    const x0 = roadXAt(playerZ);
    for (let i = 0; i < this.mountains.length; i++) {
      const angle = (i / this.mountains.length) * Math.PI * 2;
      const radius = 180 + (i % 5) * 35;
      const m = this.mountains[i];
      m.position.set(
        x0 + Math.cos(angle) * radius,
        8 + (i % 3) * 4,
        playerZ - 40 + Math.sin(angle) * radius * 0.55
      );
    }
  }

  update(playerZ) {
    const playerIndex = Math.floor(-playerZ / SEGMENT_LEN);
    const desiredMin = playerIndex - LOOKBEHIND;
    const desiredMax = playerIndex + LOOKAHEAD;

    while (this.minIndex < desiredMin) {
      const seg = this.segments.find((s) => s.userData.index === this.minIndex);
      if (seg) {
        const next = this.maxIndex + 1;
        placeSegment(seg, next);
        this.maxIndex = next;
      }
      this.minIndex += 1;
    }

    if (this.maxIndex < desiredMax - 2 || this.minIndex > desiredMin + 2) {
      let idx = desiredMin;
      for (const seg of this.segments) {
        placeSegment(seg, idx++);
      }
      this.minIndex = desiredMin;
      this.maxIndex = desiredMin + POOL_COUNT - 1;
    }

    const x0 = roadXAt(playerZ);
    this.ground.position.set(x0, -0.08, playerZ - 120);
    this.sky.position.set(x0, 0, playerZ);
    this.celestial.position.set(x0, 0, playerZ);
    this._layoutMountains(playerZ);
    this.markings?.update(playerZ);
    this._updateLampLights(playerZ);
  }

  _updateLampLights(playerZ) {
    for (const seg of this.segments) {
      const lamp = seg.getObjectByName('lamp');
      if (!lamp || !lamp.userData.activeLamp) continue;

      const dz = Math.abs(seg.position.z - playerZ);
      const point = lamp.getObjectByName('lampLight');
      const spot = lamp.getObjectByName('lampSpot');

      if (point) point.visible = dz < 55;
      if (spot) spot.visible = dz < 38;
    }
  }

  reset() {
    let idx = -LOOKBEHIND;
    for (const seg of this.segments) {
      placeSegment(seg, idx++);
    }
    this.minIndex = -LOOKBEHIND;
    this.maxIndex = -LOOKBEHIND + POOL_COUNT - 1;
    this.update(0);
  }

  dispose() {
    this.markings?.dispose();
    this.scene.remove(this.root);
    this.scene.remove(this.sky);
    this.scene.remove(this.celestial);
    this.root.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose?.();
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose?.());
        else obj.material.dispose?.();
      }
    });
    this.sky.geometry?.dispose?.();
    this.sky.material?.dispose?.();
  }
}

export function createTrackEnvironment(scene, themeId) {
  return new InfiniteTrack(scene, themeId);
}

export function createGarageBackdrop(scene) {
  const group = new THREE.Group();

  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(18, 48),
    new THREE.MeshStandardMaterial({ color: 0x16161a, roughness: 0.85, metalness: 0.2 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(5.5, 6.2, 48),
    new THREE.MeshStandardMaterial({ color: 0x2a2a30, emissive: 0x111114, roughness: 0.5 })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.02;
  group.add(ring);

  const backdrop = new THREE.Mesh(
    new THREE.PlaneGeometry(40, 20),
    new THREE.MeshStandardMaterial({ color: 0x0c0c10, roughness: 1 })
  );
  backdrop.position.set(0, 8, -12);
  group.add(backdrop);

  scene.add(group);
  return group;
}
