/* ==========================================================================
   MÔ HÌNH 3D TƯƠNG TÁC KHUNG KẾT CẤU TRE (THREE.JS R128 UMD - OFFLINE)
   - Dựng theo tỷ lệ và cấu trúc ảnh thực tế A6.jpg + bản vẽ mặt đứng:
     1 trụ chính giữa, 4 trụ phụ góc, 4 lớp dầm chính (3 tầng),
     thanh chéo chữ X (3 tầng) và chữ V (2 tầng dưới, trừ tầng trên cùng).
   - 4 nhóm bộ phận phân biệt bằng sắc độ xám và đường viền nét mảnh.
   - Click chuột trái trong khung 3D: tách/gộp mượt 0.8s (kéo chuột > 6px để xoay).
   - Chỉ chạy vòng lặp render khi Slide 3 đang hiển thị.
   ========================================================================== */
(function () {
  'use strict';

  var viewport = document.getElementById('viewport-3d');
  if (!viewport) return;

  var statusEl = document.getElementById('model3d-status');
  var printImgEl = document.getElementById('model3d-print-img');
  var calloutEls = {
    main: viewport.querySelector('[data-callout="main"]'),
    sub: viewport.querySelector('[data-callout="sub"]'),
    beam: viewport.querySelector('[data-callout="beam"]'),
    brace: viewport.querySelector('[data-callout="brace"]')
  };

  var renderer = null;
  var scene = null;
  var camera = null;
  var rootGroup = null;
  var isActive = false;
  var isRendering = false;
  var rafId = null;
  var lastTime = 0;

  // Trạng thái tách/gộp (0 = lắp ghép, 1 = tách rời hoàn toàn)
  var isExploded = false;
  var explodeProgress = 0;
  var explodeStart = 0;
  var explodeFrom = 0;
  var explodeTo = 0;
  var EXPLODE_DURATION = 800; // 0.8 giây

  // Trạng thái xoay tay và tự xoay 360 độ
  var autoYaw = 0.48;
  var manualPitch = 0.18;
  var isDragging = false;
  var pointerStartX = 0;
  var pointerStartY = 0;
  var pointerPrevX = 0;
  var pointerPrevY = 0;
  var pointerMovedDist = 0;
  var DRAG_THRESHOLD = 6; // Ngưỡng phân biệt kéo và click (px)

  // Danh sách các cụm cần dịch chuyển khi tách rời
  var animatedParts = [];
  var anchorObjects = {};

  function showFallback(reason) {
    viewport.classList.add('is-fallback');
    if (statusEl) {
      statusEl.textContent = reason || 'Không khả dụng WebGL — hiển thị ảnh tĩnh';
    }
  }

  if (typeof window.THREE === 'undefined') {
    showFallback('Chưa nạp được thư viện 3D');
    return;
  }

  var THREE = window.THREE;

  // Tạo thanh trụ giữa 2 điểm 3D kèm đường viền nét mảnh
  function createRodBetween(p1, p2, radius, material, edgeMat, radialSegments) {
    var dir = new THREE.Vector3().subVectors(p2, p1);
    var len = dir.length();
    var geom = new THREE.CylinderGeometry(radius, radius, len, radialSegments || 8, 1);
    var mesh = new THREE.Mesh(geom, material);
    mesh.position.copy(p1).addScaledVector(dir, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());

    if (edgeMat) {
      var edges = new THREE.EdgesGeometry(geom, 35);
      var line = new THREE.LineSegments(edges, edgeMat);
      mesh.add(line);
    }
    return mesh;
  }

  function createVerticalRod(x, yCenter, z, height, radius, material, edgeMat, radialSegments) {
    var geom = new THREE.CylinderGeometry(radius, radius, height, radialSegments || 10, 1);
    var mesh = new THREE.Mesh(geom, material);
    mesh.position.set(x, yCenter, z);
    if (edgeMat) {
      var edges = new THREE.EdgesGeometry(geom, 35);
      mesh.add(new THREE.LineSegments(edges, edgeMat));
    }
    return mesh;
  }

  // Đăng ký đối tượng cần nội suy vị trí khi tách/gộp
  function registerExplodable(obj, offsetVec) {
    animatedParts.push({
      obj: obj,
      base: obj.position.clone(),
      offset: offsetVec.clone()
    });
  }

  function buildScene() {
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf7f7f7);

    var w = viewport.clientWidth || 800;
    var h = viewport.clientHeight || 680;
    camera = new THREE.PerspectiveCamera(36, w / h, 0.1, 100);
    camera.position.set(0, 0.35, 11.8);
    camera.lookAt(0, 0, 0);

    // Ánh sáng trung tính làm rõ khối hình và sắc độ xám
    var ambient = new THREE.AmbientLight(0xffffff, 0.72);
    scene.add(ambient);

    var dirMain = new THREE.DirectionalLight(0xffffff, 0.65);
    dirMain.position.set(5, 9, 7);
    scene.add(dirMain);

    var dirFill = new THREE.DirectionalLight(0xffffff, 0.35);
    dirFill.position.set(-6, -3, -5);
    scene.add(dirFill);

    rootGroup = new THREE.Group();
    scene.add(rootGroup);

    // Đế mặt phẳng mảnh giúp định hướng không gian
    var floorGeom = new THREE.GridHelper(5.2, 8, 0xc8c8c8, 0xe4e4e4);
    floorGeom.position.y = -2.85;
    rootGroup.add(floorGeom);

    // Vật liệu 4 nhóm bằng các sắc độ xám và đường viền nét mảnh
    var matMain = new THREE.MeshLambertMaterial({ color: 0x262626 });
    var matWrap = new THREE.MeshLambertMaterial({ color: 0x111111 });
    var matSub = new THREE.MeshLambertMaterial({ color: 0x555555 });
    var matBeam = new THREE.MeshLambertMaterial({ color: 0x8a8a8a });
    var matBrace = new THREE.MeshLambertMaterial({ color: 0xc8c8c8 });

    var edgeLight = new THREE.LineBasicMaterial({ color: 0x141414, transparent: true, opacity: 0.45 });
    var edgeDark = new THREE.LineBasicMaterial({ color: 0x111111, transparent: true, opacity: 0.72 });

    // Kích thước chuẩn mô hình (tỷ lệ giống ảnh A6.jpg: cao ~5.6, rộng 2.2 x 2.2)
    var halfW = 1.1;
    var levels = [-2.4, -0.8, 0.8, 2.4]; // 4 lớp dầm chính tạo 3 tầng
    var colHeight = 5.45;

    // --- NHÓM 1: TRỤ CHÍNH Ở GIỮA (bó nhiều thanh + các đai quấn dây dày) ---
    var mainGroup = new THREE.Group();
    // Lõi trung tâm + 6 thanh vòng trong + 10 thanh vòng ngoài
    mainGroup.add(createVerticalRod(0, 0, 0, colHeight + 0.08, 0.036, matMain, edgeLight, 8));
    var rIn = 0.072;
    for (var i = 0; i < 6; i++) {
      var a1 = (i / 6) * Math.PI * 2;
      mainGroup.add(createVerticalRod(Math.cos(a1) * rIn, 0, Math.sin(a1) * rIn, colHeight, 0.032, matMain, null, 7));
    }
    var rOut = 0.135;
    for (var j = 0; j < 10; j++) {
      var a2 = (j / 10) * Math.PI * 2;
      mainGroup.add(createVerticalRod(Math.cos(a2) * rOut, 0, Math.sin(a2) * rOut, colHeight - 0.04, 0.031, matMain, edgeLight, 7));
    }
    // Các đoạn quấn dây dày trên trụ chính
    var wrapCenters = [-2.25, -1.05, 0.0, 1.05, 2.25];
    for (var wIdx = 0; wIdx < wrapCenters.length; wIdx++) {
      var wrapH = (wIdx === 2) ? 0.95 : 0.36;
      var wrapGeom = new THREE.CylinderGeometry(0.175, 0.175, wrapH, 16, 1);
      var wrapMesh = new THREE.Mesh(wrapGeom, matWrap);
      wrapMesh.position.y = wrapCenters[wIdx];
      wrapMesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(wrapGeom, 35), edgeDark));
      mainGroup.add(wrapMesh);
    }
    rootGroup.add(mainGroup);
    registerExplodable(mainGroup, new THREE.Vector3(0, 0, 0));

    var mainAnchor = new THREE.Object3D();
    mainAnchor.position.set(0, 0.3, 0);
    mainGroup.add(mainAnchor);
    anchorObjects.main = mainAnchor;

    // --- NHÓM 2: 4 TRỤ PHỤ Ở 4 GÓC (tách ra theo hướng chéo góc) ---
    var corners = [
      [-halfW, -halfW],
      [halfW, -halfW],
      [halfW, halfW],
      [-halfW, halfW]
    ];
    for (var c = 0; c < corners.length; c++) {
      var cx = corners[c][0];
      var cz = corners[c][1];
      var subCol = new THREE.Group();
      subCol.position.set(cx, 0, cz);

      // Mỗi trụ phụ gồm cụm 2x2 thanh tre mảnh + đai quấn tại các khớp nối chồng
      var subOffsets = [[-0.028, -0.028], [0.028, -0.028], [0.028, 0.028], [-0.028, 0.028]];
      for (var s = 0; s < subOffsets.length; s++) {
        subCol.add(createVerticalRod(subOffsets[s][0], 0, subOffsets[s][1], colHeight, 0.026, matSub, edgeLight, 6));
      }
      var subWrapY = [-2.38, -0.8, 0.8, 2.38];
      for (var sw = 0; sw < subWrapY.length; sw++) {
        var sg = new THREE.CylinderGeometry(0.088, 0.088, 0.16, 12, 1);
        var sm = new THREE.Mesh(sg, matWrap);
        sm.position.y = subWrapY[sw];
        subCol.add(sm);
      }

      rootGroup.add(subCol);
      var dirSignX = cx > 0 ? 1 : -1;
      var dirSignZ = cz > 0 ? 1 : -1;
      registerExplodable(subCol, new THREE.Vector3(dirSignX * 0.95, 0, dirSignZ * 0.95));

      if (c === 1) {
        var subAnchor = new THREE.Object3D();
        subAnchor.position.set(0, 1.45, 0);
        subCol.add(subAnchor);
        anchorObjects.sub = subAnchor;
      }
    }

    // --- NHÓM 3: DẦM CHÍNH (4 TẦNG THANH DẰN NGANG) ---
    var beamYOffsets = [-0.62, -0.22, 0.22, 0.62];
    for (var lv = 0; lv < levels.length; lv++) {
      var yLv = levels[lv];
      var beamLayer = new THREE.Group();
      beamLayer.position.set(0, yLv, 0);

      // 4 thanh chu vi nối 4 trụ phụ
      var pFL = new THREE.Vector3(-halfW, 0, halfW);
      var pFR = new THREE.Vector3(halfW, 0, halfW);
      var pBR = new THREE.Vector3(halfW, 0, -halfW);
      var pBL = new THREE.Vector3(-halfW, 0, -halfW);
      beamLayer.add(createRodBetween(pFL, pFR, 0.032, matBeam, edgeDark, 8));
      beamLayer.add(createRodBetween(pFR, pBR, 0.032, matBeam, edgeDark, 8));
      beamLayer.add(createRodBetween(pBR, pBL, 0.032, matBeam, edgeDark, 8));
      beamLayer.add(createRodBetween(pBL, pFL, 0.032, matBeam, edgeDark, 8));

      // Cặp thanh dầm ngang chữ thập xuyên qua trụ chính giữa
      beamLayer.add(createRodBetween(new THREE.Vector3(-halfW, 0, 0), new THREE.Vector3(halfW, 0, 0), 0.03, matBeam, edgeDark, 8));
      beamLayer.add(createRodBetween(new THREE.Vector3(0, 0, -halfW), new THREE.Vector3(0, 0, halfW), 0.03, matBeam, edgeDark, 8));

      rootGroup.add(beamLayer);
      registerExplodable(beamLayer, new THREE.Vector3(0, beamYOffsets[lv], 0));

      if (lv === 3) {
        var beamAnchor = new THREE.Object3D();
        beamAnchor.position.set(-halfW * 0.65, 0, halfW);
        beamLayer.add(beamAnchor);
        anchorObjects.beam = beamAnchor;
      }
    }

    // --- NHÓM 4: THANH CHÉO (CHỮ X Ở 3 TẦNG + CHỮ V Ở 2 TẦNG DƯỚI, TRỪ TẦNG TRÊN CÙNG) ---
    // Mỗi mặt trượt thẳng ra ngoài theo pháp tuyến của mặt đó khi tách
    var faces = [
      { normal: new THREE.Vector3(0, 0, 1.45), fixedAxis: 'z', fixedVal: halfW },
      { normal: new THREE.Vector3(0, 0, -1.45), fixedAxis: 'z', fixedVal: -halfW },
      { normal: new THREE.Vector3(1.45, 0, 0), fixedAxis: 'x', fixedVal: halfW },
      { normal: new THREE.Vector3(-1.45, 0, 0), fixedAxis: 'x', fixedVal: -halfW }
    ];

    function makeFacePoint(face, u, y) {
      if (face.fixedAxis === 'z') {
        return new THREE.Vector3(u, y, face.fixedVal);
      }
      return new THREE.Vector3(face.fixedVal, y, u);
    }

    for (var f = 0; f < faces.length; f++) {
      var face = faces[f];
      var braceGroup = new THREE.Group();

      for (var t = 0; t < levels.length - 1; t++) {
        var yBot = levels[t];
        var yTop = levels[t + 1];

        // Giằng chéo chữ X trên toàn khoang mặt bên (tầng 1, 2, 3)
        braceGroup.add(createRodBetween(
          makeFacePoint(face, -halfW, yBot),
          makeFacePoint(face, halfW, yTop),
          0.023, matBrace, edgeDark, 6
        ));
        braceGroup.add(createRodBetween(
          makeFacePoint(face, halfW, yBot),
          makeFacePoint(face, -halfW, yTop),
          0.023, matBrace, edgeDark, 6
        ));

        // Giằng chéo chữ V ở 2 tầng dưới (t = 0 và t = 1; trừ tầng trên cùng t = 2)
        // Nối từ 2 góc trên của tầng xuống giữa thanh dầm ngang phía dưới
        if (t < 2) {
          var midBot = makeFacePoint(face, 0, yBot);
          braceGroup.add(createRodBetween(
            makeFacePoint(face, -halfW, yTop),
            midBot,
            0.022, matBrace, edgeDark, 6
          ));
          braceGroup.add(createRodBetween(
            makeFacePoint(face, halfW, yTop),
            midBot,
            0.022, matBrace, edgeDark, 6
          ));
        }
      }

      rootGroup.add(braceGroup);
      registerExplodable(braceGroup, face.normal);

      if (f === 0) {
        var braceAnchor = new THREE.Object3D();
        braceAnchor.position.set(-0.7, -1.6, halfW);
        braceGroup.add(braceAnchor);
        anchorObjects.brace = braceAnchor;
      }
    }
  }

  function initRenderer() {
    var w = viewport.clientWidth || 800;
    var h = viewport.clientHeight || 680;
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    viewport.insertBefore(renderer.domElement, viewport.firstChild);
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

  function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function applyExplode(t) {
    for (var i = 0; i < animatedParts.length; i++) {
      var item = animatedParts[i];
      item.obj.position.copy(item.base).addScaledVector(item.offset, t);
    }
  }

  function updateCallouts() {
    if (!isExploded || explodeProgress < 0.25 || !camera) return;
    var w = viewport.clientWidth;
    var h = viewport.clientHeight;
    if (!w || !h) return;

    var keys = ['main', 'sub', 'beam', 'brace'];
    var vec = new THREE.Vector3();
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      var el = calloutEls[k];
      var anchor = anchorObjects[k];
      if (!el || !anchor) continue;

      anchor.getWorldPosition(vec);
      vec.project(camera);

      var px = (vec.x * 0.5 + 0.5) * w;
      var py = (-vec.y * 0.5 + 0.5) * h;

      // Giữ nhãn nằm gọn trong khung nhìn và tránh đè vào thanh trạng thái / bảng chú thích
      px = Math.max(150, Math.min(w - 150, px));
      py = Math.max(76, Math.min(h - 36, py));
      if (px > w - 470 && py > h - 255) {
        py = h - 268;
      }

      el.style.left = px.toFixed(1) + 'px';
      el.style.top = py.toFixed(1) + 'px';
    }
  }

  function renderFrame(now) {
    if (!isActive || !renderer || !scene || !camera) {
      isRendering = false;
      rafId = null;
      return;
    }

    if (!lastTime) lastTime = now;
    var dt = Math.min((now - lastTime) / 1000, 0.1);
    lastTime = now;

    // Tự xoay 360 độ chậm, mượt khi không kéo tay
    if (!isDragging) {
      autoYaw += dt * 0.3;
    }
    rootGroup.rotation.y = autoYaw;
    rootGroup.rotation.x = manualPitch;

    // Cập nhật animation tách/gộp mượt 0.8 giây
    if (explodeProgress !== explodeTo) {
      var elapsed = now - explodeStart;
      var ratio = Math.min(1, elapsed / EXPLODE_DURATION);
      var eased = easeInOutCubic(ratio);
      explodeProgress = explodeFrom + (explodeTo - explodeFrom) * eased;
      applyExplode(explodeProgress);
    }

    renderer.render(scene, camera);
    updateCallouts();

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
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function toggleExplode() {
    isExploded = !isExploded;
    explodeFrom = explodeProgress;
    explodeTo = isExploded ? 1 : 0;
    explodeStart = performance.now();

    if (isExploded) {
      viewport.classList.add('is-exploded');
      if (statusEl) {
        statusEl.textContent = 'Chế độ tách rời — Click chuột trái để gộp lại';
      }
    } else {
      viewport.classList.remove('is-exploded');
      if (statusEl) {
        statusEl.textContent = 'Chế độ lắp ghép — Click chuột trái để tách bộ phận';
      }
    }
  }

  // Khởi tạo WebGL với bảo vệ fallback
  try {
    initRenderer();
    buildScene();
    renderer.render(scene, camera);
  } catch (err) {
    showFallback('WebGL không khả dụng — hiển thị ảnh tĩnh thay thế.');
    return;
  }

  // --- TƯƠNG TÁC CHUỘT TRONG KHUNG 3D ---
  // Chuột trái click (di chuyển <= 6px): tách/gộp; kéo (> 6px): xoay góc nhìn
  viewport.addEventListener('pointerdown', function (e) {
    if (e.button !== 0) return;
    isDragging = true;
    pointerStartX = e.clientX;
    pointerStartY = e.clientY;
    pointerPrevX = e.clientX;
    pointerPrevY = e.clientY;
    pointerMovedDist = 0;
    if (viewport.setPointerCapture) {
      try { viewport.setPointerCapture(e.pointerId); } catch (err) {}
    }
  });

  viewport.addEventListener('pointermove', function (e) {
    if (!isDragging) return;
    var dx = e.clientX - pointerPrevX;
    var dy = e.clientY - pointerPrevY;
    pointerPrevX = e.clientX;
    pointerPrevY = e.clientY;

    var totalDx = e.clientX - pointerStartX;
    var totalDy = e.clientY - pointerStartY;
    pointerMovedDist = Math.sqrt(totalDx * totalDx + totalDy * totalDy);

    if (pointerMovedDist > DRAG_THRESHOLD) {
      autoYaw += dx * 0.008;
      manualPitch = Math.max(-0.75, Math.min(0.75, manualPitch + dy * 0.006));
    }
  });

  function finishPointer(e, allowToggle) {
    if (!isDragging) return;
    isDragging = false;
    if (viewport.releasePointerCapture) {
      try { viewport.releasePointerCapture(e.pointerId); } catch (err) {}
    }
    if (allowToggle && e.button === 0 && pointerMovedDist <= DRAG_THRESHOLD) {
      toggleExplode();
    }
  }

  viewport.addEventListener('pointerup', function (e) {
    finishPointer(e, true);
  });

  viewport.addEventListener('pointercancel', function (e) {
    finishPointer(e, false);
  });

  // Ngăn nổi bọt sự kiện click ra ngoài để không kích hoạt lùi slide
  viewport.addEventListener('click', function (e) {
    e.stopPropagation();
  });

  window.addEventListener('resize', function () {
    if (isActive) resizeRenderer();
  });

  // Giao tiếp công khai cho slides.js và bộ kiểm thử
  window.SlideModel3D = {
    setActive: function (active) {
      isActive = !!active;
      if (isActive) {
        startLoop();
      } else {
        stopLoop();
      }
    },
    prepareForPrint: function () {
      if (!renderer || !scene || !camera || !printImgEl) return;
      try {
        resizeRenderer();
        rootGroup.rotation.y = autoYaw;
        rootGroup.rotation.x = manualPitch;
        renderer.render(scene, camera);
        var dataUrl = renderer.domElement.toDataURL('image/png');
        if (dataUrl && dataUrl.indexOf('data:image/png') === 0) {
          printImgEl.src = dataUrl;
        }
      } catch (err) {
        // Giữ ảnh tĩnh mặc định nếu không đọc được canvas
      }
    },
    getState: function () {
      return {
        isActive: isActive,
        isRendering: isRendering,
        isExploded: isExploded,
        explodeProgress: explodeProgress,
        yaw: autoYaw,
        pitch: manualPitch
      };
    }
  };
})();
