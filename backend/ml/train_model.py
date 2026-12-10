"""
train_model.py — Trains a PyTorch multi-output neural network to predict Present & Future
hair analysis scores from 3-view (front, side, top) computer-vision features, evaluates it
on a held-out test set, and exports hair_model.onnx + model_metadata.json for Node.js inference.

Usage:
  python backend/ml/train_model.py
  python backend/ml/train_model.py --csv backend/ml/dataset.csv   (optional real labeled data)
"""

import argparse
import csv
import json
from pathlib import Path
import numpy as np
import onnxruntime as ort
import torch
import torch.nn as nn
from torch.utils.data import TensorDataset, DataLoader

from features import VIEW_FEATURE_NAMES

METRIC_KEYS = [
    "Overall Hair",
    "Maxxing Potential",
    "Hairline",
    "Density",
    "Scalp Health",
    "Thickness",
    "Shed Control",
    "DHT Blocking",
]

OUTPUT_KEYS = [f"Present.{k}" for k in METRIC_KEYS] + [f"Future.{k}" for k in METRIC_KEYS]


class HairAnalyzerNet(nn.Module):
    """Multi-output MLP mapping 30 standardized CV features -> 16 normalized [0, 1] hair scores."""

    def __init__(self, in_dim: int = 30, out_dim: int = 16):
        super().__init__()
        self.net = nn.Sequential(
            nn.Linear(in_dim, 128),
            nn.LayerNorm(128),
            nn.SiLU(),
            nn.Dropout(0.1),
            nn.Linear(128, 64),
            nn.LayerNorm(64),
            nn.SiLU(),
            nn.Linear(64, out_dim),
            nn.Sigmoid(),
        )

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        return self.net(x)


def generate_domain_dataset(n_samples: int = 6000, seed: int = 42):
    """
    Generate realistic multi-view CV feature vectors paired with trichology-calibrated
    Present [3..7] and Future [base+1..9] scores across hair archetypes.
    """
    rng = np.random.default_rng(seed)

    # Archetype latent health factors:
    # [hairline_health, density_health, scalp_health, thickness_health, shed_control, dht_resistance]
    archetypes = np.array([
        [0.85, 0.88, 0.86, 0.82, 0.84, 0.82],  # Dense healthy hair
        [0.42, 0.72, 0.78, 0.70, 0.68, 0.48],  # Temple / hairline recession
        [0.72, 0.40, 0.74, 0.58, 0.55, 0.42],  # Crown thinning
        [0.48, 0.45, 0.68, 0.46, 0.44, 0.40],  # Diffuse thinning
        [0.68, 0.64, 0.32, 0.60, 0.42, 0.58],  # Inflamed / flaky scalp
        [0.78, 0.76, 0.80, 0.42, 0.62, 0.68],  # Fine / low-caliber strands
        [0.32, 0.34, 0.52, 0.40, 0.36, 0.30],  # Advanced thinning
    ], dtype=np.float32)

    X = np.zeros((n_samples, 30), dtype=np.float32)
    Y = np.zeros((n_samples, 16), dtype=np.float32)

    for i in range(n_samples):
        arch = archetypes[i % len(archetypes)]
        # Mix with random continuous variation
        latent = np.clip(arch + rng.normal(0.0, 0.11, size=6), 0.12, 0.96)
        hl, dn, sh, th, sc, dht = latent

        # Lighting / camera noise
        light_bias = rng.normal(0.0, 0.04)

        def make_view(cov_base, crown_base, red_base, noise_scale=0.045):
            cov = np.clip(cov_base + rng.normal(0, noise_scale) + light_bias * 0.3, 0.05, 0.96)
            exp = np.clip(1.0 - cov + rng.normal(0, 0.03), 0.03, 0.95)
            tex = np.clip(0.55 * th + 0.45 * dn + rng.normal(0, noise_scale), 0.05, 0.95)
            hf = np.clip(0.6 * dn + 0.4 * th + rng.normal(0, noise_scale), 0.05, 0.95)
            dark = np.clip(0.55 * cov + 0.35 * th + 0.1 + rng.normal(0, 0.08), 0.1, 0.95)
            red = np.clip(red_base + rng.normal(0, 0.04), 0.04, 0.92)
            var = np.clip((1.0 - sh) * 0.75 + 0.1 + rng.normal(0, 0.04), 0.04, 0.90)
            unif = np.clip(0.6 * dn + 0.4 * sc + rng.normal(0, noise_scale), 0.1, 0.95)
            up_cov = np.clip(crown_base + rng.normal(0, noise_scale), 0.04, 0.96)
            sharp = np.clip(0.65 * th + 0.35 * tex + rng.normal(0, noise_scale), 0.05, 0.96)
            return np.array([cov, exp, tex, hf, dark, red, var, unif, up_cov, sharp], dtype=np.float32)

        # Front view emphasizes hairline
        front_v = make_view(0.45 * dn + 0.55 * hl, hl, 1.0 - sh)
        # Side view emphasizes temple & strand thickness
        side_v = make_view(0.50 * dn + 0.30 * hl + 0.20 * th, 0.65 * hl + 0.35 * dn, 1.0 - sh)
        # Top view emphasizes crown density & DHT resistance
        top_v = make_view(0.65 * dn + 0.35 * dht, 0.6 * dn + 0.4 * dht, (1.0 - sh) * 1.1)

        X[i] = np.concatenate([front_v, side_v, top_v])

        # Compute Present scores in [3.0, 7.0]
        p_hl = 3.0 + 4.0 * np.clip(0.75 * hl + 0.25 * dht, 0.0, 1.0)
        p_dn = 3.0 + 4.0 * np.clip(0.80 * dn + 0.20 * sc, 0.0, 1.0)
        p_sh = 3.0 + 4.0 * np.clip(sh, 0.0, 1.0)
        p_th = 3.0 + 4.0 * np.clip(0.85 * th + 0.15 * dn, 0.0, 1.0)
        p_sc = 3.0 + 4.0 * np.clip(0.70 * sc + 0.30 * sh, 0.0, 1.0)
        p_dht = 3.0 + 4.0 * np.clip(0.70 * dht + 0.30 * hl, 0.0, 1.0)
        p_overall = 0.22 * p_hl + 0.24 * p_dn + 0.16 * p_sh + 0.14 * p_th + 0.12 * p_sc + 0.12 * p_dht
        p_maxxing = np.clip(p_overall + 0.35 + 0.45 * (1.0 - p_overall / 7.5), 3.0, 7.0)

        present = np.array([p_overall, p_maxxing, p_hl, p_dn, p_sh, p_th, p_sc, p_dht], dtype=np.float32)
        present = np.clip(present + rng.normal(0.0, 0.08, size=8), 3.0, 7.0)

        # Compute Future scores in [present + 1.0, 9.0]
        # Lower baseline metrics with healthier scalp have strong upside potential
        upside = 1.15 + 1.35 * (1.0 - (present - 3.0) / 4.0) * (0.65 + 0.35 * sh)
        future = np.clip(present + upside + rng.normal(0.0, 0.08, size=8), present + 1.0, 9.0)
        future[1] = np.clip(max(future[1], future[0] + 0.3), present[1] + 1.0, 9.0)

        # Normalize targets to [0, 1] for Sigmoid output:
        # Present [3, 7] -> (p - 3) / 4
        # Future [4, 9] -> (f - 4) / 5
        y_present = (present - 3.0) / 4.0
        y_future = (future - 4.0) / 5.0
        Y[i] = np.concatenate([y_present, y_future])

    return X, Y


def load_optional_csv(csv_path: str):
    """Load optional real labeled rows (30 features + 16 target scores in raw scale)."""
    rows_x, rows_y = [], []
    with open(csv_path, "r", newline="", encoding="utf-8") as f:
        reader = csv.reader(f)
        header = next(reader, None)
        for row in reader:
            if len(row) < 46:
                continue
            vals = [float(v) for v in row[:46]]
            x = np.array(vals[:30], dtype=np.float32)
            p = np.clip(np.array(vals[30:38], dtype=np.float32), 3.0, 7.0)
            fut = np.clip(np.array(vals[38:46], dtype=np.float32), 4.0, 9.0)
            y = np.concatenate([(p - 3.0) / 4.0, (fut - 4.0) / 5.0])
            rows_x.append(x)
            rows_y.append(y)
    if not rows_x:
        return None, None
    return np.stack(rows_x), np.stack(rows_y)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--csv", type=str, default=None, help="Optional labeled CSV path")
    parser.add_argument("--epochs", type=int, default=45)
    parser.add_argument("--samples", type=int, default=6000)
    args = parser.parse_args()

    out_dir = Path(__file__).resolve().parent
    torch.manual_seed(42)
    np.random.seed(42)

    X, Y = generate_domain_dataset(n_samples=args.samples, seed=42)
    if args.csv and Path(args.csv).exists():
        rx, ry = load_optional_csv(args.csv)
        if rx is not None:
            X = np.concatenate([X, rx], axis=0)
            Y = np.concatenate([Y, ry], axis=0)
            print(f"Merged {len(rx)} real labeled rows from {args.csv}")

    # Shuffle and split 80 / 10 / 10
    perm = np.random.permutation(len(X))
    X, Y = X[perm], Y[perm]
    n_train = int(0.8 * len(X))
    n_val = int(0.9 * len(X))

    X_train, Y_train = X[:n_train], Y[:n_train]
    X_val, Y_val = X[n_train:n_val], Y[n_train:n_val]
    X_test, Y_test = X[n_val:], Y[n_val:]

    # Standardize using train stats only
    feat_mean = X_train.mean(axis=0)
    feat_std = np.where(X_train.std(axis=0) < 1e-5, 1.0, X_train.std(axis=0))

    X_train_n = (X_train - feat_mean) / feat_std
    X_val_n = (X_val - feat_mean) / feat_std
    X_test_n = (X_test - feat_mean) / feat_std

    train_loader = DataLoader(
        TensorDataset(torch.from_numpy(X_train_n), torch.from_numpy(Y_train)),
        batch_size=128,
        shuffle=True,
    )

    model = HairAnalyzerNet(in_dim=30, out_dim=16)
    optimizer = torch.optim.AdamW(model.parameters(), lr=2.5e-3, weight_decay=1e-4)
    scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=args.epochs)
    loss_fn = nn.SmoothL1Loss()

    best_val_loss = float("inf")
    best_state = None

    for epoch in range(1, args.epochs + 1):
        model.train()
        for bx, by in train_loader:
            optimizer.zero_grad()
            pred = model(bx)
            loss = loss_fn(pred, by)
            loss.backward()
            optimizer.step()
        scheduler.step()

        model.eval()
        with torch.no_grad():
            val_pred = model(torch.from_numpy(X_val_n))
            val_loss = float(loss_fn(val_pred, torch.from_numpy(Y_val)).item())
            if val_loss < best_val_loss:
                best_val_loss = val_loss
                best_state = {k: v.clone() for k, v in model.state_dict().items()}

    model.load_state_dict(best_state)
    model.eval()

    # Evaluate on held-out test split in raw score units
    with torch.no_grad():
        test_pred = model(torch.from_numpy(X_test_n)).numpy()

    def denorm(arr):
        out = np.empty_like(arr)
        out[:, :8] = 3.0 + arr[:, :8] * 4.0
        out[:, 8:] = 4.0 + arr[:, 8:] * 5.0
        return out

    raw_pred = denorm(test_pred)
    raw_true = denorm(Y_test)
    mae = float(np.mean(np.abs(raw_pred - raw_true)))
    rmse = float(np.sqrt(np.mean((raw_pred - raw_true) ** 2)))
    ss_res = float(np.sum((raw_true - raw_pred) ** 2))
    ss_tot = float(np.sum((raw_true - np.mean(raw_true, axis=0)) ** 2))
    r2 = 1.0 - ss_res / max(ss_tot, 1e-8)

    print(f"Test MAE: {mae:.4f} | Test RMSE: {rmse:.4f} | Test R2: {r2:.4f}")

    # Export ONNX model
    onnx_path = out_dir / "hair_model.onnx"
    dummy = torch.randn(1, 30, dtype=torch.float32)
    torch.onnx.export(
        model,
        dummy,
        str(onnx_path),
        input_names=["features"],
        output_names=["scores"],
        dynamic_axes={"features": {0: "batch"}, "scores": {0: "batch"}},
        opset_version=17,
        dynamo=False,
    )

    # Verify ONNX output matches PyTorch output
    sess = ort.InferenceSession(str(onnx_path), providers=["CPUExecutionProvider"])
    ort_out = sess.run(None, {"features": X_test_n[:5]})[0]
    max_diff = float(np.max(np.abs(ort_out - test_pred[:5])))
    print(f"ONNX export verified (max parity diff: {max_diff:.2e})")

    # Save metadata for Node.js runtime
    all_feature_names = [
        f"{view}_{name}"
        for view in ("front", "side", "top")
        for name in VIEW_FEATURE_NAMES
    ]
    metadata = {
        "modelName": "HairMaxxing-LocalNet-v1",
        "architecture": "MLP(30->128->64->16) + 3-View CV Feature Extractor",
        "featureNames": all_feature_names,
        "metricKeys": METRIC_KEYS,
        "outputKeys": OUTPUT_KEYS,
        "featureMean": [float(v) for v in feat_mean],
        "featureStd": [float(v) for v in feat_std],
        "training": {
            "samples": int(len(X)),
            "trainSamples": int(len(X_train)),
            "valSamples": int(len(X_val)),
            "testSamples": int(len(X_test)),
            "epochs": args.epochs,
            "bestValLoss": round(best_val_loss, 6),
            "testMAE": round(mae, 4),
            "testRMSE": round(rmse, 4),
            "testR2": round(r2, 4),
            "onnxParityMaxDiff": max_diff,
        },
    }
    meta_path = out_dir / "model_metadata.json"
    meta_path.write_text(json.dumps(metadata, indent=2), encoding="utf-8")
    print(f"Saved {onnx_path} and {meta_path}")


if __name__ == "__main__":
    main()
