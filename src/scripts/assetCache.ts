export const DRAWER_SHOTS = [
  '/shots/drawer-folders.webp',
  '/shots/drawer-grid.webp',
  '/shots/drawer-list-az.webp',
  '/shots/drawer-minimal.webp',
] as const;

let cachedImages: HTMLImageElement[] | null = null;
let preloadPromise: Promise<HTMLImageElement[]> | null = null;

/**
 * Shared singleton preloader/decoder for the 4 Orion drawer WebP screenshots.
 * Ensures IntroCurtain and phoneStage3d reuse the exact same decoded HTMLImageElement
 * instances instead of re-instantiating multiple Image decoders.
 */
export function getDrawerShotImages(): HTMLImageElement[] {
  if (!cachedImages) {
    cachedImages = DRAWER_SHOTS.map((src) => {
      const img = new Image();
      img.decoding = 'async';
      img.src = src;
      return img;
    });
  }
  return cachedImages;
}

export function preloadDrawerShots(): Promise<HTMLImageElement[]> {
  if (!preloadPromise) {
    const imgs = getDrawerShotImages();
    preloadPromise = Promise.allSettled(
      imgs.map(
        (img) =>
          new Promise<void>((resolve) => {
            if (img.complete) {
              if (img.decode) img.decode().catch(() => {}).finally(resolve);
              else resolve();
              return;
            }
            img.addEventListener(
              'load',
              () => {
                if (img.decode) img.decode().catch(() => {}).finally(resolve);
                else resolve();
              },
              { once: true }
            );
            img.addEventListener('error', () => resolve(), { once: true });
          })
      )
    ).then(() => imgs);
  }
  return preloadPromise;
}
