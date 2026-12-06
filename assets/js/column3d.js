/* ==========================================================================
   MÔ HÌNH 3D TRỤ TRE BÓ LÕI 3 VÒNG ĐỒNG TÂM (THREE.JS R128 UMD - OFFLINE)
   - 36 trục / 72 thanh tre (chiều cao 84 cm, 4 quy cách 35/39/45/49 cm so le).
   - 3 lớp đồng tâm: Lõi (7 trục) - Vòng giữa (12 trục) - Vòng ngoài (17 trục).
   - Giao diện tối giản, ít nút bấm, điều khiển trực tiếp trên mô hình:
       + Click 1 lần: Bung đồng tâm (click 1 lần nữa để gom lại).
       + Click liên tiếp 2 lần: Bung tách 3 vòng rời (click 2 lần nữa để gom lại).
       + Kéo chuột trái: Xoay 360°; Shift + Kéo / Chuột giữa: Di chuyển; Cuộn: Phóng to/thu nhỏ.
       + Chuột phải giữ nguyên chức năng chuyển tiếp sang slide sau của bộ trình chiếu.
   - Chỉ chạy vòng lặp render khi Slide 5 đang hiển thị.
   ========================================================================== */
(function () {
  'use strict';

  var viewport = document.getElementById('viewport-column-3d');
  if (!viewport) return;

  var slideEl = viewport.closest ? viewport.closest('.slide') : null;

  var hintEl = document.getElementById('column3d-hint');
  var dotEl = document.getElementById('column3d-dot');
  var btnTop = document.getElementById('column3d-btn-top');
  var btnReset = document.getElementById('column3d-btn-reset');
  var controlsEl = viewport.querySelector('.column3d-controls');
  var printImgEl = document.getElementById('column3d-print-img');

  function showFallback() {
    viewport.classList.add('is-fallback');
  }

  if (typeof window.THREE === 'undefined') {
    showFallback();
    return;
  }

  var THREE = window.THREE;

  // =========================================================================
  // 1. THÔNG SỐ CẤU TẠO KỸ THUẬT (1 đơn vị Three.js = 1 cm)
  // =========================================================================
  var TOTAL_HEIGHT = 84;
  var STICK_RADIUS = 0.84;
  var JOINT_GAP_SEP = 4.6;

  var TYPE_SPECS = [
    { bottomLen: 35, topLen: 49, jointY: 35 },
    { bottomLen: 39, topLen: 45, jointY: 39 },
    { bottomLen: 45, topLen: 39, jointY: 45 },
    { bottomLen: 49, topLen: 35, jointY: 49 }
  ];

  // Phân bổ chuẩn 36 trục trên 3 vòng đồng tâm (so le tối đa)
  var INNER_CENTER_TYPE = 3;
  var INNER_RING_TYPES = [0, 1, 2, 0, 1, 2];
  var MIDDLE_RING_TYPES = [3, 2, 0, 3, 1, 2, 3, 0, 2, 1, 0, 1];
  var OUTER_RING_TYPES = [3, 0, 1, 3, 2, 0, 1, 3, 2, 0, 3, 1, 2, 0, 3, 1, 2];

  var RING_CONFIGS = [
    {
      asmR: STICK_RADIUS * 2.02,
      sideSepR: 4.8,
      concSepR: 4.6,
      sideX: -41.5,
      ropeHeights: [16, 42, 68],
      ropeRadius: 0.13,
      ropeTurns: 3,
      scallopCount: 6,
      hasKnots: false,
      floorColor: 0x9c6b2f
    },
    {
      asmR: STICK_RADIUS * 4.04,
      sideSepR: 11.4,
      concSepR: 14.4,
      sideX: -4.0,
      ropeHeights: [12, 34, 52, 72],
      ropeRadius: 0.14,
      ropeTurns: 3,
      scallopCount: 12,
      hasKnots: false,
      floorColor: 0x4f7354
    },
    {
      asmR: STICK_RADIUS * 6.06,
      sideSepR: 16.8,
      concSepR: 25.0,
      sideX: 43.0,
      ropeHeights: [7, 20, 32.5, 42, 51.5, 64, 77],
      ropeRadius: 0.25,
      ropeTurns: 5,
      scallopCount: 17,
      hasKnots: true,
      floorColor: 0x6b563c
    }
  ];

  // =========================================================================
  // 2. TRẠNG THÁI ỨNG DỤNG & CAMERA
  // =========================================================================
  var scene = null;
  var camera = null;
  var renderer = null;
  var ringLayers = [];
  var stickItems = [];
  var elevationGroup = null;
  var elevationMats = [];
  var baseShadowDisc = null;

  var isActive = false;
  var isRendering = false;
  var rafId = null;
  var lastTime = 0;

  // Chế độ hiển thị: 'assembled' | 'concentric' | 'separated'
  var mode = 'assembled';
  var isTopView = false;
  var sepProgress = 0;
  var targetSep = 0;
  var layoutBlend = 1; // 1 = bung đồng tâm, 0 = tách 3 vòng rời
  var targetLayout = 1;

  var autoRotateEnabled = true;
  var AUTO_ROTATE_SPEED = 0.34;

  var camState = {
    theta: 0.52,
    phi: 1.24,
    radius: 144,
    target: new THREE.Vector3(0, 42, 0),
    desiredTheta: 0.52,
    desiredPhi: 1.24,
    desiredRadius: 144,
    desiredTarget: new THREE.Vector3(0, 42, 0),
    isPresetTransition: false
  };

  var CLICK_DELAY_MS = 280;
  var MOUSE_DRAG_THRESHOLD = 8;
  var TOUCH_DRAG_THRESHOLD = 12;
  var MAX_CLICK_DURATION = 600;
  var DOUBLE_CLICK_MAX_DIST = 36;

  var clickTimer = null;
  var lastClickTime = 0;
  var lastClickX = 0;
  var lastClickY = 0;
  var lastDragEndTime = 0;

  var pointerState = {
    isDown: false,
    button: 0,
    lastX: 0,
    lastY: 0,
    downTime: 0,
    movedDist: 0,
    lastPinchDist: 0,
    lastPinchCenter: { x: 0, y: 0 }
  };

  var tmpWorldPos = new THREE.Vector3();
  var tmpRingCenter = new THREE.Vector3();
  var tmpNormal = new THREE.Vector3();
  var tmpToCam = new THREE.Vector3();
  var lengthTexCache = {};
  var bambooGeoCache = {};
  var bambooCapGeo = new THREE.CircleGeometry(STICK_RADIUS * 0.92, 16);

  function seededRandom(seed) {
    var x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
    return x - Math.floor(x);
  }

  // =========================================================================
  // 3. TẠO CHẤT LIỆU THỦ CÔNG (TRE TỰ NHIÊN, RUỘT TRE, DÂY THỪNG, NHÃN SỐ)
  // =========================================================================
  function createBambooBarkTexture(typeIdx) {
    var canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 512;
    var ctx = canvas.getContext('2d');

    var palettes = [
      { base: '#dec382', dark: '#b3924c', light: '#efdaa8' },
      { base: '#cfa962', dark: '#9e7834', light: '#e3c486' },
      { base: '#c4a668', dark: '#91743c', light: '#d9c08a' },
      { base: '#bd904c', dark: '#8a6024', light: '#d4ae70' }
    ];
    var pal = palettes[typeIdx % palettes.length];

    var grad = ctx.createLinearGradient(0, 0, canvas.width, 0);
    grad.addColorStop(0, pal.dark);
    grad.addColorStop(0.24, pal.base);
    grad.addColorStop(0.54, pal.light);
    grad.addColorStop(0.82, pal.base);
    grad.addColorStop(1, pal.dark);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    var i;
    for (i = 0; i < 440; i++) {
      var x = seededRandom(i + typeIdx * 97) * canvas.width;
      var w = 0.6 + seededRandom(i * 3 + typeIdx) * 1.7;
      var alpha = 0.04 + seededRandom(i * 7 + typeIdx) * 0.11;
      ctx.fillStyle = (i % 3 === 0)
        ? 'rgba(255, 249, 230, ' + alpha + ')'
        : 'rgba(76, 52, 16, ' + alpha + ')';
      ctx.fillRect(x, 0, w, canvas.height);
    }

    for (i = 0; i < 50; i++) {
      var mx = seededRandom(i * 11 + typeIdx * 31) * canvas.width;
      var my = seededRandom(i * 19 + typeIdx * 17) * canvas.height;
      var rx = 2 + seededRandom(i * 23) * 7;
      var ry = 8 + seededRandom(i * 29) * 22;
      ctx.fillStyle = 'rgba(88, 60, 20, ' + (0.03 + seededRandom(i * 5) * 0.05) + ')';
      ctx.beginPath();
      ctx.ellipse(mx, my, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    var nodeRatios = [0.28, 0.72];
    for (i = 0; i < nodeRatios.length; i++) {
      var py = nodeRatios[i] * canvas.height;
      var nGrad = ctx.createLinearGradient(0, py - 15, 0, py + 15);
      nGrad.addColorStop(0, 'rgba(85, 58, 18, 0)');
      nGrad.addColorStop(0.42, 'rgba(85, 58, 18, 0.36)');
      nGrad.addColorStop(0.50, 'rgba(60, 38, 10, 0.68)');
      nGrad.addColorStop(0.58, 'rgba(240, 222, 175, 0.38)');
      nGrad.addColorStop(1, 'rgba(85, 58, 18, 0)');
      ctx.fillStyle = nGrad;
      ctx.fillRect(0, py - 15, canvas.width, 30);
    }

    var tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    return tex;
  }

  function createBambooEndTexture() {
    var canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    var ctx = canvas.getContext('2d');
    var cx = 64;
    var cy = 64;

    ctx.fillStyle = '#9c783b';
    ctx.fillRect(0, 0, 128, 128);

    var wallGrad = ctx.createRadialGradient(cx, cy, 20, cx, cy, 62);
    wallGrad.addColorStop(0, '#c7a96f');
    wallGrad.addColorStop(0.74, '#e4ce9c');
    wallGrad.addColorStop(0.92, '#b99352');
    wallGrad.addColorStop(1, '#785724');
    ctx.fillStyle = wallGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, 62, 0, Math.PI * 2);
    ctx.fill();

    for (var i = 0; i < 90; i++) {
      var a = seededRandom(i * 13) * Math.PI * 2;
      var r = 31 + seededRandom(i * 17) * 27;
      ctx.fillStyle = 'rgba(110, 82, 36, 0.36)';
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }

    var holeGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 28);
    holeGrad.addColorStop(0, '#281b0e');
    holeGrad.addColorStop(0.72, '#4a351c');
    holeGrad.addColorStop(1, '#8c6d3e');
    ctx.fillStyle = holeGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, 28, 0, Math.PI * 2);
    ctx.fill();

    return new THREE.CanvasTexture(canvas);
  }

  function createRopeTexture() {
    var canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    var ctx = canvas.getContext('2d');

    ctx.fillStyle = '#a8804a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    var stripeCount = 16;
    var step = canvas.width / stripeCount;
    var i;
    for (i = -2; i < stripeCount + 4; i++) {
      var x0 = i * step;
      var grad = ctx.createLinearGradient(x0, 0, x0 + step, 0);
      grad.addColorStop(0, '#664721');
      grad.addColorStop(0.28, '#ba9159');
      grad.addColorStop(0.55, '#d4b078');
      grad.addColorStop(0.85, '#8f6937');
      grad.addColorStop(1, '#5a3d1a');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(x0, 0);
      ctx.lineTo(x0 + step, 0);
      ctx.lineTo(x0 + step + 34, canvas.height);
      ctx.lineTo(x0 + 34, canvas.height);
      ctx.closePath();
      ctx.fill();
    }

    for (i = 0; i < 550; i++) {
      var sx = seededRandom(i * 41) * canvas.width;
      var sy = seededRandom(i * 53) * canvas.height;
      ctx.strokeStyle = (i % 2 === 0) ? 'rgba(242, 220, 178, 0.24)' : 'rgba(65, 44, 16, 0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + 4, sy + 12);
      ctx.stroke();
    }

    var tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(20, 1);
    tex.anisotropy = 4;
    return tex;
  }

  function createShadowTexture() {
    var canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    var ctx = canvas.getContext('2d');
    var grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 124);
    grad.addColorStop(0, 'rgba(62, 48, 28, 0.30)');
    grad.addColorStop(0.5, 'rgba(62, 48, 28, 0.12)');
    grad.addColorStop(1, 'rgba(62, 48, 28, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(canvas);
  }

  function drawRoundedRect(ctx, pad, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(pad + r, pad);
    ctx.lineTo(pad + w - r, pad);
    ctx.quadraticCurveTo(pad + w, pad, pad + w, pad + r);
    ctx.lineTo(pad + w, pad + h - r);
    ctx.quadraticCurveTo(pad + w, pad + h, pad + w - r, pad + h);
    ctx.lineTo(pad + r, pad + h);
    ctx.quadraticCurveTo(pad, pad + h, pad, pad + h - r);
    ctx.lineTo(pad, pad + r);
    ctx.quadraticCurveTo(pad, pad, pad + r, pad);
    ctx.closePath();
  }

  function getLengthBadgeTexture(lengthCm, isTop) {
    var key = lengthCm + '_' + (isTop ? 'T' : 'B');
    if (lengthTexCache[key]) return lengthTexCache[key];

    var canvas = document.createElement('canvas');
    canvas.width = 280;
    canvas.height = 120;
    var ctx = canvas.getContext('2d');

    var pad = 10;
    var w = canvas.width - pad * 2;
    var h = canvas.height - pad * 2;

    ctx.save();
    ctx.shadowColor = 'rgba(25, 19, 12, 0.36)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = isTop ? 'rgba(30, 48, 36, 0.94)' : 'rgba(62, 41, 20, 0.94)';
    drawRoundedRect(ctx, pad, w, h, 30);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = isTop ? 'rgba(176, 218, 174, 0.88)' : 'rgba(238, 198, 124, 0.92)';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = '#fffdf8';
    ctx.font = '700 54px "Be Vietnam Pro", "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(lengthCm + ' cm', canvas.width / 2, canvas.height / 2 + 2);

    var tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 4;
    lengthTexCache[key] = tex;
    return tex;
  }

  function createElevationBadgeTexture(text) {
    var canvas = document.createElement('canvas');
    canvas.width = 230;
    canvas.height = 96;
    var ctx = canvas.getContext('2d');

    var pad = 8;
    var w = canvas.width - pad * 2;
    var h = canvas.height - pad * 2;

    ctx.fillStyle = 'rgba(255, 252, 245, 0.93)';
    ctx.strokeStyle = 'rgba(120, 96, 62, 0.45)';
    ctx.lineWidth = 3.5;

    drawRoundedRect(ctx, pad, w, h, 24);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#3f3428';
    ctx.font = '700 42px "Be Vietnam Pro", "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 1);

    var tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 4;
    return tex;
  }

  // =========================================================================
  // 4. DỰNG HÌNH HỌC THANH TRE & VÒNG DÂY THỪNG
  // =========================================================================
  function getBambooShaftGeometry(lengthCm) {
    if (bambooGeoCache[lengthCm]) return bambooGeoCache[lengthCm];

    var halfL = lengthCm / 2;
    var r = STICK_RADIUS;
    var pts = [];

    pts.push(new THREE.Vector2(r * 0.91, -halfL));
    pts.push(new THREE.Vector2(r, -halfL + 0.18));

    var nodes = [-halfL + lengthCm * 0.28, -halfL + lengthCm * 0.72];
    for (var i = 0; i < nodes.length; i++) {
      var ny = nodes[i];
      pts.push(new THREE.Vector2(r, ny - 0.9));
      pts.push(new THREE.Vector2(r * 1.055, ny - 0.24));
      pts.push(new THREE.Vector2(r * 1.02, ny));
      pts.push(new THREE.Vector2(r * 1.06, ny + 0.24));
      pts.push(new THREE.Vector2(r, ny + 0.9));
    }

    pts.push(new THREE.Vector2(r, halfL - 0.18));
    pts.push(new THREE.Vector2(r * 0.91, halfL));

    var geo = new THREE.LatheGeometry(pts, 16);
    bambooGeoCache[lengthCm] = geo;
    return geo;
  }

  function createBambooStickMesh(lengthCm, sideMat, capMat, rotY) {
    var grp = new THREE.Group();

    var shaft = new THREE.Mesh(getBambooShaftGeometry(lengthCm), sideMat);
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    shaft.rotation.y = rotY;
    grp.add(shaft);

    var topCap = new THREE.Mesh(bambooCapGeo, capMat);
    topCap.position.y = lengthCm / 2;
    topCap.rotation.x = -Math.PI / 2;
    grp.add(topCap);

    var botCap = new THREE.Mesh(bambooCapGeo, capMat);
    botCap.position.y = -lengthCm / 2;
    botCap.rotation.x = Math.PI / 2;
    grp.add(botCap);

    return grp;
  }

  function createHelicalRopeBand(centerY, outerRadius, ropeRadius, turns, ropeMat, addKnot, scallopCount) {
    var band = new THREE.Group();
    band.position.y = centerY;

    var totalPts = turns * 42;
    var pitch = ropeRadius * 1.92;
    var totalH = turns * pitch;
    var pts = [];

    for (var i = 0; i <= totalPts; i++) {
      var t = i / totalPts;
      var ang = t * turns * Math.PI * 2;
      var scallop = scallopCount > 0 ? Math.cos(ang * scallopCount) * 0.075 : 0;
      var rad = outerRadius + ropeRadius * 0.86 + scallop;
      var y = (t - 0.5) * totalH;
      pts.push(new THREE.Vector3(Math.cos(ang) * rad, y, Math.sin(ang) * rad));
    }

    var curve = new THREE.CatmullRomCurve3(pts);
    var geo = new THREE.TubeGeometry(curve, totalPts, ropeRadius, 8, false);
    var coil = new THREE.Mesh(geo, ropeMat);
    coil.castShadow = true;
    coil.receiveShadow = true;
    band.add(coil);

    if (addKnot) {
      var knotAng = (centerY * 0.21) % (Math.PI * 2);
      var knotRad = outerRadius + ropeRadius * 1.45;
      var knotGrp = new THREE.Group();
      knotGrp.rotation.y = knotAng;

      var strapCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(knotRad - ropeRadius * 0.55, -totalH * 0.52, -0.24),
        new THREE.Vector3(knotRad + ropeRadius * 0.45, -totalH * 0.24, -0.10),
        new THREE.Vector3(knotRad + ropeRadius * 0.55, 0, 0.10),
        new THREE.Vector3(knotRad + ropeRadius * 0.45, totalH * 0.24, 0.22),
        new THREE.Vector3(knotRad - ropeRadius * 0.55, totalH * 0.52, 0.28)
      ]);
      var strapMesh = new THREE.Mesh(
        new THREE.TubeGeometry(strapCurve, 16, ropeRadius * 0.94, 7, false),
        ropeMat
      );
      strapMesh.castShadow = true;
      knotGrp.add(strapMesh);

      var knotBulge = new THREE.Mesh(
        new THREE.TorusGeometry(ropeRadius * 1.15, ropeRadius * 0.72, 7, 14),
        ropeMat
      );
      knotBulge.position.set(knotRad + ropeRadius * 0.36, 0, 0.05);
      knotBulge.rotation.y = Math.PI / 2;
      knotBulge.rotation.x = 0.55;
      knotBulge.castShadow = true;
      knotGrp.add(knotBulge);

      band.add(knotGrp);
    }

    return band;
  }

  function createCircularDashedLine(radius, colorHex, yPos) {
    var segs = 72;
    var pts = [];
    for (var i = 0; i <= segs; i++) {
      var a = (i / segs) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * radius, yPos, Math.sin(a) * radius));
    }
    var geo = new THREE.BufferGeometry().setFromPoints(pts);
    var mat = new THREE.LineDashedMaterial({
      color: colorHex,
      dashSize: 1.5,
      gapSize: 1.0,
      transparent: true,
      opacity: 0
    });
    var line = new THREE.Line(geo, mat);
    line.computeLineDistances();
    return { line: line, mat: mat };
  }

  // =========================================================================
  // 5. DỰNG KHUNG CẢNH 3D (3 LỚP ĐỒNG TÂM: 7 + 12 + 17 = 36 TRỤC / 72 THANH)
  // =========================================================================
  function buildScene() {
    scene = new THREE.Scene();

    var w = viewport.clientWidth || 1760;
    var h = Math.max(viewport.clientHeight || 850, 1);
    camera = new THREE.PerspectiveCamera(38, w / h, 1, 1200);

    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance'
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(w, h, false);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    viewport.insertBefore(renderer.domElement, viewport.firstChild);

    // Ánh sáng studio ấm áp làm nổi rõ vân tre và nút thắt dây thừng
    var hemiLight = new THREE.HemisphereLight(0xfffaf0, 0xc7b799, 0.84);
    hemiLight.position.set(0, 150, 0);
    scene.add(hemiLight);

    var keyLight = new THREE.DirectionalLight(0xfff6e5, 0.98);
    keyLight.position.set(62, 132, 76);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 20;
    keyLight.shadow.camera.far = 320;
    keyLight.shadow.camera.left = -95;
    keyLight.shadow.camera.right = 95;
    keyLight.shadow.camera.top = 110;
    keyLight.shadow.camera.bottom = -25;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    var rimLight = new THREE.DirectionalLight(0xeef5ff, 0.42);
    rimLight.position.set(-75, 68, -68);
    scene.add(rimLight);

    var fillLight = new THREE.DirectionalLight(0xffedd2, 0.26);
    fillLight.position.set(-45, 28, 82);
    scene.add(fillLight);

    var shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(280, 160),
      new THREE.ShadowMaterial({ opacity: 0.14 })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -0.06;
    shadowPlane.receiveShadow = true;
    scene.add(shadowPlane);

    baseShadowDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(34, 34),
      new THREE.MeshBasicMaterial({
        map: createShadowTexture(),
        transparent: true,
        opacity: 1,
        depthWrite: false
      })
    );
    baseShadowDisc.rotation.x = -Math.PI / 2;
    baseShadowDisc.position.y = -0.03;
    scene.add(baseShadowDisc);

    var bambooMaterials = [];
    for (var mIdx = 0; mIdx < 4; mIdx++) {
      bambooMaterials.push(new THREE.MeshStandardMaterial({
        map: createBambooBarkTexture(mIdx),
        roughness: 0.56,
        metalness: 0.03
      }));
    }

    var bambooCapMat = new THREE.MeshStandardMaterial({
      map: createBambooEndTexture(),
      roughness: 0.78,
      metalness: 0.02
    });

    var ropeTex = createRopeTexture();

    for (var rIdx = 0; rIdx < 3; rIdx++) {
      var cfg = RING_CONFIGS[rIdx];
      var layerGroup = new THREE.Group();
      scene.add(layerGroup);

      var tightRopeMat = new THREE.MeshStandardMaterial({
        map: ropeTex,
        color: rIdx === 2 ? 0xffffff : 0xdcc59e,
        roughness: 0.88,
        metalness: 0.01,
        transparent: true,
        opacity: 1
      });
      var tightRopesGroup = new THREE.Group();
      var tightOuterEdge = cfg.asmR + STICK_RADIUS;
      for (var rh = 0; rh < cfg.ropeHeights.length; rh++) {
        tightRopesGroup.add(createHelicalRopeBand(
          cfg.ropeHeights[rh],
          tightOuterEdge,
          cfg.ropeRadius,
          cfg.ropeTurns,
          tightRopeMat,
          cfg.hasKnots,
          cfg.scallopCount
        ));
      }
      layerGroup.add(tightRopesGroup);

      var sepGuidesGroup = new THREE.Group();
      sepGuidesGroup.visible = false;
      layerGroup.add(sepGuidesGroup);

      var floorRing = createCircularDashedLine(cfg.sideSepR + STICK_RADIUS + 0.8, cfg.floorColor, 0.06);
      sepGuidesGroup.add(floorRing.line);

      var hoopMat = new THREE.MeshStandardMaterial({
        map: ropeTex,
        color: rIdx === 2 ? 0xf5e2c2 : 0xd8c19a,
        roughness: 0.85,
        metalness: 0.02,
        transparent: true,
        opacity: 0
      });
      var hoopGeo = new THREE.TorusGeometry(cfg.sideSepR + STICK_RADIUS + 0.16, 0.16, 8, 64);
      var botHoop = new THREE.Mesh(hoopGeo, hoopMat);
      botHoop.rotation.x = Math.PI / 2;
      botHoop.position.y = 7.5;
      sepGuidesGroup.add(botHoop);

      var topHoop = new THREE.Mesh(hoopGeo, hoopMat);
      topHoop.rotation.x = Math.PI / 2;
      topHoop.position.y = TOTAL_HEIGHT - 7.5;
      sepGuidesGroup.add(topHoop);

      var centerDotMat = null;
      if (rIdx === 0) {
        var centerDot = createCircularDashedLine(STICK_RADIUS + 0.4, cfg.floorColor, 0.06);
        sepGuidesGroup.add(centerDot.line);
        centerDotMat = centerDot.mat;
      }

      ringLayers.push({
        ringIdx: rIdx,
        cfg: cfg,
        group: layerGroup,
        tightRopesGroup: tightRopesGroup,
        tightRopeMat: tightRopeMat,
        sepGuidesGroup: sepGuidesGroup,
        floorMat: floorRing.mat,
        hoopMat: hoopMat,
        centerDotMat: centerDotMat
      });
    }

    // Tạo danh sách 36 trục
    var axes = [];
    axes.push({ ringIdx: 0, slotIdx: 0, isCenterCore: true, angle: 0, typeIdx: INNER_CENTER_TYPE });
    var i;
    for (i = 0; i < 6; i++) {
      axes.push({ ringIdx: 0, slotIdx: i + 1, isCenterCore: false, angle: (i / 6) * Math.PI * 2, typeIdx: INNER_RING_TYPES[i] });
    }
    for (i = 0; i < 12; i++) {
      axes.push({ ringIdx: 1, slotIdx: i, isCenterCore: false, angle: ((i + 0.5) / 12) * Math.PI * 2, typeIdx: MIDDLE_RING_TYPES[i] });
    }
    for (i = 0; i < 17; i++) {
      axes.push({ ringIdx: 2, slotIdx: i, isCenterCore: false, angle: (i / 17) * Math.PI * 2, typeIdx: OUTER_RING_TYPES[i] });
    }

    // Dựng 72 thanh tre + 72 nhãn số đo
    var globalSeed = 0;
    for (var aIdx = 0; aIdx < axes.length; aIdx++) {
      var ax = axes[aIdx];
      var layer = ringLayers[ax.ringIdx];
      var layerCfg = layer.cfg;
      var spec = TYPE_SPECS[ax.typeIdx];

      var cosA = Math.cos(ax.angle);
      var sinA = Math.sin(ax.angle);

      var asmR = ax.isCenterCore ? 0 : layerCfg.asmR;
      var sideR = ax.isCenterCore ? 0 : layerCfg.sideSepR;
      var concR = ax.isCenterCore ? 0 : layerCfg.concSepR;

      var normalX = ax.isCenterCore ? 0 : cosA;
      var normalZ = ax.isCenterCore ? 1 : sinA;

      var segments = [
        {
          isTop: false,
          len: spec.bottomLen,
          asmY: spec.bottomLen / 2,
          sepY: spec.bottomLen / 2 - JOINT_GAP_SEP * 0.5
        },
        {
          isTop: true,
          len: spec.topLen,
          asmY: spec.jointY + spec.topLen / 2,
          sepY: spec.jointY + spec.topLen / 2 + JOINT_GAP_SEP * 0.5
        }
      ];

      for (var sIdx = 0; sIdx < segments.length; sIdx++) {
        var seg = segments[sIdx];
        var seed = globalSeed++;
        var sideMat = bambooMaterials[ax.typeIdx];
        var rotY = seededRandom(seed * 7.3) * Math.PI * 2;

        var mesh = createBambooStickMesh(seg.len - 0.16, sideMat, bambooCapMat, rotY);
        mesh.position.set(cosA * asmR, seg.asmY, sinA * asmR);
        layer.group.add(mesh);

        var tier = ax.isCenterCore ? 1 : (ax.slotIdx % 3);
        var staggerY = ax.isCenterCore ? (seg.isTop ? 5.5 : -5.5) : (tier - 1) * 4.8;

        var spriteMat = new THREE.SpriteMaterial({
          map: getLengthBadgeTexture(seg.len, seg.isTop),
          transparent: true,
          opacity: 0,
          depthTest: true,
          depthWrite: false
        });
        var sprite = new THREE.Sprite(spriteMat);
        sprite.scale.set(5.4, 2.3, 1);
        sprite.visible = false;
        layer.group.add(sprite);

        stickItems.push({
          ringIdx: ax.ringIdx,
          isCenterCore: ax.isCenterCore,
          mesh: mesh,
          sprite: sprite,
          staggerY: staggerY,
          normalX: normalX,
          normalZ: normalZ,
          asmLocal: new THREE.Vector3(cosA * asmR, seg.asmY, sinA * asmR),
          sideLocal: new THREE.Vector3(cosA * sideR, seg.sepY, sinA * sideR),
          concLocal: new THREE.Vector3(cosA * concR, seg.sepY, sinA * concR)
        });
      }
    }

    // Thước cao độ 0 cm - 84 cm
    elevationGroup = new THREE.Group();
    elevationGroup.visible = false;
    scene.add(elevationGroup);

    var baseGuideY = -JOINT_GAP_SEP * 0.5;
    var topGuideY = TOTAL_HEIGHT + JOINT_GAP_SEP * 0.5;

    var railGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, baseGuideY, 0),
      new THREE.Vector3(0, topGuideY, 0)
    ]);
    var railMat = new THREE.LineBasicMaterial({ color: 0x7c6a52, transparent: true, opacity: 0 });
    elevationGroup.add(new THREE.Line(railGeo, railMat));
    elevationMats.push({ mat: railMat, maxOpacity: 0.45 });

    var tickYs = [baseGuideY, topGuideY];
    for (i = 0; i < tickYs.length; i++) {
      var gy = tickYs[i];
      var tickGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-1.4, gy, 0),
        new THREE.Vector3(2.2, gy, 0)
      ]);
      var tickMat = new THREE.LineBasicMaterial({ color: 0x7c6a52, transparent: true, opacity: 0 });
      elevationGroup.add(new THREE.Line(tickGeo, tickMat));
      elevationMats.push({ mat: tickMat, maxOpacity: 0.55 });
    }

    var badgeItems = [
      { text: '0 cm', y: baseGuideY },
      { text: '84 cm', y: topGuideY }
    ];
    for (i = 0; i < badgeItems.length; i++) {
      var bItem = badgeItems[i];
      var bMat = new THREE.SpriteMaterial({
        map: createElevationBadgeTexture(bItem.text),
        transparent: true,
        opacity: 0,
        depthWrite: false
      });
      var sp = new THREE.Sprite(bMat);
      sp.scale.set(7.4, 3.0, 1);
      sp.position.set(-5.2, bItem.y, 0);
      elevationGroup.add(sp);
      elevationMats.push({ mat: bMat, maxOpacity: 0.94 });
    }
  }

  // =========================================================================
  // 6. GÓC NHÌN, TRẠNG THÁI & QUY TẮC CLICK (1 LẦN = ĐỒNG TÂM, 2 LẦN = 3 VÒNG RỜI)
  // =========================================================================
  function getResponsiveRadius(targetMode) {
    var w = viewport.clientWidth || 1760;
    var h = Math.max(viewport.clientHeight || 850, 1);
    var aspect = w / h;
    var fovRad = THREE.MathUtils.degToRad(camera ? camera.fov : 38);

    if (targetMode === 'assembled') {
      return aspect < 0.75 ? 175 : (aspect < 1.1 ? 152 : 144);
    }
    if (targetMode === 'concentric') {
      var halfWc = 36;
      var halfHc = 54;
      var dHc = halfHc / Math.tan(fovRad / 2);
      var dWc = halfWc / (Math.tan(fovRad / 2) * aspect);
      return Math.max(dHc, dWc) * 1.10;
    }
    var halfWs = 68;
    var halfHs = 52;
    var dHs = halfHs / Math.tan(fovRad / 2);
    var dWs = halfWs / (Math.tan(fovRad / 2) * aspect);
    return Math.max(dHs, dWs) * 1.12;
  }

  function applyCameraPreset(preset) {
    camState.isPresetTransition = true;

    if (preset === 'assembled') {
      camState.desiredTheta = 0.52;
      camState.desiredPhi = 1.24;
      camState.desiredRadius = getResponsiveRadius('assembled');
      camState.desiredTarget.set(0, 42, 0);
    } else if (preset === 'concentric-separated') {
      camState.desiredTheta = 0.42;
      camState.desiredPhi = 1.10;
      camState.desiredRadius = getResponsiveRadius('concentric');
      camState.desiredTarget.set(0, 41, 0);
    } else if (preset === 'side-separated') {
      camState.desiredTheta = 0.0;
      camState.desiredPhi = 1.26;
      camState.desiredRadius = getResponsiveRadius('separated');
      camState.desiredTarget.set(1.5, 42, 0);
    } else if (preset === 'top') {
      camState.desiredTheta = 0.0;
      camState.desiredPhi = 0.05;
      camState.desiredRadius = mode === 'assembled' ? 66 : (mode === 'concentric' ? 124 : 178);
      camState.desiredTarget.set(mode === 'separated' ? 2 : 0, 56, 0);
    }
  }

  function updateUIState() {
    if (hintEl && dotEl) {
      if (mode === 'assembled') {
        dotEl.className = 'column3d-dot';
        hintEl.textContent = 'Trụ bó hoàn chỉnh · Click 1 lần: Bung đồng tâm · Click 2 lần: Tách 3 vòng rời';
      } else if (mode === 'concentric') {
        dotEl.className = 'column3d-dot is-concentric';
        hintEl.textContent = 'Bung đồng tâm (7 · 12 · 17 trục) · Click 1 lần: Gom trụ · Click 2 lần: Tách 3 vòng rời';
      } else {
        dotEl.className = 'column3d-dot is-separated';
        hintEl.textContent = 'Tách 3 vòng rời (7 · 12 · 17 trục) · Click 1 lần: Bung đồng tâm · Click 2 lần: Gom trụ';
      }
    }

    if (btnTop) {
      btnTop.classList.toggle('is-active', isTopView);
      btnTop.setAttribute('aria-pressed', isTopView ? 'true' : 'false');
    }
  }

  function setActiveState(active) {
    var next = !!active;
    if (next === isActive && (!next || isRendering)) return;
    isActive = next;
    if (isActive) {
      startLoop();
    } else {
      stopLoop();
    }
  }

  function syncActiveFromSlide() {
    if (!slideEl) {
      setActiveState(true);
      return;
    }
    setActiveState(slideEl.classList.contains('is-active'));
  }

  function ensureActiveOnInteraction() {
    if (!isActive && (!slideEl || slideEl.classList.contains('is-active'))) {
      setActiveState(true);
    }
  }

  function setMode(nextMode) {
    ensureActiveOnInteraction();
    mode = nextMode;
    isTopView = false;

    if (nextMode === 'assembled') {
      targetSep = 0;
      applyCameraPreset('assembled');
    } else if (nextMode === 'concentric') {
      if (sepProgress < 0.02) {
        layoutBlend = 1;
      }
      targetLayout = 1;
      targetSep = 1;
      applyCameraPreset('concentric-separated');
    } else {
      if (sepProgress < 0.02) {
        layoutBlend = 0;
      }
      targetLayout = 0;
      targetSep = 1;
      applyCameraPreset('side-separated');
    }

    updateUIState();
  }

  function handleSingleClick() {
    if (mode === 'concentric') {
      setMode('assembled');
    } else {
      setMode('concentric');
    }
  }

  function handleDoubleClick() {
    if (mode === 'separated') {
      setMode('assembled');
    } else {
      setMode('separated');
    }
  }

  function clearPendingClick() {
    if (clickTimer !== null) {
      window.clearTimeout(clickTimer);
      clickTimer = null;
    }
    lastClickTime = 0;
  }

  function registerTapOrClick(clientX, clientY) {
    var now = performance.now();
    var distFromLast = Math.hypot(clientX - lastClickX, clientY - lastClickY);

    if (clickTimer !== null && (now - lastClickTime) <= CLICK_DELAY_MS && distFromLast <= DOUBLE_CLICK_MAX_DIST) {
      clearPendingClick();
      handleDoubleClick();
      return;
    }

    if (clickTimer !== null) {
      window.clearTimeout(clickTimer);
      clickTimer = null;
    }

    lastClickTime = now;
    lastClickX = clientX;
    lastClickY = clientY;
    clickTimer = window.setTimeout(function () {
      clickTimer = null;
      handleSingleClick();
    }, CLICK_DELAY_MS);
  }

  // =========================================================================
  // 7. TƯƠNG TÁC CHUỘT & CẢM ỨNG (AN TOÀN CHO ĐIỀU HƯỚNG SLIDE)
  // =========================================================================
  function orbitCamera(dx, dy) {
    var rotSpeed = 0.0068;
    camState.desiredTheta -= dx * rotSpeed;
    camState.desiredPhi = THREE.MathUtils.clamp(
      camState.desiredPhi - dy * rotSpeed,
      0.04,
      Math.PI - 0.08
    );
  }

  function panCamera(dx, dy) {
    var panScale = camState.desiredRadius * 0.0012;
    var right = new THREE.Vector3();
    var up = new THREE.Vector3();
    camera.matrix.extractBasis(right, up, new THREE.Vector3());

    camState.desiredTarget.addScaledVector(right, -dx * panScale);
    camState.desiredTarget.addScaledVector(up, dy * panScale);
    camState.desiredTarget.x = THREE.MathUtils.clamp(camState.desiredTarget.x, -85, 85);
    camState.desiredTarget.y = THREE.MathUtils.clamp(camState.desiredTarget.y, -10, 95);
    camState.desiredTarget.z = THREE.MathUtils.clamp(camState.desiredTarget.z, -55, 55);
  }

  function resizeRenderer() {
    if (!renderer || !camera) return;
    var w = viewport.clientWidth;
    var h = viewport.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }

  function setupControls() {
    var dom = renderer.domElement;

    dom.addEventListener('mousedown', function (e) {
      // Bỏ qua chuột phải (e.button === 2) để giữ thao tác tiến slide của slides.js
      if (e.button !== 0 && e.button !== 1) return;
      ensureActiveOnInteraction();
      pointerState.isDown = true;
      pointerState.button = e.button;
      pointerState.lastX = e.clientX;
      pointerState.lastY = e.clientY;
      pointerState.downTime = performance.now();
      pointerState.movedDist = 0;
      camState.isPresetTransition = false;
      viewport.classList.add('is-dragging');
    });

    window.addEventListener('mousemove', function (e) {
      if (!pointerState.isDown) return;

      var dx = e.clientX - pointerState.lastX;
      var dy = e.clientY - pointerState.lastY;
      pointerState.movedDist += Math.hypot(dx, dy);
      pointerState.lastX = e.clientX;
      pointerState.lastY = e.clientY;

      if (pointerState.movedDist > MOUSE_DRAG_THRESHOLD) {
        clearPendingClick();
        if (isTopView) {
          isTopView = false;
          updateUIState();
        }
      }

      if (pointerState.button === 1 || e.shiftKey) {
        panCamera(dx, dy);
      } else {
        orbitCamera(dx, dy);
      }
    });

    window.addEventListener('mouseup', function (e) {
      if (!pointerState.isDown) return;
      pointerState.isDown = false;
      viewport.classList.remove('is-dragging');

      var elapsed = performance.now() - pointerState.downTime;
      if (pointerState.movedDist > MOUSE_DRAG_THRESHOLD) {
        lastDragEndTime = performance.now();
        return;
      }

      if (pointerState.button === 0 && elapsed < MAX_CLICK_DURATION) {
        registerTapOrClick(e.clientX, e.clientY);
      }
    });

    // Chặn sự kiện click rơi ra ngoài viewport ngay sau khi kéo xoay chuột
    document.addEventListener('click', function (e) {
      if (performance.now() - lastDragEndTime < 80) {
        e.stopPropagation();
        e.preventDefault();
      }
    }, true);

    dom.addEventListener('wheel', function (e) {
      e.preventDefault();
      ensureActiveOnInteraction();
      camState.isPresetTransition = false;
      var zoomFactor = 1 + e.deltaY * 0.0011;
      camState.desiredRadius = THREE.MathUtils.clamp(
        camState.desiredRadius * zoomFactor,
        32,
        360
      );
    }, { passive: false });

    // Cảm ứng 1 ngón (chạm/xoay) & 2 ngón (phóng to/kéo)
    dom.addEventListener('touchstart', function (e) {
      e.preventDefault();
      ensureActiveOnInteraction();
      camState.isPresetTransition = false;

      if (e.touches.length === 1) {
        var t = e.touches[0];
        pointerState.isDown = true;
        pointerState.button = 0;
        pointerState.lastX = t.clientX;
        pointerState.lastY = t.clientY;
        pointerState.downTime = performance.now();
        pointerState.movedDist = 0;
      } else if (e.touches.length === 2) {
        clearPendingClick();
        pointerState.isDown = false;
        pointerState.movedDist = 999;
        var t0 = e.touches[0];
        var t1 = e.touches[1];
        pointerState.lastPinchDist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
        pointerState.lastPinchCenter = {
          x: (t0.clientX + t1.clientX) / 2,
          y: (t0.clientY + t1.clientY) / 2
        };
      }
    }, { passive: false });

    dom.addEventListener('touchmove', function (e) {
      e.preventDefault();
      if (e.touches.length === 1 && pointerState.isDown) {
        var t = e.touches[0];
        var dx = t.clientX - pointerState.lastX;
        var dy = t.clientY - pointerState.lastY;
        pointerState.movedDist += Math.hypot(dx, dy);
        pointerState.lastX = t.clientX;
        pointerState.lastY = t.clientY;
        if (pointerState.movedDist > TOUCH_DRAG_THRESHOLD) {
          clearPendingClick();
          if (isTopView) {
            isTopView = false;
            updateUIState();
          }
        }
        orbitCamera(dx, dy);
      } else if (e.touches.length === 2) {
        var t0 = e.touches[0];
        var t1 = e.touches[1];
        var dist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
        var cx = (t0.clientX + t1.clientX) / 2;
        var cy = (t0.clientY + t1.clientY) / 2;

        if (pointerState.lastPinchDist > 0) {
          var scale = pointerState.lastPinchDist / Math.max(dist, 1);
          camState.desiredRadius = THREE.MathUtils.clamp(
            camState.desiredRadius * scale,
            32,
            360
          );
        }
        panCamera(cx - pointerState.lastPinchCenter.x, cy - pointerState.lastPinchCenter.y);
        pointerState.lastPinchDist = dist;
        pointerState.lastPinchCenter = { x: cx, y: cy };
      }
    }, { passive: false });

    dom.addEventListener('touchend', function (e) {
      if (e.touches.length === 0 && pointerState.isDown) {
        pointerState.isDown = false;
        var elapsed = performance.now() - pointerState.downTime;
        if (pointerState.movedDist <= TOUCH_DRAG_THRESHOLD && elapsed < MAX_CLICK_DURATION) {
          var t = e.changedTouches && e.changedTouches[0];
          registerTapOrClick(t ? t.clientX : pointerState.lastX, t ? t.clientY : pointerState.lastY);
        }
      }
    });

    // Chặn nổi bọt click trong vùng khung 3D để không kích hoạt lùi slide
    viewport.addEventListener('click', function (e) {
      e.stopPropagation();
    });

    // Ngăn thao tác trên 2 nút điều khiển lan xuống canvas 3D
    if (controlsEl) {
      var stopEvents = ['mousedown', 'pointerdown', 'touchstart', 'click', 'dblclick'];
      for (var i = 0; i < stopEvents.length; i++) {
        controlsEl.addEventListener(stopEvents[i], function (e) {
          e.stopPropagation();
        });
      }
    }

    if (btnTop) {
      btnTop.addEventListener('click', function (e) {
        e.stopPropagation();
        ensureActiveOnInteraction();
        clearPendingClick();
        isTopView = !isTopView;
        if (isTopView) {
          applyCameraPreset('top');
        } else {
          applyCameraPreset(
            mode === 'assembled'
              ? 'assembled'
              : (mode === 'concentric' ? 'concentric-separated' : 'side-separated')
          );
        }
        updateUIState();
      });
    }

    if (btnReset) {
      btnReset.addEventListener('click', function (e) {
        e.stopPropagation();
        ensureActiveOnInteraction();
        clearPendingClick();
        setMode('assembled');
      });
    }

    window.addEventListener('resize', function () {
      if (isActive) resizeRenderer();
    });
  }

  // =========================================================================
  // 8. VÒNG LẶP CHUYỂN ĐỘNG & CẬP NHẬT HÌNH HỌC
  // =========================================================================
  function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function normalizeAngle(rad) {
    var a = rad % (Math.PI * 2);
    if (a > Math.PI) a -= Math.PI * 2;
    if (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  function updateModelTransform() {
    var p = sepProgress;
    var lb = easeInOutCubic(layoutBlend);

    var tightRopeAlpha = THREE.MathUtils.clamp(1 - p / 0.28, 0, 1);
    var tightRopeScale = 1 + (1 - tightRopeAlpha) * 0.14;
    if (baseShadowDisc) {
      baseShadowDisc.material.opacity = tightRopeAlpha;
    }

    var moveT = easeInOutCubic(THREE.MathUtils.clamp((p - 0.10) / 0.82, 0, 1));
    var sepGuideAlpha = easeInOutCubic(THREE.MathUtils.clamp((p - 0.68) / 0.32, 0, 1));
    var showGuides = sepGuideAlpha > 0.01;

    var r;
    for (r = 0; r < ringLayers.length; r++) {
      var layer = ringLayers[r];
      var cfg = layer.cfg;

      var targetRingX = THREE.MathUtils.lerp(cfg.sideX, 0, lb);
      layer.group.position.x = THREE.MathUtils.lerp(0, targetRingX, moveT);

      layer.tightRopesGroup.visible = tightRopeAlpha > 0.01;
      layer.tightRopesGroup.scale.set(tightRopeScale, 1, tightRopeScale);
      layer.tightRopeMat.opacity = tightRopeAlpha;

      layer.sepGuidesGroup.visible = showGuides;
      var guideScale = THREE.MathUtils.lerp(1.0, cfg.concSepR / cfg.sideSepR, lb);
      layer.sepGuidesGroup.scale.set(guideScale, 1, guideScale);
      layer.floorMat.opacity = sepGuideAlpha * 0.72;
      layer.hoopMat.opacity = sepGuideAlpha * 0.68;
      if (layer.centerDotMat) {
        layer.centerDotMat.opacity = sepGuideAlpha * 0.75;
      }
    }

    var i;
    for (i = 0; i < stickItems.length; i++) {
      var item = stickItems[i];
      var sepX = THREE.MathUtils.lerp(item.sideLocal.x, item.concLocal.x, lb);
      var sepY = THREE.MathUtils.lerp(item.sideLocal.y, item.concLocal.y, lb);
      var sepZ = THREE.MathUtils.lerp(item.sideLocal.z, item.concLocal.z, lb);

      var curX = THREE.MathUtils.lerp(item.asmLocal.x, sepX, moveT);
      var curY = THREE.MathUtils.lerp(item.asmLocal.y, sepY, moveT);
      var curZ = THREE.MathUtils.lerp(item.asmLocal.z, sepZ, moveT);

      item.mesh.position.set(curX, curY, curZ);

      var labelOffset = STICK_RADIUS + 1.15;
      item.sprite.position.set(
        curX + item.normalX * labelOffset,
        curY + item.staggerY,
        curZ + item.normalZ * labelOffset
      );
    }

    if (elevationGroup) {
      elevationGroup.visible = showGuides;
      elevationGroup.position.x = THREE.MathUtils.lerp(-52.5, -33.5, lb);
      for (i = 0; i < elevationMats.length; i++) {
        elevationMats[i].mat.opacity = sepGuideAlpha * elevationMats[i].maxOpacity;
      }
    }
  }

  function updateDynamicLabelClarity() {
    var baseAlpha = easeInOutCubic(THREE.MathUtils.clamp((sepProgress - 0.72) / 0.28, 0, 1));
    var visible = baseAlpha > 0.01;

    for (var i = 0; i < stickItems.length; i++) {
      var item = stickItems[i];
      var sp = item.sprite;
      sp.visible = visible;
      if (!visible) continue;

      if (item.isCenterCore) {
        sp.material.opacity = baseAlpha * 0.96;
        continue;
      }

      var layerGrp = ringLayers[item.ringIdx].group;
      layerGrp.getWorldPosition(tmpRingCenter);
      item.mesh.getWorldPosition(tmpWorldPos);

      tmpNormal.set(tmpWorldPos.x - tmpRingCenter.x, 0, tmpWorldPos.z - tmpRingCenter.z);
      if (tmpNormal.lengthSq() > 0.0001) {
        tmpNormal.normalize();
      }

      tmpToCam.set(camera.position.x - tmpWorldPos.x, 0, camera.position.z - tmpWorldPos.z);
      if (tmpToCam.lengthSq() > 0.0001) {
        tmpToCam.normalize();
      }

      var facing = tmpNormal.dot(tmpToCam);
      var clarity = THREE.MathUtils.smoothstep(facing, -0.35, 0.35);
      sp.material.opacity = baseAlpha * (0.22 + 0.78 * clarity);
    }
  }

  function updateCameraPosition() {
    var sinPhi = Math.sin(camState.phi);
    camera.position.set(
      camState.target.x + camState.radius * sinPhi * Math.sin(camState.theta),
      camState.target.y + camState.radius * Math.cos(camState.phi),
      camState.target.z + camState.radius * sinPhi * Math.cos(camState.theta)
    );
    camera.lookAt(camState.target);
  }

  function renderFrame(now) {
    if (!isActive || !renderer || !scene || !camera) {
      isRendering = false;
      rafId = null;
      return;
    }

    if (!lastTime) lastTime = now;
    var dt = Math.min((now - lastTime) / 1000, 0.05) || 0.016;
    lastTime = now;

    var sepSpeed = 1.45;
    if (Math.abs(targetSep - sepProgress) > 0.0004) {
      sepProgress += Math.sign(targetSep - sepProgress) * Math.min(Math.abs(targetSep - sepProgress), dt * sepSpeed);
    } else {
      sepProgress = targetSep;
    }

    var layoutSpeed = 1.85;
    if (Math.abs(targetLayout - layoutBlend) > 0.0004) {
      layoutBlend += Math.sign(targetLayout - layoutBlend) * Math.min(Math.abs(targetLayout - layoutBlend), dt * layoutSpeed);
    } else {
      layoutBlend = targetLayout;
    }

    var isSideBySideActive = (sepProgress > 0.65 && layoutBlend < 0.5);
    var r;

    if (autoRotateEnabled && !pointerState.isDown) {
      if (isSideBySideActive) {
        for (r = 0; r < ringLayers.length; r++) {
          ringLayers[r].group.rotation.y += AUTO_ROTATE_SPEED * dt;
        }
      } else if (!camState.isPresetTransition) {
        camState.desiredTheta += AUTO_ROTATE_SPEED * dt;
      } else {
        camState.desiredTheta += AUTO_ROTATE_SPEED * 0.5 * dt;
      }
    }

    if (!isSideBySideActive) {
      var unwindDamp = Math.min(1, dt * 6.5);
      for (r = 0; r < ringLayers.length; r++) {
        var grp = ringLayers[r].group;
        var normY = normalizeAngle(grp.rotation.y);
        grp.rotation.y = normY + (0 - normY) * unwindDamp;
      }
    }

    updateModelTransform();

    var camDamp = camState.isPresetTransition ? Math.min(1, dt * 5.0) : Math.min(1, dt * 11.0);
    camState.theta += (camState.desiredTheta - camState.theta) * camDamp;
    camState.phi += (camState.desiredPhi - camState.phi) * camDamp;
    camState.radius += (camState.desiredRadius - camState.radius) * camDamp;
    camState.target.lerp(camState.desiredTarget, camDamp);

    if (camState.isPresetTransition) {
      var dPhi = Math.abs(camState.desiredPhi - camState.phi);
      var dRad = Math.abs(camState.desiredRadius - camState.radius);
      if (dPhi < 0.015 && dRad < 0.6) {
        camState.isPresetTransition = false;
      }
    }

    updateCameraPosition();
    updateDynamicLabelClarity();

    renderer.render(scene, camera);
    rafId = window.requestAnimationFrame(renderFrame);
  }

  function startLoop() {
    if (isRendering || !renderer) return;
    isRendering = true;
    lastTime = 0;
    resizeRenderer();
    rafId = window.requestAnimationFrame(renderFrame);
  }

  function stopLoop() {
    isRendering = false;
    pointerState.isDown = false;
    viewport.classList.remove('is-dragging');
    clearPendingClick();
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  // =========================================================================
  // 9. KHỞI TẠO CẢNH 3D & GIAO TIẾP CÔNG KHAI VỚI SLIDES.JS
  // =========================================================================
  try {
    buildScene();
    setupControls();
    camState.radius = getResponsiveRadius('assembled');
    camState.desiredRadius = camState.radius;
    updateUIState();
    updateModelTransform();
    updateCameraPosition();
    updateDynamicLabelClarity();
    renderer.render(scene, camera);
  } catch (err) {
    showFallback();
    return;
  }

  // Tự động kích hoạt vòng lặp khi Slide 5 hiển thị (ngay cả khi slides.js bị cache bản cũ)
  if (slideEl && typeof window.MutationObserver !== 'undefined') {
    var slideObserver = new window.MutationObserver(function () {
      syncActiveFromSlide();
    });
    slideObserver.observe(slideEl, { attributes: true, attributeFilter: ['class'] });
  }
  window.addEventListener('hashchange', function () {
    window.setTimeout(syncActiveFromSlide, 0);
  });
  window.addEventListener('load', syncActiveFromSlide);
  syncActiveFromSlide();
  window.setTimeout(syncActiveFromSlide, 0);

  window.SlideColumn3D = {
    setActive: function (active) {
      setActiveState(active);
    },
    prepareForPrint: function () {
      if (!renderer || !scene || !camera || !printImgEl) return;
      try {
        resizeRenderer();
        updateModelTransform();
        updateCameraPosition();
        updateDynamicLabelClarity();
        renderer.render(scene, camera);
        var dataUrl = renderer.domElement.toDataURL('image/png');
        if (dataUrl && dataUrl.indexOf('data:image/png') === 0) {
          printImgEl.src = dataUrl;
        }
      } catch (err) {
        // Giữ ảnh tĩnh mặc định nếu không đọc được canvas
      }
    },
    setMode: function (nextMode) {
      if (nextMode === 'assembled' || nextMode === 'concentric' || nextMode === 'separated') {
        setMode(nextMode);
      }
    },
    getState: function () {
      return {
        isActive: isActive,
        isRendering: isRendering,
        mode: mode,
        isTopView: isTopView,
        sepProgress: sepProgress,
        layoutBlend: layoutBlend,
        radius: camState.radius
      };
    }
  };
})();
