interface Flake {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  kind: 'bokeh' | 'dot' | 'crystal';
  rot: number;
  spin: number;
  alpha: number;
  phase: number;
  stuckLeft: number;
}

interface Burst {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  maxLife: number;
  gold: boolean;
}

interface Ledge {
  left: number;
  right: number;
  top: number;
}

export function initSnowEngine(container: HTMLElement, canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const root = document.documentElement;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isFestive = () =>
    root.getAttribute('data-skin') === 'velvet' && !root.hasAttribute('data-accent');
  const isLight = () => root.getAttribute('data-theme') === 'light';

  let vw = window.innerWidth || 1440;
  let vh = window.innerHeight || 860;
  let dpr = Math.min(window.devicePixelRatio || 1, 1.5);

  function resize() {
    vw = window.innerWidth || 1440;
    vh = window.innerHeight || 860;
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(vw * dpr);
    canvas.height = Math.round(vh * dpr);
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    ledgesDirty = true;
  }

  function buildCrystalSprite(stroke: string, lineW: number): HTMLCanvasElement {
    const s = 32;
    const c = document.createElement('canvas');
    c.width = s;
    c.height = s;
    const g = c.getContext('2d')!;
    g.translate(s / 2, s / 2);
    g.strokeStyle = stroke;
    g.lineWidth = lineW * 2;
    g.lineCap = 'round';
    const r = 13;
    for (let k = 0; k < 3; k++) {
      g.beginPath();
      g.moveTo(-r, 0);
      g.lineTo(r, 0);
      g.stroke();
      g.rotate(Math.PI / 3);
    }
    return c;
  }

  const crystalDark = buildCrystalSprite('rgba(247, 250, 255, 0.94)', 1.2);
  const crystalLight = buildCrystalSprite('rgba(98, 134, 174, 0.78)', 1.35);

  const ledgeEls = Array.from(
    document.querySelectorAll<HTMLElement>('.btn-primary, .nav-get, .gesture-chip, .clock-card, .vault-unified, .yours-strip')
  );
  let ledges: Ledge[] = [];
  let ledgesDirty = true;
  let lastLedgeScan = 0;

  resize();
  window.addEventListener('resize', resize);
  window.addEventListener('scroll', () => {
    ledgesDirty = true;
  }, { passive: true });

  const count = vw < 640 ? 46 : 84;
  const flakes: Flake[] = Array.from({ length: count }, (_, i) => {
    const roll = i % 10;
    const kind: Flake['kind'] = roll < 2 ? 'bokeh' : roll < 5 ? 'crystal' : 'dot';
    return {
      x: Math.random() * vw,
      y: Math.random() * vh,
      vx: (Math.random() - 0.5) * 14,
      vy: kind === 'bokeh' ? 22 + Math.random() * 18 : 34 + Math.random() * 38,
      r: kind === 'bokeh' ? 4.5 + Math.random() * 4 : kind === 'crystal' ? 4 + Math.random() * 3.5 : 1.5 + Math.random() * 2,
      kind,
      rot: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.9,
      alpha: kind === 'bokeh' ? 0.14 + Math.random() * 0.16 : 0.45 + Math.random() * 0.45,
      phase: Math.random() * Math.PI * 2,
      stuckLeft: 0,
    };
  });

  const bursts: Burst[] = [];

  function scanLedges(now: number) {
    if (!ledgesDirty || now - lastLedgeScan < 240) return;
    ledgesDirty = false;
    lastLedgeScan = now;
    const next: Ledge[] = [];
    for (let i = 0; i < ledgeEls.length; i++) {
      const r = ledgeEls[i].getBoundingClientRect();
      if (r.width > 16 && r.top > 40 && r.top < vh - 20) {
        next.push({ left: r.left + 8, right: r.right - 8, top: r.top });
      }
    }
    ledges = next;
  }

  function spawnBurst(x: number, y: number, n = 18) {
    if (!isFestive() || reduced) return;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 150;
      bursts.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 45,
        r: 1.5 + Math.random() * 2.5,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.45,
        gold: i % 3 === 0,
      });
    }
  }

  let mx = -9999;
  let my = -9999;
  let lastMx = -9999;
  let globalWind = 0;

  window.addEventListener(
    'pointermove',
    (e) => {
      mx = e.clientX;
      my = e.clientY;
      if (lastMx > -1000) {
        globalWind = Math.max(-90, Math.min(90, globalWind + (mx - lastMx) * 0.25));
      }
      lastMx = mx;
    },
    { passive: true }
  );

  // Shake-off snow bursts when hovering or clicking snow-capped buttons
  document.addEventListener(
    'pointerenter',
    (e) => {
      if (!isFestive()) return;
      const target = e.target as HTMLElement | null;
      const btn = target?.closest?.('.btn-primary, .nav-get');
      if (btn) {
        const r = btn.getBoundingClientRect();
        spawnBurst(r.left + r.width * (0.25 + Math.random() * 0.5), r.top + 2, 10);
      }
    },
    true
  );

  window.addEventListener('pointerdown', (e) => {
    if (!isFestive()) return;
    spawnBurst(e.clientX, e.clientY, 12);
  });

  window.addEventListener('orion:snow-burst', (e: Event) => {
    const d = (e as CustomEvent<{ x: number; y: number; count?: number }>).detail;
    if (d) spawnBurst(d.x, d.y, d.count ?? 20);
  });

  let rafId = 0;
  let lastT = performance.now();

  function frame(now: number) {
    rafId = 0;
    if (!isFestive()) return;

    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    const lightMode = isLight();

    scanLedges(now);
    globalWind *= Math.pow(0.15, dt);

    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx!.clearRect(0, 0, vw, vh);

    const sprite = lightMode ? crystalLight : crystalDark;
    const dotFill = lightMode ? '#FFFFFF' : '#F4F8FF';
    ctx!.fillStyle = dotFill;
    ctx!.strokeStyle = 'rgba(110, 146, 184, 0.55)';
    ctx!.lineWidth = 0.8;

    for (let i = 0; i < flakes.length; i++) {
      const f = flakes[i];

      if (f.stuckLeft > 0) {
        f.stuckLeft -= dt;
      } else {
        const sway = Math.sin(now * 0.0012 + f.phase) * 14;
        let forceX = globalWind * 0.45 + sway;
        let forceY = 0;

        const dx = f.x - mx;
        const dy = f.y - my;
        const distSq = dx * dx + dy * dy;
        if (distSq < 12100 && distSq > 4) {
          const dist = Math.sqrt(distSq);
          const push = ((110 - dist) / 110) * 165;
          forceX += (dx / dist) * push;
          forceY += (dy / dist) * push * 0.6;
        }

        f.x += (f.vx + forceX) * dt;
        f.y += (f.vy + forceY) * dt;
        f.rot += f.spin * dt;

        if (f.kind !== 'bokeh' && ledges.length > 0 && Math.random() < 0.38) {
          for (let j = 0; j < ledges.length; j++) {
            const L = ledges[j];
            if (f.x >= L.left && f.x <= L.right && Math.abs(f.y - L.top) < 3.2) {
              f.y = L.top - 1;
              f.stuckLeft = 0.65 + Math.random() * 0.85;
              break;
            }
          }
        }
      }

      if (f.y > vh + 16) {
        f.y = -12;
        f.x = Math.random() * vw;
        f.stuckLeft = 0;
      }
      if (f.x > vw + 16) f.x = -12;
      else if (f.x < -16) f.x = vw + 12;

      ctx!.globalAlpha = f.stuckLeft > 0 ? Math.min(1, f.alpha + 0.35) : f.alpha;

      if (f.kind === 'crystal') {
        const cos = Math.cos(f.rot) * dpr;
        const sin = Math.sin(f.rot) * dpr;
        ctx!.setTransform(cos, sin, -sin, cos, f.x * dpr, f.y * dpr);
        ctx!.drawImage(sprite, -f.r, -f.r, f.r * 2, f.r * 2);
        ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      } else {
        ctx!.beginPath();
        ctx!.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx!.fill();
        if (lightMode && f.kind === 'dot') {
          ctx!.stroke();
        }
      }
    }

    // Active icy / champagne bursts
    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i];
      b.life += dt;
      if (b.life >= b.maxLife) {
        bursts.splice(i, 1);
        continue;
      }
      b.vy += 240 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      ctx!.globalAlpha = (1 - b.life / b.maxLife) * 0.9;
      ctx!.fillStyle = b.gold ? (lightMode ? '#C48A1E' : '#F3D38C') : lightMode ? '#7BA3CC' : '#FFFFFF';
      ctx!.beginPath();
      ctx!.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx!.fill();
    }
    ctx!.globalAlpha = 1;

    if (!reduced && !document.hidden) {
      rafId = requestAnimationFrame(frame);
    }
  }

  function syncLoop() {
    const active = isFestive();
    container.classList.toggle('is-active', active);
    if (active && !reduced) {
      if (!rafId) {
        lastT = performance.now();
        rafId = requestAnimationFrame(frame);
      }
    } else {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      ctx!.clearRect(0, 0, vw, vh);
    }
  }

  syncLoop();

  const mo = new MutationObserver(syncLoop);
  mo.observe(root, { attributes: true, attributeFilter: ['data-skin', 'data-accent', 'data-theme'] });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    } else if (!document.hidden) {
      syncLoop();
    }
  });
}
