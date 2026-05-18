from __future__ import annotations

import argparse
import json
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import train_test_split

from app.pipeline.feature_engineering import build_feature_engineering_layer


DEFAULT_FEATURES = [
    "rainfall_mm",
    "Rainfall_Lag_1Month",
    "avg_aqi",
    "dengue_cases",
    "malaria_cases",
    "Water_Logging_Index",
    "Waste_Density_Score",
]


def train_random_forest(
    data_dir: Path,
    artifact_dir: Path,
    random_state: int = 42,
    n_estimators: int = 400,
) -> dict:
    artifact_dir.mkdir(parents=True, exist_ok=True)

    df = build_feature_engineering_layer(data_dir)
    if df.empty:
        raise ValueError("Feature engineering produced an empty dataset.")

    # Supervised target: predict next month's disease burden per geo cell.
    df = df.sort_values(["geo_lat", "geo_lon", "year", "month"]).reset_index(drop=True)
    df["target_disease_next_month"] = (
        df.groupby(["geo_lat", "geo_lon"])["disease_total"].shift(-1)
    )
    df = df.dropna(subset=["target_disease_next_month"]).copy()

    model_df = df[DEFAULT_FEATURES + ["target_disease_next_month"]].dropna().copy()
    if len(model_df) < 100:
        raise ValueError("Insufficient samples after preprocessing for robust training.")

    X = model_df[DEFAULT_FEATURES]
    y = model_df["target_disease_next_month"]

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=random_state
    )

    model = RandomForestRegressor(
        n_estimators=n_estimators,
        random_state=random_state,
        n_jobs=1,
        min_samples_leaf=2,
    )
    model.fit(X_train, y_train)

    pred_test = model.predict(X_test)
    metrics = {
        "mae": float(mean_absolute_error(y_test, pred_test)),
        "rmse": float(np.sqrt(mean_squared_error(y_test, pred_test))),
        "r2": float(r2_score(y_test, pred_test)),
        "train_rows": int(len(X_train)),
        "test_rows": int(len(X_test)),
    }

    full_pred = model.predict(X)
    q1, q2 = np.quantile(full_pred, [0.33, 0.66]).tolist()

    metadata = {
        "model_type": "RandomForestRegressor",
        "target": "target_disease_next_month",
        "feature_columns": DEFAULT_FEATURES,
        "risk_thresholds": {"low_max": float(q1), "medium_max": float(q2)},
        "random_state": random_state,
        "n_estimators": n_estimators,
        "metrics": metrics,
    }

    model_path = artifact_dir / "rf_disease_risk_model.joblib"
    metadata_path = artifact_dir / "rf_disease_risk_metadata.json"

    joblib.dump(model, model_path)
    metadata_path.write_text(json.dumps(metadata, indent=2), encoding="utf-8")
    return metadata


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Train Random Forest for civic disease risk.")
    parser.add_argument(
        "--data-dir",
        type=Path,
        default=Path("."),
        help="Directory containing the raw .csv and .nc datasets.",
    )
    parser.add_argument(
        "--artifact-dir",
        type=Path,
        default=Path("artifacts"),
        help="Directory to save trained model artifacts.",
    )
    parser.add_argument("--random-state", type=int, default=42)
    parser.add_argument("--n-estimators", type=int, default=400)
    return parser.parse_args()


if __name__ == "__main__":
    args = parse_args()
    result = train_random_forest(
        data_dir=args.data_dir,
        artifact_dir=args.artifact_dir,
        random_state=args.random_state,
        n_estimators=args.n_estimators,
    )
    print(json.dumps(result, indent=2))
