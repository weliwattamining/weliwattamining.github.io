  // ───── Mobile nav drawer ─────
  (function initNavDrawer() {
    const burger = document.getElementById('navBurger');
    const drawer = document.getElementById('navDrawer');
    const scrim  = document.getElementById('navScrim');
    if (!burger || !drawer) return;
    function setOpen(open) {
      burger.setAttribute('aria-expanded', String(open));
      drawer.classList.toggle('open', open);
      drawer.setAttribute('aria-hidden', String(!open));
      if (scrim) scrim.classList.toggle('open', open);
      document.body.style.overflow = open ? 'hidden' : '';
    }
    burger.addEventListener('click', () => {
      setOpen(burger.getAttribute('aria-expanded') !== 'true');
    });
    if (scrim) scrim.addEventListener('click', () => setOpen(false));
    drawer.querySelectorAll('a').forEach(a => a.addEventListener('click', () => setOpen(false)));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') setOpen(false);
    });
  })();

  // ───── Active nav section highlight ─────
  (function initActiveNav() {
    const links = Array.from(document.querySelectorAll('.nav-links a[href^="#"]'));
    if (!links.length) return;
    const map = new Map();
    links.forEach(a => {
      const id = a.getAttribute('href').slice(1);
      const sec = document.getElementById(id);
      if (sec && sec.style.display !== 'none') map.set(sec, a);
    });
    if (!map.size) return;

    // Track the section closest to the top of the viewport (below the nav).
    const navH = 80;
    function update() {
      let best = null, bestDist = Infinity;
      map.forEach((link, sec) => {
        const r = sec.getBoundingClientRect();
        // Consider sections whose top is at or above the nav line
        const dist = Math.abs(r.top - navH);
        if (r.top - navH <= 1 && dist < bestDist) {
          best = link;
          bestDist = dist;
        }
      });
      links.forEach(a => a.classList.toggle('active', a === best));
    }
    let _navTick = false;
    document.addEventListener('scroll', () => {
      if (_navTick) return;
      _navTick = true;
      requestAnimationFrame(() => { update(); _navTick = false; });
    }, { passive: true });
    window.addEventListener('resize', update);
    update();
  })();

  // ───── Mine documentary player ─────
  (function initMineVideo() {
    const player = document.getElementById('mineVideo');
    if (!player) return;
    const video = document.getElementById('mineVideoEl');
    const btn = document.getElementById('minePlayBtn');
    const caption = document.getElementById('mineCaption');
    const runtime = document.getElementById('mineRuntime');
    const posterSlot = document.getElementById('mine-poster');
    const chapters = document.querySelectorAll('#mineChapters .chap');

    function loadChapter(chap) {
      chapters.forEach(c => c.classList.remove('active'));
      chap.classList.add('active');
      const src = chap.dataset.src;
      const poster = chap.dataset.poster;
      caption.textContent = chap.dataset.caption || '';
      const label = player.querySelector('.caption .label');
      if (label) label.textContent = chap.dataset.label || '';
      runtime.textContent = chap.dataset.dur || '';
      if (poster && posterSlot) {
        posterSlot.setAttribute('src', poster);
        video.poster = poster;
      }
      if (src) {
        video.src = src;
        video.load();
        video.addEventListener('loadedmetadata', function onMeta() {
          video.removeEventListener('loadedmetadata', onMeta);
          if (video.videoHeight > video.videoWidth) {
            player.classList.add('vertical');
          } else {
            player.classList.remove('vertical');
          }
        });
      } else {
        video.removeAttribute('src');
        video.load();
        player.classList.remove('vertical');
      }
      player.classList.remove('playing');
      video.pause();
      video.currentTime = 0;
    }

    chapters.forEach(chap => {
      function activateChap() {
        loadChapter(chap);
        if (chap.dataset.src) {
          video.play().then(() => player.classList.add('playing')).catch(() => {});
        }
      }
      // Inject a native <button> overlay — iOS Safari reliably fires click on
      // native buttons even inside scroll-snap containers; div click events can drop.
      const tapBtn = document.createElement('button');
      tapBtn.setAttribute('aria-hidden', 'true');
      tapBtn.setAttribute('tabindex', '-1');
      tapBtn.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;background:transparent;border:0;padding:0;cursor:pointer;z-index:4;-webkit-appearance:none;';
      chap.appendChild(tapBtn);
      tapBtn.addEventListener('click', activateChap);
    });

    // Pre-load the active chapter on init so play button works immediately
    const activeChap = document.querySelector('#mineChapters .chap.active');
    if (activeChap) loadChapter(activeChap);

    // Drag-drop a video onto the player for instant local preview
    ['dragover', 'dragenter'].forEach(ev =>
      player.addEventListener(ev, (e) => {
        e.preventDefault();
        player.style.outline = '2px dashed var(--gold)';
        player.style.outlineOffset = '-2px';
      })
    );
    ['dragleave', 'drop'].forEach(ev =>
      player.addEventListener(ev, () => {
        player.style.outline = '';
      })
    );
    player.addEventListener('drop', (e) => {
      e.preventDefault();
      const file = e.dataTransfer.files && e.dataTransfer.files[0];
      if (!file || !file.type.startsWith('video/')) return;
      const url = URL.createObjectURL(file);
      video.src = url;
      video.muted = false;
      video.load();
      video.play().then(() => player.classList.add('playing')).catch(() => {});
    });

    btn.addEventListener('click', () => {
      if (!video.src) {
        const active = document.querySelector('#mineChapters .chap.active');
        if (active && active.dataset.src) loadChapter(active);
        else return;
      }
      if (video.paused) {
        video.play().then(() => player.classList.add('playing')).catch(() => {});
      } else {
        video.pause();
        player.classList.remove('playing');
      }
    });

    // ── Timer: count up while playing ──
    const fmtTime = s => {
      const m = Math.floor(s / 60), sec = Math.floor(s % 60);
      return String(m).padStart(2,'0') + ':' + String(sec).padStart(2,'0');
    };
    video.addEventListener('timeupdate', () => {
      if (!video.paused) runtime.textContent = fmtTime(video.currentTime);
    });
    video.addEventListener('pause', () => {
      const active = document.querySelector('#mineChapters .chap.active');
      if (active) runtime.textContent = active.dataset.dur || '';
    });
    video.addEventListener('ended', () => {
      const active = document.querySelector('#mineChapters .chap.active');
      if (active) runtime.textContent = active.dataset.dur || '';
    });

    // ── Volume toggle ──
    const volBtn  = document.getElementById('mineVolume');
    const volOff  = document.getElementById('mineVolOff');
    const volOn   = document.getElementById('mineVolOn');
    if (volBtn) {
      volBtn.addEventListener('click', () => {
        video.muted = !video.muted;
        volOff.style.display = video.muted ? '' : 'none';
        volOn.style.display  = video.muted ? 'none' : '';
        volBtn.setAttribute('aria-label', video.muted ? 'Unmute' : 'Mute');
      });
    }

    // ── Runtime pause/play button ──
    const runtimePauseBtn = document.getElementById('mineRuntimePause');
    if (runtimePauseBtn) {
      runtimePauseBtn.addEventListener('click', () => {
        if (video.paused) { video.play().then(() => player.classList.add('playing')).catch(() => {}); }
        else { video.pause(); player.classList.remove('playing'); }
      });
    }

    // ── Fullscreen button ──
    const fsBtn = document.getElementById('mineFullscreen');
    if (fsBtn) {
      fsBtn.addEventListener('click', () => {
        if (!document.fullscreenElement) {
          (player.requestFullscreen || player.webkitRequestFullscreen || player.mozRequestFullScreen).call(player);
        } else {
          (document.exitFullscreen || document.webkitExitFullscreen || document.mozCancelFullScreen).call(document);
        }
      });
    }

    // ── Tap or autoplay: briefly show runtime controls on mobile ──
    function showMineControls() {
      player.classList.add('show-controls');
      clearTimeout(player._ctrlTimer);
      player._ctrlTimer = setTimeout(() => player.classList.remove('show-controls'), 3000);
    }
    player.addEventListener('touchstart', showMineControls, { passive: true });

    // ── Auto-play chapter 4 on scroll into view (once, muted) ──
    const mineSection = document.getElementById('mine');
    if (mineSection && chapters[3]) {
      let triggered = false;
      const mineObserver = new IntersectionObserver((entries) => {
        entries.forEach(e => {
          if (e.isIntersecting && !triggered) {
            triggered = true;
            mineObserver.disconnect();
            loadChapter(chapters[3]);
            video.muted = true;
            volOff.style.display = '';
            volOn.style.display  = 'none';
            video.play().then(() => {
              player.classList.add('playing');
              showMineControls(); // reveal controls on first autoplay
            }).catch(() => {});
          }
        });
      }, { threshold: 0.4 });
      mineObserver.observe(mineSection);
    }

  })();

  // ───── Ethical sourcing film player ─────
  (function initEthicalVideo() {
    const player  = document.getElementById('ethicalVid');
    if (!player) return;
    const video   = document.getElementById('ethicalVidEl');
    const playBtn  = document.getElementById('ethicalPlayBtn');
    const pauseBtn = document.getElementById('ethicalRuntimePause');
    const muteBtn  = document.getElementById('ethicalMuteBtn');
    const volOff   = document.getElementById('ethicalVolOff');
    const volOn    = document.getElementById('ethicalVolOn');
    const timerEl  = document.getElementById('ethicalTimer');
    const fsBtn    = document.getElementById('ethicalFullscreen');

    const fmtTime = s => {
      const m = Math.floor(s / 60), sec = Math.floor(s % 60);
      return String(m).padStart(2,'0') + ':' + String(sec).padStart(2,'0');
    };

    function showControlsBriefly() {
      player.classList.add('show-controls');
      clearTimeout(player._ctrlTimer);
      player._ctrlTimer = setTimeout(() => player.classList.remove('show-controls'), 3000);
    }
    function startPlay() {
      video.muted = true;
      video.play().then(() => {
        player.classList.add('playing');
        showControlsBriefly(); // reveal controls on first autoplay so user sees them
      }).catch(() => {});
    }
    function togglePlay() {
      if (video.paused) { video.play().then(() => player.classList.add('playing')).catch(() => {}); }
      else { video.pause(); player.classList.remove('playing'); }
    }

    // Centered play button — start/stop
    if (playBtn) playBtn.addEventListener('click', togglePlay);

    // Runtime pause/play button
    if (pauseBtn) pauseBtn.addEventListener('click', togglePlay);

    // Mute/unmute
    if (muteBtn) muteBtn.addEventListener('click', () => {
      video.muted = !video.muted;
      player.classList.toggle('unmuted', !video.muted);
      if (volOff) volOff.style.display = video.muted ? '' : 'none';
      if (volOn)  volOn.style.display  = video.muted ? 'none' : '';
    });

    // Timer
    video.addEventListener('timeupdate', () => {
      if (timerEl && !video.paused) timerEl.textContent = fmtTime(video.currentTime);
    });

    // Fullscreen
    if (fsBtn) {
      fsBtn.addEventListener('click', () => {
        if (!document.fullscreenElement) {
          (player.requestFullscreen || player.webkitRequestFullscreen || player.mozRequestFullScreen).call(player);
        } else {
          (document.exitFullscreen || document.webkitExitFullscreen || document.mozCancelFullScreen).call(document);
        }
      });
    }

    video.addEventListener('ended', () => player.classList.remove('playing'));

    // Tap: briefly show runtime controls (mobile)
    player.addEventListener('touchstart', showControlsBriefly, { passive: true });

    // Autoplay on scroll into view (muted, once)
    let ethTriggered = false;
    const ethObs = new IntersectionObserver((entries) => {
      entries.forEach(e => {
        if (e.isIntersecting && !ethTriggered) {
          ethTriggered = true;
          ethObs.disconnect();
          startPlay();
        }
      });
    }, { threshold: 0.4 });
    ethObs.observe(player);

    // Drag-drop a video onto the player for instant local preview
    ['dragover', 'dragenter'].forEach(ev =>
      player.addEventListener(ev, (e) => {
        e.preventDefault();
        player.style.outline = '2px dashed var(--gold)';
        player.style.outlineOffset = '-2px';
      })
    );
    ['dragleave', 'drop'].forEach(ev =>
      player.addEventListener(ev, () => { player.style.outline = ''; })
    );
    player.addEventListener('drop', (e) => {
      e.preventDefault();
      const file = e.dataTransfer.files && e.dataTransfer.files[0];
      if (!file || !file.type.startsWith('video/')) return;
      const url = URL.createObjectURL(file);
      video.src = url;
      video.muted = false;
      video.load();
      video.play().then(() => player.classList.add('playing')).catch(() => {});
    });

  })();

  // ───── Faceted sapphire hero — sheen lighting model ─────
  // Each facet has a fixed pseudo-normal angle; a slowly rotating virtual
  // light plus a wide drifting band light the surface per-frame. Brightness
  // moves through a per-gem luminance ramp — no per-polygon CSS animation.
  const FACET = { tris: [], host: null };

  // Luminance ramps, dark → bright, one hue family per ramp.
  // Padparadscha gets two ramps (orange + pink) assigned per-facet.
  const GEM_RAMPS = {
    blue:   [['#02070f','#04122a','#081e3a','#11365f','#1a4373','#2e6aa3','#5394cf','#7db4e1']],
    ruby:   [['#190304','#220408','#400810','#640810','#820c18','#b00c1c','#d81828','#f03040']],
    // Padparadscha spans the market's contested range: orangey-pink ↔ pinkish-
    // orange ↔ salmon. Three ramps so different facets sit at different points
    // of that range. Darks stay rosy-warm (never brown), peaks pastel.
    padpa:  [
      ['#210b08','#3f1512','#7a2f24','#bc5240','#f07658','#ff9a74','#ffb692','#ffd0b6'],
      ['#200a0a','#401616','#783028','#b85044','#ec7460','#ff9480','#ffb09a','#ffccb8'],
      ['#1f0b0c','#3e1715','#76322c','#b6524a','#ec7872','#ff9890','#ffb2aa','#ffcdc6'],
    ],
    // Yellow sapphire: golden amber, never olive. Darks stay warm (R > G) so
    // they read golden-brown not muddy; mids are saturated goldenrod; the peak
    // is a rich warm gold rather than a pale highlight.
    yellow: [['#160e00','#2c1c00','#523600','#7d5500','#a87400','#d49a08','#f0bc1c','#ffd84a']],
  };
  const GEM_DECOR = {
    blue:   { anchorSoft:'#14416f', anchorBright:'#4a8fc8', haloA:'rgba(83,148,207,0.18)',   haloB:'rgba(30,60,110,0.22)'   },
    ruby:   { anchorSoft:'#8a0e1a', anchorBright:'#ee2030', haloA:'rgba(220,20,35,0.20)',    haloB:'rgba(110,10,70,0.22)'   },
    padpa:  { anchorSoft:'#c06040', anchorBright:'#ffb6a6', haloA:'rgba(255,140,60,0.20)',   haloB:'rgba(255,130,120,0.20)' },
    yellow: { anchorSoft:'#8c5e00', anchorBright:'#ffd24a', haloA:'rgba(240,180,20,0.22)',   haloB:'rgba(150,95,0,0.24)'    },
  };
  const GEM_RAMPS_RGB = {};
  Object.keys(GEM_RAMPS).forEach(k => {
    GEM_RAMPS_RGB[k] = GEM_RAMPS[k].map(ramp =>
      ramp.map(h => [parseInt(h.slice(1,3),16), parseInt(h.slice(3,5),16), parseInt(h.slice(5,7),16)])
    );
  });

  function buildHeroFacets() {
    const host = document.querySelector('.hero-facets');
    if (!host) return;
    if (typeof window.__resetGemWave === 'function') window.__resetGemWave();
    const rect = host.getBoundingClientRect();
    const w = Math.max(800, Math.round(rect.width));
    const h = Math.max(600, Math.round(rect.height));

    const cols = Math.max(10, Math.round(w / 115));
    const rows = Math.max(8, Math.round(h / 115));
    const stepX = w / cols, stepY = h / rows;

    let seed = 24601;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

    const verts = [];
    for (let y = 0; y <= rows; y++) {
      verts[y] = [];
      for (let x = 0; x <= cols; x++) {
        const isEdge = x === 0 || y === 0 || x === cols || y === rows;
        const jx = isEdge ? 0 : (rnd() - 0.5) * stepX * 0.7;
        const jy = isEdge ? 0 : (rnd() - 0.5) * stepY * 0.7;
        verts[y][x] = { x: x * stepX + jx, y: y * stepY + jy };
      }
    }

    const tris = [];
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const a = verts[y][x], b = verts[y][x+1], c = verts[y+1][x], d = verts[y+1][x+1];
        if ((x * 7 + y * 13 + Math.floor(rnd() * 2)) % 2 === 0) {
          tris.push([a, b, d]); tris.push([a, d, c]);
        } else {
          tris.push([a, b, c]); tris.push([b, d, c]);
        }
      }
    }

    const theme = window.__gemTheme || 'blue';
    const decor = GEM_DECOR[theme] || GEM_DECOR.blue;
    const ramps = GEM_RAMPS_RGB[theme] || GEM_RAMPS_RGB.blue;
    host.style.setProperty('--halo-a', decor.haloA);
    host.style.setProperty('--halo-b', decor.haloB);
    host.style.setProperty('--anchor-soft', decor.anchorSoft);
    host.style.setProperty('--anchor-bright', decor.anchorBright);

    const DUR = 8;
    const angle = -0.42; // diagonal sweep direction
    const ux = Math.cos(angle), uy = Math.sin(angle);
    const corners = [[0,0],[w,0],[0,h],[w,h]];
    let minP = Infinity, maxP = -Infinity;
    corners.forEach(([x,y]) => { const p = x*ux + y*uy; if (p<minP) minP=p; if (p>maxP) maxP=p; });
    const span = (maxP - minP) || 1;

    // Anchor points — two fixed visual targets the eye can rest on while the
    // rest of the field sweeps. We pick the two triangles whose centroid is
    // closest to a left-anchor (≈ 18% across, 38% down) and a right-anchor
    // (≈ 82% across, 64% down), and freeze them at brighter shades.
    const anchors = [
      { x: w * 0.18, y: h * 0.38, type: 'soft' },
      { x: w * 0.82, y: h * 0.64, type: 'bright' },
    ];
    const anchorIdx = anchors.map(a => {
      let best = -1, bestD = Infinity;
      tris.forEach((tri, i) => {
        const cx = (tri[0].x + tri[1].x + tri[2].x) / 3;
        const cy = (tri[0].y + tri[1].y + tri[2].y) / 3;
        const d = (cx - a.x) ** 2 + (cy - a.y) ** 2;
        if (d < bestD) { bestD = d; best = i; }
      });
      return best;
    });
    const anchorMap = new Map();
    anchorIdx.forEach((i, k) => anchorMap.set(i, anchors[k].type));

    const meta = [];
    const parts = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice">`];
    tris.forEach((tri, i) => {
      const cx = (tri[0].x + tri[1].x + tri[2].x) / 3;
      const cy = (tri[0].y + tri[1].y + tri[2].y) / 3;
      const proj = (cx * ux + cy * uy - minP) / span;
      const pts = tri.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
      const anchorType = anchorMap.get(i);
      if (anchorType) {
        parts.push(`<polygon class="anchor anchor-${anchorType}" points="${pts}"/>`);
      } else {
        // fixed pseudo-normal: faces roughly outward from centre, per-facet variation
        const normal = Math.atan2(cy - h / 2, cx - w / 2) + (rnd() - 0.5) * 1.8;
        meta.push({
          normal,
          baseL: 0.08 + rnd() * 0.10,
          proj,
          ramp: ramps[Math.floor(rnd() * ramps.length)],
        });
        parts.push(`<polygon data-f="${meta.length - 1}" points="${pts}"/>`);
      }
    });
    parts.push('</svg>');
    host.innerHTML = parts.join('');
    host.querySelectorAll('polygon[data-f]').forEach(p => { meta[Number(p.dataset.f)].el = p; });
    FACET.tris = meta;
    FACET.host = host;
    if (typeof window.__onHeroFacets === 'function') window.__onHeroFacets();
  }

  // Build the faceted SVG AFTER first paint so the heavy innerHTML + polygon
  // walk never blocks the hero copy/background from rendering. Critical for
  // low-data, low-CPU mobile where this work was stalling the visible hero.
  if ('requestIdleCallback' in window) requestIdleCallback(buildHeroFacets, { timeout: 600 });
  else requestAnimationFrame(() => requestAnimationFrame(buildHeroFacets));

  // Per-gem dark background tints — only --midnight (pure backgrounds, never text)
  const GEM_MIDNIGHT    = { blue:'#02070D', ruby:'#1c0205', padpa:'#1c0508', yellow:'#181200' };
  const GEM_SAPPHIRE_BG = { blue:'#071A2D', ruby:'#1c0610', padpa:'#1c0810', yellow:'#1a1400' };

  // ── Sheen engine + colour wave ───────────────────────────────────────────
  // One rAF loop lights all facets: a slowly rotating virtual light (each
  // facet brightens by how much its pseudo-normal faces it) plus a wide soft
  // band drifting top-right → bottom-left. Swatch clicks sweep a colour wave
  // that swaps each facet's luminance ramp as the front passes.
  (function () {
    const AMP         = 0.72;  // sheen strength
    const LIGHT_SPEED = 0.05;  // rad/s — slow ambient drift of facet lighting
    const BAND_SPEED  = 0.14;  // band drift, fraction of diagonal per second (~10s cycle)
    const BAND_WIDTH  = 0.20;  // gaussian width of the band
    const WAVE_DUR    = 8000;  // ms — colour wave sweep duration

    const reduceMotion = window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function shadeRgb(ramp, l) {
      const x = Math.max(0, Math.min(0.999, l)) * (ramp.length - 1);
      const i = Math.floor(x), f = x - i;
      const a = ramp[i], b = ramp[i + 1];
      return [a[0] + (b[0]-a[0])*f, a[1] + (b[1]-a[1])*f, a[2] + (b[2]-a[2])*f];
    }
    function shade(ramp, l) {
      const c = shadeRgb(ramp, l);
      return 'rgb(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ')';
    }
    function shadeMix(rampA, rampB, l, m) {
      const a = shadeRgb(rampA, l), b = shadeRgb(rampB, l);
      return 'rgb(' + Math.round(a[0] + (b[0]-a[0])*m) + ',' +
                      Math.round(a[1] + (b[1]-a[1])*m) + ',' +
                      Math.round(a[2] + (b[2]-a[2])*m) + ')';
    }

    function paintStatic() {
      for (const f of FACET.tris) {
        const facing = Math.cos(f.normal - 0.8) * 0.5 + 0.5;
        f.el.setAttribute('fill', shade(f.ramp, f.baseL + AMP * 0.55 * facing * facing));
      }
    }

    // Pause the loop while the hero is scrolled out of view.
    let heroVisible = true;
    const heroHost = document.querySelector('.hero-facets');
    if (heroHost && 'IntersectionObserver' in window) {
      new IntersectionObserver(es => {
        es.forEach(e => { heroVisible = e.isIntersecting; });
      }, { threshold: 0 }).observe(heroHost);
    }

    // While a colour wave runs, each facet cross-fades old→new ramp behind a
    // soft front sweeping top-right → bottom-left — same style as the sheen.
    let waveT0 = 0; // performance.now() when the current colour wave started
    const WAVE_BLEND = 0.14; // fraction of the sweep over which a facet fades

    function frame(now) {
      requestAnimationFrame(frame);
      if (!heroVisible || !FACET.tris.length) return;
      const t = now / 1000;
      const lightAngle = t * LIGHT_SPEED;
      const sweep = 1.2 - ((t * BAND_SPEED) % 1.4); // top-right → bottom-left
      const waveProg = waveT0 ? (now - waveT0) / WAVE_DUR : -1;
      for (const f of FACET.tris) {
        const facing = Math.cos(f.normal - lightAngle) * 0.5 + 0.5;
        const band = Math.exp(-Math.pow((f.proj - sweep) / BAND_WIDTH, 2));
        const l = f.baseL + AMP * (0.22 * facing * facing + 0.78 * band);
        if (waveProg >= 0 && f.rampNext) {
          const x = (waveProg - (1 - f.proj)) / WAVE_BLEND;
          const m = x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
          f.el.setAttribute('fill', shadeMix(f.ramp, f.rampNext, l, m));
        } else {
          f.el.setAttribute('fill', shade(f.ramp, l));
        }
      }
      if (waveT0 && waveProg >= 1 + WAVE_BLEND) {
        for (const f of FACET.tris) {
          if (f.rampNext) { f.ramp = f.rampNext; f.rampNext = null; }
        }
        waveT0 = 0;
      }
    }

    if (reduceMotion) {
      // No rAF loop under reduced motion — paint once, and again once the
      // deferred facet build finishes (FACET may be empty at this point).
      window.__onHeroFacets = paintStatic;
      if (FACET.tris.length) paintStatic();
    } else {
      requestAnimationFrame(frame);
    }

    // ── Colour wave on swatch click ──
    let waveActive = false;
    let nextGem    = null;

    // Called by buildHeroFacets on resize so waveActive never gets stuck.
    window.__resetGemWave = function() { waveActive = false; nextGem = null; };

    function runWave(gem) {
      window.__gemTheme = gem;
      waveActive = true;
      nextGem    = null;

      const ramps = GEM_RAMPS_RGB[gem] || GEM_RAMPS_RGB.blue;
      const decor = GEM_DECOR[gem]     || GEM_DECOR.blue;
      const host  = FACET.host;
      if (!host || !FACET.tris.length) { waveActive = false; return; }

      let seed = 77777;
      const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

      FACET.tris.forEach(f => {
        f.rampNext = ramps[Math.floor(rnd() * ramps.length)];
      });
      if (reduceMotion) {
        // No animation: swap ramps immediately and repaint once.
        FACET.tris.forEach(f => { f.ramp = f.rampNext; f.rampNext = null; });
        paintStatic();
      } else {
        waveT0 = performance.now();
      }
      const maxFireAt = Math.round(WAVE_DUR * (1 + WAVE_BLEND));

      // Anchors and halo change at the midpoint of the sweep.
      setTimeout(() => {
        host.style.setProperty('--anchor-soft',   decor.anchorSoft);
        host.style.setProperty('--anchor-bright', decor.anchorBright);
        host.style.setProperty('--halo-a',        decor.haloA);
        host.style.setProperty('--halo-b',        decor.haloB);
      }, Math.round(maxFireAt * 0.5));

      // After the wave fully finishes, start the next queued wave if the
      // user clicked again mid-sweep.
      setTimeout(() => {
        waveActive = false;
        if (nextGem) runWave(nextGem);
      }, maxFireAt + 300);
    }

    // Section backgrounds change immediately on click — the user may scroll
    // away without waiting for the hero wave. CSS transitions ease the shift.
    function applySectionBg(gem) {
      document.documentElement.style.setProperty('--midnight',    GEM_MIDNIGHT[gem]    || GEM_MIDNIGHT.blue);
      document.documentElement.style.setProperty('--sapphire-bg', GEM_SAPPHIRE_BG[gem] || GEM_SAPPHIRE_BG.blue);
    }

    document.querySelectorAll('.hero-swatch').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.hero-swatch').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        applySectionBg(btn.dataset.gem);
        if (waveActive) {
          // Let current wave finish — remember only the latest click.
          nextGem = btn.dataset.gem;
        } else {
          runWave(btn.dataset.gem);
        }
      });
    });

    // ── Mobile auto-cycle ──
    // The picker is hidden ≤600px, so the hero slowly drifts through the gem
    // colours on its own — showcasing the colour-change with zero UI. Hero
    // facets only (sections keep their default palette, no applySectionBg);
    // pauses while off-screen; disabled under reduced motion.
    const isMobile = () => window.matchMedia('(max-width: 600px)').matches;
    if (!reduceMotion && isMobile() && document.querySelector('.hero-swatch')) {
      const order = ['ruby', 'blue'];
      let ci = 0;
      const DWELL = 2200; // breath after a wave settles before the next begins
      (function cycle() {
        if (!isMobile()) return; // rotated to a wider viewport — hand back to picker
        if (heroVisible && !waveActive && FACET.tris.length) {
          runWave(order[ci]);
          ci = (ci + 1) % order.length;
          setTimeout(cycle, WAVE_DUR * (1 + WAVE_BLEND) + 300 + DWELL);
        } else {
          setTimeout(cycle, 1000); // off-screen, busy, or facets not built yet
        }
      })();
    }
  }());

  let __facetTimer;
  let __facetLastW = window.innerWidth;
  window.addEventListener('resize', () => {
    const w = window.innerWidth;
    if (w === __facetLastW) return; // height-only change (mobile address bar) — skip rebuild
    __facetLastW = w;
    clearTimeout(__facetTimer);
    __facetTimer = setTimeout(buildHeroFacets, 250);
  });

  // Nav scrolled state
  const nav = document.getElementById('nav');
  const onScroll = () => {
    if (window.scrollY > 40) nav.classList.add('scrolled');
    else nav.classList.remove('scrolled');
  };
  document.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // Reveal on scroll
  const io = new IntersectionObserver((entries) => {
    entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { threshold: 0.12 });
  // Hero copy reveals via CSS (see .hero .hero-content > .reveal) — skip it
  // here so it never depends on this script executing.
  document.querySelectorAll('.reveal').forEach(el => { if (!el.closest('.hero')) io.observe(el); });

  // ───── Inquire buttons → WhatsApp ─────
  document.querySelectorAll('[data-open-inquiry]').forEach(el => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      const msg = encodeURIComponent('Hi, I\'m interested in stones from Weliwatta Mining Co. Could you tell me more about current availability?');
      window.open('https://wa.me/19176008055?text=' + msg, '_blank', 'noopener');
    });
  });

  // ───── Instagram feed ─────
  (async function loadIgFeed() {
    const grid = document.getElementById('ig-grid');
    if (!grid) return;
    const IG = 'https://instagram.com/weliwatta_mining';
    const SVG = `<svg class="ig-glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/></svg>`;
    try {
      const res  = await fetch('./assets/instagram-feed.json');
      if (!res.ok) throw new Error('no feed');
      const data = await res.json();
      const posts = (data.posts || []).filter(p => p.image);
      if (!posts.length) throw new Error('empty');
      grid.innerHTML = posts.map(p => `
        <a class="ig-tile" href="${p.permalink || IG}" target="_blank" rel="noopener" aria-label="Open Instagram post">
          <img src="${p.image}" alt="${(p.caption || '').replace(/"/g,'&quot;')}" loading="lazy">
          ${p.age ? `<span class="ig-date"><span class="pip"></span>${p.age}</span>` : ''}
          ${SVG}
          ${p.caption ? `<span class="ig-cap">${p.caption}</span>` : ''}
        </a>`).join('');
    } catch {
      // Feed not yet populated — show placeholder tiles linking to profile
      grid.innerHTML = Array.from({length:5}, (_,i) => `
        <a class="ig-tile" href="${IG}" target="_blank" rel="noopener" aria-label="View on Instagram">
          ${SVG}
          <span class="ig-cap">Follow @weliwatta_mining for field updates.</span>
        </a>`).join('');
    }
  })();
