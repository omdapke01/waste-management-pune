from __future__ import annotations

from contextlib import asynccontextmanager

import pandas as pd
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from prophet import Prophet

from app.core.model_store import ModelStore
from app.schemas import (
    ClimateForecastPoint,
    ClimateForecastRequest,
    ClimateForecastResponse,
    DiseaseRiskRequest,
    DiseaseRiskResponse,
    ExplainRiskRequest,
    ExplainRiskResponse,
    WasteAnalyzeRequest,
    WasteAnalyzeResponse,
)

model_store = ModelStore()


@asynccontextmanager
async def lifespan(_: FastAPI):
    try:
        model_store.load()
    except FileNotFoundError:
        # Service still starts for non-model endpoints; inference endpoints will return actionable errors.
        pass
    yield


app = FastAPI(title="Smart City ML Service", version="0.2.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
async def health() -> dict:
    return {
        "status": "ok",
        "service": "ml-service",
        "model_loaded": model_store.model is not None,
    }


@app.post("/predict/climate", response_model=ClimateForecastResponse)
async def predict_climate(request: ClimateForecastRequest) -> ClimateForecastResponse:
    if len(request.series) < 10:
        raise HTTPException(status_code=400, detail="At least 10 historical points are required.")

    history = pd.DataFrame([{"ds": p.ds, "y": p.y} for p in request.series])
    history["ds"] = pd.to_datetime(history["ds"])
    history = history.sort_values("ds").dropna()

    model = Prophet(daily_seasonality=True, weekly_seasonality=True, yearly_seasonality=True)
    model.fit(history)

    future = model.make_future_dataframe(periods=request.periods, freq="D")
    forecast = model.predict(future)
    future_only = forecast.tail(request.periods)[["ds", "yhat", "yhat_lower", "yhat_upper"]]

    points = [
        ClimateForecastPoint(
            ds=row.ds.date(),
            yhat=float(row.yhat),
            yhat_lower=float(row.yhat_lower),
            yhat_upper=float(row.yhat_upper),
        )
        for row in future_only.itertuples(index=False)
    ]
    return ClimateForecastResponse(forecast_days=request.periods, forecast=points)


@app.post("/predict/disease-risk", response_model=DiseaseRiskResponse)
async def predict_disease_risk(request: DiseaseRiskRequest) -> DiseaseRiskResponse:
    if model_store.model is None:
        raise HTTPException(
            status_code=503,
            detail="Disease risk model is not loaded. Train artifacts first.",
        )

    features = request.features.model_dump()
    prediction, confidence = model_store.predict(features)
    label = model_store.risk_label(prediction)

    return DiseaseRiskResponse(
        risk_label=label,
        predicted_value=prediction,
        confidence_score=confidence,
    )


@app.post("/explain/risk", response_model=ExplainRiskResponse)
async def explain_risk(request: ExplainRiskRequest) -> ExplainRiskResponse:
    if model_store.model is None or model_store.explainer is None:
        raise HTTPException(
            status_code=503,
            detail="Explainability model is not loaded. Train artifacts first.",
        )

    prediction, top_factors = model_store.explain(request.features.model_dump(), top_k=3)
    return ExplainRiskResponse(prediction=prediction, top_factors=top_factors)


@app.post("/analyze/waste", response_model=WasteAnalyzeResponse)
async def analyze_waste(_: WasteAnalyzeRequest) -> WasteAnalyzeResponse:
    # Placeholder for YOLOv8 integration; returns a stable response contract.
    return WasteAnalyzeResponse(
        detections=[],
        metadata={
            "status": "placeholder",
            "message": "YOLOv8 inference pipeline will be integrated in a later phase.",
        },
    )
