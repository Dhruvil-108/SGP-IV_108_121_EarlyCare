from __future__ import annotations

from pathlib import Path
from typing import Any, Dict

import numpy as np
import pandas as pd

from services.future_risk_base import ProgressiveRiskModelBase, RiskModelConfig


MODEL_PATH = Path(__file__).resolve().parent / "models" / "heart_disease_future_risk.joblib"


def _sigmoid(values: np.ndarray, midpoint: float, steepness: float) -> np.ndarray:
    return 1.0 / (1.0 + np.exp(-steepness * (values - midpoint)))


def _piecewise_score(values: np.ndarray, anchors: list[tuple[float, float]]) -> np.ndarray:
    ordered = sorted(anchors, key=lambda item: item[0])
    xs = np.array([item[0] for item in ordered], dtype=float)
    ys = np.array([item[1] for item in ordered], dtype=float)
    return np.interp(values, xs, ys, left=ys[0], right=ys[-1])


def _generate_synthetic_data(rng: np.random.Generator, n_samples: int) -> pd.DataFrame:
    age = np.clip(rng.normal(52, 14, n_samples), 20, 90)
    total_cholesterol = np.clip(rng.normal(205, 40, n_samples), 120, 360)
    systolic_bp = np.clip(rng.normal(126, 16, n_samples), 90, 220)
    resting_hr = np.clip(rng.normal(74, 11, n_samples), 45, 130)
    cholesterol_ratio = total_cholesterol / 240.0

    age_score = _piecewise_score(age, [(25, 10), (35, 20), (45, 32), (55, 45), (65, 60), (75, 72), (85, 84)])
    cholesterol_score = _piecewise_score(total_cholesterol, [(160, 10), (190, 22), (220, 40), (250, 60), (300, 80), (340, 90), (360, 95)])
    sbp_score = _piecewise_score(systolic_bp, [(110, 10), (120, 18), (130, 30), (140, 48), (150, 68), (160, 80), (180, 92)])
    hr_score = _piecewise_score(resting_hr, [(50, 10), (60, 20), (70, 35), (80, 55), (90, 72), (100, 84), (115, 92)])

    progression = (
        0.15 * age_score
        + 0.30 * cholesterol_score
        + 0.30 * sbp_score
        + 0.20 * hr_score
        + 0.05 * np.clip(cholesterol_ratio * 100.0, 0, 100)
    )

    risk_score = np.clip(progression + rng.normal(0, 2.4, n_samples), 0, 100)

    return pd.DataFrame(
        {
            "age": age,
            "total_cholesterol": total_cholesterol,
            "resting_hr": resting_hr,
            "systolic_bp": systolic_bp,
            "risk_score": risk_score,
        }
    )


def _self_test_cases() -> Dict[str, Dict[str, Any]]:
    return {
        "low_risk_baseline": {
            "age": 24,
            "total_cholesterol": 155,
            "systolic_bp": 102,
            "resting_hr": 56,
            "expected_level": "Low",
        },
        "moderate_risk_progression": {
            "age": 46,
            "total_cholesterol": 198,
            "systolic_bp": 126,
            "expected_level": "Moderate",
        },
        "high_risk_progression": {
            "age": 58,
            "total_cholesterol": 232,
            "systolic_bp": 140,
            "expected_level": "High",
        },
        "critical_risk_progression": {
            "age": 68,
            "total_cholesterol": 272,
            "systolic_bp": 156,
            "expected_level": "Critical",
        },
    }


class HeartDiseaseRiskModel(ProgressiveRiskModelBase):
    def __init__(self, random_state: int = 42) -> None:
        config = RiskModelConfig(
            name="heart_disease",
            model_path=MODEL_PATH,
            features=(
                "age",
                "total_cholesterol",
                "systolic_bp",
                "resting_hr",
            ),
            defaults={
                "age": 48.0,
                "total_cholesterol": 190.0,
                "systolic_bp": 120.0,
                "resting_hr": 72.0,
            },
            aliases={
                "cholesterol": "total_cholesterol",
                "serum_cholesterol": "total_cholesterol",
                "ldl": "total_cholesterol",
                "ldl_cholesterol": "ldl",
                "pulse_rate": "resting_hr",
                "heart_rate": "resting_hr",
                "max_heart_rate": "resting_hr",
                "resting_heart_rate": "resting_hr",
            },
            synthetic_generator=_generate_synthetic_data,
            self_test_cases=_self_test_cases,
            primary_feature_for_monotonicity="total_cholesterol",
        )
        super().__init__(config=config, random_state=random_state)


_MODEL = HeartDiseaseRiskModel()


def train_model(n_samples: int = 7000) -> Dict[str, Dict[str, float]]:
    return _MODEL.train_model(n_samples=n_samples)


def save_model(path: str | Path = MODEL_PATH) -> Path:
    return _MODEL.save_model(Path(path))


def load_model(path: str | Path = MODEL_PATH) -> None:
    _MODEL.load_model(Path(path))


def predict_risk(input_dict: Dict[str, Any]) -> Dict[str, Any]:
    return _MODEL.predict_risk(input_dict)


def run_self_tests() -> Dict[str, Any]:
    return _MODEL.run_self_tests()


if __name__ == "__main__":
    metrics = train_model(n_samples=7000)
    saved_path = save_model()
    print("Trained metrics:", metrics)
    print("Saved model:", saved_path)
    print(
        "Sample prediction:",
        predict_risk(
            {
                "age": 54,
                "total_cholesterol": 220,
                "systolic_bp": 134,
                "resting_hr": 78,
            }
        ),
    )
    print("Self-tests:", run_self_tests())
