(() => {
  'use strict';

  const W = 1920, H = 1080;
  const stage = document.getElementById('k-stage');
  const slides = [...stage.querySelectorAll(':scope > .k-slide')];
  const counter = document.getElementById('k-counter');
  const bar = document.getElementById('k-bar');
  const chapterEl = document.getElementById('k-chapter');
  const overview = document.getElementById('k-overview');
  const ovgrid = document.getElementById('k-ovgrid');
  const notesPanel = document.getElementById('k-notes');
  const notesBody = document.getElementById('k-notesbody');
  const TOTAL = parseInt(stage.dataset.total || slides.length, 10);
  const KEY = 'family-dementia-2026';
  const showAll = /[?&]all=1/.test(location.search);   // 靜態截圖／PDF：互動全展開
  if (showAll) document.body.classList.add('k-all');

  let idx = 0;

  /* ---------- scaling & mobile reflow ---------- */
  const TOUCH = matchMedia('(hover: none) and (pointer: coarse)').matches;
  const RW = { port: 760, land: 1280 };

  function floorFonts(z) {
    if (floorFonts.z === z) return;
    floorFonts.z = z;
    document.querySelectorAll('[data-rfs]').forEach(el => {
      el.style.removeProperty('font-size');
      el.style.fontSize = el.dataset.rfs;
      el.style.lineHeight = el.dataset.rlh;
      delete el.dataset.rfs;
      delete el.dataset.rlh;
    });
    if (z) slides.forEach(floorSlide);
  }

  function floorSlide(sl) {
    const z = floorFonts.z;
    if (!z || !sl) return;
    const min = 12 / z;
    sl.querySelectorAll('*').forEach(el => {
      if (el.closest('template,svg,script,style,video')) return;
      if (![...el.childNodes].some(c => c.nodeType === 3 && c.textContent.trim())) return;
      const cs = getComputedStyle(el), fs = parseFloat(cs.fontSize);
      if (!(fs < min)) return;
      el.dataset.rfs = el.style.fontSize;
      el.dataset.rlh = el.style.lineHeight;
      el.style.setProperty('font-size', min.toFixed(1) + 'px', 'important');
      const lh = parseFloat(cs.lineHeight);
      if (lh && lh < min * 1.3) el.style.lineHeight = '1.35';
    });
  }

  function labelTables() {
    document.querySelectorAll('table.k-tb, table.k-table').forEach(tb => {
      const ths = [...tb.querySelectorAll('thead th')].map(th => th.textContent.trim());
      if (!ths.length) return;
      tb.querySelectorAll('tbody tr').forEach(tr => {
        [...tr.children].forEach((td, i) => {
          if (ths[i] && !td.dataset.label) td.dataset.label = ths[i];
        });
      });
    });
  }

  function fit() {
    const vv = window.visualViewport;
    const vw = (vv ? vv.width : window.innerWidth) || document.documentElement.clientWidth || W;
    const vh = (vv ? vv.height : window.innerHeight) || document.documentElement.clientHeight || H;
    const reflow = vw < 700 || (TOUCH && vh < 520) || (vh > vw && vw < 900);
    const B = document.body;
    B.classList.toggle('k-reflow', reflow);
    document.documentElement.classList.toggle('k-reflow-root', reflow);
    if (reflow) {
      const two = vw >= 600, dw = two ? RW.land : RW.port;
      const z = vw / dw;
      B.classList.toggle('k-land', two);
      B.classList.toggle('k-port', !two);
      stage.style.width = dw + 'px';
      stage.style.zoom = z;
      stage.style.minHeight = (vh / z) + 'px';
      floorFonts(z);
      return;
    }
    B.classList.remove('k-land', 'k-port');
    stage.style.width = '';
    stage.style.zoom = '';
    stage.style.minHeight = '';
    floorFonts(0);
    let k = Math.min(vw / W, vh / H);
    if (!isFinite(k) || k <= 0) k = 1;
    stage.style.transform = `translate(-50%,-50%) scale(${k})`;
  }
  window.addEventListener('resize', fit);
  window.addEventListener('orientationchange', () => setTimeout(fit, 150));
  if (window.visualViewport) window.visualViewport.addEventListener('resize', fit);

  /* ---------- chapter nav capsules ---------- */
  const CHAPTERS = ['開場', '認識失智', '大腦', '診斷治療', '照顧實戰', '台北資源', '照顧者'];
  slides.forEach(s => {
    const nav = document.createElement('div');
    nav.className = 'k-nav';
    CHAPTERS.forEach(c => {
      const b = document.createElement('button');
      b.textContent = c;
      if (s.dataset.chapter === c) b.classList.add('on');
      b.addEventListener('click', e => {
        e.stopPropagation();
        const t = slides.findIndex(x => x.dataset.chapter === c);
        if (t >= 0) show(t);
      });
      nav.appendChild(b);
    });
    if (!s.classList.contains('k-cover')) s.appendChild(nav);
  });

  /* ---------- video helpers ---------- */
  function stopAllVideos() {
    document.querySelectorAll('.k-scene-video').forEach(box => {
      const v = box.querySelector('video');
      if (!v) return;
      if (!v.paused) v.pause();
      try { v.currentTime = 0; } catch (e) {}
      delete box.dataset.stopTarget;
      box.dataset.stage = 'idle';
      const hookBtn = box.querySelector('[data-vact="hook"]');
      if (hookBtn) {
        hookBtn.classList.remove('is-paused');
        hookBtn.textContent = '▶ 情境提問';
      }
    });
  }

  function playHook(box) {
    if (!box) return;
    const v = box.querySelector('video');
    const hookBtn = box.querySelector('[data-vact="hook"]');
    const pauseAt = parseFloat(box.dataset.pauseAt || '14');
    if (!v) return;
    try { v.currentTime = 0; } catch (e) {}
    box.dataset.stopTarget = String(pauseAt);
    box.dataset.stage = 'hook';
    if (hookBtn) {
      hookBtn.classList.remove('is-paused');
      hookBtn.textContent = '⏸ 情境提問中…';
    }
    const pr = v.play();
    if (pr && typeof pr.catch === 'function') {
      pr.catch(() => {
        delete box.dataset.stopTarget;
        box.dataset.stage = 'idle';
        if (hookBtn) {
          hookBtn.classList.remove('is-paused');
          hookBtn.textContent = '▶ 情境提問';
        }
      });
    }
  }

  function playFull(box) {
    if (!box) return;
    const v = box.querySelector('video');
    const hookBtn = box.querySelector('[data-vact="hook"]');
    if (!v) return;
    delete box.dataset.stopTarget;
    box.dataset.stage = 'full';
    if (hookBtn) {
      hookBtn.classList.remove('is-paused');
      hookBtn.textContent = '⏸ 完整解答中…';
    }
    if (v.ended) {
      try { v.currentTime = 0; } catch (e) {}
    }
    const pr = v.play();
    if (pr && typeof pr.catch === 'function') pr.catch(() => {});
  }

  /* ---------- number count-up animation ---------- */
  const REDUCE_MOTION = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function animateNumbers(slide) {
    if (showAll || REDUCE_MOTION || !slide) return;
    slide.querySelectorAll('.k-num1, .k-big2').forEach(el => {
      if (!el.dataset.rawHtml) el.dataset.rawHtml = el.innerHTML;
      const m = el.textContent.match(/(\d+(?:\.\d+)?)/);
      if (!m) return;
      const target = parseFloat(m[1]);
      if (!isFinite(target) || target <= 0) return;
      const dec = (m[1].split('.')[1] || '').length;
      const raw = el.dataset.rawHtml;
      const startTs = performance.now();
      const dur = 650;
      const stepNum = now => {
        if (!slide.classList.contains('is-active')) { el.innerHTML = raw; return; }
        const p = Math.min(1, (now - startTs) / dur);
        const eased = 1 - Math.pow(1 - p, 3);
        const val = (target * eased).toFixed(dec);
        el.innerHTML = p >= 1 ? raw : raw.replace(m[1], val);
        if (p < 1) requestAnimationFrame(stepNum);
      };
      requestAnimationFrame(stepNum);
    });
  }

  /* ---------- navigation ---------- */
  function show(i, push) {
    stopAllVideos();
    idx = Math.max(0, Math.min(slides.length - 1, i));
    slides.forEach((s, n) => s.classList.toggle('is-active', n === idx));
    const cur = slides[idx];
    animateNumbers(cur);
    if (!showAll) {
      const vidBox = cur.querySelector('.k-scene-video');
      if (vidBox) playHook(vidBox);
    }
    if (document.body.classList.contains('k-reflow')) {
      window.scrollTo(0, 0);
      floorSlide(cur);
    }
    const pn = parseInt(cur.dataset.pn || (idx + 1), 10);
    counter.textContent = String(pn).padStart(2, '0') + ' / ' + TOTAL;
    bar.style.width = (pn / TOTAL * 100) + '%';
    chapterEl.textContent = cur.dataset.chapter || '';
    notesBody.textContent = cur.dataset.notes || '（本頁無講稿）';
    [...ovgrid.children].forEach((c, n) => c.classList.toggle('cur', n === idx));
    if (push !== false) {
      try {
        history.replaceState(null, '', location.pathname + location.search + '#p' + (idx + 1));
        localStorage.setItem(KEY + '-slide', String(idx));
        localStorage.setItem(KEY + '-time', String(Date.now()));
      } catch (e) { /* private mode */ }
    }
  }
  const next = () => show(idx + 1);
  const prev = () => show(idx - 1);

  /* ---------- overview & modals ---------- */
  const qrModal = document.getElementById('k-qrmodal');
  const qrTitle = document.getElementById('k-qr-title');
  const qrSub = document.getElementById('k-qr-sub');
  const qrUrl = document.getElementById('k-qr-url');
  const BASE_QUIZ_URL = 'https://a7662888.github.io/family-dementia-2026/quiz.html';

  slides.forEach((s, n) => {
    const b = document.createElement('button');
    b.className = 'k-ovcell';
    b.innerHTML = '<b>' + String(s.dataset.pn || n + 1).padStart(2, '0') + '</b>' +
      (s.dataset.title || s.querySelector('h1,h2')?.textContent || '');
    b.addEventListener('click', () => { overview.classList.remove('on'); show(n); });
    ovgrid.appendChild(b);
  });
  function toggle(el) {
    const on = el.classList.toggle('on');
    if (on) [overview, notesPanel, qrModal].forEach(p => { if (p && p !== el) p.classList.remove('on'); });
  }
  function openQrModal(qNum) {
    if (!qrModal) return;
    [overview, notesPanel].forEach(p => p && p.classList.remove('on'));
    if (qNum) {
      qrTitle.textContent = '情境 ' + ['①','②','③','④','⑤','⑥'][qNum - 1] + '｜掃描手機立即選答案';
      qrSub.textContent = '請掃描下方 QR Code，選出你的照顧應對方式';
      qrUrl.textContent = BASE_QUIZ_URL + '?q=' + qNum;
    } else {
      qrTitle.textContent = '請用手機掃描 QR Code 參與互動填答';
      qrSub.textContent = '六個照顧實戰情境題＋照顧者自我檢測';
      qrUrl.textContent = BASE_QUIZ_URL;
    }
    qrModal.classList.add('on');
  }

  /* ---------- chrome & close buttons ---------- */
  document.getElementById('k-btn-prev')?.addEventListener('click', e => { e.stopPropagation(); prev(); });
  document.getElementById('k-btn-next')?.addEventListener('click', e => { e.stopPropagation(); next(); });
  document.getElementById('k-btn-ov')?.addEventListener('click', e => { e.stopPropagation(); toggle(overview); });
  document.getElementById('k-btn-notes')?.addEventListener('click', e => { e.stopPropagation(); toggle(notesPanel); });
  document.getElementById('k-btn-qr')?.addEventListener('click', e => { e.stopPropagation(); openQrModal(); });
  document.getElementById('k-ov-close')?.addEventListener('click', e => { e.stopPropagation(); overview.classList.remove('on'); });
  document.getElementById('k-notes-close')?.addEventListener('click', e => { e.stopPropagation(); notesPanel.classList.remove('on'); });
  document.getElementById('k-qr-close')?.addEventListener('click', e => { e.stopPropagation(); qrModal?.classList.remove('on'); });
  qrModal?.addEventListener('click', e => { if (e.target === qrModal) qrModal.classList.remove('on'); });
  document.querySelectorAll('.k-opt-qr').forEach(b => b.addEventListener('click', e => {
    e.stopPropagation();
    openQrModal(parseInt(b.dataset.qrQ || '0', 10));
  }));
  document.addEventListener('click', e => {
    if (notesPanel.classList.contains('on') && !e.target.closest('#k-notes, #k-btn-notes')) {
      notesPanel.classList.remove('on');
    }
  });

  /* ---------- keys & touch ---------- */
  document.addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target && e.target.closest('video, input, textarea, select')) return;
    switch (e.key) {
      case 'ArrowRight': case 'PageDown': case ' ': e.preventDefault(); next(); break;
      case 'ArrowLeft': case 'PageUp': e.preventDefault(); prev(); break;
      case 'Home': e.preventDefault(); show(0); break;
      case 'End': e.preventDefault(); show(slides.length - 1); break;
      case 'o': case 'O': toggle(overview); break;
      case 'n': case 'N': toggle(notesPanel); break;
      case 'f': case 'F':
        if (document.fullscreenElement) document.exitFullscreen();
        else document.documentElement.requestFullscreen?.();
        break;
      case 'Escape': [overview, notesPanel, qrModal].forEach(p => p && p.classList.remove('on')); break;
    }
  });
  let tx = 0, ty = 0;
  window.addEventListener('touchstart', e => {
    tx = e.changedTouches[0].clientX;
    ty = e.changedTouches[0].clientY;
  }, { passive: true });
  window.addEventListener('touchend', e => {
    if (e.target && e.target.closest('button, video, .k-nav, #k-chrome, #k-overview, .k-panelx')) return;
    const dx = e.changedTouches[0].clientX - tx;
    const dy = e.changedTouches[0].clientY - ty;
    if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.4) (dx < 0 ? next() : prev());
  }, { passive: true });

  /* ==========================================================================
     Widgets
     ========================================================================== */

  /* --- 情境選擇題：點選項翻出回饋＋一鍵全部揭曉 --- */
  document.querySelectorAll('.k-opt, .k-flip').forEach(o => {
    o.addEventListener('click', () => o.classList.toggle('shown'));
    if (showAll) o.classList.add('shown');
  });
  document.querySelectorAll('.k-opt-all').forEach(btn => {
    const copy = btn.closest('.k-scene-copy');
    const opts = copy ? [...copy.querySelectorAll('.k-opt')] : [];
    const syncLabel = () => {
      const allShown = opts.length && opts.every(o => o.classList.contains('shown'));
      btn.textContent = allShown ? '重設選項' : '全部揭曉';
    };
    btn.addEventListener('click', () => {
      const allShown = opts.every(o => o.classList.contains('shown'));
      opts.forEach(o => o.classList.toggle('shown', !allShown));
      syncLabel();
    });
    opts.forEach(o => o.addEventListener('click', syncLabel));
    syncLabel();
  });

  /* --- 情境直式短片控制：進頁自動播提問／再按一下續播完整解答／重播 --- */
  document.querySelectorAll('.k-scene-video').forEach(box => {
    const v = box.querySelector('video');
    const hookBtn = box.querySelector('[data-vact="hook"]');
    const fullBtn = box.querySelector('[data-vact="full"]');
    const resetBtn = box.querySelector('[data-vact="reset"]');
    const pauseAt = parseFloat(box.dataset.pauseAt || '14');
    if (!v) return;
    box.dataset.stage = box.dataset.stage || 'idle';

    v.addEventListener('timeupdate', () => {
      const target = parseFloat(box.dataset.stopTarget || '');
      if (!isNaN(target) && v.currentTime >= target) {
        delete box.dataset.stopTarget;
        box.dataset.stage = 'paused_at_hook';
        v.pause();
        if (hookBtn) {
          hookBtn.classList.add('is-paused');
          hookBtn.textContent = '▶ 繼續完整解答';
        }
      }
    });

    v.addEventListener('play', () => {
      if (box.dataset.stage === 'paused_at_hook') {
        delete box.dataset.stopTarget;
        box.dataset.stage = 'full';
        if (hookBtn) {
          hookBtn.classList.remove('is-paused');
          hookBtn.textContent = '⏸ 完整解答中…';
        }
      }
    });

    v.addEventListener('pause', () => {
      if (v.ended) return;
      const st = box.dataset.stage;
      if (st === 'hook' && v.currentTime < pauseAt - 0.15) {
        if (hookBtn) {
          hookBtn.classList.remove('is-paused');
          hookBtn.textContent = '▶ 繼續情境提問';
        }
      } else if (st === 'full') {
        if (hookBtn) {
          hookBtn.classList.remove('is-paused');
          hookBtn.textContent = '▶ 繼續完整解答';
        }
      }
    });

    v.addEventListener('ended', () => {
      delete box.dataset.stopTarget;
      box.dataset.stage = 'idle';
      if (hookBtn) {
        hookBtn.classList.remove('is-paused');
        hookBtn.textContent = '▶ 重看情境提問';
      }
    });

    hookBtn?.addEventListener('click', () => {
      const st = box.dataset.stage;
      if (st === 'paused_at_hook') {
        playFull(box);
      } else if (st === 'hook' || st === 'full') {
        if (!v.paused) {
          v.pause();
        } else {
          if (hookBtn) {
            hookBtn.classList.remove('is-paused');
            hookBtn.textContent = st === 'hook' ? '⏸ 情境提問中…' : '⏸ 完整解答中…';
          }
          v.play().catch(() => {});
        }
      } else {
        playHook(box);
      }
    });

    fullBtn?.addEventListener('click', () => {
      playFull(box);
    });

    resetBtn?.addEventListener('click', () => {
      delete box.dataset.stopTarget;
      box.dataset.stage = 'idle';
      if (hookBtn) {
        hookBtn.classList.remove('is-paused');
        hookBtn.textContent = '▶ 情境提問';
      }
      v.pause();
      try { v.currentTime = 0; } catch (e) {}
    });
  });

  /* --- 新藥篩選漏斗：逐關回答，任一關「否」即停 --- */
  document.querySelectorAll('[data-funnel]').forEach(f => {
    const gates = [...f.querySelectorAll('.k-gate')];
    const verdict = f.querySelector('.k-verdict');
    const msg = {
      start: verdict.textContent,
      ok: '四關都通過：帶著這頁，和醫師討論是否評估新藥。',
      stop: '目前不適合新藥——現有藥物與照顧方法一樣有用。'
    };
    function render() {
      let stopped = false;
      gates.forEach((g, i) => {
        g.classList.toggle('locked', stopped || (i > 0 && !gates[i - 1].dataset.ans));
        if (g.dataset.ans === 'n') stopped = true;
      });
      verdict.classList.remove('ok', 'stop');
      if (stopped) { verdict.classList.add('stop'); verdict.textContent = msg.stop; }
      else if (gates.every(g => g.dataset.ans === 'y')) { verdict.classList.add('ok'); verdict.textContent = msg.ok; }
      else verdict.textContent = msg.start;
    }
    gates.forEach((g, i) => {
      g.querySelectorAll('.k-yn button').forEach(b => b.addEventListener('click', () => {
        g.dataset.ans = b.classList.contains('y') ? 'y' : 'n';
        g.classList.toggle('yes', g.dataset.ans === 'y');
        g.classList.toggle('no', g.dataset.ans === 'n');
        gates.slice(i + 1).forEach(x => { delete x.dataset.ans; x.classList.remove('yes', 'no'); });
        render();
      }));
    });
    if (showAll) gates.forEach(g => { g.dataset.ans = 'y'; g.classList.add('yes'); });
    render();
  });

  /* --- 四包錢：選等級與身分，自動算自付額（無條件捨去） --- */
  document.querySelectorAll('[data-money]').forEach(m => {
    const CARE = { 2: 10020, 3: 15460, 4: 18580, 5: 24100, 6: 28070, 7: 32090, 8: 36180 };
    const RESP = lv => (lv >= 7 ? 48510 : 32340);
    const RATE = { g: [0.16, 0.30, 0.30], m: [0.05, 0.10, 0.10], l: [0, 0, 0] };
    let lv = 4, who = 'g';
    const fmt = n => n.toLocaleString('en-US');
    function render() {
      m.querySelectorAll('[data-lv]').forEach(b => b.classList.toggle('on', +b.dataset.lv === lv));
      m.querySelectorAll('[data-who]').forEach(b => b.classList.toggle('on', b.dataset.who === who));
      const r = RATE[who];
      m.querySelector('[data-f=care]').textContent = fmt(CARE[lv]);
      m.querySelector('[data-f=carePay]').textContent = fmt(Math.floor(CARE[lv] * r[0]));
      m.querySelector('[data-f=resp]').textContent = fmt(RESP(lv));
      m.querySelector('[data-f=respPay]').textContent = fmt(Math.floor(RESP(lv) * r[0]));
      m.querySelector('[data-f=carRate]').textContent = Math.round(r[1] * 100) + '%';
      m.querySelector('[data-f=aidPay]').textContent = fmt(Math.floor(40000 * r[2]));
      m.querySelector('[data-f=lvName]').textContent = '第 ' + lv + ' 級';
      m.querySelector('[data-f=whoName]').textContent = { g: '一般戶', m: '中低收入戶', l: '低收入戶' }[who];
    }
    m.querySelectorAll('[data-lv]').forEach(b => b.addEventListener('click', () => { lv = +b.dataset.lv; render(); }));
    m.querySelectorAll('[data-who]').forEach(b => b.addEventListener('click', () => { who = b.dataset.who; render(); }));
    render();
  });

  /* --- 台北地圖：點區看資源 --- */
  document.querySelectorAll('[data-tpe]').forEach(w => {
    const D = JSON.parse(w.querySelector('script[type="application/json"]').textContent);
    const box = w.querySelector('.k-detail');
    function render(name) {
      w.querySelectorAll('.k-tile').forEach(t => t.classList.toggle('on', t.dataset.d === name));
      const d = D[name];
      box.innerHTML =
        '<h3>' + name + '</h3>' +
        '<div class="k-panel navy"><h4>失智共同照護中心（確診、個管）</h4>' +
        d.cc.map(x => '<p>' + x + '</p>').join('') + '</div>' +
        '<div class="k-panel sage"><h4>失智社區服務據點（輕中度活動、照顧者支持）</h4>' +
        (d.sites ? d.sites.map(x => '<p>' + x + '</p>').join('')
                 : '<p>本區 ' + d.n + ' 處' + (d.duty ? '，含權責型 ' + d.duty + ' 處（專收有行為症狀者）' : '') +
                   '；地址電話見臺北市失智症服務網</p>') + '</div>';
    }
    w.querySelectorAll('.k-tile').forEach(t => t.addEventListener('click', () => render(t.dataset.d)));
    render(w.dataset.tpe);
  });

  /* ---------- boot ---------- */
  labelTables();
  fit();
  let start = 0;
  const mm = /^#p(\d+)$/.exec(location.hash);
  if (mm) start = parseInt(mm[1], 10) - 1;
  else {
    try {
      const saved = localStorage.getItem(KEY + '-slide');
      const when = parseInt(localStorage.getItem(KEY + '-time') || '0', 10);
      if (saved !== null && Date.now() - when < 2 * 60 * 60 * 1000) start = parseInt(saved, 10) || 0;
    } catch (e) { /* ignore */ }
  }
  show(start, false);

  window.addEventListener('hashchange', () => {
    const h = /^#p(\d+)$/.exec(location.hash);
    if (h) show(parseInt(h[1], 10) - 1, false);
  });

  /* expose for QA screenshots */
  window.deckGo = n => show(n - 1, false);
  window.deckCount = slides.length;
})();
