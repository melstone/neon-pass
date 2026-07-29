import * as THREE from 'three';

const flat = (color, opts = {}) =>
  new THREE.MeshStandardMaterial({
    color,
    flatShading: true,
    roughness: opts.roughness ?? 0.55,
    metalness: opts.metalness ?? 0.25,
    ...opts,
  });

function addBox(parent, w, h, d, material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function addCylinder(parent, rt, rb, h, segs, material, x, y, z, rx = 0, ry = 0, rz = Math.PI / 2) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, segs), material);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

function makeWheel(parent, x, y, z, rimColor = 0x222222, tireColor = 0x111111, radius = 0.38, width = 0.28) {
  const tire = addCylinder(parent, radius, radius, width, 10, flat(tireColor, { roughness: 0.9, metalness: 0.05 }), x, y, z);
  const rim = addCylinder(parent, radius * 0.55, radius * 0.55, width * 1.05, 8, flat(rimColor, { metalness: 0.7, roughness: 0.35 }), x, y, z);
  return { tire, rim };
}

function makeNumberDecal(parent, text, color, x, y, z, scale = 1, rotY = 0) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);
  ctx.fillStyle = color;
  ctx.font = 'bold 72px Orbitron, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 64, 68);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(0.7 * scale, 0.7 * scale), mat);
  plane.position.set(x, y, z);
  plane.rotation.y = rotY;
  parent.add(plane);
  return plane;
}

function makeStripe(parent, color, w, h, d, x, y, z) {
  return addBox(parent, w, h, d, flat(color, { roughness: 0.4 }), x, y, z);
}

/** Build a low-poly car group for a catalog variant. */
export function createCar(variant, { headlights = false } = {}) {
  const root = new THREE.Group();
  root.name = `car-${variant}`;

  const wheelMat = 0x1a1a1a;

  switch (variant) {
    case 'military': {
      const body = flat(0x4a5c3a);
      const accent = flat(0x3a4a2e);
      const glass = flat(0x1a2220, { metalness: 0.6, roughness: 0.2 });
      addBox(root, 1.9, 0.55, 4.2, body, 0, 0.55, 0);
      addBox(root, 1.7, 0.45, 2.0, body, 0, 1.0, -0.15);
      addBox(root, 1.55, 0.35, 1.1, glass, 0, 1.15, 0.35);
      addBox(root, 1.95, 0.12, 0.9, accent, 0, 0.78, 1.55);
      addBox(root, 1.95, 0.18, 0.55, accent, 0, 0.72, -1.85);
      // hood number + side numbers
      makeNumberDecal(root, '88', '#ffffff', 0, 0.92, 1.35, 1.1, 0);
      makeNumberDecal(root, '88', '#ffffff', 0.97, 0.75, -0.2, 0.85, Math.PI / 2);
      makeNumberDecal(root, '88', '#ffffff', -0.97, 0.75, -0.2, 0.85, -Math.PI / 2);
      makeWheel(root, 0.95, 0.38, 1.25, 0x888888, wheelMat);
      makeWheel(root, -0.95, 0.38, 1.25, 0x888888, wheelMat);
      makeWheel(root, 0.95, 0.38, -1.35, 0x888888, wheelMat);
      makeWheel(root, -0.95, 0.38, -1.35, 0x888888, wheelMat);
      break;
    }
    case 'silver': {
      const body = flat(0xc5c8cc, { metalness: 0.55, roughness: 0.35 });
      const dark = flat(0x3a3d42);
      const glass = flat(0x22262c, { metalness: 0.7, roughness: 0.15 });
      addBox(root, 1.85, 0.48, 4.0, body, 0, 0.52, 0);
      addBox(root, 1.65, 0.42, 1.8, body, 0, 0.95, -0.2);
      addBox(root, 1.5, 0.32, 1.0, glass, 0, 1.08, 0.25);
      addBox(root, 1.9, 0.1, 0.7, dark, 0, 0.72, 1.55);
      // twin racing stripes
      makeStripe(root, 0x2a2d32, 0.22, 0.06, 3.9, -0.18, 0.78, 0.05);
      makeStripe(root, 0x2a2d32, 0.22, 0.06, 3.9, 0.18, 0.78, 0.05);
      makeStripe(root, 0x2a2d32, 0.22, 0.05, 1.7, -0.18, 1.18, -0.25);
      makeStripe(root, 0x2a2d32, 0.22, 0.05, 1.7, 0.18, 1.18, -0.25);
      makeWheel(root, 0.92, 0.36, 1.2, 0x555555, wheelMat, 0.36, 0.26);
      makeWheel(root, -0.92, 0.36, 1.2, 0x555555, wheelMat, 0.36, 0.26);
      makeWheel(root, 0.92, 0.36, -1.3, 0x555555, wheelMat, 0.36, 0.26);
      makeWheel(root, -0.92, 0.36, -1.3, 0x555555, wheelMat, 0.36, 0.26);
      break;
    }
    case 'red': {
      const body = flat(0xe02020, { metalness: 0.35, roughness: 0.4 });
      const chrome = flat(0xd0d4d8, { metalness: 0.85, roughness: 0.25 });
      const glass = flat(0x1a2030, { metalness: 0.6, roughness: 0.2 });
      const black = flat(0x1a1a1a);
      // classic long nose 80s coupe
      addBox(root, 1.8, 0.45, 4.4, body, 0, 0.5, 0);
      addBox(root, 1.55, 0.4, 1.6, body, 0, 0.9, -0.55);
      addBox(root, 1.4, 0.3, 0.95, glass, 0, 1.05, -0.15);
      addBox(root, 1.85, 0.12, 1.4, body, 0, 0.72, 1.35);
      addBox(root, 1.7, 0.08, 0.35, chrome, 0, 0.55, 2.15);
      addBox(root, 1.7, 0.08, 0.25, chrome, 0, 0.55, -2.15);
      // custom side decals (gold/white slash)
      addBox(root, 0.05, 0.25, 1.4, flat(0xffd24a), 0.92, 0.65, 0.3);
      addBox(root, 0.05, 0.25, 1.4, flat(0xffd24a), -0.92, 0.65, 0.3);
      addBox(root, 0.05, 0.12, 0.9, flat(0xffffff), 0.93, 0.52, 0.5);
      addBox(root, 0.05, 0.12, 0.9, flat(0xffffff), -0.93, 0.52, 0.5);
      addBox(root, 0.4, 0.08, 0.5, black, 0, 0.95, 1.5);
      makeWheel(root, 0.9, 0.35, 1.35, 0xcccccc, wheelMat, 0.4, 0.28);
      makeWheel(root, -0.9, 0.35, 1.35, 0xcccccc, wheelMat, 0.4, 0.28);
      makeWheel(root, 0.9, 0.35, -1.45, 0xcccccc, wheelMat, 0.4, 0.28);
      makeWheel(root, -0.9, 0.35, -1.45, 0xcccccc, wheelMat, 0.4, 0.28);
      break;
    }
    case 'blue': {
      const body = flat(0x1e6bff, { metalness: 0.4, roughness: 0.35 });
      const white = flat(0xf5f5f5);
      const glass = flat(0x101820, { metalness: 0.65, roughness: 0.15 });
      addBox(root, 1.95, 0.5, 4.1, body, 0, 0.55, 0);
      addBox(root, 1.7, 0.48, 1.9, body, 0, 1.0, -0.25);
      addBox(root, 1.55, 0.35, 1.05, glass, 0, 1.18, 0.2);
      addBox(root, 2.05, 0.15, 0.8, body, 0, 0.78, 1.55);
      // white tuning decals
      makeStripe(root, 0xffffff, 0.18, 0.05, 3.6, 0, 0.82, 0.1);
      addBox(root, 0.08, 0.35, 1.6, white, 0.98, 0.7, 0.1);
      addBox(root, 0.08, 0.35, 1.6, white, -0.98, 0.7, 0.1);
      addBox(root, 1.6, 0.06, 0.25, white, 0, 0.82, 1.7);
      makeNumberDecal(root, '3', '#ffffff', 0.98, 0.85, -0.5, 0.9, Math.PI / 2);
      makeNumberDecal(root, '3', '#ffffff', -0.98, 0.85, -0.5, 0.9, -Math.PI / 2);
      // wing
      addBox(root, 1.9, 0.08, 0.45, flat(0x0a0a0a), 0, 1.25, -1.85);
      addBox(root, 0.12, 0.35, 0.12, flat(0x0a0a0a), 0.55, 1.05, -1.7);
      addBox(root, 0.12, 0.35, 0.12, flat(0x0a0a0a), -0.55, 1.05, -1.7);
      makeWheel(root, 0.98, 0.38, 1.25, 0xffffff, wheelMat, 0.42, 0.32);
      makeWheel(root, -0.98, 0.38, 1.25, 0xffffff, wheelMat, 0.42, 0.32);
      makeWheel(root, 0.98, 0.38, -1.35, 0xffffff, wheelMat, 0.42, 0.32);
      makeWheel(root, -0.98, 0.38, -1.35, 0xffffff, wheelMat, 0.42, 0.32);
      break;
    }
    case 'grocery':
    default: {
      const body = flat(0xf2f4f6, { metalness: 0.2, roughness: 0.5 });
      const accent = flat(0xe8eaee);
      const glass = flat(0x2a3540, { metalness: 0.5, roughness: 0.25 });
      const gold = 0xd4a017;
      addBox(root, 1.75, 0.55, 3.6, body, 0, 0.58, 0);
      addBox(root, 1.6, 0.55, 1.7, body, 0, 1.05, -0.35);
      addBox(root, 1.45, 0.4, 1.0, glass, 0, 1.2, 0.15);
      addBox(root, 1.7, 0.12, 0.55, accent, 0, 0.78, 1.45);
      // rear hatch lip
      addBox(root, 1.55, 0.1, 0.35, accent, 0, 1.15, -1.2);
      makeWheel(root, 0.88, 0.36, 1.1, gold, wheelMat, 0.36, 0.26);
      makeWheel(root, -0.88, 0.36, 1.1, gold, wheelMat, 0.36, 0.26);
      makeWheel(root, 0.88, 0.36, -1.15, gold, wheelMat, 0.36, 0.26);
      makeWheel(root, -0.88, 0.36, -1.15, gold, wheelMat, 0.36, 0.26);
      break;
    }
  }

  // headlights / taillights common
  const headMat = flat(0xfff2c4, { emissive: 0xffe08a, emissiveIntensity: 2.4 });
  addBox(root, 0.35, 0.14, 0.08, headMat, 0.55, 0.55, 2.05);
  addBox(root, 0.35, 0.14, 0.08, headMat, -0.55, 0.55, 2.05);
  addBox(root, 0.4, 0.14, 0.08, flat(0xff2020, { emissive: 0xaa0000, emissiveIntensity: 0.5 }), 0.55, 0.55, -2.05);
  addBox(root, 0.4, 0.14, 0.08, flat(0xff2020, { emissive: 0xaa0000, emissiveIntensity: 0.5 }), -0.55, 0.55, -2.05);

  // Road-lighting spotlights (local +Z = car nose) — player only
  if (headlights) {
    const makeHeadBeam = (x) => {
      const spot = new THREE.SpotLight(0xffe6b8, 9, 60, Math.PI / 6.5, 0.4, 1);
      spot.position.set(x, 0.7, 2.1);
      spot.target.position.set(x * 0.3, 0.15, 28);
      spot.castShadow = false;
      root.add(spot);
      root.add(spot.target);
      return spot;
    };
    root.userData.headlights = [makeHeadBeam(0.45), makeHeadBeam(-0.45)];
  }

  root.userData.variant = variant;
  return root;
}

/** Compact clone for garage preview cards. */
export function createPreviewCar(variant) {
  return createCar(variant, { headlights: false });
}
