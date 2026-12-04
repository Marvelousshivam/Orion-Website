import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

let lenisInstance: Lenis | null = null;

/** easeOutExpo: fast start, long soft landing — the curve used for programmatic jumps. */
const easeOutExpo = (t: number) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));

export function initSmoothScroll() {
  if (lenisInstance) return lenisInstance;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) return null;

  lenisInstance = new Lenis({
    // Frame-rate independent interpolation: glides continuously instead of in fixed-length bursts
    lerp: 0.085,
    smoothWheel: true,
    wheelMultiplier: 0.95,
    // Touch keeps the phone's own native momentum scrolling (smoothest and cheapest on phones)
    syncTouch: false,
    touchMultiplier: 1,
  });

  lenisInstance.on('scroll', ScrollTrigger.update);

  gsap.ticker.add((time) => {
    lenisInstance?.raf(time * 1000);
  });
  gsap.ticker.lagSmoothing(0);

  return lenisInstance;
}

/** Glide to a y position; longer jumps take a little longer so they never feel like a teleport. */
export function scrollToY(y: number) {
  const dist = Math.abs(y - window.scrollY);
  if (lenisInstance) {
    const duration = Math.min(1.8, 0.75 + dist / 5200);
    lenisInstance.scrollTo(y, { duration, easing: easeOutExpo });
  } else {
    window.scrollTo({ top: y, behavior: 'smooth' });
  }
}

export { gsap, ScrollTrigger };
