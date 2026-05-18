from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
import shap


class ModelStore:
    def __init__(self, artifact_dir: str | Path = "artifacts") -> None:
        self.artifact_dir = Path(artifact_dir)
        self.model_path = self.artifact_dir / "rf_disease_risk_model.joblib"
        self.metadata_path = self.artifact_dir / "rf_disease_risk_metadata.json"
        self.model = None
        self.metadata: dict[str, Any] = {}
        self.explainer = None

    def load(self) -> None:
        if not self.model_path.exists() or not self.metadata_path.exists():
            raise FileNotFoundError(
                "Model artifacts not found. Run train_random_forest.py first."
            )
        self.model = joblib.load(self.model_path)
        self.metadata = json.loads(self.metadata_path.read_text(encoding="utf-8"))
        self.explainer = shap.TreeExplainer(self.model)

    @property
    def feature_columns(self) -> list[str]:
        return self.metadata.get("feature_columns", [])

    def predict(self, features: dict[str, float]) -> tuple[float, float]:
        frame = pd.DataFrame([[features[c] for c in self.feature_columns]], columns=self.feature_columns)
        prediction = float(self.model.predict(frame)[0])
        tree_preds = np.array([est.predict(frame)[0] for est in self.model.estimators_], dtype=float)
        std = float(np.std(tree_preds))
        confidence = float(np.exp(-std / (abs(prediction) + 1.0)))
        return prediction, max(0.0, min(1.0, confidence))

    def risk_label(self, predicted_value: float) -> str:
        thresholds = self.metadata.get("risk_thresholds", {})
        low_max = float(thresholds.get("low_max", 0.0))
        medium_max = float(thresholds.get("medium_max", low_max))
        if predicted_value <= low_max:
            return "Low"
        if predicted_value <= medium_max:
            return "Medium"
        return "Critical"

    def explain(self, features: dict[str, float], top_k: int = 3) -> tuple[float, list[dict[str, float]]]:
        frame = pd.DataFrame([[features[c] for c in self.feature_columns]], columns=self.feature_columns)
        prediction = float(self.model.predict(frame)[0])
        shap_values = self.explainer.shap_values(frame)

        values = np.array(shap_values[0], dtype=float)
        total_abs = float(np.sum(np.abs(values))) or 1.0

        factor_rows: list[dict[str, float]] = []
        for feature_name, contribution in zip(self.feature_columns, values):
            factor_rows.append(
                {
                    "feature": feature_name,
                    "contribution": float(contribution),
                    "contribution_percent": float(abs(contribution) / total_abs * 100.0),
                }
            )
        factor_rows.sort(key=lambda row: abs(row["contribution"]), reverse=True)
        return prediction, factor_rows[:top_k]
