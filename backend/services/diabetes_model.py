from __future__ import annotations

from pathlib import Path
from typing import Any, Dict

import numpy as np
import pandas as pd

from services.future_risk_base import ProgressiveRiskModelBase, RiskModelConfig


MODEL_PATH = Path(__file__).resolve().parent / "models" / "diabetes_future_risk.joblib"


def _sigmoid(values: np.ndarray, midpoint: float, steepness: float) -> np.ndarray:
    return 1.0 / (1.0 + np.exp(-steepness * (values - midpoint)))


def _piecewise_score(values: np.ndarray, anchors: list[tuple[float, float]]) -> np.ndarray:
    ordered = sorted(anchors, key=lambda item: item[0])
    xs = np.array([item[0] for item in ordered], dtype=float)
    ys = np.array([item[1] for item in ordered], dtype=float)
    return np.interp(values, xs, ys, left=ys[0], right=ys[-1])


def _generate_synthetic_data(rng: np.random.Generator, n_samples: int) -> pd.DataFrame:
    bmi = np.clip(rng.normal(27.5, 5.0, n_samples), 16, 48)
    fasting_glucose = np.clip(rng.normal(108, 24, n_samples), 70, 260)
    postprandial_glucose = np.clip(fasting_glucose + rng.normal(32, 18, n_samples), 90, 360)
    hba1c = np.clip(rng.normal(5.9, 1.0, n_samples), 3.8, 12.5)
    glucose_ratio = fasting_glucose / 140.0

    # Updated mapping: Increased sensitivity for high-risk ranges
    hba1c_score = _piecewise_score(hba1c, [(5.7, 10), (6.0, 30), (6.4, 45), (6.5, 55), (7.5, 65), (8.5, 80), (9.5, 95)])
    fasting_score = _piecewise_score(fasting_glucose, [(85, 10), (100, 15), (115, 25), (126, 45), (140, 70), (170, 88)])
    postprandial_score = _piecewise_score(postprandial_glucose, [(110, 10), (140, 20), (160, 35), (180, 55), (220, 75), (260, 90)])
    bmi_score = _piecewise_score(bmi, [(20, 10), (24, 20), (27, 30), (30, 45), (35, 60), (40, 72)])

    progression = (
        0.80 * hba1c_score
        + 0.10 * fasting_score
        + 0.08 * postprandial_score
        + 0.04 * bmi_score
        + 0.02 * np.clip(glucose_ratio * 100.0, 0, 100)
    )

    risk_score = np.clip(progression + rng.normal(0, 2.8, n_samples), 0, 100)

    return pd.DataFrame(
        {
            "bmi": bmi,
            "fasting_glucose": fasting_glucose,
            "postprandial_glucose": postprandial_glucose,
            "hba1c": hba1c,
            "risk_score": risk_score,
        }
    )


def _self_test_cases() -> Dict[str, Dict[str, Any]]:
    return {
        "low_risk_baseline": {
            "bmi": 22,
            "fasting_glucose": 86,
            "postprandial_glucose": 118,
            "hba1c": 5.0,
            "expected_level": "Low",
        },
        "moderate_risk_progression": {
            "bmi": 27,
            "fasting_glucose": 112,
            "postprandial_glucose": 165,
            "hba1c": 5.8,
            "expected_level": "Moderate",
        },
        "high_risk_progression": {
            "bmi": 31,
            "fasting_glucose": 138,
            "postprandial_glucose": 205,
            "hba1c": 6.5,
            "expected_level": "High",
        },
        "critical_risk_progression": {
            "bmi": 35,
            "fasting_glucose": 176,
            "postprandial_glucose": 250,
            "hba1c": 7.8,
            "expected_level": "Critical",
        },
    }


class DiabetesRiskModel(ProgressiveRiskModelBase):
    def __init__(self, random_state: int = 42) -> None:
        config = RiskModelConfig(
            name="diabetes",
            model_path=MODEL_PATH,
            features=(
                "bmi",
                "fasting_glucose",
                "postprandial_glucose",
                "hba1c",
            ),
            defaults={
                "bmi": 25.5,
                "fasting_glucose": 98.0,
                "postprandial_glucose": 132.0,
                "hba1c": 5.4,
            },
            aliases={
                "fasting_glucose": "glucose",
                "blood_glucose": "glucose",
                "random_glucose": "glucose",
                "serum_glucose": "glucose",
                "postprandial_glucose": "postprandial_glucose",
                "ppbs": "postprandial_glucose",
                "post_meal_glucose": "postprandial_glucose",
                "hba1c_level": "hba1c",
                "glycated_hemoglobin": "hba1c",
                "body_mass_index": "bmi",
            },
            synthetic_generator=_generate_synthetic_data,
            self_test_cases=_self_test_cases,
            primary_feature_for_monotonicity="hba1c",
        )
        super().__init__(config=config, random_state=random_state)


_MODEL = DiabetesRiskModel()


def train_model(n_samples: int = 6000) -> Dict[str, Dict[str, float]]:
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
    metrics = train_model(n_samples=6000)
    saved_path = save_model()
    print("Trained metrics:", metrics)
    print("Saved model:", saved_path)
    print(
        "Sample prediction:",
        predict_risk(
            {
                "bmi": 29,
                "fasting_glucose": 122,
                "postprandial_glucose": 188,
                "hba1c": 6.1,
            }
        ),
    )
    print("Self-tests:", run_self_tests())
