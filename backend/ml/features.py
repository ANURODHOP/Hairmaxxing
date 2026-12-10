"""
features.py — Deterministic 128x128 Computer Vision feature extractor for hair analysis.
Produces 10 normalized [0, 1] features per view (30 total across front, side, top).
The exact same math is implemented in backend/services/hairModel.js for in-process Node inference.
"""

import base64
import io
import numpy as np
from PIL import Image

IMG_SIZE = 128

VIEW_FEATURE_NAMES = [
    "hair_coverage",
    "scalp_exposure",
    "strand_texture_energy",
    "high_freq_density",
    "hair_darkness_richness",
    "scalp_redness",
    "scalp_contrast_var",
    "hair_uniformity",
    "upper_crown_coverage",
    "edge_sharpness",
]


def decode_image_to_rgb_array(image_input) -> np.ndarray:
    """Decode base64 string, bytes, or PIL Image to a (128, 128, 3) float32 RGB array."""
    if isinstance(image_input, Image.Image):
        img = image_input.convert("RGB")
    elif isinstance(image_input, (bytes, bytearray)):
        img = Image.open(io.BytesIO(image_input)).convert("RGB")
    elif isinstance(image_input, str):
        b64 = image_input.split(",", 1)[1] if "," in image_input else image_input
        img = Image.open(io.BytesIO(base64.b64decode(b64))).convert("RGB")
    else:
        raise ValueError("Unsupported image input type")

    img = img.resize((IMG_SIZE, IMG_SIZE), Image.Resampling.BILINEAR)
    return np.asarray(img, dtype=np.float32)


def extract_view_features(rgb: np.ndarray) -> np.ndarray:
    """Extract 10 normalized [0, 1] features from a (128, 128, 3) RGB float32 array."""
    r = rgb[:, :, 0]
    g = rgb[:, :, 1]
    b = rgb[:, :, 2]

    # Luminance & YCbCr chroma channels
    y = 0.299 * r + 0.587 * g + 0.114 * b
    cb = 128.0 - 0.168736 * r - 0.331264 * g + 0.5 * b
    cr = 128.0 + 0.5 * r - 0.418688 * g - 0.081312 * b

    # Simple Sobel-like gradient magnitude on luminance (interior pixels)
    gx = np.zeros_like(y)
    gy = np.zeros_like(y)
    gx[1:-1, 1:-1] = np.abs(y[1:-1, 2:] - y[1:-1, :-2]) * 0.5
    gy[1:-1, 1:-1] = np.abs(y[2:, 1:-1] - y[:-2, 1:-1]) * 0.5
    grad = np.clip((gx + gy) / 255.0, 0.0, 1.0)

    max_c = np.maximum(np.maximum(r, g), b)
    min_c = np.minimum(np.minimum(r, g), b)
    chroma = max_c - min_c

    # Skin / exposed scalp mask
    skin_ycbcr = (y > 70.0) & (cb >= 77.0) & (cb <= 128.0) & (cr >= 132.0) & (cr <= 178.0)
    bright_smooth_scalp = (y > 165.0) & (chroma < 35.0) & (grad < 0.05)
    skin_mask = skin_ycbcr | bright_smooth_scalp

    # Center-upper ROI: rows [12..96], cols [19..109]
    r0, r1 = 12, 96
    c0, c1 = 19, 109
    roi_skin = skin_mask[r0:r1, c0:c1]
    roi_hair = ~roi_skin
    roi_y = y[r0:r1, c0:c1] / 255.0
    roi_grad = grad[r0:r1, c0:c1]
    roi_r = r[r0:r1, c0:c1]
    roi_g = g[r0:r1, c0:c1]
    roi_cr = cr[r0:r1, c0:c1]

    total_roi = float(roi_skin.size)
    hair_count = float(np.sum(roi_hair))
    skin_count = float(np.sum(roi_skin))

    hair_coverage = hair_count / total_roi
    scalp_exposure = skin_count / total_roi

    if hair_count > 0:
        hair_grads = roi_grad[roi_hair]
        hair_y = roi_y[roi_hair]
        strand_texture_energy = float(np.clip(np.mean(hair_grads) * 4.5, 0.0, 1.0))
        high_freq_density = float(np.mean(hair_grads > 0.055))
        hair_darkness_richness = float(np.clip(1.0 - np.mean(hair_y), 0.0, 1.0))
        hair_uniformity = float(np.clip(1.0 - np.std(hair_y) * 2.2, 0.0, 1.0))
        p90 = float(np.percentile(hair_grads, 90))
        edge_sharpness = float(np.clip(p90 * 2.8, 0.0, 1.0))
    else:
        strand_texture_energy = 0.05
        high_freq_density = 0.05
        hair_darkness_richness = 0.1
        hair_uniformity = 0.2
        edge_sharpness = 0.05

    if skin_count > 0:
        cr_excess = np.clip((roi_cr[roi_skin] - 134.0) / 36.0, 0.0, 1.0)
        rg_excess = np.clip((roi_r[roi_skin] - roi_g[roi_skin]) / 60.0, 0.0, 1.0)
        scalp_redness = float(np.clip(0.5 * np.mean(cr_excess) + 0.5 * np.mean(rg_excess), 0.0, 1.0))
        scalp_contrast_var = float(np.clip(np.std(roi_y[roi_skin]) * 3.5, 0.0, 1.0))
    else:
        scalp_redness = 0.1
        scalp_contrast_var = 0.1

    # Upper crown / hairline band: rows [12..52], cols [24..104]
    upper_hair = ~skin_mask[12:52, 24:104]
    upper_crown_coverage = float(np.mean(upper_hair))

    return np.array(
        [
            hair_coverage,
            scalp_exposure,
            strand_texture_energy,
            high_freq_density,
            hair_darkness_richness,
            scalp_redness,
            scalp_contrast_var,
            hair_uniformity,
            upper_crown_coverage,
            edge_sharpness,
        ],
        dtype=np.float32,
    )


def extract_three_view_features(front_input, side_input, top_input) -> np.ndarray:
    """Extract concatenated 30-dim feature vector from front, side, and top images."""
    f_feat = extract_view_features(decode_image_to_rgb_array(front_input))
    s_feat = extract_view_features(decode_image_to_rgb_array(side_input))
    t_feat = extract_view_features(decode_image_to_rgb_array(top_input))
    return np.concatenate([f_feat, s_feat, t_feat], axis=0)
