from __future__ import annotations

from pathlib import Path
from typing import Any, Dict

import numpy as np
import pandas as pd

from services.future_risk_base import ProgressiveRiskModelBase, RiskModelConfig


MODEL_PATH = Path(__file__).resolve().parent / "models" / "hypertension_future_risk.joblib"


def _sigmoid(values: np.ndarray, midpoint: float, steepness: float) -> np.ndarray:
    return 1.0 / (1.0 + np.exp(-steepness * (values - midpoint)))


def _piecewise_score(values: np.ndarray, anchors: list[tuple[float, float]]) -> np.ndarray:
    ordered = sorted(anchors, key=lambda item: item[0])
    xs = np.array([item[0] for item in ordered], dtype=float)
    ys = np.array([item[1] for item in ordered], dtype=float)
    return np.interp(values, xs, ys, left=ys[0], right=ys[-1])


def _generate_synthetic_data(rng: np.random.Generator, n_samples: int) -> pd.DataFrame:
    age = np.clip(rng.normal(50, 15, n_samples), 18, 92)
    bmi = np.clip(rng.normal(27, 5, n_samples), 16, 46)
    systolic_bp = np.clip(rng.normal(124, 17, n_samples), 90, 220)
    diastolic_bp = np.clip(rng.normal(78, 11, n_samples), 52, 135)
    bp_ratio = systolic_bp / 140.0

    sbp_score = _piecewise_score(systolic_bp, [(110, 10), (120, 20), (130, 35), (140, 60), (150, 78), (160, 90), (180, 96)])
    dbp_score = _piecewise_score(diastolic_bp, [(70, 10), (78, 20), (85, 35), (90, 50), (100, 68), (110, 80), (125, 90)])
    age_score = _piecewise_score(age, [(25, 10), (35, 18), (45, 30), (55, 42), (65, 58), (75, 72), (85, 84)])
    bmi_score = _piecewise_score(bmi, [(20, 10), (24, 18), (27, 30), (30, 45), (35, 60), (40, 74), (45, 82)])

    progression = (
        0.65 * sbp_score
        + 0.18 * dbp_score
        + 0.12 * age_score
        + 0.10 * bmi_score
        + 0.05 * np.clip(bp_ratio * 100.0, 0, 100)
    )

    risk_score = np.clip(progression + rng.normal(0, 2.5, n_samples), 0, 100)

    return pd.DataFrame(
        {
            "age": age,
            "bmi": bmi,
            "systolic_bp": systolic_bp,
            "diastolic_bp": diastolic_bp,
            "risk_score": risk_score,
        }
    )


def _self_test_cases() -> Dict[str, Dict[str, Any]]:
    return {
        "low_risk_baseline": {
            "age": 24,
            "bmi": 20,
            "systolic_bp": 100,
            "diastolic_bp": 64,
            "expected_level": "Low",
        },
        "moderate_risk_progression": {
            "age": 44,
            "bmi": 27,
            "systolic_bp": 128,
            "diastolic_bp": 82,
            "expected_level": "Moderate",
        },
        "high_risk_progression": {
            "age": 56,
            "bmi": 31,
            "systolic_bp": 146,
            "diastolic_bp": 92,
            "expected_level": "High",
        },
        "critical_risk_progression": {
            "age": 66,
            "bmi": 35,
            "systolic_bp": 170,
            "diastolic_bp": 104,
            "expected_level": "Critical",
        },
    }


class HypertensionRiskModel(ProgressiveRiskModelBase):
    def __init__(self, random_state: int = 42) -> None:
        config = RiskModelConfig(
            name="hypertension",
            model_path=MODEL_PATH,
            features=("age", "bmi", "systolic_bp", "diastolic_bp"),
            defaults={
                "age": 45.0,
                "bmi": 26.0,
                "systolic_bp": 120.0,
                "diastolic_bp": 78.0,
            },
            aliases={
                "sbp": "systolic_bp",
                "dbp": "diastolic_bp",
                "blood_pressure_systolic": "systolic_bp",
                "blood_pressure_diastolic": "diastolic_bp",
                "systolic_blood_pressure": "systolic_bp",
                "diastolic_blood_pressure": "diastolic_bp",
                "pulse_rate": "resting_heart_rate",
                "heart_rate": "resting_heart_rate",
                "resting_hr": "resting_heart_rate",
                "resting_heart_rate": "resting_heart_rate",
            },
            synthetic_generator=_generate_synthetic_data,
            self_test_cases=_self_test_cases,
            primary_feature_for_monotonicity="systolic_bp",
        )
        super().__init__(config=config, random_state=random_state)


_MODEL = HypertensionRiskModel()


def train_model(n_samples: int = 6500) -> Dict[str, Dict[str, float]]:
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
    metrics = train_model(n_samples=6500)
    saved_path = save_model()
    print("Trained metrics:", metrics)
    print("Saved model:", saved_path)
    print(
        "Sample prediction:",
        predict_risk(
            {
                "age": 51,
                "bmi": 28,
                "systolic_bp": 136,
                "diastolic_bp": 86,
            }
        ),
    )
    print("Self-tests:", run_self_tests())
