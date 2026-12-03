import { APP_BRAND_META, APP_ICON_PATHS } from '../data/appIcons';

const tileCache = new Map<string, HTMLCanvasElement>();

/**
 * Pre-renders crisp 96x96 multi-color Android app tile interiors once at init so
 * phoneStage3d can stamp up to 144 icons (12x12) inside any geometric shape clip in <1ms.
 */
export function getBrandTileCanvas(id: string): HTMLCanvasElement {
  const existing = tileCache.get(id);
  if (existing) return existing;

  const S = 96;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d')!;
  const meta = APP_BRAND_META[id] ?? { label: id, bgTop: '#2B303C', bgBottom: '#181B22' };

  const bgGrad = ctx.createLinearGradient(0, 0, 0, S);
  bgGrad.addColorStop(0, meta.bgTop);
  bgGrad.addColorStop(1, meta.bgBottom);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, S, S);

  // Subtle top glass sheen
  const sheen = ctx.createLinearGradient(0, 0, 0, S * 0.45);
  sheen.addColorStop(0, 'rgba(255,255,255,0.16)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, S, S * 0.45);

  ctx.save();
  ctx.scale(S / 24, S / 24);

  switch (id) {
    case 'youtube': {
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.beginPath();
      ctx.roundRect(4, 6.5, 16, 11, 3.4);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(10, 8.4);
      ctx.lineTo(16.2, 12);
      ctx.lineTo(10, 15.6);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'spotify': {
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineCap = 'round';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(5.8, 9.2);
      ctx.quadraticCurveTo(12, 7.6, 18.4, 10.1);
      ctx.stroke();
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(6.8, 12.7);
      ctx.quadraticCurveTo(12, 11.4, 17, 13.5);
      ctx.stroke();
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(7.8, 16);
      ctx.quadraticCurveTo(11.8, 15, 15.4, 16.6);
      ctx.stroke();
      break;
    }
    case 'chrome': {
      const cx = 12;
      const cy = 12;
      const r = 7.4;
      const segs: [number, number, string][] = [
        [-Math.PI * 0.85, -Math.PI * 0.15, '#EA4335'],
        [-Math.PI * 0.15, Math.PI * 0.55, '#FBBC05'],
        [Math.PI * 0.55, Math.PI * 1.15, '#34A853'],
      ];
      for (const [a0, a1, col] of segs) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, r, a0, a1);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(cx, cy, 4.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1A73E8';
      ctx.beginPath();
      ctx.arc(cx, cy, 3.1, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'maps': {
      ctx.fillStyle = '#34A853';
      ctx.beginPath();
      ctx.arc(12, 9.8, 5.4, 0, Math.PI * 2);
      ctx.moveTo(7.1, 12.3);
      ctx.lineTo(12, 19.8);
      ctx.lineTo(16.9, 12.3);
      ctx.fill();
      ctx.fillStyle = '#EA4335';
      ctx.beginPath();
      ctx.moveTo(12, 9.8);
      ctx.arc(12, 9.8, 5.4, Math.PI, Math.PI * 1.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#4285F4';
      ctx.beginPath();
      ctx.moveTo(12, 9.8);
      ctx.arc(12, 9.8, 5.4, -Math.PI * 0.5, 0.1);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FBBC05';
      ctx.beginPath();
      ctx.moveTo(12, 9.8);
      ctx.arc(12, 9.8, 5.4, Math.PI * 0.72, Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(12, 9.8, 2.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'gmail': {
      ctx.fillStyle = '#4285F4';
      ctx.fillRect(5, 8.8, 2.8, 8.7);
      ctx.fillStyle = '#34A853';
      ctx.fillRect(16.2, 8.8, 2.8, 8.7);
      ctx.fillStyle = '#EA4335';
      ctx.beginPath();
      ctx.moveTo(5, 8.8);
      ctx.lineTo(7.8, 6.4);
      ctx.lineTo(12, 10.2);
      ctx.lineTo(16.2, 6.4);
      ctx.lineTo(19, 8.8);
      ctx.lineTo(12, 14.2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FBBC05';
      ctx.beginPath();
      ctx.moveTo(16.2, 11);
      ctx.lineTo(19, 8.8);
      ctx.lineTo(19, 6.4);
      ctx.lineTo(16.2, 8.4);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'whatsapp': {
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.arc(12, 11.7, 6.4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(9.2, 9.1);
      ctx.quadraticCurveTo(8.9, 12.6, 13.8, 15.1);
      ctx.lineTo(14.9, 13.8);
      ctx.lineTo(13.2, 12.7);
      ctx.lineTo(12.2, 13.4);
      ctx.quadraticCurveTo(10.8, 12.5, 10.3, 11.2);
      ctx.lineTo(11, 10.3);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'send': {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(18.6, 6.4);
      ctx.lineTo(4.8, 11.8);
      ctx.lineTo(9.2, 13.4);
      ctx.lineTo(15.6, 9.2);
      ctx.lineTo(10.8, 14.3);
      ctx.lineTo(10.8, 17.6);
      ctx.lineTo(13.2, 15.2);
      ctx.lineTo(16.4, 17.8);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'camera': {
      ctx.fillStyle = '#111318';
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(12, 12, 5.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1D4ED8';
      ctx.beginPath();
      ctx.arc(12, 12, 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#93C5FD';
      ctx.beginPath();
      ctx.arc(10.7, 10.7, 1.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.arc(17.8, 6.4, 1.15, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'calendar': {
      ctx.fillStyle = '#E53935';
      ctx.fillRect(0, 0, 24, 7.6);
      ctx.fillStyle = '#1F2937';
      ctx.font = '800 9.8px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('03', 12, 15.6);
      break;
    }
    case 'clock': {
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(12, 12, 6.8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(12, 12);
      ctx.lineTo(12, 8);
      ctx.moveTo(12, 12);
      ctx.lineTo(15.2, 14.2);
      ctx.stroke();
      ctx.strokeStyle = '#F56A36';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(12, 12);
      ctx.lineTo(9.4, 14.8);
      ctx.stroke();
      ctx.fillStyle = '#F56A36';
      ctx.beginPath();
      ctx.arc(12, 12, 1.25, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'photos': {
      const petals: [number, number, string][] = [
        [12, 7.5, '#EA4335'],
        [16.5, 12, '#FBBC05'],
        [12, 16.5, '#34A853'],
        [7.5, 12, '#4285F4'],
      ];
      for (const [px, py, col] of petals) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(px, py, 3.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(12, 12, 2.1, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'playstore': {
      ctx.fillStyle = '#00C6FF';
      ctx.beginPath();
      ctx.moveTo(7.2, 5.4);
      ctx.lineTo(7.2, 18.6);
      ctx.lineTo(14.2, 12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#00F076';
      ctx.beginPath();
      ctx.moveTo(7.2, 5.4);
      ctx.lineTo(14.2, 12);
      ctx.lineTo(17, 9.2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FFC900';
      ctx.beginPath();
      ctx.moveTo(14.2, 12);
      ctx.lineTo(17, 9.2);
      ctx.lineTo(19.4, 12);
      ctx.lineTo(17, 14.8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FF3A44';
      ctx.beginPath();
      ctx.moveTo(7.2, 18.6);
      ctx.lineTo(14.2, 12);
      ctx.lineTo(17, 14.8);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'chat': {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.roundRect(6.2, 5.8, 11.6, 9.4, 2.6);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(7.2, 14);
      ctx.lineTo(6.2, 18.2);
      ctx.lineTo(10.5, 14.8);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#1A73E8';
      ctx.lineWidth = 1.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(9, 9.4);
      ctx.lineTo(15, 9.4);
      ctx.moveTo(9, 12);
      ctx.lineTo(13, 12);
      ctx.stroke();
      break;
    }
    case 'notes': {
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(0, 0, 24, 6.8);
      ctx.strokeStyle = '#92400E';
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(6.2, 10.6);
      ctx.lineTo(17.8, 10.6);
      ctx.moveTo(6.2, 14);
      ctx.lineTo(17.8, 14);
      ctx.moveTo(6.2, 17.4);
      ctx.lineTo(13.2, 17.4);
      ctx.stroke();
      break;
    }
    case 'vault': {
      ctx.strokeStyle = '#34D399';
      ctx.lineWidth = 2.1;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(12, 9.5, 3, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = '#10B981';
      ctx.beginPath();
      ctx.roundRect(6.5, 10.6, 11, 8.2, 2.2);
      ctx.fill();
      ctx.fillStyle = '#06281E';
      ctx.beginPath();
      ctx.arc(12, 14.6, 1.4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'settings':
    default: {
      const p = new Path2D(APP_ICON_PATHS[id] || APP_ICON_PATHS.settings);
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke(p);
      break;
    }
  }

  ctx.restore();
  tileCache.set(id, c);
  return c;
}
