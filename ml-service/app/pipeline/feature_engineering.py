from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import Iterable

import numpy as np
import pandas as pd
import xarray as xr


CITY_COORDS = {
    "Ahmedabad": (23.0225, 72.5714, "Gujarat"),
    "Bangalore": (12.9716, 77.5946, "Karnataka"),
    "Bengaluru": (12.9716, 77.5946, "Karnataka"),
    "Chennai": (13.0827, 80.2707, "Tamil Nadu"),
    "Delhi": (28.6139, 77.2090, "Delhi"),
    "Hyderabad": (17.3850, 78.4867, "Telangana"),
    "Kolkata": (22.5726, 88.3639, "West Bengal"),
    "Mumbai": (19.0760, 72.8777, "Maharashtra"),
    "Pune": (18.5204, 73.8567, "Maharashtra"),
}

STATE_COORDS = {
    "Andhra Pradesh": (15.9129, 79.7400),
    "Arunachal Pradesh": (28.2180, 94.7278),
    "Assam": (26.2006, 92.9376),
    "Bihar": (25.0961, 85.3131),
    "Chattisgarh": (21.2787, 81.8661),
    "Chhattisgarh": (21.2787, 81.8661),
    "Delhi": (28.7041, 77.1025),
    "Goa": (15.2993, 74.1240),
    "Gujarat": (22.2587, 71.1924),
    "Haryana": (29.0588, 76.0856),
    "Himachal Pradesh": (31.1048, 77.1734),
    "J & K": (33.7782, 76.5762),
    "Jharkhand": (23.6102, 85.2799),
    "Karnataka": (15.3173, 75.7139),
    "Kerala": (10.8505, 76.2711),
    "Lakshadweep": (10.5667, 72.6417),
    "Madhya Pradesh": (22.9734, 78.6569),
    "Maharashtra": (19.7515, 75.7139),
    "Meghalaya": (25.4670, 91.3662),
    "Tamil Nadu": (11.1271, 78.6569),
    "Telangana": (18.1124, 79.0193),
    "Tripura": (23.9408, 91.9882),
    "Uttarakhand": (30.0668, 79.0193),
    "Uttar Pradesh": (26.8467, 80.9462),
    "West Bengal": (22.9868, 87.8550),
}

MONTHLY_INDEX = pd.Index(range(1, 13), name="month")


@dataclass
class PipelineConfig:
    rainfall_files: tuple[str, ...] = ("rainfall_data.nc", "RFone_imd_rf_1x1_2024.nc")
    air_quality_file: str = "air_qaulity(2015-2020).csv"
    dengue_file: str = "dengue(2015-2025).csv"
    malaria_file: str = "malaria(2015-2025).csv"
    geo_round_decimals: int = 0
    mock_drainage_coefficient: float = 0.65


def _find_column(columns: Iterable[str], candidates: list[str]) -> str:
    canonical = {c.lower().strip(): c for c in columns}
    for candidate in candidates:
        if candidate.lower() in canonical:
            return canonical[candidate.lower()]
    for existing in columns:
        e = existing.lower().strip()
        if any(candidate.lower() in e for candidate in candidates):
            return existing
    raise KeyError(f"Could not match any of {candidates} in columns: {list(columns)}")


def _normalize_geo(df: pd.DataFrame, lat_col: str = "lat", lon_col: str = "lon", decimals: int = 0) -> pd.DataFrame:
    out = df.copy()
    out["geo_lat"] = out[lat_col].round(decimals)
    out["geo_lon"] = out[lon_col].round(decimals)
    return out


def _min_max(series: pd.Series) -> pd.Series:
    s = pd.to_numeric(series, errors="coerce")
    s_min = s.min()
    s_max = s.max()
    if pd.isna(s_min) or pd.isna(s_max) or s_max == s_min:
        return pd.Series(np.zeros(len(series)), index=series.index, dtype=float)
    return (s - s_min) / (s_max - s_min)


def _climatological_impute(df: pd.DataFrame, value_columns: list[str]) -> pd.DataFrame:
    out = df.copy()
    for col in value_columns:
        if col not in out.columns:
            continue
        out[col] = pd.to_numeric(out[col], errors="coerce")
        geo_month_mean = out.groupby(["geo_lat", "geo_lon", "month"])[col].transform("mean")
        month_mean = out.groupby("month")[col].transform("mean")
        global_mean = out[col].mean()
        out[col] = out[col].fillna(geo_month_mean).fillna(month_mean).fillna(global_mean)
    return out


def load_rainfall_monthly(base_dir: str | Path, files: tuple[str, ...]) -> pd.DataFrame:
    base_dir = Path(base_dir)
    monthly_frames: list[pd.DataFrame] = []

    for file_name in files:
        file_path = base_dir / file_name
        if not file_path.exists() or file_path.stat().st_size == 0:
            continue

        ds = xr.open_dataset(file_path)
        coord_map = {c.lower(): c for c in ds.coords}
        var_map = {v.lower(): v for v in ds.data_vars}

        time_name = coord_map.get("time")
        lat_name = coord_map.get("lat") or coord_map.get("latitude")
        lon_name = coord_map.get("lon") or coord_map.get("longitude")
        rain_name = (
            var_map.get("rainfall")
            or var_map.get("rf")
            or var_map.get("precip")
            or var_map.get("precipitation")
            or next(iter(ds.data_vars), None)
        )

        if not (time_name and lat_name and lon_name and rain_name):
            ds.close()
            continue

        rain_ds = ds[[rain_name]].rename({time_name: "time", lat_name: "lat", lon_name: "lon", rain_name: "rainfall"})
        rain_df = rain_ds.to_dataframe().reset_index()
        ds.close()

        rain_df["time"] = pd.to_datetime(rain_df["time"], errors="coerce")
        rain_df = rain_df.dropna(subset=["time", "lat", "lon"])
        rain_df["year"] = rain_df["time"].dt.year
        rain_df["month"] = rain_df["time"].dt.month
        rain_df["rainfall_mm"] = pd.to_numeric(rain_df["rainfall"], errors="coerce")

        monthly = (
            rain_df.groupby(["lat", "lon", "year", "month"], as_index=False)["rainfall_mm"]
            .sum(min_count=1)
            .sort_values(["year", "month"])
        )
        monthly_frames.append(monthly)

    if not monthly_frames:
        raise FileNotFoundError("No valid rainfall NetCDF data found.")

    combined = pd.concat(monthly_frames, ignore_index=True)
    return (
        combined.groupby(["lat", "lon", "year", "month"], as_index=False)["rainfall_mm"]
        .mean()
        .sort_values(["year", "month", "lat", "lon"])
    )


def load_air_quality_monthly(base_dir: str | Path, file_name: str) -> pd.DataFrame:
    file_path = Path(base_dir) / file_name
    df = pd.read_csv(file_path)

    date_col = _find_column(df.columns, ["date", "datetime"])
    city_col = _find_column(df.columns, ["city"])
    aqi_col = _find_column(df.columns, ["aqi"])

    df[date_col] = pd.to_datetime(df[date_col], errors="coerce")
    df = df.dropna(subset=[date_col, city_col])
    df["aqi"] = pd.to_numeric(df[aqi_col], errors="coerce")
    df["city"] = df[city_col].astype(str).str.strip()

    df["lat"] = df["city"].map(lambda x: CITY_COORDS.get(x, (np.nan, np.nan, None))[0])
    df["lon"] = df["city"].map(lambda x: CITY_COORDS.get(x, (np.nan, np.nan, None))[1])
    df["state"] = df["city"].map(lambda x: CITY_COORDS.get(x, (np.nan, np.nan, None))[2])
    df = df.dropna(subset=["lat", "lon"])

    df["year"] = df[date_col].dt.year
    df["month"] = df[date_col].dt.month
    return (
        df.groupby(["lat", "lon", "year", "month"], as_index=False)["aqi"]
        .mean()
        .rename(columns={"aqi": "avg_aqi"})
    )


def _load_disease_monthly(base_dir: str | Path, file_name: str, disease_name: str) -> pd.DataFrame:
    file_path = Path(base_dir) / file_name
    wide = pd.read_csv(file_path)
    state_col = _find_column(wide.columns, ["state", "states"])

    case_columns = [c for c in wide.columns if c.endswith("_Cases")]
    if not case_columns:
        raise ValueError(f"No *_Cases columns found in {file_name}")

    long = wide.melt(
        id_vars=[state_col],
        value_vars=case_columns,
        var_name="year_metric",
        value_name="cases",
    )
    long["year"] = long["year_metric"].str.extract(r"(\d{4})").astype(float).astype("Int64")
    long["cases"] = pd.to_numeric(long["cases"], errors="coerce").fillna(0)
    long["state"] = long[state_col].astype(str).str.strip()

    month_grid = pd.DataFrame({"month": MONTHLY_INDEX})
    long = long.dropna(subset=["year"]).merge(month_grid, how="cross")
    long["cases_monthly"] = long["cases"] / 12.0
    long["lat"] = long["state"].map(lambda x: STATE_COORDS.get(x, (np.nan, np.nan))[0])
    long["lon"] = long["state"].map(lambda x: STATE_COORDS.get(x, (np.nan, np.nan))[1])
    long = long.dropna(subset=["lat", "lon"])

    out = (
        long.groupby(["lat", "lon", "year", "month"], as_index=False)["cases_monthly"]
        .sum()
        .rename(columns={"cases_monthly": f"{disease_name}_cases"})
    )
    out["year"] = out["year"].astype(int)
    return out


def build_feature_engineering_layer(base_dir: str | Path, config: PipelineConfig | None = None) -> pd.DataFrame:
    cfg = config or PipelineConfig()

    rainfall = load_rainfall_monthly(base_dir, cfg.rainfall_files)
    air = load_air_quality_monthly(base_dir, cfg.air_quality_file)
    dengue = _load_disease_monthly(base_dir, cfg.dengue_file, "dengue")
    malaria = _load_disease_monthly(base_dir, cfg.malaria_file, "malaria")

    rainfall = _normalize_geo(rainfall, "lat", "lon", cfg.geo_round_decimals)
    air = _normalize_geo(air, "lat", "lon", cfg.geo_round_decimals)
    dengue = _normalize_geo(dengue, "lat", "lon", cfg.geo_round_decimals)
    malaria = _normalize_geo(malaria, "lat", "lon", cfg.geo_round_decimals)

    join_cols = ["geo_lat", "geo_lon", "year", "month"]
    merged = rainfall.merge(
        air[["avg_aqi", *join_cols]],
        on=join_cols,
        how="outer",
    )
    merged = merged.merge(
        dengue[[*join_cols, "dengue_cases"]],
        on=join_cols,
        how="outer",
    )
    merged = merged.merge(
        malaria[[*join_cols, "malaria_cases"]],
        on=join_cols,
        how="outer",
    )

    merged["lat"] = merged["lat"].fillna(merged["geo_lat"])
    merged["lon"] = merged["lon"].fillna(merged["geo_lon"])
    merged["year"] = pd.to_numeric(merged["year"], errors="coerce").astype("Int64")
    merged["month"] = pd.to_numeric(merged["month"], errors="coerce").astype("Int64")
    merged = merged.dropna(subset=["year", "month"]).copy()
    merged["year"] = merged["year"].astype(int)
    merged["month"] = merged["month"].astype(int)

    merged = _climatological_impute(
        merged,
        ["rainfall_mm", "avg_aqi", "dengue_cases", "malaria_cases"],
    )

    merged["disease_total"] = merged["dengue_cases"] + merged["malaria_cases"]
    merged = merged.sort_values(["geo_lat", "geo_lon", "year", "month"]).reset_index(drop=True)

    drainage_coefficient = np.clip(cfg.mock_drainage_coefficient, 0.05, 1.0)
    merged["Rainfall_Lag_1Month"] = (
        merged.groupby(["geo_lat", "geo_lon"])["rainfall_mm"].shift(1)
    )
    merged["Rainfall_Lag_1Month"] = merged["Rainfall_Lag_1Month"].fillna(
        merged.groupby(["geo_lat", "geo_lon", "month"])["rainfall_mm"].transform("mean")
    )
    merged["Rainfall_Lag_1Month"] = merged["Rainfall_Lag_1Month"].fillna(merged["rainfall_mm"])

    rainfall_norm = _min_max(merged["rainfall_mm"])
    lag_norm = _min_max(merged["Rainfall_Lag_1Month"])
    disease_norm = _min_max(merged["disease_total"])
    aqi_norm = _min_max(merged["avg_aqi"])

    merged["Water_Logging_Index"] = ((0.7 * rainfall_norm) + (0.3 * lag_norm)) * (1.0 / drainage_coefficient)
    merged["Waste_Density_Score"] = (0.45 * aqi_norm) + (0.35 * disease_norm) + (0.20 * rainfall_norm)

    ordered_columns = [
        "year",
        "month",
        "lat",
        "lon",
        "geo_lat",
        "geo_lon",
        "rainfall_mm",
        "Rainfall_Lag_1Month",
        "avg_aqi",
        "dengue_cases",
        "malaria_cases",
        "disease_total",
        "Water_Logging_Index",
        "Waste_Density_Score",
    ]
    existing = [c for c in ordered_columns if c in merged.columns]
    return merged[existing].reset_index(drop=True)

