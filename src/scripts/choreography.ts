import { gsap, initSmoothScroll } from './scroll';

export function initChoreography(): void {
  const lenis = initSmoothScroll();
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) return;

  const heroEl = document.querySelector<HTMLElement>('[data-hero]');
  const heroCopy = heroEl?.querySelector<HTMLElement>('.hero-copy-col');
  const heroCanvas = heroEl?.querySelector<HTMLElement>('[data-canvas-stage]');
  const heroWord = heroEl?.querySelector<HTMLElement>('.hero-bg-word');

  // 1. Hero copy & Scribe pad exit cleanly as UnifiedPhoneStage flies toward Transitions
  if (heroEl && heroCopy && heroCanvas) {
    gsap.to([heroCopy, heroCanvas], {
      scale: 0.94,
      opacity: 0.12,
      y: -44,
      ease: 'none',
      scrollTrigger: {
        trigger: heroEl,
        start: 'top top',
        end: 'bottom top',
        scrub: 0.35,
      },
    });
  }

  if (heroEl && heroWord) {
    gsap.to(heroWord, {
      yPercent: -24,
      opacity: 0.01,
      ease: 'none',
      scrollTrigger: {
        trigger: heroEl,
        start: 'top top',
        end: 'bottom top',
        scrub: 0.4,
      },
    });
  }

  // 2. Editorial lift reveals for major headings below Hero
  document.querySelectorAll<HTMLElement>('.scene-h2, .get-h2, .faq-intro-h3').forEach((heading) => {
    gsap.from(heading, {
      y: 28,
      opacity: 0,
      duration: 0.72,
      ease: 'power4.out',
      clearProps: 'transform,opacity',
      scrollTrigger: {
        trigger: heading,
        start: 'top 86%',
        once: true,
      },
    });
  });

  // 3. Scroll-velocity kinetic skew on mega background typography (single zero-warning spring setter)
  const megaEls = Array.from(
    document.querySelectorAll<HTMLElement>('.hero-bg-word, .mega-backdrop, .shape-bg-word')
  );
  if (lenis && megaEls.length > 0) {
    const skewSetters = megaEls.map((el) => gsap.quickSetter(el, 'skewX', 'deg'));
    let targetSkew = 0;
    let currentSkew = 0;
    let resetTimer: number | null = null;
    let settleRaf = 0;

    const tickSkew = () => {
      settleRaf = 0;
      currentSkew += (targetSkew - currentSkew) * 0.18;
      if (Math.abs(targetSkew - currentSkew) < 0.04 && Math.abs(currentSkew) < 0.04) {
        currentSkew = 0;
        for (let i = 0; i < skewSetters.length; i++) skewSetters[i](0);
        return;
      }
      const rounded = Number(currentSkew.toFixed(2));
      for (let i = 0; i < skewSetters.length; i++) skewSetters[i](rounded);
      settleRaf = requestAnimationFrame(tickSkew);
    };

    lenis.on('scroll', (e: { velocity?: number }) => {
      const v = Math.max(-28, Math.min(28, (e.velocity || 0) * 0.45));
      targetSkew = -v * 0.24;
      if (!settleRaf) settleRaf = requestAnimationFrame(tickSkew);
      if (resetTimer) window.clearTimeout(resetTimer);
      resetTimer = window.setTimeout(() => {
        targetSkew = 0;
        if (!settleRaf) settleRaf = requestAnimationFrame(tickSkew);
      }, 90);
    });
  }

  // 4. Magnetic CTA buttons & fallback specular glare tracking on fine pointers
  if (window.matchMedia('(pointer: fine)').matches) {
    document.querySelectorAll<HTMLElement>('[data-magnetic]').forEach((btn) => {
      const qx = gsap.quickTo(btn, 'x', { duration: 0.35, ease: 'power3.out' });
      const qy = gsap.quickTo(btn, 'y', { duration: 0.35, ease: 'power3.out' });
      let cachedRect: DOMRect | null = null;

      btn.addEventListener('pointerenter', () => {
        cachedRect = btn.getBoundingClientRect();
      });

      btn.addEventListener('pointermove', (e) => {
        const r = cachedRect || btn.getBoundingClientRect();
        const dx = ((e.clientX - r.left) / r.width - 0.5) * 14;
        const dy = ((e.clientY - r.top) / r.height - 0.5) * 10;
        qx(dx);
        qy(dy);
      });

      btn.addEventListener('pointerleave', () => {
        cachedRect = null;
        qx(0);
        qy(0);
      });
    });

    // Only track CSS specular glare when WebGL 3D phone is unavailable (avoids :root style recalcs!)
    const sheens = Array.from(document.querySelectorAll<HTMLElement>('.hw-glass-sheen'));
    if (sheens.length > 0) {
      window.addEventListener(
        'pointermove',
        (e) => {
          if (!document.documentElement.classList.contains('has-3d-fallback')) return;
          const px = `${((e.clientX / Math.max(1, window.innerWidth)) * 100).toFixed(1)}%`;
          const py = `${((e.clientY / Math.max(1, window.innerHeight)) * 100).toFixed(1)}%`;
          for (let i = 0; i < sheens.length; i++) {
            sheens[i].style.setProperty('--glare-x', px);
            sheens[i].style.setProperty('--glare-y', py);
          }
        },
        { passive: true }
      );
    }
  }
}
