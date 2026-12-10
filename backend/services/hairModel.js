const fs = require("fs");
const path = require("path");
const sharp = require("sharp");
const ort = require("onnxruntime-node");

const IMG_SIZE = 128;
const MODEL_PATH = path.join(__dirname, "..", "ml", "hair_model.onnx");
const META_PATH = path.join(__dirname, "..", "ml", "model_metadata.json");

let sessionPromise = null;
let metadataCache = null;

function getMetadata() {
  if (!metadataCache) {
    metadataCache = JSON.parse(fs.readFileSync(META_PATH, "utf-8"));
  }
  return metadataCache;
}

async function getSession() {
  if (!sessionPromise) {
    sessionPromise = ort.InferenceSession.create(MODEL_PATH, {
      executionProviders: ["cpu"],
    });
  }
  return sessionPromise;
}

function decodeBase64Buffer(imageInput) {
  if (Buffer.isBuffer(imageInput)) return imageInput;
  if (typeof imageInput !== "string" || !imageInput.trim()) {
    throw new Error("Invalid base64 image input");
  }
  const clean = imageInput.includes(",") ? imageInput.split(",", 2)[1] : imageInput;
  return Buffer.from(clean, "base64");
}

function round1(val) {
  return Math.round(val * 10) / 10;
}

function clamp(val, min, max) {
  return Math.min(Math.max(val, min), max);
}

/**
 * Extract the exact same 10 normalized [0, 1] CV features per view as backend/ml/features.py.
 */
async function extractViewFeatures(imageInput) {
  const buf = decodeBase64Buffer(imageInput);
  const { data } = await sharp(buf)
    .rotate()
    .removeAlpha()
    .toColorspace("srgb")
    .resize(IMG_SIZE, IMG_SIZE, { fit: "fill", kernel: sharp.kernel.lanczos3 })
    .raw()
    .toBuffer({ resolveWithObject: true });

  const totalPixels = IMG_SIZE * IMG_SIZE;
  const rArr = new Float32Array(totalPixels);
  const gArr = new Float32Array(totalPixels);
  const bArr = new Float32Array(totalPixels);
  const yArr = new Float32Array(totalPixels);
  const cbArr = new Float32Array(totalPixels);
  const crArr = new Float32Array(totalPixels);
  const chromaArr = new Float32Array(totalPixels);

  for (let i = 0; i < totalPixels; i++) {
    const r = data[i * 3];
    const g = data[i * 3 + 1];
    const b = data[i * 3 + 2];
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

  // Center-upper ROI: rows [12..96), cols [19..109)
  const r0 = 12;
  const r1 = 96;
  const c0 = 19;
  const c1 = 109;
  const totalRoi = (r1 - r0) * (c1 - c0);

  const hairGrads = [];
  const hairYs = [];
  const skinYs = [];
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

  // Upper crown / hairline band: rows [12..52), cols [24..104)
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

/**
 * Run local ONNX hair analysis on 3 base64 photos (front, side, top).
 * Returns { Present, Future, features, modelName }.
 */
async function analyzeHairImages({ frontImage, sideImage, topImage }) {
  const meta = getMetadata();
  const session = await getSession();

  const [frontFeat, sideFeat, topFeat] = await Promise.all([
    extractViewFeatures(frontImage),
    extractViewFeatures(sideImage),
    extractViewFeatures(topImage),
  ]);

  const rawFeatures = [...frontFeat, ...sideFeat, ...topFeat];
  const standardized = new Float32Array(rawFeatures.length);
  for (let i = 0; i < rawFeatures.length; i++) {
    standardized[i] = (rawFeatures[i] - meta.featureMean[i]) / meta.featureStd[i];
  }

  const inputTensor = new ort.Tensor("float32", standardized, [1, rawFeatures.length]);
  const outputs = await session.run({ features: inputTensor });
  const scores = outputs.scores.data;

  const Present = {};
  const Future = {};
  const keys = meta.metricKeys;

  for (let i = 0; i < keys.length; i++) {
    const key = keys[i];
    const pRaw = clamp(3.0 + scores[i] * 4.0, 3.0, 7.0);
    const pVal = round1(pRaw);
    const fRaw = clamp(4.0 + scores[i + keys.length] * 5.0, Math.min(pVal + 1.0, 9.0), 9.0);
    const fVal = round1(fRaw);
    Present[key] = pVal;
    Future[key] = fVal;
  }

  return {
    Present,
    Future,
    modelName: meta.modelName,
  };
}

/**
 * Evaluate a single milestone progress photo locally using the same CV + ONNX model.
 */
async function analyzeMilestonePhoto(imageBase64, previousPresentData, currentDay) {
  const analysis = await analyzeHairImages({
    frontImage: imageBase64,
    sideImage: imageBase64,
    topImage: imageBase64,
  });

  const currentOverall = analysis.Present["Overall Hair"];
  const currentDensity = analysis.Present["Density"];
  const currentScalp = analysis.Present["Scalp Health"];

  if (previousPresentData && typeof previousPresentData["Overall Hair"] === "number") {
    const prevOverall = previousPresentData["Overall Hair"];
    const delta = round1(currentOverall - prevOverall);
    const sign = delta >= 0 ? "+" : "";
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

module.exports = {
  analyzeHairImages,
  analyzeMilestonePhoto,
  extractViewFeatures,
};
