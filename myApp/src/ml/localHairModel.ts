import {
  B1,
  B2,
  B3,
  FEATURE_MEAN,
  FEATURE_STD,
  HAIR_MODEL_NAME,
  LN1_B,
  LN1_W,
  LN2_B,
  LN2_W,
  METRIC_KEYS,
  W1,
  W2,
  W3,
} from './hairModelWeights';

const IMG_SIZE = 128;

export type HairMetricsMap = Record<(typeof METRIC_KEYS)[number], number>;

export interface HairAnalysisResult {
  Present: HairMetricsMap;
  Future: HairMetricsMap;
  graph: number[];
  modelName: string;
}

function clamp(val: number, min: number, max: number): number {
  return Math.min(Math.max(val, min), max);
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function base64ToUint8Array(base64: string): Uint8Array {
  const clean = base64.includes(',') ? base64.split(',', 2)[1] : base64;
  if (typeof atob === 'function') {
    const bin = atob(clean);
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      arr[i] = bin.charCodeAt(i);
    }
    return arr;
  }
  // Fallback for Node/test environments
  return Uint8Array.from(Buffer.from(clean, 'base64'));
}

function toDataUrl(imageInput: string): string {
  const trimmed = imageInput.trim();
  if (
    trimmed.startsWith('data:') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://')
  ) {
    return trimmed;
  }
  const mime = trimmed.startsWith('iVBOR') ? 'image/png' : 'image/jpeg';
  return `data:${mime};base64,${trimmed}`;
}

function bilinearDownsampleRgba(
  src: Uint8Array,
  srcW: number,
  srcH: number,
  dstSize: number,
): Uint8Array {
  const out = new Uint8Array(dstSize * dstSize * 4);
  const scaleX = srcW / dstSize;
  const scaleY = srcH / dstSize;

  for (let y = 0; y < dstSize; y++) {
    const sy = Math.min(srcH - 1, (y + 0.5) * scaleY - 0.5);
    const y0 = Math.max(0, Math.floor(sy));
    const y1 = Math.min(srcH - 1, y0 + 1);
    const fy = Math.max(0, sy - y0);

    for (let x = 0; x < dstSize; x++) {
      const sx = Math.min(srcW - 1, (x + 0.5) * scaleX - 0.5);
      const x0 = Math.max(0, Math.floor(sx));
      const x1 = Math.min(srcW - 1, x0 + 1);
      const fx = Math.max(0, sx - x0);

      const i00 = (y0 * srcW + x0) * 4;
      const i10 = (y0 * srcW + x1) * 4;
      const i01 = (y1 * srcW + x0) * 4;
      const i11 = (y1 * srcW + x1) * 4;
      const dstIdx = (y * dstSize + x) * 4;

      for (let c = 0; c < 3; c++) {
        const top = src[i00 + c] * (1 - fx) + src[i10 + c] * fx;
        const bot = src[i01 + c] * (1 - fx) + src[i11 + c] * fx;
        out[dstIdx + c] = Math.round(top * (1 - fy) + bot * fy);
      }
      out[dstIdx + 3] = 255;
    }
  }
  return out;
}

async function decodeTo128Rgba(imageInput: string): Promise<Uint8Array | null> {
  // 1. Browser / WebView / Electron path via HTMLCanvasElement
  if (typeof document !== 'undefined' && typeof Image !== 'undefined') {
    try {
      const dataUrl = toDataUrl(imageInput);
      const rgba = await new Promise<Uint8Array>((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          try {
            const canvas = document.createElement('canvas');
            canvas.width = IMG_SIZE;
            canvas.height = IMG_SIZE;
            const ctx = canvas.getContext('2d');
            if (!ctx) {
              reject(new Error('2D canvas unavailable'));
              return;
            }
            ctx.drawImage(img, 0, 0, IMG_SIZE, IMG_SIZE);
            const imageData = ctx.getImageData(0, 0, IMG_SIZE, IMG_SIZE);
            resolve(new Uint8Array(imageData.data));
          } catch (err) {
            reject(err);
          }
        };
        img.onerror = () => reject(new Error('Failed to decode image in canvas'));
        img.src = dataUrl;
      });
      return rgba;
    } catch {
      // Fall through to jpeg-js path
    }
  }

  // 2. React Native / headless Node fallback via pure-JS jpeg-js
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const jpeg = require('jpeg-js');
    const bytes = base64ToUint8Array(imageInput);
    const decoded = jpeg.decode(bytes, { useTArray: true, formatAsRGBA: true });
    if (decoded?.data && decoded.width && decoded.height) {
      if (decoded.width === IMG_SIZE && decoded.height === IMG_SIZE) {
        return decoded.data;
      }
      return bilinearDownsampleRgba(decoded.data, decoded.width, decoded.height, IMG_SIZE);
    }
  } catch {
    // Fallback below if input is non-JPEG on non-DOM runtime
  }

  return null;
}

/**
 * Extract the exact same 10 normalized [0, 1] CV features as backend/ml/features.py.
 */
function extractViewFeaturesFromRgba128(rgba: Uint8Array): number[] {
  const totalPixels = IMG_SIZE * IMG_SIZE;
  const rArr = new Float32Array(totalPixels);
  const gArr = new Float32Array(totalPixels);
  const bArr = new Float32Array(totalPixels);
  const yArr = new Float32Array(totalPixels);
  const cbArr = new Float32Array(totalPixels);
  const crArr = new Float32Array(totalPixels);
  const chromaArr = new Float32Array(totalPixels);

  for (let i = 0; i < totalPixels; i++) {
    const r = rgba[i * 4];
    const g = rgba[i * 4 + 1];
    const b = rgba[i * 4 + 2];
    rArr[i] = r;
    gArr[i] = g;
    bArr[i] = b;
    yArr[i] = 0.299 * r + 0.587 * g + 0.114 * b;
    cbArr[i] = 128.0 - 0.168736 * r - 0.331264 * g + 0.5 * b;
    crArr[i] = 128.0 + 0.5 * r - 0.418688 * g - 0.081312 * b;
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    chromaArr[i] = maxC - minC;
  }

  const gradArr = new Float32Array(totalPixels);
  const skinMask = new Uint8Array(totalPixels);

  for (let row = 0; row < IMG_SIZE; row++) {
    for (let col = 0; col < IMG_SIZE; col++) {
      const idx = row * IMG_SIZE + col;
      let grad = 0.0;
      if (row > 0 && row < IMG_SIZE - 1 && col > 0 && col < IMG_SIZE - 1) {
        const gx = Math.abs(yArr[idx + 1] - yArr[idx - 1]) * 0.5;
        const gy = Math.abs(yArr[idx + IMG_SIZE] - yArr[idx - IMG_SIZE]) * 0.5;
        grad = clamp((gx + gy) / 255.0, 0.0, 1.0);
      }
      gradArr[idx] = grad;

      const y = yArr[idx];
      const cb = cbArr[idx];
      const cr = crArr[idx];
      const skinYCbCr = y > 70.0 && cb >= 77.0 && cb <= 128.0 && cr >= 132.0 && cr <= 178.0;
      const brightSmoothScalp = y > 165.0 && chromaArr[idx] < 35.0 && grad < 0.05;
      skinMask[idx] = skinYCbCr || brightSmoothScalp ? 1 : 0;
    }
  }

  const r0 = 12;
  const r1 = 96;
  const c0 = 19;
  const c1 = 109;
  const totalRoi = (r1 - r0) * (c1 - c0);

  const hairGrads: number[] = [];
  const hairYs: number[] = [];
  const skinYs: number[] = [];
  let skinCount = 0;
  let hairCount = 0;
  let gradSum = 0;
  let highFreqCount = 0;
  let hairYSum = 0;
  let crExcessSum = 0;
  let rgExcessSum = 0;

  for (let row = r0; row < r1; row++) {
    for (let col = c0; col < c1; col++) {
      const idx = row * IMG_SIZE + col;
      const yNorm = yArr[idx] / 255.0;
      if (skinMask[idx] === 1) {
        skinCount++;
        skinYs.push(yNorm);
        crExcessSum += clamp((crArr[idx] - 134.0) / 36.0, 0.0, 1.0);
        rgExcessSum += clamp((rArr[idx] - gArr[idx]) / 60.0, 0.0, 1.0);
      } else {
        hairCount++;
        const g = gradArr[idx];
        hairGrads.push(g);
        hairYs.push(yNorm);
        gradSum += g;
        if (g > 0.055) highFreqCount++;
        hairYSum += yNorm;
      }
    }
  }

  const hairCoverage = hairCount / totalRoi;
  const scalpExposure = skinCount / totalRoi;

  let strandTextureEnergy = 0.05;
  let highFreqDensity = 0.05;
  let hairDarknessRichness = 0.1;
  let hairUniformity = 0.2;
  let edgeSharpness = 0.05;

  if (hairCount > 0) {
    const meanGrad = gradSum / hairCount;
    const meanHairY = hairYSum / hairCount;
    let varY = 0;
    for (let i = 0; i < hairYs.length; i++) {
      const d = hairYs[i] - meanHairY;
      varY += d * d;
    }
    const stdHairY = Math.sqrt(varY / hairCount);
    hairGrads.sort((a, b) => a - b);
    const p90Idx = Math.min(hairGrads.length - 1, Math.floor(0.9 * (hairGrads.length - 1)));
    const p90 = hairGrads[p90Idx];

    strandTextureEnergy = clamp(meanGrad * 4.5, 0.0, 1.0);
    highFreqDensity = highFreqCount / hairCount;
    hairDarknessRichness = clamp(1.0 - meanHairY, 0.0, 1.0);
    hairUniformity = clamp(1.0 - stdHairY * 2.2, 0.0, 1.0);
    edgeSharpness = clamp(p90 * 2.8, 0.0, 1.0);
  }

  let scalpRedness = 0.1;
  let scalpContrastVar = 0.1;
  if (skinCount > 0) {
    scalpRedness = clamp(0.5 * (crExcessSum / skinCount) + 0.5 * (rgExcessSum / skinCount), 0.0, 1.0);
    let skinMeanY = 0;
    for (let i = 0; i < skinYs.length; i++) skinMeanY += skinYs[i];
    skinMeanY /= skinCount;
    let skinVar = 0;
    for (let i = 0; i < skinYs.length; i++) {
      const d = skinYs[i] - skinMeanY;
      skinVar += d * d;
    }
    scalpContrastVar = clamp(Math.sqrt(skinVar / skinCount) * 3.5, 0.0, 1.0);
  }

  let upperHairCount = 0;
  const upperTotal = (52 - 12) * (104 - 24);
  for (let row = 12; row < 52; row++) {
    for (let col = 24; col < 104; col++) {
      if (skinMask[row * IMG_SIZE + col] === 0) upperHairCount++;
    }
  }
  const upperCrownCoverage = upperHairCount / upperTotal;

  return [
    hairCoverage,
    scalpExposure,
    strandTextureEnergy,
    highFreqDensity,
    hairDarknessRichness,
    scalpRedness,
    scalpContrastVar,
    hairUniformity,
    upperCrownCoverage,
    edgeSharpness,
  ];
}

function deterministicFallbackFeatures(input: string): number[] {
  let h = 2166136261;
  const sample = input.slice(0, 512);
  for (let i = 0; i < sample.length; i++) {
    h ^= sample.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const unit = (shift: number) => (((h >>> shift) & 0xff) / 255) * 0.4 + 0.35;
  const cov = unit(0);
  return [
    cov,
    1 - cov,
    unit(4),
    unit(8),
    unit(12),
    0.25,
    0.25,
    unit(16),
    cov,
    unit(20),
  ];
}

async function extractViewFeatures(imageInput: string): Promise<number[]> {
  const rgba = await decodeTo128Rgba(imageInput);
  if (rgba) {
    return extractViewFeaturesFromRgba128(rgba);
  }
  return deterministicFallbackFeatures(imageInput);
}

// ─── Pure-TS MLP Forward Pass (Exact Parity with HairAnalyzerNet ONNX) ────────
function linear(x: number[], W: number[][], b: number[]): number[] {
  const out = new Array<number>(W.length);
  for (let i = 0; i < W.length; i++) {
    let sum = b[i];
    const row = W[i];
    for (let j = 0; j < x.length; j++) {
      sum += row[j] * x[j];
    }
    out[i] = sum;
  }
  return out;
}

function layerNorm(x: number[], gamma: number[], beta: number[], eps = 1e-5): number[] {
  let mean = 0;
  for (let i = 0; i < x.length; i++) mean += x[i];
  mean /= x.length;

  let variance = 0;
  for (let i = 0; i < x.length; i++) {
    const d = x[i] - mean;
    variance += d * d;
  }
  variance /= x.length;

  const invStd = 1 / Math.sqrt(variance + eps);
  const out = new Array<number>(x.length);
  for (let i = 0; i < x.length; i++) {
    out[i] = ((x[i] - mean) * invStd) * gamma[i] + beta[i];
  }
  return out;
}

function silu(x: number[]): number[] {
  return x.map((v) => v / (1 + Math.exp(-v)));
}

function sigmoid(x: number[]): number[] {
  return x.map((v) => 1 / (1 + Math.exp(-v)));
}

function forwardHairNet(standardized30: number[]): number[] {
  const h1 = silu(layerNorm(linear(standardized30, W1, B1), LN1_W, LN1_B));
  const h2 = silu(layerNorm(linear(h1, W2, B2), LN2_W, LN2_B));
  return sigmoid(linear(h2, W3, B3));
}

export function generateGraph(base: number, future: number): number[] {
  return Array.from({ length: 12 }, (_, i) => {
    const progress = i / 11;
    const eased = 1 - Math.pow(1 - progress, 2);
    return round1(base + (future - base) * eased);
  });
}

export async function analyzeHairImagesClient({
  frontImage,
  sideImage,
  topImage,
}: {
  frontImage: string;
  sideImage: string;
  topImage: string;
}): Promise<HairAnalysisResult> {
  const [fFeat, sFeat, tFeat] = await Promise.all([
    extractViewFeatures(frontImage),
    extractViewFeatures(sideImage),
    extractViewFeatures(topImage),
  ]);

  const rawFeatures = [...fFeat, ...sFeat, ...tFeat];
  const standardized = rawFeatures.map(
    (val, idx) => (val - FEATURE_MEAN[idx]) / FEATURE_STD[idx],
  );

  const scores = forwardHairNet(standardized);

  const Present = {} as HairMetricsMap;
  const Future = {} as HairMetricsMap;

  for (let i = 0; i < METRIC_KEYS.length; i++) {
    const key = METRIC_KEYS[i];
    const pVal = round1(clamp(3.0 + scores[i] * 4.0, 3.0, 7.0));
    const fVal = round1(
      clamp(4.0 + scores[i + METRIC_KEYS.length] * 5.0, Math.min(pVal + 1.0, 9.0), 9.0),
    );
    Present[key] = pVal;
    Future[key] = fVal;
  }

  const graph = generateGraph(Present['Overall Hair'], Future['Overall Hair']);

  return {
    Present,
    Future,
    graph,
    modelName: HAIR_MODEL_NAME,
  };
}

export async function analyzeMilestonePhotoClient(
  imageBase64: string,
  previousPresentData: Partial<HairMetricsMap> | null | undefined,
  currentDay: number,
): Promise<{ scores: HairMetricsMap; improvementMetric: string }> {
  const analysis = await analyzeHairImagesClient({
    frontImage: imageBase64,
    sideImage: imageBase64,
    topImage: imageBase64,
  });

  const currentOverall = analysis.Present['Overall Hair'];
  const currentDensity = analysis.Present.Density;
  const currentScalp = analysis.Present['Scalp Health'];

  if (previousPresentData && typeof previousPresentData['Overall Hair'] === 'number') {
    const delta = round1(currentOverall - previousPresentData['Overall Hair']);
    const sign = delta >= 0 ? '+' : '';
    return {
      scores: analysis.Present,
      improvementMetric: `Day ${currentDay} local scan: Overall ${currentOverall}/10 (${sign}${delta} vs baseline), Density ${currentDensity}/10, Scalp Health ${currentScalp}/10.`,
    };
  }

  return {
    scores: analysis.Present,
    improvementMetric: `Day ${currentDay} local scan: Overall ${currentOverall}/10, Density ${currentDensity}/10, Scalp Health ${currentScalp}/10.`,
  };
}
