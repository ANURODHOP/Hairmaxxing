"""
export_ts_weights.py — Exports the trained HairAnalyzerNet weights from hair_model.onnx
and model_metadata.json into myApp/src/ml/hairModelWeights.ts for zero-backend client inference.
"""

import json
from pathlib import Path
import onnx
from onnx import numpy_helper


def main():
    ml_dir = Path(__file__).resolve().parent
    repo_root = ml_dir.parent.parent
    out_file = repo_root / "myApp" / "src" / "ml" / "hairModelWeights.ts"
    out_file.parent.mkdir(parents=True, exist_ok=True)

    model = onnx.load(str(ml_dir / "hair_model.onnx"))
    meta = json.loads((ml_dir / "model_metadata.json").read_text(encoding="utf-8"))
    init = {t.name: numpy_helper.to_array(t) for t in model.graph.initializer}

    def fmt_arr(arr):
        return json.dumps([[round(float(v), 6) for v in row] for row in arr]) if arr.ndim == 2 else json.dumps(
            [round(float(v), 6) for v in arr]
        )

    ts_content = f"""// Auto-generated from backend/ml/hair_model.onnx via backend/ml/export_ts_weights.py
// Model: {meta["modelName"]} ({meta["architecture"]})

export const HAIR_MODEL_NAME = {json.dumps(meta["modelName"])};
export const METRIC_KEYS = {json.dumps(meta["metricKeys"])} as const;
export const FEATURE_MEAN: number[] = {json.dumps([round(float(v), 6) for v in meta["featureMean"]])};
export const FEATURE_STD: number[] = {json.dumps([round(float(v), 6) for v in meta["featureStd"]])};

export const W1: number[][] = {fmt_arr(init["net.0.weight"])};
export const B1: number[] = {fmt_arr(init["net.0.bias"])};
export const LN1_W: number[] = {fmt_arr(init["net.1.weight"])};
export const LN1_B: number[] = {fmt_arr(init["net.1.bias"])};

export const W2: number[][] = {fmt_arr(init["net.4.weight"])};
export const B2: number[] = {fmt_arr(init["net.4.bias"])};
export const LN2_W: number[] = {fmt_arr(init["net.5.weight"])};
export const LN2_B: number[] = {fmt_arr(init["net.5.bias"])};

export const W3: number[][] = {fmt_arr(init["net.7.weight"])};
export const B3: number[] = {fmt_arr(init["net.7.bias"])};
"""

    out_file.write_text(ts_content, encoding="utf-8")
    print(f"Exported client-side weights to {out_file} ({out_file.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
