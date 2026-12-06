/**
 * QuantizerCelebi as Android runs it (Material Components' Java port), so a wallpaper gives
 * the site the same colours it gives the phone. The npm package's Wsmeans differs in two ways
 * that change the result: it starts from Math.random (Java: Random(0x42688)), and its sort of
 * the cluster distances doesn't sort (no comparator). Wu is the package's, unchanged.
 */
import { QuantizerWu, argbFromLab, labFromArgb } from '@material/material-color-utilities';

/** java.util.Random, enough of it: the seed scramble, next(bits) and nextInt(bound). */
class JavaRandom {
  private seed: bigint;
  private static readonly MUL = 0x5deece66dn;
  private static readonly MASK = (1n << 48n) - 1n;
  constructor(seed: number) { this.seed = (BigInt(seed) ^ JavaRandom.MUL) & JavaRandom.MASK; }
  private next(bits: number): number {
    this.seed = (this.seed * JavaRandom.MUL + 0xbn) & JavaRandom.MASK;
    return Number(BigInt.asIntN(32, this.seed >> BigInt(48 - bits)));
  }
  nextInt(bound: number): number {
    let r = this.next(31);
    const m = bound - 1;
    if ((bound & m) === 0) return Number((BigInt(bound) * BigInt(r)) >> 31n);
    for (let u = r; u - (r = u % bound) + m < 0 || u - r + m > 0x7fffffff; u = this.next(31)) { /* reject */ }
    return r;
  }
}

const dist = (a: number[], b: number[]) => {
  const dl = a[0] - b[0], da = a[1] - b[1], db = a[2] - b[2];
  return dl * dl + da * da + db * db;
};

function wsmeans(input: number[], starting: number[], maxColors: number): Map<number, number> {
  const random = new JavaRandom(0x42688);
  const pixelToCount = new Map<number, number>();
  const points: number[][] = [];
  const pixels: number[] = [];
  for (const p of input) {
    const c = pixelToCount.get(p);
    if (c === undefined) { points.push(labFromArgb(p)); pixels.push(p); pixelToCount.set(p, 1); }
    else pixelToCount.set(p, c + 1);
  }
  const pointCount = pixels.length;
  const counts = pixels.map((p) => pixelToCount.get(p)!);
  let clusterCount = Math.min(maxColors, pointCount);
  if (starting.length > 0) clusterCount = Math.min(clusterCount, starting.length);
  const clusters: number[][] = starting.map((c) => labFromArgb(c));
  // (With Wu's clusters to start from, Java adds no random ones either.)
  const clusterIndices: number[] = [];
  for (let i = 0; i < pointCount; i++) clusterIndices.push(random.nextInt(clusterCount));
  const dti: { distance: number; index: number }[][] = [];
  for (let i = 0; i < clusterCount; i++) {
    const row = [];
    for (let j = 0; j < clusterCount; j++) row.push({ distance: -1, index: -1 });
    dti.push(row);
  }
  const pixelCountSums = new Array<number>(clusterCount).fill(0);
  for (let iteration = 0; iteration < 10; iteration++) {
    for (let i = 0; i < clusterCount; i++) {
      for (let j = i + 1; j < clusterCount; j++) {
        const d = dist(clusters[i], clusters[j]);
        dti[j][i].distance = d; dti[j][i].index = i;
        dti[i][j].distance = d; dti[i][j].index = j;
      }
      dti[i].sort((a, b) => (a.distance < b.distance ? -1 : a.distance > b.distance ? 1 : 0));
    }
    let pointsMoved = 0;
    for (let i = 0; i < pointCount; i++) {
      const point = points[i];
      const prev = clusterIndices[i];
      const prevDist = dist(point, clusters[prev]);
      let minDist = prevDist;
      let next = -1;
      for (let j = 0; j < clusterCount; j++) {
        if (dti[prev][j].distance >= 4 * prevDist) continue;
        const d = dist(point, clusters[j]);
        if (d < minDist) { minDist = d; next = j; }
      }
      if (next !== -1 && Math.abs(Math.sqrt(minDist) - Math.sqrt(prevDist)) > 3) {
        pointsMoved++;
        clusterIndices[i] = next;
      }
    }
    if (pointsMoved === 0 && iteration !== 0) break;
    const sa = new Array<number>(clusterCount).fill(0), sb = new Array<number>(clusterCount).fill(0), sc = new Array<number>(clusterCount).fill(0);
    pixelCountSums.fill(0);
    for (let i = 0; i < pointCount; i++) {
      const k = clusterIndices[i], p = points[i], n = counts[i];
      pixelCountSums[k] += n; sa[k] += p[0] * n; sb[k] += p[1] * n; sc[k] += p[2] * n;
    }
    for (let i = 0; i < clusterCount; i++) {
      const n = pixelCountSums[i];
      clusters[i] = n === 0 ? [0, 0, 0] : [sa[i] / n, sb[i] / n, sc[i] / n];
    }
  }
  const out = new Map<number, number>();
  for (let i = 0; i < clusterCount; i++) {
    const n = pixelCountSums[i];
    if (n === 0) continue;
    const argb = argbFromLab(clusters[i][0], clusters[i][1], clusters[i][2]);
    if (!out.has(argb)) out.set(argb, n);
  }
  return out;
}

/** QuantizerCelebi.quantize: Wu's clusters, refined by weighted k-means. */
export function quantizeCelebi(pixels: number[], maxColors: number): Map<number, number> {
  const wu = new QuantizerWu().quantize(pixels, maxColors);
  return wsmeans(pixels, wu, maxColors);
}
