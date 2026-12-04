import { faApp, faFit, faGlyph } from '../data/faApps';

const tileCache = new Map<string, HTMLCanvasElement>();
const pathCache = new Map<string, Path2D>();

export function glyphPath(d: string): Path2D {
  let p = pathCache.get(d);
  if (!p) {
    p = new Path2D(d);
    pathCache.set(d, p);
  }
  return p;
}

/**
 * Pre-renders a square app tile (brand gradient + Font Awesome glyph) once, so the phone can
 * stamp up to 144 of them inside any shape clip each frame. The tile is square and unclipped:
 * the caller clips it to the icon shape.
 */
export function getBrandTileCanvas(id: string, S = 128): HTMLCanvasElement {
  const key = `${id}@${S}`;
  const existing = tileCache.get(key);
  if (existing) return existing;

  const app = faApp(id);
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, 0, S, S);
  app.bg.forEach((col, i) => bg.addColorStop(i / Math.max(1, app.bg.length - 1), col));
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, S, S);

  // Soft top light, like a lacquered icon
  const sheen = ctx.createLinearGradient(0, 0, 0, S * 0.6);
  sheen.addColorStop(0, 'rgba(255,255,255,0.20)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, S, S * 0.6);

  const { d } = faGlyph(app.icon);
  const { x, y, k } = faFit(app.icon, S, app.size ?? 0.5);
  const path = glyphPath(d);
  const stamp = (dx: number, dy: number, col: string) => {
    ctx.save();
    ctx.translate(x + dx, y + dy);
    ctx.scale(k, k);
    ctx.fillStyle = col;
    ctx.fill(path);
    ctx.restore();
  };
  if (app.echo) {
    stamp(-S * 0.018, -S * 0.012, app.echo[0]);
    stamp(S * 0.018, S * 0.012, app.echo[1]);
  }
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.22)';
  ctx.shadowBlur = S * 0.04;
  ctx.shadowOffsetY = S * 0.012;
  stamp(0, 0, app.fg);
  ctx.restore();

  tileCache.set(key, c);
  return c;
}
