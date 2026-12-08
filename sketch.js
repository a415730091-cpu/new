// 宣告 Three.js 核心變數：場景、透視攝影機、渲染器
let scene, camera, renderer;
// 宣告計時器用於計算每幀時間差（deltaTime）
let clock;
// 宣告控制畫面縮放大小的變數 viewSize（數值越小畫面越放大，越大則越遠）
let viewSize = 26;
// 宣告攝影機俯視角度（單位：度，範圍限制在 90 度垂直俯視到 15 度傾斜俯視）
let pitchDeg = 45;
// 宣告攝影機水平旋轉方位角（單位：弧度，預設從右上方斜俯視）
let yawRad = Math.PI / 4;
// 宣告滑鼠左鍵拖曳狀態與前一次滑鼠座標
let isLeftDragging = false;
let prevMouseX = 0;
let prevMouseY = 0;
// 宣告射線投射器與滑鼠標準化座標，用於點擊地面移動角色
let raycaster, mouseNDC;
// 宣告儲存每一幀計算出的 2D 白色膠囊標籤點擊區域
let labelHitboxes = [];
// 宣告目前正在顯示或作答的集章點物件
let currentQuizSpot = null;
// 宣告是否已經按下「開始遊戲」正式進入遊戲主畫面
let gameStarted = false;
// 宣告是否已經觸發過 5 關全破的頒獎結尾
let endingTriggered = false;
// 宣告儲存彩色灑花粒子的陣列
let confettiParticles = [];

// 宣告 Web Audio 背景音樂相關變數（純程式合成，無版權問題）
let audioCtx = null;
let masterGain = null;
let bgmTimerId = null;
let bgmVolume = 0.4;
let bgmStepIndex = 0;

// 簡單輕快的無版權小旋律音符頻率表（Hz，0 代表休止符）
const bgmMelodyNotes = [
  523.25, 659.25, 783.99, 659.25, // C5 - E5 - G5 - E5
  587.33, 698.46, 880.00, 698.46, // D5 - F5 - A5 - F5
  523.25, 659.25, 783.99, 1046.50,// C5 - E5 - G5 - C6
  783.99, 659.25, 587.33, 0       // G5 - E5 - D5 - 休止
];

// 搭配旋律的溫和底音音符頻率表（Hz）
const bgmBassNotes = [
  130.81, 0, 196.00, 0, // C3 / G3
  146.83, 0, 220.00, 0, // D3 / A3
  130.81, 0, 196.00, 0, // C3 / G3
  196.00, 0, 146.83, 0  // G3 / D3
];

// 初始化 Web Audio 音訊上下文與主音量節點
function initBackgroundMusic() {
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    audioCtx = new AudioContextClass();
    masterGain = audioCtx.createGain();
    masterGain.gain.value = bgmVolume * 0.16;
    masterGain.connect(audioCtx.destination);
  }

  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }

  if (!bgmTimerId) {
    bgmTimerId = setInterval(() => {
      playBgmStep();
    }, 340);
  }
}

// 播放單一拍子的簡單旋律與底音（音量為 0 時自動靜音不發聲）
function playBgmStep() {
  if (!audioCtx || !masterGain || bgmVolume <= 0 || audioCtx.state !== 'running') return;

  const now = audioCtx.currentTime;
  const melodyFreq = bgmMelodyNotes[bgmStepIndex % bgmMelodyNotes.length];
  const bassFreq = bgmBassNotes[bgmStepIndex % bgmBassNotes.length];

  if (melodyFreq > 0) {
    const osc = audioCtx.createOscillator();
    const noteGain = audioCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(melodyFreq, now);

    noteGain.gain.setValueAtTime(0.0001, now);
    noteGain.gain.exponentialRampToValueAtTime(0.45, now + 0.02);
    noteGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);

    osc.connect(noteGain);
    noteGain.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.31);
  }

  if (bassFreq > 0) {
    const bassOsc = audioCtx.createOscillator();
    const bassGain = audioCtx.createGain();
    bassOsc.type = 'sine';
    bassOsc.frequency.setValueAtTime(bassFreq, now);

    bassGain.gain.setValueAtTime(0.0001, now);
    bassGain.gain.exponentialRampToValueAtTime(0.35, now + 0.03);
    bassGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);

    bassOsc.connect(bassGain);
    bassGain.connect(masterGain);
    bassOsc.start(now);
    bassOsc.stop(now + 0.33);
  }

  bgmStepIndex++;
}

// 同步滑桿數值到背景音樂音量（滑桿拉到 0 即為靜音）
function updateBgmVolumeFromSlider() {
  const volSlider = document.getElementById('bgm-volume');
  const volLabel = document.getElementById('bgm-volume-label');

  if (volSlider) {
    const pct = Number(volSlider.value);
    bgmVolume = pct / 100;
    if (volLabel) {
      volLabel.textContent = pct === 0 ? '🔇 靜音' : `🔊 ${pct}%`;
    }
  }

  if (masterGain && audioCtx) {
    const targetGain = bgmVolume * 0.16;
    masterGain.gain.setTargetAtTime(targetGain, audioCtx.currentTime, 0.03);
  }
}

// 使用 Web Audio API 合成頒獎典禮的勝利號角與歡呼掌聲音效
function playCheerAndFanfareSound() {
  initBackgroundMusic();
  if (!audioCtx) return;
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }

  const now = audioCtx.currentTime;
  const effectScale = bgmVolume > 0 ? Math.max(0.35, bgmVolume) : 0.35;

  const fanfareNotes = [
    { freq: 523.25, time: 0.0, dur: 0.18 },
    { freq: 659.25, time: 0.16, dur: 0.18 },
    { freq: 783.99, time: 0.32, dur: 0.18 },
    { freq: 1046.50, time: 0.50, dur: 0.75 }
  ];

  fanfareNotes.forEach((n) => {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(n.freq, now + n.time);

    gain.gain.setValueAtTime(0.0001, now + n.time);
    gain.gain.exponentialRampToValueAtTime(0.28 * effectScale, now + n.time + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + n.time + n.dur);

    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now + n.time);
    osc.stop(now + n.time + n.dur + 0.02);
  });

  const cheerChord = [523.25, 659.25, 783.99, 1046.5];
  cheerChord.forEach((freq, idx) => {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 0.92, now + 0.45 + idx * 0.03);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.03, now + 1.1);

    gain.gain.setValueAtTime(0.0001, now + 0.45);
    gain.gain.exponentialRampToValueAtTime(0.1 * effectScale, now + 0.65);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.85);

    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now + 0.45);
    osc.stop(now + 1.9);
  });

  const bufferSize = Math.floor(audioCtx.sampleRate * 2.0);
  const noiseBuffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
  const output = noiseBuffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    const t = i / audioCtx.sampleRate;
    const clapPulse = 0.55 + 0.45 * Math.sin(t * 28) * Math.cos(t * 17);
    output[i] = (Math.random() * 2 - 1) * clapPulse;
  }

  const whiteNoise = audioCtx.createBufferSource();
  whiteNoise.buffer = noiseBuffer;

  const bandpass = audioCtx.createBiquadFilter();
  bandpass.type = 'bandpass';
  bandpass.frequency.value = 1200;
  bandpass.Q.value = 0.8;

  const clapGain = audioCtx.createGain();
  clapGain.gain.setValueAtTime(0.0001, now + 0.35);
  clapGain.gain.exponentialRampToValueAtTime(0.24 * effectScale, now + 0.6);
  clapGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.3);

  whiteNoise.connect(bandpass);
  bandpass.connect(clapGain);
  clapGain.connect(audioCtx.destination);
  whiteNoise.start(now + 0.35);
  whiteNoise.stop(now + 2.35);
}

// 產生一批彩色紙片灑花粒子
function spawnConfettiBurst(count = 140) {
  const palette = [
    '#ff595e', '#ffca3a', '#8ac926', '#1982c4',
    '#6a4c93', '#ff9f1c', '#2ec4b6', '#f72585'
  ];
  for (let i = 0; i < count; i++) {
    confettiParticles.push({
      x: random(width * 0.1, width * 0.9),
      y: random(-height * 0.35, -10),
      vx: random(-2.2, 2.2),
      vy: random(2.4, 5.6),
      w: random(8, 14),
      h: random(5, 10),
      angle: random(TWO_PI),
      vAngle: random(-0.14, 0.14),
      color: random(palette)
    });
  }
}

// 更新並繪製所有正在飄落的彩色灑花紙片
function updateAndDrawConfetti() {
  if (confettiParticles.length === 0) return;

  for (let i = confettiParticles.length - 1; i >= 0; i--) {
    const p = confettiParticles[i];
    p.x += p.vx + Math.sin(frameCount * 0.06 + i) * 0.6;
    p.y += p.vy;
    p.angle += p.vAngle;

    push();
    translate(p.x, p.y);
    rotate(p.angle);
    noStroke();
    fill(p.color);
    rectMode(CENTER);
    rect(0, 0, p.w, p.h, 2);
    pop();

    if (p.y > height + 30) {
      confettiParticles.splice(i, 1);
    }
  }
}

// 重置所有關卡狀態與下方提示文字，準備回到封面或重新開始
function resetGameProgressToStart() {
  endingTriggered = false;
  currentQuizSpot = null;
  confettiParticles = [];
  document.body.classList.remove('ending-mode');

  if (typeof resetAllStampsAndPlayer === 'function') {
    resetAllStampsAndPlayer();
  }

  const titleEl = document.getElementById('spot-title');
  const descEl = document.getElementById('spot-desc');
  const quizBox = document.getElementById('quiz-box');
  const feedback = document.getElementById('quiz-feedback');
  const ansInput = document.getElementById('quiz-answer');
  if (titleEl) titleEl.textContent = '探索弓箭手村';
  if (descEl) descEl.textContent = '左鍵拖曳旋轉視角、上下移動滑鼠調整俯視角（90°～15°）、滾輪縮放；點擊草地或白色膠囊標籤讓角色走過去集章！';
  if (quizBox) quizBox.style.display = 'none';
  if (feedback) feedback.textContent = '';
  if (ansInput) ansInput.value = '';
}

// 觸發 5 關全破的頒發獎狀結尾畫面、灑花特效與歡呼音效
function triggerEndingCelebration() {
  endingTriggered = true;
  document.body.classList.add('ending-mode');

  const nickname = document.getElementById('player-name').value.trim() || '弓箭手村冒險家';
  const nameEl = document.getElementById('cert-player-name');
  const dateEl = document.getElementById('cert-date');
  if (nameEl) nameEl.textContent = `${nickname} 同學`;
  if (dateEl) {
    const today = new Date();
    dateEl.textContent = `${today.getFullYear()} 年 ${today.getMonth() + 1} 月 ${today.getDate()} 日`;
  }

  const certOverlay = document.getElementById('certificate-overlay');
  if (certOverlay) {
    certOverlay.classList.add('show');
  }

  spawnConfettiBurst(160);
  playCheerAndFanfareSound();
}

// p5.js 的初始化函式，程式啟動時執行一次
function setup() {
  createCanvas(windowWidth, windowHeight);

  // 初始化 Three.js 場景並設定《楓之谷》清亮晴空藍背景與柔和遠景霧氣
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x56cfe1);
  scene.fog = new THREE.FogExp2(0x56cfe1, 0.0055);

  clock = new THREE.Clock();

  camera = new THREE.PerspectiveCamera(45, windowWidth / windowHeight, 0.1, 1000);
  updateCameraPosition();

  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(windowWidth, windowHeight);
  renderer.domElement.classList.add('three-canvas');
  renderer.setPixelRatio(window.devicePixelRatio);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  document.body.appendChild(renderer.domElement);

  raycaster = new THREE.Raycaster();
  mouseNDC = new THREE.Vector2();

  setupLights();
  buildWorld(scene);
  bindUIEvents();
}

// 綁定角色外觀控制項、背景音樂滑桿、「開始遊戲」按鈕、「結束遊戲」按鈕與數學闖關互動事件
function bindUIEvents() {
  const controls = ['shirt-color', 'hair-color', 'has-hat', 'has-bag', 'has-pet'];
  controls.forEach((id) => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener('input', () => {
        initBackgroundMusic();
        syncPlayerAppearanceFromUI();
      });
      el.addEventListener('change', () => {
        initBackgroundMusic();
        syncPlayerAppearanceFromUI();
      });
    }
  });

  const bgmVolSlider = document.getElementById('bgm-volume');
  if (bgmVolSlider) {
    bgmVolSlider.addEventListener('input', () => {
      initBackgroundMusic();
      updateBgmVolumeFromSlider();
    });
  }

  const startOverlay = document.getElementById('start-overlay');
  if (startOverlay) {
    startOverlay.addEventListener('pointerdown', () => {
      initBackgroundMusic();
    }, { once: true });
  }

  const startBtn = document.getElementById('start-game-btn');
  if (startBtn) {
    startBtn.addEventListener('click', () => {
      initBackgroundMusic();
      updateBgmVolumeFromSlider();
      syncPlayerAppearanceFromUI();
      gameStarted = true;
      document.body.classList.remove('start-mode');
    });
  }

  const certEndBtn = document.getElementById('cert-end-btn');
  const certOverlay = document.getElementById('certificate-overlay');

  if (certEndBtn && certOverlay) {
    certEndBtn.addEventListener('click', () => {
      certOverlay.classList.remove('show');
      resetGameProgressToStart();
      gameStarted = false;
      document.body.classList.add('start-mode');
    });
  }

  const submitBtn = document.getElementById('quiz-submit');
  const answerInput = document.getElementById('quiz-answer');
  submitBtn.addEventListener('click', checkMathAnswer);
  answerInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      checkMathAnswer();
    }
  });
}

// 玩家走進集章點圓圈時開啟該地點的說明與數學題目
function handleEnterSpot(spot) {
  if (!gameStarted || endingTriggered) return;

  const titleEl = document.getElementById('spot-title');
  const descEl = document.getElementById('spot-desc');
  const quizBox = document.getElementById('quiz-box');
  const qText = document.getElementById('quiz-question');
  const feedback = document.getElementById('quiz-feedback');
  const ansInput = document.getElementById('quiz-answer');

  const isNewSpot = !currentQuizSpot || currentQuizSpot.id !== spot.id;
  currentQuizSpot = spot;

  titleEl.textContent = `集章點 ${spot.labelText}`;
  descEl.textContent = spot.desc;

  if (spot.completed) {
    spot.ringMat.color.setHex(0x22c55e);
    spot.fillMat.color.setHex(0x22c55e);
    quizBox.style.display = 'none';
  } else {
    quizBox.style.display = 'block';
    qText.textContent = `闖關數學題：${spot.problem.text}`;

    if (isNewSpot) {
      ansInput.value = '';
      feedback.textContent = spot.wrongAttempt
        ? '答錯囉請再試一次'
        : '請輸入正確整數答案即可蓋章！';
      feedback.style.color = spot.wrongAttempt ? '#dc2626' : '#0369a1';
    }
  }
}

// 檢查玩家輸入的數學答案：答對圓圈變綠、答錯圓圈變紅且可重複作答；全破時觸發頒獎結尾
function checkMathAnswer() {
  if (!currentQuizSpot) return;
  const ansInput = document.getElementById('quiz-answer');
  const feedback = document.getElementById('quiz-feedback');
  const quizBox = document.getElementById('quiz-box');
  const userVal = Number(ansInput.value);

  if (ansInput.value.trim() === '' || Number.isNaN(userVal)) {
    feedback.textContent = '請先輸入數字答案！';
    feedback.style.color = '#d97706';
    return;
  }

  if (userVal === currentQuizSpot.problem.answer) {
    currentQuizSpot.completed = true;
    currentQuizSpot.wrongAttempt = false;
    currentQuizSpot.ringMat.color.setHex(0x22c55e);
    currentQuizSpot.fillMat.color.setHex(0x22c55e);
    feedback.textContent = '恭喜答對!';
    feedback.style.color = '#15803d';
    quizBox.style.display = 'none';

    const allCompleted = stampSpots.length > 0 && stampSpots.every((s) => s.completed);
    if (allCompleted && !endingTriggered) {
      setTimeout(() => {
        triggerEndingCelebration();
      }, 450);
    }
  } else {
    currentQuizSpot.wrongAttempt = true;
    currentQuizSpot.ringMat.color.setHex(0xef4444);
    currentQuizSpot.fillMat.color.setHex(0xef4444);
    feedback.textContent = '答錯囉請再試一次';
    feedback.style.color = '#dc2626';
  }
}

// 設定環境光與產生柔和陰影的太陽光
function setupLights() {
  const hemiLight = new THREE.HemisphereLight(0xffffff, 0x70e000, 0.72);
  hemiLight.position.set(0, 50, 0);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(0xfffcf2, 0.95);
  dirLight.position.set(25, 40, 20);
  dirLight.castShadow = true;

  dirLight.shadow.mapSize.width = 2048;
  dirLight.shadow.mapSize.height = 2048;
  const d = 30;
  dirLight.shadow.camera.left = -d;
  dirLight.shadow.camera.right = d;
  dirLight.shadow.camera.top = d;
  dirLight.shadow.camera.bottom = -d;
  dirLight.shadow.camera.near = 1;
  dirLight.shadow.camera.far = 100;
  dirLight.shadow.bias = -0.0005;

  scene.add(dirLight);
}

// 根據 viewSize、俯視角 pitchDeg（90°~15°）與水平方位角 yawRad 更新透視攝影機座標
function updateCameraPosition() {
  const pitchRad = THREE.MathUtils.degToRad(pitchDeg);
  const radius = viewSize * 1.35;
  const horizDist = radius * Math.cos(pitchRad);
  const vertDist = Math.max(2.5, radius * Math.sin(pitchRad));

  const camX = horizDist * Math.cos(yawRad);
  const camZ = horizDist * Math.sin(yawRad);

  camera.position.set(camX, vertDist, camZ);
  camera.lookAt(0, 0, 0);
}

// 將 3D 世界座標投影到 p5.js 2D 螢幕座標
function projectToScreen(x, y, z) {
  const vec = new THREE.Vector3(x, y, z);
  vec.project(camera);
  return {
    x: (vec.x * 0.5 + 0.5) * width,
    y: (-vec.y * 0.5 + 0.5) * height,
    visible: vec.z < 1
  };
}

// 使用 p5.js 在左上角繪製集章進度與全部完成訊息
function drawTopLeftProgress() {
  const collected = stampSpots.filter((s) => s.completed).length;
  const total = stampSpots.length;
  const nickname = document.getElementById('player-name').value.trim() || '玩家';
  const allDone = total > 0 && collected === total;

  push();
  noStroke();
  fill(255, 255, 255, 235);
  rect(16, 16, 260, allDone ? 86 : 62, 14);

  fill(15, 23, 42);
  textSize(15);
  textStyle(BOLD);
  textAlign(LEFT, TOP);
  text(`${nickname}｜集章進度：${collected} / ${total}`, 30, 26);

  fill(71, 85, 105);
  textSize(12);
  textStyle(NORMAL);
  text(allDone ? '全部印章已集滿，恭喜完成楓之谷闖關！' : '點擊白色膠囊標籤或草地即可移動', 30, 48);

  if (allDone) {
    fill(22, 163, 74);
    textSize(13);
    textStyle(BOLD);
    text('★ 弓箭手村集章全制霸完成！ ★', 30, 68);
  }
  pop();
}

// 使用 p5.js 在 5 個集章點上方繪製白色膠囊標籤（結尾頒獎畫面顯示時不再繪製）
function drawCapsuleLabels() {
  labelHitboxes = [];

  const certOverlay = document.getElementById('certificate-overlay');
  if (endingTriggered || (certOverlay && certOverlay.classList.contains('show'))) {
    return;
  }

  stampSpots.forEach((spot) => {
    const pos = projectToScreen(spot.x, 1.5, spot.z);
    if (!pos.visible) return;

    push();
    textSize(13);
    textStyle(BOLD);
    const labelStr = spot.completed ? `✓ ${spot.labelText}` : spot.labelText;
    const textW = textWidth(labelStr);
    const pillW = textW + 26;
    const pillH = 28;
    const pillX = pos.x - pillW / 2;
    const pillY = pos.y - pillH / 2;

    stroke(spot.completed ? color(34, 197, 94) : color(148, 163, 184));
    strokeWeight(1.5);
    fill(255, 255, 255, 248);
    rect(pillX, pillY, pillW, pillH, pillH / 2);

    noStroke();
    fill(spot.completed ? color(21, 128, 61) : color(15, 23, 42));
    textAlign(CENTER, CENTER);
    text(labelStr, pos.x, pos.y + 0.5);
    pop();

    labelHitboxes.push({
      x: pillX,
      y: pillY,
      w: pillW,
      h: pillH,
      spot: spot
    });
  });
}

// p5.js 的主繪圖迴圈，每秒自動執行約 60 次
function draw() {
  clear();

  const deltaTime = clock.getDelta();

  if (gameStarted) {
    updatePlayerAndSpots(deltaTime, handleEnterSpot);
  }

  updateMovers(deltaTime);
  renderer.render(scene, camera);

  if (gameStarted) {
    drawCapsuleLabels();
    drawTopLeftProgress();
  }

  updateAndDrawConfetti();
}

// 滑鼠按下事件：左鍵記錄拖曳起點，並檢查是否點擊白色膠囊標籤或地面
function mousePressed() {
  if (!gameStarted) return;

  const certOverlay = document.getElementById('certificate-overlay');
  if (certOverlay && certOverlay.classList.contains('show')) {
    return;
  }
  const bottomHudEl = document.getElementById('bottom-hud');
  if (event && event.target && bottomHudEl && bottomHudEl.contains(event.target)) {
    return;
  }

  if (mouseButton === LEFT) {
    isLeftDragging = true;
    prevMouseX = mouseX;
    prevMouseY = mouseY;

    for (let i = 0; i < labelHitboxes.length; i++) {
      const box = labelHitboxes[i];
      if (mouseX >= box.x && mouseX <= box.x + box.w && mouseY >= box.y && mouseY <= box.y + box.h) {
        commandPlayerMoveTo(box.spot.x, box.spot.z, box.spot.id);
        return;
      }
    }

    mouseNDC.x = (mouseX / width) * 2 - 1;
    mouseNDC.y = -(mouseY / height) * 2 + 1;
    raycaster.setFromCamera(mouseNDC, camera);
    const hits = raycaster.intersectObjects(scene.children, true);
    for (let i = 0; i < hits.length; i++) {
      if (hits[i].object.userData && hits[i].object.userData.isWalkable) {
        commandPlayerMoveTo(hits[i].point.x, hits[i].point.z, null);
        break;
      }
    }
  }
}

// 滑鼠放開事件：結束左鍵旋轉拖曳
function mouseReleased() {
  if (mouseButton === LEFT) {
    isLeftDragging = false;
  }
}

// 滑鼠移動事件：依上下移動調整俯視角（90度～15度）
function mouseMoved() {
  if (!gameStarted) return;
  const certOverlay = document.getElementById('certificate-overlay');
  if (certOverlay && certOverlay.classList.contains('show')) return;
  const active = document.activeElement;
  if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')) {
    return;
  }
  const normY = constrain(mouseY / Math.max(1, height), 0, 1);
  pitchDeg = lerp(15, 90, normY);
  updateCameraPosition();
}

// 滑鼠拖曳事件：按住左鍵拖曳時旋轉水平方位角，並更新上下俯視角
function mouseDragged() {
  if (!gameStarted) return;
  const certOverlay = document.getElementById('certificate-overlay');
  if (certOverlay && certOverlay.classList.contains('show')) return;
  if (isLeftDragging) {
    const dx = mouseX - prevMouseX;
    yawRad -= dx * 0.008;
    prevMouseX = mouseX;
    prevMouseY = mouseY;
  }
  const normY = constrain(mouseY / Math.max(1, height), 0, 1);
  pitchDeg = lerp(15, 90, normY);
  updateCameraPosition();
}

// 鍵盤按下事件：確保輸入框打字時不被攔截
function keyPressed() {
  const active = document.activeElement;
  if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')) {
    return true;
  }
}

// p5.js 的滑鼠滾輪事件監聽器，滾動滾輪時改變 viewSize 實現縮放
function mouseWheel(event) {
  if (!gameStarted) return false;
  viewSize += event.delta * 0.02;
  viewSize = constrain(viewSize, 10, 60);
  updateCameraPosition();
  return false;
}

// p5.js 的視窗大小改變事件監聽器，確保畫面自適應螢幕尺寸
function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  camera.aspect = windowWidth / windowHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(windowWidth, windowHeight);
}