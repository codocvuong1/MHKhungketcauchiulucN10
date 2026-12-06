/* ==========================================================================
   ĐIỀU KHIỂN TRÌNH CHIẾU SLIDE (OFFLINE, KHÔNG MODULE)
   - Co giãn khung 1920x1080 giữ nguyên tỷ lệ 16:9
   - Điều hướng: Chuột phải = tiến, Chuột trái = lùi (trừ khung 3D), Phím mũi tên/F
   - Lưu vị trí trang trên URL (#n)
   ========================================================================== */
(function () {
  'use strict';

  var STAGE_WIDTH = 1920;
  var STAGE_HEIGHT = 1080;

  var stageEl = document.getElementById('stage');
  var slideEls = Array.prototype.slice.call(document.querySelectorAll('.slide'));
  var totalSlides = slideEls.length;
  var currentSlide = 1;

  // --- 1. CO GIÃN KHUNG 16:9 VỪA MÀN HÌNH ---
  function updateStageScale() {
    if (!stageEl) return;
    var vw = window.innerWidth || document.documentElement.clientWidth || STAGE_WIDTH;
    var vh = window.innerHeight || document.documentElement.clientHeight || STAGE_HEIGHT;
    var scale = Math.min(vw / STAGE_WIDTH, vh / STAGE_HEIGHT);
    document.documentElement.style.setProperty('--stage-scale', scale.toFixed(6));
  }

  // --- 2. ĐỌC VÀ CẬP NHẬT VỊ TRÍ SLIDE (#n) ---
  function parseSlideFromHash() {
    var raw = window.location.hash.replace(/^#/, '');
    var num = parseInt(raw, 10);
    if (isNaN(num) || num < 1) return 1;
    if (num > totalSlides) return totalSlides;
    return num;
  }

  // Đồng bộ chỉ số data-slide liên tục 1..totalSlides để tránh slide trắng khi thêm/bớt slide
  for (var idx = 0; idx < slideEls.length; idx++) {
    slideEls[idx].setAttribute('data-slide', String(idx + 1));
  }

  function showSlide(targetNum, syncHash) {
    var clamped = Math.max(1, Math.min(totalSlides, targetNum));
    currentSlide = clamped;

    for (var i = 0; i < slideEls.length; i++) {
      var slide = slideEls[i];
      var num = i + 1;
      if (num === clamped) {
        slide.classList.add('is-active');
        slide.setAttribute('aria-hidden', 'false');
      } else {
        slide.classList.remove('is-active');
        slide.setAttribute('aria-hidden', 'true');
      }
    }

    if (syncHash !== false) {
      var targetHash = '#' + clamped;
      if (window.location.hash !== targetHash) {
        try {
          window.history.replaceState(null, '', targetHash);
        } catch (err) {
          window.location.hash = targetHash;
        }
      }
    }

    // Chỉ bật vòng lặp dựng hình 3D khi đang ở Slide 3 hoặc Slide 5
    if (window.SlideModel3D && typeof window.SlideModel3D.setActive === 'function') {
      window.SlideModel3D.setActive(clamped === 3);
    }
    if (window.SlideColumn3D && typeof window.SlideColumn3D.setActive === 'function') {
      window.SlideColumn3D.setActive(clamped === 5);
    }
  }

  function nextSlide() {
    if (currentSlide < totalSlides) {
      showSlide(currentSlide + 1);
    }
  }

  function prevSlide() {
    if (currentSlide > 1) {
      showSlide(currentSlide - 1);
    }
  }

  // --- 3. BẬT / TẮT CHẾ ĐỘ TOÀN MÀN HÌNH (PHÍM F) ---
  function toggleFullscreen() {
    var docEl = document.documentElement;
    if (!document.fullscreenElement && !document.webkitFullscreenElement) {
      if (docEl.requestFullscreen) {
        docEl.requestFullscreen().catch(function () {});
      } else if (docEl.webkitRequestFullscreen) {
        docEl.webkitRequestFullscreen();
      }
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen().catch(function () {});
      } else if (document.webkitExitFullscreen) {
        document.webkitExitFullscreen();
      }
    }
  }

  // --- 4. LẮNG NGHE SỰ KIỆN CHUỘT ---
  // Chuột phải: chuyển sang slide tiếp theo và chặn menu ngữ cảnh trong vùng slide
  if (stageEl) {
    stageEl.addEventListener('contextmenu', function (e) {
      e.preventDefault();
      nextSlide();
    });
  }

  // Chặn menu ngữ cảnh ở vùng viền đen ngoài #stage nếu người dùng nhấn lệch mép
  document.addEventListener('contextmenu', function (e) {
    e.preventDefault();
  });

  // Chuột trái: lùi lại 1 slide (ngoại lệ trong khung 3D ở Slide 3 và các nút/liên kết)
  document.addEventListener('click', function (e) {
    if (e.button !== 0) return;

    var selection = window.getSelection ? window.getSelection().toString() : '';
    if (selection && selection.length > 0) return;

    var target = e.target;
    if (target && typeof target.closest === 'function') {
      if (target.closest('#viewport-3d, #viewport-column-3d, [data-no-nav], a, button, input, select, textarea, label')) {
        return;
      }
    }

    prevSlide();
  });

  // --- 5. LẮNG NGHE BÀN PHÍM ---
  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    var tag = e.target && e.target.tagName ? e.target.tagName.toUpperCase() : '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    switch (e.key) {
      case 'ArrowRight':
      case ' ':
      case 'Spacebar':
      case 'PageDown':
        e.preventDefault();
        nextSlide();
        break;
      case 'ArrowLeft':
      case 'PageUp':
        e.preventDefault();
        prevSlide();
        break;
      case 'Home':
        e.preventDefault();
        showSlide(1);
        break;
      case 'End':
        e.preventDefault();
        showSlide(totalSlides);
        break;
      case 'f':
      case 'F':
        e.preventDefault();
        toggleFullscreen();
        break;
      default:
        break;
    }
  });

  // --- 6. ĐỒNG BỘ KHI TẢI TRANG, ĐỔI HASH VÀ IN PDF ---
  window.addEventListener('resize', updateStageScale);
  window.addEventListener('hashchange', function () {
    showSlide(parseSlideFromHash(), false);
  });

  window.addEventListener('beforeprint', function () {
    if (window.SlideModel3D && typeof window.SlideModel3D.prepareForPrint === 'function') {
      window.SlideModel3D.prepareForPrint();
    }
    if (window.SlideColumn3D && typeof window.SlideColumn3D.prepareForPrint === 'function') {
      window.SlideColumn3D.prepareForPrint();
    }
  });

  // Khởi tạo ban đầu
  updateStageScale();
  showSlide(parseSlideFromHash(), true);

  // Xuất API gọn để phục vụ kiểm tra trạng thái nếu cần
  window.SlideDeck = {
    goTo: function (n) { showSlide(n, true); },
    next: nextSlide,
    prev: prevSlide,
    getCurrent: function () { return currentSlide; },
    getTotal: function () { return totalSlides; }
  };
})();
