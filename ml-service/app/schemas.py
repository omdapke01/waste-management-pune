from __future__ import annotations

from datetime import date, datetime
from typing import Any

from pydantic import BaseModel, Field


class ClimatePoint(BaseModel):
    ds: date
    y: float = Field(..., description="Observed climate metric value.")


class ClimateForecastRequest(BaseModel):
    series: list[ClimatePoint]
    periods: int = Field(default=30, ge=1, le=180)


class ClimateForecastPoint(BaseModel):
    ds: date
    yhat: float
    yhat_lower: float
    yhat_upper: float


class ClimateForecastResponse(BaseModel):
    forecast_days: int
    forecast: list[ClimateForecastPoint]


class DiseaseRiskFeatureVector(BaseModel):
    rainfall_mm: float
    Rainfall_Lag_1Month: float
    avg_aqi: float
    dengue_cases: float
    malaria_cases: float
    Water_Logging_Index: float
    Waste_Density_Score: float


class DiseaseRiskRequest(BaseModel):
    features: DiseaseRiskFeatureVector


class DiseaseRiskResponse(BaseModel):
    risk_label: str
    predicted_value: float
    confidence_score: float


class ExplainRiskRequest(BaseModel):
    features: DiseaseRiskFeatureVector


class ExplanationItem(BaseModel):
    feature: str
    contribution: float
    contribution_percent: float


class ExplainRiskResponse(BaseModel):
    prediction: float
    top_factors: list[ExplanationItem]


class WasteAnalyzeRequest(BaseModel):
    image_base64: str = Field(..., description="Base64 image payload.")
    source: str = Field(default="unknown")
    requested_at: datetime | None = None


class BoundingBox(BaseModel):
    label: str
    confidence: float
    x_min: float
    y_min: float
    x_max: float
    y_max: float


class WasteAnalyzeResponse(BaseModel):
    detections: list[BoundingBox]
    metadata: dict[str, Any]
