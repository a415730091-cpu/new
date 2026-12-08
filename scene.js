// 宣告儲存所有會移動的村莊旅人與藍鯨坐騎的陣列
let movers = [];
// 宣告儲存 5 個集章點資料與 3D 圓圈物件的陣列
let stampSpots = [];
// 宣告儲存背景蓬鬆白雲的陣列
let mapleClouds = [];
// 宣告儲存光圈傳送門旋轉光環的陣列
let portalRings = [];
// 宣告儲存酷炫魔法拱橋上漂浮光球與光環的陣列
let bridgeEffects = [];
// 宣告玩家角色群組與各部位參考
let playerRig = {
  group: null,       // 玩家整體 3D 群組
  torsoMat: null,    // 上衣材質
  hairMat: null,     // 頭髮材質
  hatMesh: null,     // 帽子網格
  bagMesh: null,     // 背包網格
  petGroup: null,    // 寵物群組
  leftLeg: null,     // 左腳網格
  rightLeg: null,    // 右腳網格
  targetPos: null,   // 玩家移動目標座標
  isMoving: false,   // 玩家是否正在移動中
  activeSpotId: null // 玩家目前正在挑戰或已抵達的集章點 ID
};

// 動態繪製《楓之谷》手繪不規則石磚牆貼圖
function createMapleStoneTexture() {
  // 建立 2D 畫布元素
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  // 石磚縫隙深灰底色
  ctx.fillStyle = '#5c677d';
  ctx.fillRect(0, 0, 256, 128);

  // 繪製多排大小交錯的淺灰米白石塊，呈現弓箭手村石牆質感
  const stoneColors = ['#e9ecef', '#dee2e6', '#ced4da', '#f8f9fa', '#d8dee9'];
  const rows = 4;
  const rowH = 128 / rows;
  for (let r = 0; r < rows; r++) {
    let curX = (r % 2) * -22;
    while (curX < 256) {
      const stoneW = 34 + ((r * 17 + Math.abs(curX)) % 22);
      ctx.fillStyle = stoneColors[(r + Math.floor(Math.abs(curX) / 20)) % stoneColors.length];
      const pad = 3;
      const x = curX + pad;
      const y = r * rowH + pad;
      const w = stoneW - pad * 2;
      const h = rowH - pad * 2;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 6);
      ctx.fill();

      ctx.strokeStyle = '#8d99ae';
      ctx.lineWidth = 2;
      ctx.stroke();

      curX += stoneW;
    }
  }

  // 轉換為 Three.js 重複貼圖
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 1);
  return texture;
}

// 建立《楓之谷》弓箭手村童話背景（青草丘陵、湖泊水面、遠山峰與蓬鬆大白雲）
function createMapleBackdrop(scene) {
  // 1. 底部清澈湖水
  const lakeGeo = new THREE.PlaneGeometry(420, 420);
  const lakeMat = new THREE.MeshStandardMaterial({
    color: 0x38b6ff,
    roughness: 0.35,
    metalness: 0.08
  });
  const lake = new THREE.Mesh(lakeGeo, lakeMat);
  lake.rotation.x = -Math.PI / 2;
  lake.position.y = -2.2;
  scene.add(lake);

  // 周圍起伏的翠綠草地丘陵圓盤
  const hillMat = new THREE.MeshStandardMaterial({
    color: 0x70e000,
    flatShading: true,
    roughness: 0.85
  });
  const hillSpecs = [
    { x: -34, z: -30, r: 28, h: 1.6 },
    { x: 32, z: -28, r: 30, h: 1.8 },
    { x: 36, z: 24, r: 27, h: 1.5 },
    { x: -14, z: -50, r: 34, h: 2.0 }
  ];
  hillSpecs.forEach((h) => {
    const hill = new THREE.Mesh(new THREE.CylinderGeometry(h.r * 0.75, h.r, h.h, 14), hillMat);
    hill.position.set(h.x, -2.2 + h.h / 2, h.z);
    scene.add(hill);
  });

  // 2. 遠方藍綠色層疊山峰
  const peakMatNear = new THREE.MeshStandardMaterial({ color: 0x4ea8de, flatShading: true, roughness: 0.9 });
  const peakMatFar = new THREE.MeshStandardMaterial({ color: 0x72efdd, flatShading: true, roughness: 0.9 });
  const peaks = [
    { x: -65, z: -72, r: 24, h: 22, far: true },
    { x: -28, z: -80, r: 28, h: 26, far: false },
    { x: 12, z: -84, r: 30, h: 28, far: true },
    { x: 52, z: -74, r: 26, h: 24, far: false },
    { x: 78, z: -32, r: 24, h: 20, far: true },
    { x: -78, z: -25, r: 24, h: 19, far: false },
    { x: -68, z: 54, r: 26, h: 21, far: true },
    { x: 64, z: 58, r: 26, h: 22, far: false }
  ];
  peaks.forEach((p) => {
    const mesh = new THREE.Mesh(new THREE.ConeGeometry(p.r, p.h, 6), p.far ? peakMatFar : peakMatNear);
    mesh.position.set(p.x, -2.2 + p.h / 2, p.z);
    scene.add(mesh);
  });

  // 3. 蓬鬆可愛的《楓之谷》大白雲群
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    flatShading: true,
    roughness: 0.6
  });
  const cloudSpots = [
    { x: -34, y: 6.5, z: -34, speed: 0.35 },
    { x: 26, y: 7.8, z: -38, speed: 0.28 },
    { x: -42, y: 6.0, z: 22, speed: 0.42 },
    { x: 40, y: 6.8, z: 26, speed: 0.32 },
    { x: 0, y: 9.2, z: -50, speed: 0.25 }
  ];
  cloudSpots.forEach((c) => {
    const g = new THREE.Group();
    g.position.set(c.x, c.y, c.z);
    const p1 = new THREE.Mesh(new THREE.IcosahedronGeometry(3.0, 1), cloudMat);
    const p2 = new THREE.Mesh(new THREE.IcosahedronGeometry(2.2, 1), cloudMat);
    const p3 = new THREE.Mesh(new THREE.IcosahedronGeometry(2.0, 1), cloudMat);
    const p4 = new THREE.Mesh(new THREE.IcosahedronGeometry(1.7, 1), cloudMat);
    p2.position.set(2.4, -0.35, 0.3);
    p3.position.set(-2.3, -0.4, -0.2);
    p4.position.set(0.5, 1.3, 0.2);
    g.add(p1, p2, p3, p4);
    scene.add(g);

    mapleClouds.push({
      group: g,
      baseX: c.x,
      baseY: c.y,
      speed: c.speed,
      phase: Math.random() * Math.PI * 2
    });
  });
}

// 產生不規則有機多邊形的 2D 形狀點位（繞原點一圈，半徑隨角度自然起伏）
function buildIrregularShape(baseRadius, seedOffset, pointCount = 14) {
  const shape = new THREE.Shape();
  for (let i = 0; i < pointCount; i++) {
    const angle = (i / pointCount) * Math.PI * 2;
    // 用多頻率正弦波做出不規則的島嶼海岸線與突出角
    const wave =
      1.0 +
      0.18 * Math.sin(angle * 3 + seedOffset) +
      0.11 * Math.cos(angle * 5 - seedOffset * 1.7) +
      0.07 * Math.sin(angle * 2 + seedOffset * 2.3);
    const r = baseRadius * wave;
    const px = Math.cos(angle) * r;
    const py = Math.sin(angle) * r;
    if (i === 0) {
      shape.moveTo(px, py);
    } else {
      shape.lineTo(px, py);
    }
  }
  shape.closePath();
  return shape;
}

// 建立不規則形狀的《楓之谷》石磚牆 ＋ 鮮綠草皮浮島（頂面精準對齊 Y = 0 可行走）
function createIrregularIsland(x, z, baseRadius, height, seedOffset) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  // 1. 下層不規則石磚牆基座
  const stoneHeight = Math.max(0.8, height - 0.24);
  const stoneShape = buildIrregularShape(baseRadius * 0.96, seedOffset, 14);
  const stoneGeo = new THREE.ExtrudeGeometry(stoneShape, {
    depth: stoneHeight,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.08,
    bevelSegments: 2
  });
  // 擠出預設沿 +Z 軸，轉 -PI/2 讓擠出高度朝 -Y 往下延伸
  stoneGeo.rotateX(Math.PI / 2);
  const stoneMat = new THREE.MeshStandardMaterial({
    map: createMapleStoneTexture(),
    roughness: 0.85,
    flatShading: true
  });
  const stoneMesh = new THREE.Mesh(stoneGeo, stoneMat);
  stoneMesh.position.y = -0.24;
  stoneMesh.castShadow = true;
  stoneMesh.receiveShadow = true;
  group.add(stoneMesh);

  // 2. 上層不規則鮮綠草皮層（頂面精準落在 Y = 0，並標記為可走地面）
  const grassShape = buildIrregularShape(baseRadius * 1.02, seedOffset, 14);
  const grassGeo = new THREE.ExtrudeGeometry(grassShape, {
    depth: 0.24,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.06,
    bevelSegments: 2
  });
  grassGeo.rotateX(Math.PI / 2);
  const grassMat = new THREE.MeshStandardMaterial({
    color: 0x80ed99,
    roughness: 0.8,
    flatShading: true
  });
  const grassMesh = new THREE.Mesh(grassGeo, grassMat);
  // 旋轉後頂面位於 y = 0，底面位於 y = -0.24
  grassMesh.position.y = 0;
  grassMesh.userData.isWalkable = true;
  grassMesh.castShadow = true;
  grassMesh.receiveShadow = true;
  group.add(grassMesh);

  return group;
}

// 建立「酷酷的魔法能量拱橋」（取代木頭橋：發光能量路面、拱形星光光環與漂浮魔法水晶球）
function createCoolMagicBridge(x1, z1, x2, z2, width, accentColor = 0x00f5d4) {
  const bridgeGroup = new THREE.Group();
  const dx = x2 - x1;
  const dz = z2 - z1;
  const length = Math.hypot(dx, dz);
  const angle = Math.atan2(dx, dz);

  // 1. 可走的能量橋面底板（支援滑鼠點擊走上橋，頂面微拱起且保持可走）
  const deckGeo = new THREE.BoxGeometry(width, 0.24, length);
  const deckMat = new THREE.MeshStandardMaterial({
    color: 0x1b263b,
    emissive: accentColor,
    emissiveIntensity: 0.22,
    roughness: 0.35,
    metalness: 0.4,
    flatShading: true
  });
  const deck = new THREE.Mesh(deckGeo, deckMat);
  deck.position.y = 0.02;
  deck.userData.isWalkable = true;
  deck.receiveShadow = true;
  deck.castShadow = true;
  bridgeGroup.add(deck);

  // 2. 橋面中央發光能量光帶
  const stripMat = new THREE.MeshBasicMaterial({ color: accentColor });
  const centerStrip = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, length * 0.94), stripMat);
  centerStrip.position.y = 0.15;
  bridgeGroup.add(centerStrip);

  // 3. 跨越橋身的酷炫魔法拱門光環（每隔一段距離一座發光光環）
  const archCount = Math.max(2, Math.floor(length / 2.8));
  const archMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 0.85,
    roughness: 0.2,
    metalness: 0.5
  });
  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: accentColor,
    emissiveIntensity: 1.0,
    flatShading: true
  });

  for (let i = 0; i <= archCount; i++) {
    const zPos = -length / 2 + (length / archCount) * i;
    // 半圓拱門光環
    const archGeo = new THREE.TorusGeometry(width * 0.52, 0.065, 8, 20, Math.PI);
    const arch = new THREE.Mesh(archGeo, archMat);
    arch.position.set(0, 0.12, zPos);
    bridgeGroup.add(arch);

    // 拱門兩側漂浮的魔法能量球（會在 update 中上下浮動）
    [-1, 1].forEach((side) => {
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), crystalMat);
      const baseY = 0.95;
      orb.position.set(side * (width * 0.54), baseY, zPos);
      bridgeGroup.add(orb);

      bridgeEffects.push({
        orb: orb,
        baseY: baseY,
        phase: i * 0.9 + (side > 0 ? 0 : 1.5)
      });
    });
  }

  bridgeGroup.position.set((x1 + x2) / 2, 0, (z1 + z2) / 2);
  bridgeGroup.rotation.y = angle;
  return bridgeGroup;
}

// 建立《楓之谷》橘紅圓頂蘑菇小屋
function createMushroomHouse(x, z, rotationY = 0) {
  const house = new THREE.Group();
  house.position.set(x, 0, z);
  house.rotation.y = rotationY;

  const wallMat = new THREE.MeshStandardMaterial({ color: 0xfff3b0, flatShading: true });
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.45, 1.75, 12), wallMat);
  wall.position.y = 0.875;
  wall.castShadow = true;
  wall.receiveShadow = true;
  house.add(wall);

  const capMat = new THREE.MeshStandardMaterial({ color: 0xf77f00, flatShading: true });
  const cap = new THREE.Mesh(new THREE.SphereGeometry(2.0, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), capMat);
  cap.position.y = 1.6;
  cap.castShadow = true;
  house.add(cap);

  const spotMat = new THREE.MeshStandardMaterial({ color: 0xffffff, flatShading: true });
  [0, 1.2, 2.4, 3.6, 4.8].forEach((a) => {
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 8), spotMat);
    dot.position.set(Math.cos(a) * 1.4, 2.5, Math.sin(a) * 1.4);
    house.add(dot);
  });

  const doorMat = new THREE.MeshStandardMaterial({ color: 0x6f4518, flatShading: true });
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.1, 0.2), doorMat);
  door.position.set(0, 0.55, 1.38);
  house.add(door);

  return house;
}

// 建立《楓之谷》藍色光圈傳送門
function createMaplePortal(x, z, rotationY = 0) {
  const portal = new THREE.Group();
  portal.position.set(x, 0, z);
  portal.rotation.y = rotationY;

  const woodMat = new THREE.MeshStandardMaterial({ color: 0x9c6644, flatShading: true });
  const leftPost = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 2.2, 8), woodMat);
  leftPost.position.set(-1.0, 1.1, 0);
  leftPost.castShadow = true;
  const rightPost = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 2.2, 8), woodMat);
  rightPost.position.set(1.0, 1.1, 0);
  rightPost.castShadow = true;
  const topSign = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.45, 0.22), woodMat);
  topSign.position.set(0, 2.15, 0);
  topSign.castShadow = true;
  portal.add(leftPost, rightPost, topSign);

  const ringMat = new THREE.MeshBasicMaterial({ color: 0x4cc9f0, side: THREE.DoubleSide });
  const outerRing = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.1, 10, 24), ringMat);
  outerRing.position.set(0, 1.0, 0);
  outerRing.scale.set(0.85, 1.25, 1);
  portal.add(outerRing);

  const innerCore = new THREE.Mesh(
    new THREE.CircleGeometry(0.68, 20),
    new THREE.MeshBasicMaterial({ color: 0xcaf0f8, transparent: true, opacity: 0.75, side: THREE.DoubleSide })
  );
  innerCore.position.set(0, 1.0, 0);
  innerCore.scale.set(0.82, 1.2, 1);
  portal.add(innerCore);

  portalRings.push(outerRing);
  return portal;
}

// 建立《楓之谷》叢生小蘑菇裝飾
function createCuteMushrooms(x, z) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  const stemMat = new THREE.MeshStandardMaterial({ color: 0xfff8e7, flatShading: true });
  const specs = [
    { dx: 0, dz: 0, s: 1.0, color: 0xf77f00 },
    { dx: 0.46, dz: 0.2, s: 0.72, color: 0xe63946 },
    { dx: -0.38, dz: 0.26, s: 0.62, color: 0xffb703 }
  ];

  specs.forEach((m) => {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * m.s, 0.18 * m.s, 0.42 * m.s, 8), stemMat);
    stem.position.set(m.dx, 0.21 * m.s, m.dz);
    stem.castShadow = true;

    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.36 * m.s, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
      new THREE.MeshStandardMaterial({ color: m.color, flatShading: true })
    );
    cap.position.set(m.dx, 0.38 * m.s, m.dz);
    cap.castShadow = true;
    group.add(stem, cap);
  });

  return group;
}

// 建立低多邊形樹木（圓柱樹幹 ＋ 三顆大小不同的綠色或紫色多面體球）
function createLowPolyTree(x, z, isPurple = false) {
  const tree = new THREE.Group();
  tree.position.set(x, 0, z);

  const trunkGeo = new THREE.CylinderGeometry(0.24, 0.38, 2.2, 8);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7f4f24, flatShading: true });
  const trunk = new THREE.Mesh(trunkGeo, trunkMat);
  trunk.position.y = 1.1;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  tree.add(trunk);

  const colors = isPurple
    ? [0xb5179e, 0x9b5de5, 0xf15bb5]
    : [0x55a630, 0x80b918, 0xaacc00];

  const foliageSpecs = [
    { radius: 1.4, y: 2.5, x: 0, z: 0, color: colors[0] },
    { radius: 1.0, y: 3.38, x: 0.3, z: -0.2, color: colors[1] },
    { radius: 0.74, y: 2.85, x: -0.48, z: 0.35, color: colors[2] }
  ];

  foliageSpecs.forEach((spec) => {
    const leafGeo = new THREE.IcosahedronGeometry(spec.radius, 1);
    const leafMat = new THREE.MeshStandardMaterial({ color: spec.color, flatShading: true });
    const leafMesh = new THREE.Mesh(leafGeo, leafMat);
    leafMesh.position.set(spec.x, spec.y, spec.z);
    leafMesh.castShadow = true;
    leafMesh.receiveShadow = true;
    tree.add(leafMesh);
  });

  return tree;
}

// 建立《楓之谷》木頭長椅
function createBench(x, z, rotationY = 0) {
  const bench = new THREE.Group();
  bench.position.set(x, 0, z);
  bench.rotation.y = rotationY;

  const woodMat = new THREE.MeshStandardMaterial({ color: 0xe6ccb2, flatShading: true });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x7f5539, flatShading: true });

  const seat = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.16, 0.76), woodMat);
  seat.position.set(0, 0.52, 0);
  seat.castShadow = true;
  seat.receiveShadow = true;
  bench.add(seat);

  const backrest = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.5, 0.14), woodMat);
  backrest.position.set(0, 0.86, -0.3);
  backrest.rotation.x = -0.14;
  backrest.castShadow = true;
  bench.add(backrest);

  const legGeo = new THREE.BoxGeometry(0.18, 0.52, 0.18);
  [[-0.84, 0.24], [0.84, 0.24], [-0.84, -0.24], [0.84, -0.24]].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(legGeo, frameMat);
    leg.position.set(lx, 0.26, lz);
    leg.castShadow = true;
    bench.add(leg);
  });

  return bench;
}

// 建立《楓之谷》童話木桿暖燈
function createStreetLamp(x, z) {
  const lamp = new THREE.Group();
  lamp.position.set(x, 0, z);

  const poleMat = new THREE.MeshStandardMaterial({ color: 0x6f4518, flatShading: true });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.35, 8), poleMat);
  base.position.y = 0.175;
  base.castShadow = true;
  lamp.add(base);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 3.4, 8), poleMat);
  pole.position.y = 1.7;
  pole.castShadow = true;
  lamp.add(pole);

  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff3b0,
    emissive: 0xffbe0b,
    emissiveIntensity: 0.9,
    flatShading: true
  });
  const bulb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.34, 1), bulbMat);
  bulb.position.y = 3.55;
  lamp.add(bulb);

  return lamp;
}

// 建立可自訂外觀的玩家角色與跟隨的小寵物
function createPlayerCharacter(scene, startPos) {
  const group = new THREE.Group();
  group.position.copy(startPos);

  const torsoMat = new THREE.MeshStandardMaterial({ color: 0xff595e, flatShading: true });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x3d2b1f, flatShading: true });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xffcdb2, flatShading: true });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1d3557, flatShading: true });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.68, 0.28), torsoMat);
  torso.position.y = 0.88;
  torso.castShadow = true;
  group.add(torso);

  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.25, 1), skinMat);
  head.position.y = 1.46;
  head.castShadow = true;
  group.add(head);

  const hair = new THREE.Mesh(new THREE.IcosahedronGeometry(0.27, 1), hairMat);
  hair.position.set(0, 1.54, -0.04);
  hair.scale.set(1.02, 0.78, 1.05);
  hair.castShadow = true;
  group.add(hair);

  const hatGroup = new THREE.Group();
  const brim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.42, 0.06, 12),
    new THREE.MeshStandardMaterial({ color: 0xffca3a, flatShading: true })
  );
  brim.position.y = 1.72;
  brim.castShadow = true;
  const crown = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.26, 0.22, 12),
    new THREE.MeshStandardMaterial({ color: 0xffca3a, flatShading: true })
  );
  crown.position.y = 1.84;
  crown.castShadow = true;
  hatGroup.add(brim);
  hatGroup.add(crown);
  group.add(hatGroup);

  const bagMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.46, 0.2),
    new THREE.MeshStandardMaterial({ color: 0x6a4c93, flatShading: true })
  );
  bagMesh.position.set(0, 0.92, -0.23);
  bagMesh.castShadow = true;
  group.add(bagMesh);

  const legGeo = new THREE.BoxGeometry(0.16, 0.52, 0.18);
  const leftLeg = new THREE.Mesh(legGeo, pantsMat);
  const rightLeg = new THREE.Mesh(legGeo, pantsMat);
  leftLeg.position.set(-0.13, 0.26, 0);
  rightLeg.position.set(0.13, 0.26, 0);
  leftLeg.castShadow = true;
  rightLeg.castShadow = true;
  group.add(leftLeg);
  group.add(rightLeg);

  const petGroup = new THREE.Group();
  petGroup.position.set(startPos.x + 1.1, 0, startPos.z + 0.8);
  const petBody = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.26, 1),
    new THREE.MeshStandardMaterial({ color: 0xff9f1c, flatShading: true })
  );
  petBody.position.y = 0.28;
  petBody.castShadow = true;
  petGroup.add(petBody);

  const earGeo = new THREE.BoxGeometry(0.08, 0.16, 0.08);
  const earMat = new THREE.MeshStandardMaterial({ color: 0xe76f51, flatShading: true });
  const earL = new THREE.Mesh(earGeo, earMat);
  const earR = new THREE.Mesh(earGeo, earMat);
  earL.position.set(-0.11, 0.56, 0);
  earR.position.set(0.11, 0.56, 0);
  petGroup.add(earL, earR);

  scene.add(group);
  scene.add(petGroup);

  playerRig.group = group;
  playerRig.torsoMat = torsoMat;
  playerRig.hairMat = hairMat;
  playerRig.hatMesh = hatGroup;
  playerRig.bagMesh = bagMesh;
  playerRig.petGroup = petGroup;
  playerRig.leftLeg = leftLeg;
  playerRig.rightLeg = rightLeg;
}

// 依據 UI 控制項即時更新玩家外觀（上衣、頭髮、帽子、背包、寵物）
function syncPlayerAppearanceFromUI() {
  if (!playerRig.group) return;
  const shirtVal = document.getElementById('shirt-color').value;
  const hairVal = document.getElementById('hair-color').value;
  const hasHat = document.getElementById('has-hat').checked;
  const hasBag = document.getElementById('has-bag').checked;
  const hasPet = document.getElementById('has-pet').checked;

  playerRig.torsoMat.color.set(shirtVal);
  playerRig.hairMat.color.set(hairVal);
  playerRig.hatMesh.visible = hasHat;
  playerRig.bagMesh.visible = hasBag;
  playerRig.petGroup.visible = hasPet;
}

// 產生簡單的加減乘數學題目與答案
function generateMathProblem(index) {
  const a = 3 + index * 2 + Math.floor(Math.random() * 5);
  const b = 2 + index + Math.floor(Math.random() * 6);
  if (index % 3 === 0) {
    return { text: `${a} + ${b} = ?`, answer: a + b };
  } else if (index % 3 === 1) {
    return { text: `${a + b} - ${b} = ?`, answer: a };
  } else {
    const smallA = 2 + Math.floor(Math.random() * 5);
    const smallB = 2 + Math.floor(Math.random() * 4);
    return { text: `${smallA} × ${smallB} = ?`, answer: smallA * smallB };
  }
}

// 建立 5 個集章點，對齊不規則浮島與魔法拱橋位置
function createStampSpots(scene) {
  const defs = [
    { id: 1, name: '自由市場入口', x: -12.5, z: -6.5, desc: '位於左上方不規則浮島的藍色傳送門旁，冒險家們常在此集合！' },
    { id: 2, name: '蘑菇小徑', x: -13.5, z: -10.5, desc: '長滿可愛紅橘蘑菇與雙層童話樹的林間小徑，風景十分清新。' },
    { id: 3, name: '蘑菇屋廣場', x: 11.0, z: -5.5, desc: '右上方斜向連接的浮島高台，橘頂蘑菇屋與暖燈就在一旁。' },
    { id: 4, name: '星光拱橋口', x: 0.5, z: 7.5, desc: '連接魔法能量拱橋的南側路口，腳下就是碧藍湖水與浮游光球。' },
    { id: 5, name: '弓箭手村瞭望台', x: 2.5, z: 11.5, desc: '南方不規則草地浮島的集章終點站，答對題目就能集滿全部 5 枚印章！' }
  ];

  defs.forEach((d, idx) => {
    const radius = 1.45;
    const ringGeo = new THREE.RingGeometry(radius - 0.16, radius, 32);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.set(d.x, 0.03, d.z);
    scene.add(ringMesh);

    const fillGeo = new THREE.CircleGeometry(radius - 0.16, 32);
    const fillMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide
    });
    const fillMesh = new THREE.Mesh(fillGeo, fillMat);
    fillMesh.rotation.x = -Math.PI / 2;
    fillMesh.position.set(d.x, 0.025, d.z);
    scene.add(fillMesh);

    stampSpots.push({
      id: d.id,
      labelText: `${d.id}. ${d.name}`,
      name: d.name,
      desc: d.desc,
      x: d.x,
      z: d.z,
      radius: radius,
      ringMat: ringMat,
      fillMat: fillMat,
      completed: false,
      wrongAttempt: false,
      problem: generateMathProblem(idx)
    });
  });
}

// 讓玩家角色走向指定座標，並可選擇是否綁定某個集章點
function commandPlayerMoveTo(x, z, spotId = null) {
  if (!playerRig.group) return;
  playerRig.targetPos = new THREE.Vector3(x, 0, z);
  playerRig.isMoving = true;
  playerRig.activeSpotId = spotId;
}

// 建立《楓之谷》小精靈旅人或戴花圈迷你藍鯨坐騎
function createMover(type, startPos, endPos, speed, colorHex) {
  const group = new THREE.Group();
  group.position.copy(startPos);

  const bodyMat = new THREE.MeshStandardMaterial({ color: colorHex, flatShading: true });
  const headMat = new THREE.MeshStandardMaterial({ color: 0xffcdb2, flatShading: true });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x3d405b, flatShading: true });

  let leftLeg = null;
  let rightLeg = null;
  let whaleTail = null;

  if (type === 'whale') {
    const whaleMat = new THREE.MeshStandardMaterial({ color: 0x2b4c7e, flatShading: true });
    const bellyMat = new THREE.MeshStandardMaterial({ color: 0xd8f3dc, flatShading: true });

    const whaleBody = new THREE.Mesh(new THREE.IcosahedronGeometry(0.62, 1), whaleMat);
    whaleBody.position.y = 0.72;
    whaleBody.scale.set(0.95, 0.9, 1.25);
    whaleBody.castShadow = true;
    group.add(whaleBody);

    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), bellyMat);
    belly.position.set(0, 0.52, 0.12);
    belly.scale.set(0.85, 0.5, 1.1);
    group.add(belly);

    whaleTail = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.14, 0.35), whaleMat);
    whaleTail.position.set(0, 0.72, -0.82);
    whaleTail.castShadow = true;
    group.add(whaleTail);

    const flowerColors = [0xff595e, 0xffca3a, 0x8ac926, 0xf72585];
    flowerColors.forEach((fc, idx) => {
      const a = (idx / flowerColors.length) * Math.PI * 2;
      const flower = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.11, 0),
        new THREE.MeshStandardMaterial({ color: fc, flatShading: true })
      );
      flower.position.set(Math.cos(a) * 0.38, 1.15, Math.sin(a) * 0.38 + 0.1);
      group.add(flower);
    });

    const riderTorso = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.2), bodyMat);
    riderTorso.position.set(0, 1.42, -0.05);
    riderTorso.castShadow = true;
    const riderHead = new THREE.Mesh(new THREE.IcosahedronGeometry(0.18, 1), headMat);
    riderHead.position.set(0, 1.78, -0.05);
    riderHead.castShadow = true;
    group.add(riderTorso, riderHead);
  } else {
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.62, 0.26), bodyMat);
    torso.position.y = 0.84;
    torso.castShadow = true;
    group.add(torso);

    const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.23, 1), headMat);
    head.position.y = 1.4;
    head.castShadow = true;
    group.add(head);

    const cap = new THREE.Mesh(
      new THREE.ConeGeometry(0.28, 0.34, 8),
      new THREE.MeshStandardMaterial({ color: 0xf77f00, flatShading: true })
    );
    cap.position.y = 1.68;
    cap.castShadow = true;
    group.add(cap);

    const legGeo = new THREE.BoxGeometry(0.16, 0.48, 0.16);
    leftLeg = new THREE.Mesh(legGeo, pantsMat);
    rightLeg = new THREE.Mesh(legGeo, pantsMat);
    leftLeg.position.set(-0.12, 0.32, 0);
    rightLeg.position.set(0.12, 0.32, 0);
    leftLeg.castShadow = true;
    rightLeg.castShadow = true;
    group.add(leftLeg, rightLeg);
  }

  group.lookAt(endPos);

  movers.push({
    mesh: group,
    type: type,
    start: startPos.clone(),
    end: endPos.clone(),
    speed: speed,
    progress: Math.random(),
    direction: 1,
    leftLeg: leftLeg,
    rightLeg: rightLeg,
    whaleTail: whaleTail
  });

  return group;
}

// 初始化整個 3D《楓之谷》不規則浮島與魔法拱橋場景
function buildWorld(scene) {
  movers = [];
  stampSpots = [];
  mapleClouds = [];
  portalRings = [];
  bridgeEffects = [];

  // 1. 建立楓之谷湖泊、青草丘陵、遠山與蓬鬆大白雲背景
  createMapleBackdrop(scene);

  // 2. 建立三塊「不規則形狀」且「不規則錯落配置」的浮島平台
  scene.add(createIrregularIsland(-12.5, -8.5, 6.6, 1.8, 0.4));
  scene.add(createIrregularIsland(11.5, -6.2, 6.1, 1.8, 2.1));
  scene.add(createIrregularIsland(1.5, 10.8, 7.0, 1.8, 4.3));

  // 3. 建立三座「酷酷的魔法能量拱橋」不規則連接三座浮島
  scene.add(createCoolMagicBridge(-6.8, -8.0, 6.2, -6.5, 2.6, 0x00f5d4));
  scene.add(createCoolMagicBridge(8.5, -1.8, 3.8, 5.6, 2.6, 0xffbe0b));
  scene.add(createCoolMagicBridge(-2.4, 6.2, -9.2, -3.4, 2.6, 0xf72585));

  // 4. 在三座不規則浮島上擺放綠色與紫色的低多邊形樹（圓柱樹幹 ＋ 三顆大小不同的多面體球）
  scene.add(createLowPolyTree(-15.2, -11.2, false));
  scene.add(createLowPolyTree(-10.2, -12.2, true));
  scene.add(createLowPolyTree(-16.2, -5.8, false));

  scene.add(createLowPolyTree(14.5, -9.2, true));
  scene.add(createLowPolyTree(9.2, -9.8, false));
  scene.add(createLowPolyTree(14.2, -3.5, false));

  scene.add(createLowPolyTree(-2.5, 14.2, false));
  scene.add(createLowPolyTree(5.5, 13.8, true));
  scene.add(createLowPolyTree(1.5, 15.2, false));

  // 5. 加入《楓之谷》特色地標：蘑菇屋、藍色傳送門、可愛小蘑菇群、長椅與暖燈
  scene.add(createMushroomHouse(12.5, -8.8, -Math.PI / 5));
  scene.add(createMaplePortal(-14.5, -7.5, Math.PI / 4));
  scene.add(createCuteMushrooms(-15.5, -9.0));
  scene.add(createCuteMushrooms(8.5, -5.2));
  scene.add(createCuteMushrooms(-1.8, 11.2));

  scene.add(createBench(-11.2, -11.2, 0));
  scene.add(createStreetLamp(-9.8, -10.4));
  scene.add(createStreetLamp(-7.8, -6.8));

  scene.add(createBench(9.5, -7.8, -Math.PI / 6));
  scene.add(createStreetLamp(7.5, -4.5));

  scene.add(createBench(1.5, 14.2, Math.PI));
  scene.add(createStreetLamp(-1.8, 12.6));
  scene.add(createStreetLamp(4.8, 12.4));

  // 6. 建立 5 個集章點
  createStampSpots(scene);

  // 7. 建立玩家角色與跟隨寵物
  createPlayerCharacter(scene, new THREE.Vector3(-9.5, 0, -7.5));
  syncPlayerAppearanceFromUI();

  // 8. 建立《楓之谷》藍鯨坐騎與村莊小旅人在不規則路徑與魔法拱橋間巡遊
  scene.add(createMover('whale', new THREE.Vector3(-11.5, 0, -8.2), new THREE.Vector3(10.2, 0, -6.6), 0.2, 0xf72585));
  scene.add(createMover('whale', new THREE.Vector3(8.5, 0, -2.5), new THREE.Vector3(3.5, 0, 6.2), 0.18, 0x7209b7));
  scene.add(createMover('walker', new THREE.Vector3(-2.5, 0, 6.8), new THREE.Vector3(-9.5, 0, -4.2), 0.15, 0xfb5607));
  scene.add(createMover('walker', new THREE.Vector3(-3.2, 0, 9.5), new THREE.Vector3(5.8, 0, 9.8), 0.18, 0x3a86ff));
}

// 重置所有 5 個集章點的狀態、題目與圓圈顏色，並將玩家移回起點準備重新開始
function resetAllStampsAndPlayer() {
  stampSpots.forEach((spot, idx) => {
    spot.completed = false;
    spot.wrongAttempt = false;
    spot.ringMat.color.setHex(0xffffff);
    spot.fillMat.color.setHex(0xffffff);
    spot.fillMat.opacity = 0.22;
    spot.problem = generateMathProblem(idx);
  });

  if (playerRig.group) {
    const startX = -9.5;
    const startZ = -7.5;
    playerRig.group.position.set(startX, 0, startZ);
    playerRig.targetPos = null;
    playerRig.isMoving = false;
    playerRig.activeSpotId = null;
    if (playerRig.leftLeg) playerRig.leftLeg.rotation.x = 0;
    if (playerRig.rightLeg) playerRig.rightLeg.rotation.x = 0;

    if (playerRig.petGroup) {
      playerRig.petGroup.position.set(startX + 1.0, 0, startZ + 0.9);
    }
  }
}

// 更新玩家移動、寵物跟隨、白雲飄動、傳送門脈動、魔法拱橋浮游光球與集章圓圈感應
function updatePlayerAndSpots(deltaTime, onEnterSpot) {
  const time = performance.now() * 0.008;

  // 讓蓬鬆大白雲在藍天中緩慢飄動
  mapleClouds.forEach((c) => {
    c.group.position.x = c.baseX + Math.sin(time * 0.1 * c.speed + c.phase) * 4.0;
    c.group.position.y = c.baseY + Math.cos(time * 0.16 + c.phase) * 0.35;
  });

  // 讓自由市場藍色傳送光環微微呼吸閃爍
  portalRings.forEach((ring) => {
    const pulse = 1 + Math.sin(time * 0.8) * 0.05;
    ring.scale.set(0.85 * pulse, 1.25 * pulse, 1);
  });

  // 讓魔法拱橋兩側的八面體能量水晶球上下浮游並自轉
  bridgeEffects.forEach((fx) => {
    fx.orb.position.y = fx.baseY + Math.sin(time * 1.4 + fx.phase) * 0.16;
    fx.orb.rotation.y += deltaTime * 2.2;
  });

  if (!playerRig.group) return;

  if (playerRig.isMoving && playerRig.targetPos) {
    const current = playerRig.group.position;
    const toTarget = new THREE.Vector3().subVectors(playerRig.targetPos, current);
    toTarget.y = 0;
    const dist = toTarget.length();
    const moveSpeed = 5.5 * deltaTime;

    if (dist <= moveSpeed || dist < 0.08) {
      current.x = playerRig.targetPos.x;
      current.z = playerRig.targetPos.z;
      playerRig.isMoving = false;
      playerRig.leftLeg.rotation.x = 0;
      playerRig.rightLeg.rotation.x = 0;
    } else {
      toTarget.normalize();
      current.x += toTarget.x * moveSpeed;
      current.z += toTarget.z * moveSpeed;
      playerRig.group.lookAt(current.x + toTarget.x, current.y, current.z + toTarget.z);
      playerRig.leftLeg.rotation.x = Math.sin(time * 2.0) * 0.55;
      playerRig.rightLeg.rotation.x = -Math.sin(time * 2.0) * 0.55;
    }
  }

  if (playerRig.petGroup && playerRig.petGroup.visible) {
    const desiredPetPos = new THREE.Vector3(
      playerRig.group.position.x + 1.0,
      0,
      playerRig.group.position.z + 0.9
    );
    playerRig.petGroup.position.lerp(desiredPetPos, Math.min(1, deltaTime * 5));
    playerRig.petGroup.position.y = Math.abs(Math.sin(time * 1.4)) * 0.14;
    playerRig.petGroup.lookAt(playerRig.group.position.x, 0, playerRig.group.position.z);
  }

  stampSpots.forEach((spot) => {
    const dx = playerRig.group.position.x - spot.x;
    const dz = playerRig.group.position.z - spot.z;
    const distance = Math.hypot(dx, dz);

    if (distance <= spot.radius * 0.85 && !spot.completed) {
      if (typeof onEnterSpot === 'function') {
        onEnterSpot(spot);
      }
    }
  });
}

// 每幀更新所有村莊旅人與藍鯨坐騎的位置與可愛動態
function updateMovers(deltaTime) {
  const time = performance.now() * 0.008;

  movers.forEach((m) => {
    m.progress += m.speed * deltaTime * m.direction;

    if (m.progress >= 1) {
      m.progress = 1;
      m.direction = -1;
      m.mesh.lookAt(m.start);
    } else if (m.progress <= 0) {
      m.progress = 0;
      m.direction = 1;
      m.mesh.lookAt(m.end);
    }

    m.mesh.position.lerpVectors(m.start, m.end, m.progress);

    if (m.type === 'walker') {
      m.leftLeg.rotation.x = Math.sin(time * 1.5) * 0.5;
      m.rightLeg.rotation.x = -Math.sin(time * 1.5) * 0.5;
    } else if (m.type === 'whale') {
      m.mesh.position.y = Math.sin(time * 1.1 + m.progress * 6) * 0.16;
      if (m.whaleTail) {
        m.whaleTail.rotation.x = Math.sin(time * 1.8) * 0.25;
      }
    }
  });
}