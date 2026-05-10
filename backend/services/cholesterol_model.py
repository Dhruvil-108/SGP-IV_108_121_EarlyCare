from __future__ import annotations

from pathlib import Path
from typing import Any, Dict

import numpy as np
import pandas as pd

from services.future_risk_base import ProgressiveRiskModelBase, RiskModelConfig


MODEL_PATH = Path(__file__).resolve().parent / "models" / "cholesterol_future_risk.joblib"


def _sigmoid(values: np.ndarray, midpoint: float, steepness: float) -> np.ndarray:
    return 1.0 / (1.0 + np.exp(-steepness * (values - midpoint)))


def _piecewise_score(values: np.ndarray, anchors: list[tuple[float, float]]) -> np.ndarray:
    ordered = sorted(anchors, key=lambda item: item[0])
    xs = np.array([item[0] for item in ordered], dtype=float)
    ys = np.array([item[1] for item in ordered], dtype=float)
    return np.interp(values, xs, ys, left=ys[0], right=ys[-1])


def _generate_synthetic_data(rng: np.random.Generator, n_samples: int) -> pd.DataFrame:
    ldl = np.clip(rng.normal(128, 35, n_samples), 50, 290)
    hdl = np.clip(rng.normal(54, 12, n_samples), 20, 96)
    triglycerides = np.clip(rng.lognormal(np.log(135), 0.40, n_samples), 45, 520)
    cholesterol = np.clip(
        95
        + 0.60 * ldl
        + 0.15 * triglycerides
        + 0.18 * (75 - hdl)
        + rng.normal(0, 12, n_samples),
        120,
        420,
    )
    ldl_ratio = ldl / 240.0

    ldl_score = _piecewise_score(ldl, [(90, 10), (100, 10), (130, 25), (160, 45), (199.5, 70), (200, 85), (240, 95), (280, 98)])
    hdl_score = np.clip(100.0 - _piecewise_score(hdl, [(20, 95), (30, 75), (40, 55), (50, 35), (60, 22), (70, 12)]), 0, 100)
    triglycerides_score = _piecewise_score(triglycerides, [(80, 10), (120, 18), (150, 25), (200, 45), (240, 60), (320, 78), (420, 90)])
    total_score = _piecewise_score(cholesterol, [(160, 10), (190, 20), (220, 40), (250, 60), (300, 80), (360, 92), (420, 96)])

    progression = (
        0.76 * ldl_score
        + 0.12 * hdl_score
        + 0.09 * triglycerides_score
        + 0.05 * total_score
        + 0.02 * np.clip(ldl_ratio * 100.0, 0, 100)
    )

    risk_score = np.clip(progression + rng.normal(0, 2.2, n_samples), 0, 100)

    return pd.DataFrame(
        {
            "ldl": ldl,
            "hdl": hdl,
            "triglycerides": triglycerides,
            "cholesterol": cholesterol,
            "risk_score": risk_score,
        }
    )


def _self_test_cases() -> Dict[str, Dict[str, Any]]:
    return {
        "ldl_100_low": {
            "ldl": 100,
            "hdl": 72,
            "triglycerides": 85,
            "cholesterol": 175,
            "expected_level": "Low",
        },
        "ldl_150_moderate": {
            "ldl": 150,
            "hdl": 66,
            "triglycerides": 110,
            "cholesterol": 195,
            "expected_level": "Moderate",
        },
        "ldl_180_high": {
            "ldl": 180,
            "hdl": 60,
            "triglycerides": 145,
            "cholesterol": 225,
            "expected_level": "High",
        },
        "ldl_220_critical": {
            "ldl": 220,
            "hdl": 54,
            "triglycerides": 185,
            "cholesterol": 265,
            "expected_level": "Critical",
        },
        "monotonic_sequence": {
            "hdl": 62,
            "triglycerides": 115,
            "cholesterol": 200,
            "expected_level": "Low",
        },
    }


class CholesterolRiskModel(ProgressiveRiskModelBase):
    def __init__(self, random_state: int = 42) -> None:
        config = RiskModelConfig(
            name="cholesterol",
            model_path=MODEL_PATH,
            features=("ldl", "hdl", "triglycerides", "cholesterol"),
            defaults={
                "ldl": 110.0,
                "hdl": 58.0,
                "triglycerides": 100.0,
                "cholesterol": 185.0,
            },
            aliases={
                "total_cholesterol": "cholesterol",
                "serum_cholesterol": "cholesterol",
                "cholesterol": "cholesterol",
                "ldl_cholesterol": "ldl",
                "hdl_cholesterol": "hdl",
                "serum_triglycerides": "triglycerides",
            },
            synthetic_generator=_generate_synthetic_data,
            self_test_cases=_self_test_cases,
            primary_feature_for_monotonicity="ldl",
        )
        super().__init__(config=config, random_state=random_state)


_MODEL = CholesterolRiskModel()


def train_model(n_samples: int = 6500) -> Dict[str, Dict[str, float]]:
    return _MODEL.train_model(n_samples=n_samples)


def save_model(path: str | Path = MODEL_PATH) -> Path:
    return _MODEL.save_model(Path(path))


def load_model(path: str | Path = MODEL_PATH) -> None:
    _MODEL.load_model(Path(path))


def predict_risk(input_dict: Dict[str, Any]) -> Dict[str, Any]:
    return _MODEL.predict_risk(input_dict)


def run_self_tests() -> Dict[str, Any]:
    results = _MODEL.run_self_tests()
    if results["passed"]:
        base_case = {
            "hdl": 68,
            "triglycerides": 90,
            "cholesterol": 180,
        }
        ldl_values = [100, 130, 160, 190, 220]
        scores = [predict_risk({**base_case, "ldl": value})["risk_score"] for value in ldl_values]
        results["checks"]["monotonic_ldl_sequence"] = {
            "ldl_values": ldl_values,
            "risk_scores": scores,
            "non_decreasing": all(curr >= prev for prev, curr in zip(scores, scores[1:])),
        }
        if not results["checks"]["monotonic_ldl_sequence"]["non_decreasing"]:
            results["passed"] = False
    return results


if __name__ == "__main__":
    metrics = train_model(n_samples=6500)
    saved_path = save_model()
    print("Trained metrics:", metrics)
    print("Saved model:", saved_path)
    print(
        "Sample prediction:",
        predict_risk(
            {
                "ldl": 170,
                "hdl": 58,
                "triglycerides": 140,
                "total_cholesterol": 220,
            }
        ),
    )
    print("Self-tests:", run_self_tests())
